import crypto from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import {
  addPointEvent,
  addPoints,
  createPromoCode,
  findPromoCode,
  getMeta,
  getPointsRow,
  getSettings,
  listPoints,
  resetWeekPoints,
  setMeta,
  usePromoCode
} from '../core/db.js';
import { levelSummary } from './levels.js';

const P = PermissionFlagsBits;

export const STAFF_CHAIN = [
  'Trial Staff',
  'Helper',
  'Senior Helper',
  'Moderator',
  'Senior Moderator',
  'Administrator',
  'Head Administrator',
  'Executive Manager',
  'Owner'
];

export const BUILDER_CHAIN = ['Trial Builder', 'T1 Builder', 'T2 Builder', 'T3 Builder'];

const attempts = new Map();

export function weekKey(now = Date.now()) {
  const date = new Date(now);
  const day = date.getUTCDay();
  const sinceSaturday = (day + 1) % 7;
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - sinceSaturday);
  return new Date(start).toISOString().slice(0, 10);
}

function pointsAccess(member, settings) {
  if (!member) return false;
  if (member.permissions?.has(P.ManageGuild) || member.permissions?.has(P.Administrator)) return true;
  const roles = [...(settings.points?.accessRoleIds || []), ...(settings.points?.builderRoleIds || [])];
  return roles.some((id) => member.roles?.cache?.has(id));
}

function matchesName(roleName, keyword) {
  const clean = String(roleName || '').toLowerCase();
  return clean.includes(keyword.toLowerCase());
}

function heldRank(member, chain) {
  let best = null;
  for (let index = 0; index < chain.length; index += 1) {
    const keyword = chain[index];
    const role = member.roles?.cache?.find((item) => matchesName(item.name, keyword));
    if (role && (!best || index > best.index)) best = { index, keyword, role };
  }
  return best;
}

function findAnyRole(guild, name) {
  return guild.roles.cache.find((role) => matchesName(role.name, name) && !role.managed) || null;
}

export async function promoteMember(member, guild) {
  const staff = heldRank(member, STAFF_CHAIN);
  const builder = heldRank(member, BUILDER_CHAIN);
  if (builder && (!staff || staff.keyword === 'Trial Staff' && builder.index + 1 < BUILDER_CHAIN.length)) {
    const next = BUILDER_CHAIN[builder.index + 1];
    const role = findAnyRole(guild, next);
    if (!role) return { ok: false, reason: `The **${next}** role does not exist. Generate the roles first.` };
    await member.roles.add(role, 'Waffle Bot promotion').catch(() => null);
    return { ok: true, from: builder.keyword, to: next };
  }
  if (staff) {
    const next = STAFF_CHAIN[staff.index + 1];
    if (!next) return { ok: false, reason: `**${member.displayName}** is already at the top rank.` };
    const role = findAnyRole(guild, next);
    if (!role) return { ok: false, reason: `The **${next}** role does not exist. Generate the roles first.` };
    await member.roles.add(role, 'Waffle Bot promotion').catch(() => null);
    return { ok: true, from: staff.keyword, to: next };
  }
  const trial = findAnyRole(guild, 'Trial Staff');
  if (!trial) return { ok: false, reason: 'No staff rank role found. Generate the staff roles first.' };
  await member.roles.add(trial, 'Waffle Bot promotion').catch(() => null);
  return { ok: true, from: 'Member', to: 'Trial Staff' };
}

export async function demoteMember(member, guild) {
  const staff = heldRank(member, STAFF_CHAIN);
  const builder = heldRank(member, BUILDER_CHAIN);
  if (staff && staff.index > 0) {
    const prev = STAFF_CHAIN[staff.index - 1];
    const role = findAnyRole(guild, prev);
    if (!role) return { ok: false, reason: `The **${prev}** role does not exist.` };
    if (staff.role?.id && staff.role.id !== role.id) await member.roles.remove(staff.role, 'Waffle Bot demotion').catch(() => null);
    await member.roles.add(role, 'Waffle Bot demotion').catch(() => null);
    return { ok: true, from: staff.keyword, to: prev };
  }
  if (builder && builder.index > 0) {
    const prev = BUILDER_CHAIN[builder.index - 1];
    const role = findAnyRole(guild, prev);
    if (!role) return { ok: false, reason: `The **${prev}** role does not exist.` };
    if (builder.role?.id && builder.role.id !== role.id) await member.roles.remove(builder.role, 'Waffle Bot demotion').catch(() => null);
    await member.roles.add(role, 'Waffle Bot demotion').catch(() => null);
    return { ok: true, from: builder.keyword, to: prev };
  }
  if (staff || builder) {
    const trialBuilder = findAnyRole(guild, 'Trial Builder');
    const trialStaff = findAnyRole(guild, 'Trial Staff');
    const target = trialBuilder || trialStaff;
    const current = staff?.role || builder?.role;
    if (!target) return { ok: false, reason: 'No lower rank exists. Create Trial Builder or Trial Staff first.' };
    if (current) await member.roles.remove(current, 'Waffle Bot demotion').catch(() => null);
    if (!member.roles.cache.has(target.id)) await member.roles.add(target, 'Waffle Bot demotion').catch(() => null);
    return { ok: true, from: staff?.keyword || builder?.keyword, to: target.name };
  }
  return { ok: false, reason: `**${member.displayName}** has no staff or builder rank to remove.` };
}

function pointsExcluded(message, settings) {
  const id = message.channelId;
  return (
    settings.honeypot?.channelId === id ||
    settings.donutstats?.channelId === id ||
    settings.logging?.channelId === id ||
    settings.logChannelId === id ||
    settings.ai?.channelIds?.includes(id)
  );
}

export async function handleMessage(message) {
  const guild = message?.guild;
  if (!guild || message.author?.bot || message.system || message.webhookId) return;
  const settings = getSettings(guild.id);
  if (!settings.points?.enabled) return;
  if (pointsExcluded(message, settings)) return;
  let member = message.member;
  if (!member) member = await guild.members.fetch(message.author.id).catch(() => null);
  if (!member) return;
  await awardMessagePoints(message, member, settings);
}

export async function awardMessagePoints(message, member, settings) {
  const points = settings.points;
  if (!points?.enabled || !member || member.user?.bot) return;
  if (!pointsAccess(member, settings)) return;
  const key = weekKey();
  const row = addPoints({ guildId: message.guild.id, userId: member.id, messages: 1, weekKey: key });
  if (row.messages > 0 && row.messages % points.messagesPerPoint === 0) {
    addPoints({ guildId: message.guild.id, userId: member.id, points: 1, weekPoints: 1, weekKey: key });
    addPointEvent({
      guildId: message.guild.id,
      userId: member.id,
      kind: 'messages',
      amount: 1,
      note: `${row.messages} messages`
    });
  }
}

export async function awardGiveawayPoints(client, giveaway) {
  const guild = client.guilds.cache.get(giveaway.guild_id);
  if (!guild) return;
  const settings = getSettings(guild.id);
  const points = settings.points;
  if (!points?.enabled) return;
  const minutes = Math.floor((Date.now() - Number(giveaway.created_at || 0)) / 60_000);
  if (minutes < points.giveawayMinutes) return;
  const member = await guild.members.fetch(giveaway.host_id).catch(() => null);
  if (!member || !pointsAccess(member, settings)) return;
  const key = weekKey();
  addPoints({
    guildId: guild.id,
    userId: member.id,
    points: points.giveawayPoints,
    weekPoints: points.giveawayPoints,
    giveaways: 1,
    weekKey: key
  });
  addPointEvent({
    guildId: guild.id,
    userId: member.id,
    kind: 'giveaway',
    amount: points.giveawayPoints,
    note: `${minutes} minute giveaway`
  });
}

export async function awardTicketPoints(guild, member) {
  if (!guild || !member) return;
  const settings = getSettings(guild.id);
  const points = settings.points;
  if (!points?.enabled || !pointsAccess(member, settings)) return;
  const key = weekKey();
  const row = addPoints({ guildId: guild.id, userId: member.id, tickets: 1, weekKey: key });
  if (row.tickets > 0 && row.tickets % points.ticketsPerPoint === 0) {
    addPoints({ guildId: guild.id, userId: member.id, points: 1, weekPoints: 1, weekKey: key });
    addPointEvent({
      guildId: guild.id,
      userId: member.id,
      kind: 'tickets',
      amount: 1,
      note: `${row.tickets} tickets claimed`
    });
  }
}

export function startPointsScheduler(client) {
  const tick = async () => {
    for (const guild of client.guilds.cache.values()) {
      const settings = getSettings(guild.id);
      if (!settings.points?.enabled) continue;
      try {
        await maybeRunWeekly(client, guild, settings);
      } catch (error) {
        console.error(`[points] weekly promotion failed in ${guild.name}:`, error.message);
      }
    }
  };
  setInterval(tick, 30 * 60_000).unref();
  setTimeout(tick, 20_000).unref();
}

export function weekDueAt(settings, now = Date.now()) {
  const key = weekKey(now);
  const start = Date.parse(`${key}T00:00:00.000Z`);
  const offsetDays = ((Number(settings.points?.weeklyDay) || 6) - 6 + 7) % 7;
  return { key, dueAt: start + offsetDays * 86_400_000 + (Number(settings.points?.weeklyHour) || 20) * 3_600_000 };
}

export async function maybeRunWeekly(client, guild, settings) {
  const { key, dueAt } = weekDueAt(settings);
  const marker = `points_week_${guild.id}`;
  if (getMeta(marker) === key) return null;
  if (Date.now() < dueAt) return null;
  return runWeeklyPromotion(client, guild, settings, key);
}

export async function runWeeklyPromotion(client, guild, settings, key = weekKey()) {
  const rows = listPoints(guild.id, { week: true, limit: 200 }).filter((row) => Number(row.week_points) > 0);
  const top = rows[0];
  const channelId = settings.points?.pointsChannelId;
  const channel = channelId ? guild.channels.cache.get(channelId) : null;
  let promoted = null;
  if (top) {
    const member = await guild.members.fetch(top.user_id).catch(() => null);
    const code = `WF-${crypto.randomBytes(16).toString('hex').toUpperCase()}`;
    createPromoCode({ guildId: guild.id, userId: top.user_id, code });
    if (settings.points.promoteRoleId) {
      const role = guild.roles.cache.get(settings.points.promoteRoleId);
      if (role && member) await member.roles.add(role, 'Weekly staff points winner').catch(() => null);
    }
    if (member) {
      await member
        .send({
          content: [
            `🏆 You won this week's staff points race in **${guild.name}** with **${Number(top.week_points).toFixed(2)} points**.`,
            '',
            'Open a **Staff Promote** ticket in the staff area and enter this code:',
            `\`${code}\``,
            '',
            'This code is single-use and tied to your account. Do not share it.'
          ].join('\n')
        })
        .catch(() => null);
    }
    if (channel?.isTextBased?.()) {
      const podium = rows
        .slice(0, 3)
        .map((row, index) => `${index + 1}. <@${row.user_id}> — ${Number(row.week_points).toFixed(2)} points`)
        .join('\n');
      await channel
        .send({
          content: `🏆 **Weekly staff points**\nTop member: <@${top.user_id}> with **${Number(top.week_points).toFixed(2)} points** — promotion code sent by DM.\n\n${podium}`,
          allowedMentions: { users: rows.slice(0, 3).map((row) => row.user_id) }
        })
        .catch(() => null);
    }
    promoted = { userId: top.user_id, points: Number(top.week_points) };
  } else if (channel?.isTextBased?.()) {
    await channel.send({ content: '🏆 Weekly staff points: nobody earned points this week.' }).catch(() => null);
  }
  resetWeekPoints(guild.id, key);
  setMeta(`points_week_${guild.id}`, key);
  return promoted;
}

/* ---------------- Staff promote ticket ---------------- */

export const prefixes = ['promo:'];

function attemptsKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function tooManyAttempts(guildId, userId) {
  const key = attemptsKey(guildId, userId);
  const entry = attempts.get(key);
  if (!entry || Date.now() > entry.reset) {
    attempts.set(key, { count: 1, reset: Date.now() + 10 * 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 6;
}

export function promotionPayload(settings) {
  const embed = new EmbedBuilder()
    .setColor(0xf5a623)
    .setTitle('🏆 Staff Promote')
    .setDescription(
      [
        'Won the weekly staff points race? Open a promotion ticket below.',
        '',
        'You need the **Promote Opportunity** role and the single-use code the bot sent to your DMs.',
        'Enter the code and your own Discord ID in the form.'
      ].join('\n')
    )
    .setFooter({ text: 'One code per promotion. Codes cannot be guessed.' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('promo:open').setLabel('Open promotion ticket').setStyle(ButtonStyle.Primary).setEmoji('🏆')
  );
  void settings;
  return { embeds: [embed], components: [row] };
}

export async function postPromotionPanel(client, guild, settings, channelId) {
  const targetId = channelId || settings.points?.promoteChannelId;
  if (!targetId) throw new Error('Choose a staff promote channel in the dashboard first.');
  const channel = await guild.channels.fetch(targetId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The staff promote channel was not found.');
  if (settings.points?.promoteRoleId) {
    await channel.permissionOverwrites
      .edit(settings.points.promoteRoleId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true })
      .catch(() => null);
  }
  return channel.send(promotionPayload(settings));
}

export async function handleButton(interaction) {
  if (interaction.customId !== 'promo:open') return;
  const settings = getSettings(interaction.guildId);
  const roleId = settings.points?.promoteRoleId;
  if (roleId && !interaction.member?.roles?.cache?.has(roleId) && !interaction.memberPermissions?.has(P.ManageGuild)) {
    return interaction.reply({
      content: 'You need the **Promote Opportunity** role to open a promotion ticket.',
      flags: MessageFlags.Ephemeral
    });
  }
  const modal = new ModalBuilder().setCustomId('promo:form').setTitle('Staff Promote');
  const code = new TextInputBuilder()
    .setCustomId('code')
    .setLabel('Promotion code')
    .setPlaceholder('WF-...')
    .setStyle(TextInputStyle.Short)
    .setMinLength(8)
    .setMaxLength(80)
    .setRequired(true);
  const userId = new TextInputBuilder()
    .setCustomId('userid')
    .setLabel('Your Discord ID')
    .setPlaceholder('Right-click your name → Copy User ID')
    .setStyle(TextInputStyle.Short)
    .setMinLength(16)
    .setMaxLength(22)
    .setRequired(true);
  modal.addComponents(new ActionRowBuilder().addComponents(code), new ActionRowBuilder().addComponents(userId));
  return interaction.showModal(modal);
}

export async function handleModal(interaction) {
  if (interaction.customId !== 'promo:form') return;
  const settings = getSettings(interaction.guildId);
  if (!settings.points?.enabled) {
    return interaction.reply({ content: 'Staff points are turned off on this server.', flags: MessageFlags.Ephemeral });
  }
  if (tooManyAttempts(interaction.guildId, interaction.user.id)) {
    return interaction.reply({ content: 'Too many attempts. Try again in 10 minutes.', flags: MessageFlags.Ephemeral });
  }
  const roleId = settings.points.promoteRoleId;
  if (roleId && !interaction.member?.roles?.cache?.has(roleId) && !interaction.memberPermissions?.has(P.ManageGuild)) {
    return interaction.reply({
      content: 'You need the **Promote Opportunity** role to open a promotion ticket.',
      flags: MessageFlags.Ephemeral
    });
  }
  const codeInput = interaction.fields.getTextInputValue('code').trim().toUpperCase();
  const idInput = interaction.fields.getTextInputValue('userid').replace(/[^0-9]/g, '');
  const code = findPromoCode(interaction.guildId, codeInput);
  if (!code) {
    return interaction.reply({ content: 'That promotion code is not valid.', flags: MessageFlags.Ephemeral });
  }
  if (code.used_at) {
    return interaction.reply({ content: 'That promotion code was already used.', flags: MessageFlags.Ephemeral });
  }
  if (code.user_id !== interaction.user.id) {
    return interaction.reply({ content: 'That promotion code belongs to a different account.', flags: MessageFlags.Ephemeral });
  }
  if (idInput !== interaction.user.id) {
    return interaction.reply({ content: 'The Discord ID you typed does not match your account.', flags: MessageFlags.Ephemeral });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild = interaction.guild;
  const categoryId =
    settings.points.promoteCategoryId || settings.staff?.categoryId || settings.tickets?.categoryId || null;
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks]
    },
    {
      id: guild.members.me.id,
      allow: [
        P.ViewChannel,
        P.SendMessages,
        P.ReadMessageHistory,
        P.ManageChannels,
        P.ManageMessages,
        P.AttachFiles,
        P.EmbedLinks
      ]
    }
  ];
  if (roleId) overwrites.push({ id: roleId, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory] });
  if (settings.points.ownerRoleId) {
    overwrites.push({
      id: settings.points.ownerRoleId,
      allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.ManageMessages, P.ManageChannels]
    });
  }
  const slug = interaction.user.username.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) || 'staff';
  let channel;
  try {
    channel = await guild.channels.create({
      name: `🏆︱staff-promote-${slug}`.slice(0, 100),
      type: ChannelType.GuildText,
      parent: categoryId || undefined,
      permissionOverwrites: overwrites,
      reason: `Promotion ticket by ${interaction.user.tag}`
    });
  } catch (error) {
    return interaction.editReply({ content: `Could not create the ticket: ${error.message}` });
  }
  usePromoCode(code.id, channel.id);
  const row = getPointsRow(guild.id, interaction.user.id);
  const embed = new EmbedBuilder()
    .setColor(0xf5a623)
    .setTitle('🏆 Staff promotion request')
    .setDescription(
      [
        `<@${interaction.user.id}> opened a promotion ticket with a valid code.`,
        '',
        `**Staff points:** ${Number(row?.points || 0).toFixed(2)}`,
        `**Builder points:** ${Number(row?.builder_points || 0).toFixed(2)}`,
        `**Messages:** ${Number(row?.messages || 0)}`,
        `**Tickets claimed:** ${Number(row?.tickets || 0)}`,
        '',
        'Owners: review the week and adjust the rank with `!promo @user` or `!demo @user reason`.'
      ].join('\n')
    )
    .setTimestamp();
  await channel
    .send({
      content: settings.points.ownerRoleId ? `<@&${settings.points.ownerRoleId}>` : undefined,
      embeds: [embed],
      allowedMentions: { roles: settings.points.ownerRoleId ? [settings.points.ownerRoleId] : [] }
    })
    .catch(() => null);
  return interaction.editReply({
    content: `Promotion ticket created: <#${channel.id}>`
  });
}

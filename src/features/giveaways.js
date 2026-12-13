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
  addEntry,
  claimGiveawayPrize,
  createGiveaway,
  dueGiveaways,
  entryCount,
  getGiveaway,
  getSettings,
  hasEntry,
  listEntries,
  markGiveawayEnded,
  removeEntry,
  setGiveawayForcedWinner,
  setGiveawayMessage,
  setGiveawayWinners
} from '../core/db.js';
import {
  durationToMs,
  hexToInt,
  isDuration,
  MAX_GIVEAWAY_MS,
  MIN_GIVEAWAY_MS
} from '../core/settings.js';
import { giveawayComponents, giveawayEmbed, giveawayWinnersPayload } from '../core/panels.js';
import { renderEmoji } from '../core/assets.js';
import { truncate } from '../core/templates.js';
import { awardGiveawayPoints } from './points.js';

const refreshTimers = new Map();

export const prefixes = ['gw:'];

function hostName(client, giveaway) {
  const guild = client.guilds.cache.get(giveaway.guild_id);
  const member = guild?.members.cache.get(giveaway.host_id);
  return member?.displayName || member?.user?.username || 'Polar Bot';
}

function buildEmbed(client, giveaway, options = {}) {
  const guild = client.guilds.cache.get(giveaway.guild_id);
  const settings = getSettings(giveaway.guild_id);
  return giveawayEmbed(guild, settings, giveaway, {
    count: entryCount(giveaway.id),
    hostName: hostName(client, giveaway),
    ...options
  });
}

export async function openGiveawayModal(interaction) {
  const settings = getSettings(interaction.guildId);
  const modal = new ModalBuilder().setCustomId('gw:create').setTitle('Create a giveaway');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('title')
        .setLabel('Title')
        .setPlaceholder('Giveaway (or anything you want)')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(80)
        .setRequired(false)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('prize')
        .setLabel('Prize')
        .setPlaceholder('1x DonutAC client')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(200)
        .setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('winners')
        .setLabel('How many winners?')
        .setPlaceholder('1')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(2)
        .setValue('1')
        .setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('duration')
        .setLabel('Ends in (example: 30m, 12h, 4d)')
        .setPlaceholder('4d')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(6)
        .setValue(settings.giveaways.defaultDuration || '4d')
        .setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('winner')
        .setLabel('Preset winner user ID (optional)')
        .setPlaceholder('Leave empty for a random winner')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(20)
        .setRequired(false)
    )
  );
  await interaction.showModal(modal);
}

const SNOWFLAKE = /^\d{17,20}$/;

const GIVEAWAY_SEPARATORS = /[|┃︱]/;
const NAME_EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const GENERIC_ANNOUNCEMENT = /announc/i;

export function giveawayChannelRank(name) {
  const core = String(name || '')
    .split(GIVEAWAY_SEPARATORS)
    .pop()
    .replace(NAME_EMOJI, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (/^giveaways$/.test(core)) return 100;
  if (/giveaways$/.test(core)) return 90;
  if (/giveaway$/.test(core)) return 80;
  if (/giveaway/.test(core)) return 70;
  if (/(drops?|gifts?)$/.test(core)) return 40;
  return 0;
}

function isUsableChannel(channel) {
  return Boolean(channel?.isTextBased?.());
}

export async function pickGiveawayChannel(guild, settings, { explicit = null, current = null } = {}) {
  const resolve = async (value) => {
    const key = String(value || '').trim();
    if (!key || !guild?.channels) return null;
    const cached = guild.channels.cache?.get?.(key);
    if (cached) return cached;
    return (await guild.channels.fetch?.(key)?.catch?.(() => null)) || null;
  };

  const explicitChannel = explicit && typeof explicit === 'object' ? explicit : await resolve(explicit);
  if (isUsableChannel(explicitChannel)) return explicitChannel;

  // A giveaway stays where it was started, so the command channel wins over any saved default.
  if (isUsableChannel(current)) return current;

  const configured = await resolve(settings?.giveaways?.channelId);
  if (isUsableChannel(configured) && !GENERIC_ANNOUNCEMENT.test(configured.name || '')) return configured;

  let best = null;
  for (const channel of guild?.channels?.cache?.values?.() || []) {
    if (channel.type !== ChannelType.GuildText) continue;
    const rank = giveawayChannelRank(channel.name);
    if (!rank) continue;
    if (!best || rank > best.rank || (rank === best.rank && (channel.position ?? 0) < (best.channel.position ?? 0))) {
      best = { rank, channel };
    }
  }
  if (best) return best.channel;
  if (isUsableChannel(configured)) return configured;
  return null;
}

export async function resolvePresetWinner(guild, raw) {
  const id = String(raw || '').trim().replace(/^<@!?(\d+)>$/, '$1');
  if (!id) return { userId: null };
  if (!SNOWFLAKE.test(id)) return { error: 'The preset winner must be a user ID (17-20 numbers). Right-click the member → Copy User ID.' };
  const member = await guild.members.fetch(id).catch(() => null);
  if (!member) return { error: `I could not find a member with the ID ${id} in this server.` };
  return { userId: member.id };
}

/* Lock a winner ahead of the draw. Only members who already clicked Enter
   can be picked, so the public giveaway stays a normal joinable one. */
export function lockGiveawayWinner(giveaway, userId) {
  if (!giveaway) return { error: 'Giveaway not found.' };
  if (giveaway.ended) return { error: 'That giveaway already ended.' };
  const id = String(userId || '').trim();
  if (!SNOWFLAKE.test(id)) return { error: 'Pick a member from the people who joined.' };
  if (!hasEntry(giveaway.id, id)) return { error: 'That member has not joined this giveaway yet.' };
  setGiveawayForcedWinner(giveaway.id, id);
  return { userId: id };
}

export function clearGiveawayWinner(giveaway) {
  if (!giveaway) return { error: 'Giveaway not found.' };
  if (giveaway.ended) return { error: 'That giveaway already ended.' };
  setGiveawayForcedWinner(giveaway.id, null);
  return { ok: true };
}

export async function handleModal(interaction) {
  if (interaction.customId !== 'gw:create') return;
  const settings = getSettings(interaction.guildId);
  const title = interaction.fields.getTextInputValue('title').trim() || 'Giveaway';
  const prize = interaction.fields.getTextInputValue('prize').trim();
  const winners = Number(interaction.fields.getTextInputValue('winners').trim());
  const duration = interaction.fields.getTextInputValue('duration').trim().toLowerCase();
  const presetWinner = await resolvePresetWinner(interaction.guild, interaction.fields.getTextInputValue('winner'));

  if (presetWinner.error) {
    return interaction.reply({ content: presetWinner.error, flags: MessageFlags.Ephemeral });
  }
  if (!prize) {
    return interaction.reply({ content: 'Please enter a prize.', flags: MessageFlags.Ephemeral });
  }
  if (!Number.isInteger(winners) || winners < 1 || winners > 20) {
    return interaction.reply({ content: 'Winners must be a number between 1 and 20.', flags: MessageFlags.Ephemeral });
  }
  if (!isDuration(duration)) {
    return interaction.reply({
      content: 'Duration must look like `10s`, `30m`, `12h`, `4d` or `1mo` (10 seconds to 1 month).',
      flags: MessageFlags.Ephemeral
    });
  }
  const ms = durationToMs(duration);
  if (ms < MIN_GIVEAWAY_MS || ms > MAX_GIVEAWAY_MS) {
    return interaction.reply({
      content: 'Duration must be between 10 seconds and 1 month (like `10s`, `30m`, `4d`, `1mo`).',
      flags: MessageFlags.Ephemeral
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const guild = interaction.guild;
  const channel = await pickGiveawayChannel(guild, settings, { current: interaction.channel });
  if (!channel?.isTextBased?.()) {
    return interaction.editReply({ content: 'Run this command inside a text channel.' });
  }

  const endsAt = Date.now() + ms;
  const id = createGiveaway({
    guildId: guild.id,
    channelId: channel.id,
    hostId: interaction.user.id,
    title: truncate(title, 80),
    prize: truncate(prize, 200),
    winners,
    endsAt,
    forcedWinner: presetWinner.userId
  });
  const giveaway = getGiveaway(id);
  const embed = buildEmbed(interaction.client, giveaway);

  const ping = settings.giveaways.pingRoleId ? `<@&${settings.giveaways.pingRoleId}>` : undefined;
  const message = await channel.send({
    content: ping,
    embeds: [embed],
    components: giveawayComponents(guild, giveaway),
    allowedMentions: { roles: settings.giveaways.pingRoleId ? [settings.giveaways.pingRoleId] : [] }
  });
  setGiveawayMessage(id, message.id);

  return interaction.editReply({
    content: `${renderEmoji(guild, 'functs_gift')} Giveaway started: ${message.url}${
      presetWinner.userId ? ` · preset winner <@${presetWinner.userId}>` : ''
    }`
  });
}

function scheduleCountRefresh(client, giveawayId) {
  clearTimeout(refreshTimers.get(giveawayId));
  const timer = setTimeout(async () => {
    refreshTimers.delete(giveawayId);
    try {
      const giveaway = getGiveaway(giveawayId);
      if (!giveaway || giveaway.ended) return;
      const guild = client.guilds.cache.get(giveaway.guild_id);
      const channel = await guild?.channels.fetch(giveaway.channel_id).catch(() => null);
      const message = await channel?.messages.fetch(giveaway.message_id).catch(() => null);
      if (!message) return;
      await message.edit({
        embeds: [buildEmbed(client, giveaway)],
        components: giveawayComponents(guild, giveaway)
      });
    } catch (error) {
      console.error('[giveaway] count refresh failed:', error.message);
    }
  }, 1800);
  refreshTimers.set(giveawayId, timer);
}

export async function handleButton(interaction) {
  if (interaction.customId.startsWith('gw:enter:')) {
    const id = Number(interaction.customId.split(':')[2]);
    const giveaway = getGiveaway(id);
    if (!giveaway) {
      return interaction.reply({ content: 'This giveaway no longer exists.', flags: MessageFlags.Ephemeral });
    }
    if (giveaway.ended) {
      return interaction.reply({ content: 'This giveaway already ended.', flags: MessageFlags.Ephemeral });
    }
    const joined = hasEntry(id, interaction.user.id);
    if (joined) {
      removeEntry(id, interaction.user.id);
    } else {
      addEntry(id, interaction.user.id);
    }
    scheduleCountRefresh(interaction.client, id);
    return interaction.reply({
      content: joined
        ? `You left the giveaway. Entries: **${entryCount(id)}**`
        : `You joined the giveaway! Good luck. Entries: **${entryCount(id)}**`,
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.customId.startsWith('gw:claim:')) {
    const id = Number(interaction.customId.split(':')[2]);
    const giveaway = getGiveaway(id);
    if (!giveaway) {
      return interaction.reply({ content: 'This giveaway no longer exists.', flags: MessageFlags.Ephemeral });
    }
    if (!giveaway.ended) {
      return interaction.reply({ content: 'This giveaway has not ended yet.', flags: MessageFlags.Ephemeral });
    }
    const result = claimGiveawayPrize(id, interaction.user.id);
    if (result === null) {
      return interaction.reply({
        content: 'Only the winners of this giveaway can claim the prize.',
        flags: MessageFlags.Ephemeral
      });
    }
    if (result === 'claimed') {
      return interaction.reply({ content: 'You already claimed this prize.', flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = interaction.guild;
    const settings = getSettings(guild.id);
    try {
      let category = guild.channels.cache.find(
        (channel) =>
          channel.type === ChannelType.GuildCategory &&
          ['Polar Claims', 'Functs Claims'].includes(channel.name)
      );
      if (category && category.name !== 'Polar Claims') {
        await category.setName('Polar Claims').catch(() => null);
      }
      if (!category) {
        category = await guild.channels.create({ name: 'Polar Claims', type: ChannelType.GuildCategory });
      }
      const staffRoleId = settings.staffRoleId || settings.tickets.staffRoleId;
      const overwrites = [
        {
          id: guild.roles.everyone.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        },
        {
          id: interaction.client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels
          ]
        }
      ];
      if (staffRoleId && guild.roles.cache.has(staffRoleId)) {
        overwrites.push({
          id: staffRoleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        });
      }
      const channel = await guild.channels.create({
        name: `claim-${interaction.user.username}`.slice(0, 90).replace(/[^a-zA-Z0-9-_]/g, '-'),
        type: ChannelType.GuildText,
        parent: category.id,
        topic: `Prize claim • ${truncate(giveaway.prize, 200)}`,
        permissionOverwrites: overwrites
      });

      const embed = new EmbedBuilder()
        .setColor(hexToInt(settings.giveaways.color))
        .setTitle(`${renderEmoji(guild, 'functs_gift')} Prize claim`)
        .setDescription(
          `**${truncate(giveaway.prize, 200)}**\n\nWinner: <@${interaction.user.id}>\nHost: <@${giveaway.host_id}>\n\nA staff member will deliver your prize here.`,
        )
        .setTimestamp();
      const close = new ButtonBuilder()
        .setCustomId(`gw:claimclose:${interaction.user.id}`)
        .setLabel('Close claim')
        .setStyle(ButtonStyle.Danger);
      await channel.send({
        content: `<@${interaction.user.id}>${staffRoleId ? ` <@&${staffRoleId}>` : ''}`,
        embeds: [embed],
        components: [new ActionRowBuilder().addComponents(close)]
      });
      return interaction.editReply({ content: `Your claim ticket is ready: <#${channel.id}>` });
    } catch (error) {
      return interaction.editReply({ content: `Could not open the claim ticket: ${error.message}` });
    }
  }

  if (interaction.customId.startsWith('gw:claimclose:')) {
    const ownerId = interaction.customId.split(':')[2];
    const canClose =
      interaction.user.id === ownerId || interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
    if (!canClose) {
      return interaction.reply({ content: 'Only the winner or staff can close this claim.', flags: MessageFlags.Ephemeral });
    }
    await interaction.reply({ content: 'Closing this claim ticket…', flags: MessageFlags.Ephemeral });
    await interaction.channel?.delete('Prize claim closed').catch(() => null);
    return;
  }

  if (interaction.customId.startsWith('gw:reroll:')) {
    const id = Number(interaction.customId.split(':')[2]);
    const giveaway = getGiveaway(id);
    if (!giveaway) {
      return interaction.reply({ content: 'This giveaway no longer exists.', flags: MessageFlags.Ephemeral });
    }
    const canManage =
      interaction.user.id === giveaway.host_id ||
      interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
    if (!canManage) {
      return interaction.reply({ content: 'Only the host or an admin can reroll.', flags: MessageFlags.Ephemeral });
    }
    if (!giveaway.ended) {
      return interaction.reply({ content: 'This giveaway has not ended yet.', flags: MessageFlags.Ephemeral });
    }
    const winners = await rerollGiveaway(interaction.client, giveaway);
    return interaction.reply({
      content: winners.length ? `Rerolled. New winner(s): ${winners.map((x) => `<@${x}>`).join(', ')}` : 'There are no entries to reroll.',
      flags: MessageFlags.Ephemeral
    });
  }
}

export function selectWinners(entries, count, forcedWinner = null) {
  const total = Math.max(0, Number(count) || 0);
  const winners = [];
  if (forcedWinner && total > 0) winners.push(forcedWinner);
  const pool = [...new Set(entries)].filter((userId) => !winners.includes(userId));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  while (winners.length < total && pool.length) winners.push(pool.pop());
  return winners;
}

export async function endGiveaway(client, giveaway) {
  const guild = client.guilds.cache.get(giveaway.guild_id);
  const entries = listEntries(giveaway.id);
  const winners = selectWinners(entries, giveaway.winners, giveaway.forced_winner);
  markGiveawayEnded(giveaway.id);
  setGiveawayWinners(giveaway.id, winners);
  clearTimeout(refreshTimers.get(giveaway.id));
  refreshTimers.delete(giveaway.id);
  await awardGiveawayPoints(client, giveaway).catch(() => null);

  const channel = guild ? await guild.channels.fetch(giveaway.channel_id).catch(() => null) : null;
  const message = channel ? await channel.messages.fetch(giveaway.message_id).catch(() => null) : null;
  const endedGiveaway = { ...giveaway, ended: 1 };

  if (message && guild) {
    await message.edit({
      embeds: [giveawayEmbed(guild, getSettings(guild.id), endedGiveaway, {
        count: entries.length,
        hostName: hostName(client, endedGiveaway),
        ended: true,
        winners
      })],
      components: giveawayComponents(guild, endedGiveaway, { ended: true, showReroll: true })
    }).catch(() => null);
  }

  if (channel) {
    if (winners.length) {
      await channel
        .send(giveawayWinnersPayload(guild, endedGiveaway, winners))
        .catch(() => null);
    } else {
      await channel.send({ content: 'The giveaway ended with no entries.' }).catch(() => null);
    }
  }
  return winners;
}

export async function rerollGiveaway(client, giveaway) {
  const guild = client.guilds.cache.get(giveaway.guild_id);
  if (!guild) return [];
  const entries = listEntries(giveaway.id);
  const winners = selectWinners(entries, giveaway.winners);
  setGiveawayWinners(giveaway.id, winners);
  const channel = await guild.channels.fetch(giveaway.channel_id).catch(() => null);
  const message = await channel?.messages.fetch(giveaway.message_id).catch(() => null);
  if (message) {
    await message.edit({
      embeds: [giveawayEmbed(guild, getSettings(guild.id), giveaway, {
        count: entries.length,
        hostName: hostName(client, giveaway),
        ended: true,
        winners
      })],
      components: giveawayComponents(guild, giveaway, { ended: true, showReroll: true })
    }).catch(() => null);
  }
  if (channel && winners.length) {
    await channel.send(giveawayWinnersPayload(guild, giveaway, winners)).catch(() => null);
  }
  return winners;
}

export function startGiveawayScheduler(client) {
  const tick = async () => {
    try {
      const due = dueGiveaways();
      for (const giveaway of due) {
        await endGiveaway(client, giveaway).catch((error) =>
          console.error(`[giveaway] failed to end ${giveaway.id}:`, error.message)
        );
      }
    } catch (error) {
      console.error('[giveaway] scheduler error:', error.message);
    }
  };
  setInterval(tick, 5000).unref();
  setTimeout(tick, 3000).unref();
}

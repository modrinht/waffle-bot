import crypto from 'node:crypto';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionsBitField,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import {
  claimTicket,
  closeTicket,
  createTicket,
  getSettings,
  getTicketByChannel
} from '../core/db.js';
import { renderEmoji } from '../core/assets.js';
import { ticketIntroPayload, ticketPanelPayload } from '../core/panels.js';
import { truncate } from '../core/templates.js';
import { awardTicketPoints } from './points.js';

const pending = new Map();
const PENDING_TTL = 15 * 60_000;
const { Flags } = PermissionsBitField;

export const prefixes = ['ticket:'];

export function ticketChannelName(status, id) {
  const prefix = { open: '🟢', claimed: '🟠', closed: '🔴' }[status] || '🟢';
  return `${prefix}︱${status}-ticket-${id}`;
}

function prunePending() {
  const now = Date.now();
  for (const [token, entry] of pending) {
    if (now - entry.createdAt > PENDING_TTL) pending.delete(token);
  }
}

function buildFormModal(type, token, step) {
  const questions = type.questions.slice(step * 5, step * 5 + 5);
  const modal = new ModalBuilder()
    .setCustomId(`ticket:form:${token}:${step}`)
    .setTitle(truncate(type.name, 45));
  for (const question of questions) {
    const max = question.style === 'paragraph' ? 4000 : 1024;
    const input = new TextInputBuilder()
      .setCustomId(`a_${question.id}`)
      .setLabel(truncate(question.label, 45))
      .setStyle(question.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(Boolean(question.required))
      .setMaxLength(max);
    if (question.placeholder) input.setPlaceholder(truncate(question.placeholder, 100));
    const min = Math.min(Math.max(0, Number(question.minLength) || 0), max);
    if (min > 0) input.setMinLength(min);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

export async function handleSelect(interaction) {
  if (interaction.customId !== 'ticket:select') return;
  const settings = getSettings(interaction.guildId);
  const typeId = interaction.values[0];
  const type = settings.tickets.types.find((item) => item.id === typeId);
  if (!type) {
    return interaction.reply({ content: 'That ticket type no longer exists.', flags: MessageFlags.Ephemeral });
  }
  prunePending();
  const token = crypto.randomBytes(6).toString('hex');
  pending.set(token, {
    guildId: interaction.guildId,
    channelId: interaction.channelId,
    userId: interaction.user.id,
    typeId,
    answers: {},
    createdAt: Date.now()
  });
  await interaction.showModal(buildFormModal(type, token, 0));
}

function canManageTicket(interaction, ticket, settings) {
  if (ticket.user_id === interaction.user.id) return true;
  if (interaction.memberPermissions?.has(Flags.ManageGuild) || interaction.memberPermissions?.has(Flags.ManageChannels)) {
    return true;
  }
  const type = settings.tickets.types.find((item) => item.id === ticket.type_id);
  const staffRoleId = type?.staffRoleId || settings.tickets.staffRoleId;
  return Boolean(staffRoleId && interaction.member?.roles?.cache?.has(staffRoleId));
}

export async function handleModal(interaction) {
  if (!interaction.customId.startsWith('ticket:form:')) return;
  const [, , token, stepRaw] = interaction.customId.split(':');
  const step = Number(stepRaw);
  const entry = pending.get(token);
  if (!entry || entry.userId !== interaction.user.id || entry.guildId !== interaction.guildId) {
    return interaction.reply({
      content: 'This form expired. Please choose a ticket type again.',
      flags: MessageFlags.Ephemeral
    });
  }
  const settings = getSettings(interaction.guildId);
  const type = settings.tickets.types.find((item) => item.id === entry.typeId);
  if (!type) {
    pending.delete(token);
    return interaction.reply({ content: 'That ticket type no longer exists.', flags: MessageFlags.Ephemeral });
  }

  for (const question of type.questions.slice(step * 5, step * 5 + 5)) {
    try {
      const value = interaction.fields.getTextInputValue(`a_${question.id}`).trim();
      entry.answers[question.id] = value;
    } catch {
      entry.answers[question.id] = '';
    }
  }

  const totalSteps = Math.ceil(type.questions.length / 5);
  if (step + 1 < totalSteps) {
    return interaction.showModal(buildFormModal(type, token, step + 1));
  }

  pending.delete(token);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const channel = await createTicketChannel(interaction, settings, type, entry.answers);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Go to ticket').setURL(channel.url)
    );
    await interaction.editReply({
      content: `${renderEmoji(interaction.guild, 'functs_ticket')} Ticket created: <#${channel.id}>\n-# Only you can see this.`,
      components: [row]
    });
  } catch (error) {
    console.error('[tickets] create failed:', error);
    await interaction.editReply({
      content: `Could not create the ticket: ${error.message}\nMake sure Polar Bot has **Manage Channels** and **Manage Roles**.`
    });
  }
}

async function resolveCategory(guild, settings, type) {
  const id = type.categoryId || settings.tickets.categoryId || settings.staff?.ticketCategoryId;
  if (id) {
    const channel = await guild.channels.fetch(id).catch(() => null);
    if (channel?.type === ChannelType.GuildCategory) return channel;
  }
  const existing = guild.channels.cache.find(
    (channel) =>
      channel.type === ChannelType.GuildCategory &&
      ['Polar Tickets', 'Functs Tickets', '🎫︱Tickets'].includes(channel.name)
  );
  if (existing) {
    if (existing.name === 'Functs Tickets') await existing.setName('Polar Tickets').catch(() => null);
    return existing;
  }
  return guild.channels
    .create({ name: 'Polar Tickets', type: ChannelType.GuildCategory, reason: 'Polar Bot tickets' })
    .catch(() => null);
}

async function createTicketChannel(interaction, settings, type, answers) {
  const guild = interaction.guild;
  const member = interaction.member;
  const staffRoleId = type.staffRoleId || settings.tickets.staffRoleId;
  const category = await resolveCategory(guild, settings, type);

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [Flags.ViewChannel]
    },
    {
      id: member.id,
      allow: [Flags.ViewChannel, Flags.SendMessages, Flags.ReadMessageHistory, Flags.AttachFiles, Flags.EmbedLinks, Flags.UseExternalEmojis]
    },
    {
      id: guild.members.me.id,
      allow: [
        Flags.ViewChannel,
        Flags.SendMessages,
        Flags.ReadMessageHistory,
        Flags.ManageChannels,
        Flags.ManageMessages,
        Flags.AttachFiles,
        Flags.EmbedLinks,
        Flags.UseExternalEmojis
      ]
    }
  ];
  if (staffRoleId) {
    overwrites.push({
      id: staffRoleId,
      allow: [
        Flags.ViewChannel,
        Flags.SendMessages,
        Flags.ReadMessageHistory,
        Flags.ManageMessages,
        Flags.AttachFiles,
        Flags.EmbedLinks,
        Flags.UseExternalEmojis
      ]
    });
  }

  const slug = `${type.name}-${member.user.username}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const name = `🟢︱open-ticket-${slug}`.slice(0, 100);

  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: category?.id,
    topic: `Opened by ${member.user.tag} • ${type.name}`,
    permissionOverwrites: overwrites,
    reason: `Ticket opened by ${member.user.tag}`
  });

  const ticketId = createTicket({
    guildId: guild.id,
    channelId: channel.id,
    userId: member.id,
    typeId: type.id,
    typeName: type.name
  });

  await channel.setName(ticketChannelName('open', ticketId), 'Ticket opened').catch(() => null);
  await channel.send(ticketIntroPayload(guild, settings, type, member, answers));
  return channel;
}

async function buildTranscript(channel) {
  let messages = [];
  let before;
  for (let page = 0; page < 10; page += 1) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch || batch.size === 0) break;
    messages.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  messages = messages.reverse();
  const lines = messages.map((message) => {
    const attachments = message.attachments.size
      ? ` [attachments: ${message.attachments.map((item) => item.url).join(' ')}]`
      : '';
    const embeds = message.embeds.length ? ` [embed: ${message.embeds.map((e) => e.title || e.description || '').join(' | ').slice(0, 200)}]` : '';
    const content = (message.content || '').replace(/\n/g, ' ');
    return `[${new Date(message.createdTimestamp).toISOString()}] ${message.author.tag}: ${content}${attachments}${embeds}`;
  });
  return `Polar Bot transcript • #${channel.name} • ${new Date().toISOString()}\n\n${lines.join('\n')}`.slice(0, 7_000_000);
}

async function archiveAndDelete(interaction, ticket) {
  const channel = interaction.channel;
  const settings = getSettings(interaction.guildId);
  try {
    const text = await buildTranscript(channel);
    const logId = settings.logChannelId;
    if (logId) {
      const logChannel = await interaction.guild.channels.fetch(logId).catch(() => null);
      if (logChannel?.isTextBased()) {
        const embed = new EmbedBuilder()
          .setColor(0xc4c8ce)
          .setTitle(`${renderEmoji(interaction.guild, 'functs_ticket')} Ticket closed`)
          .addFields(
            { name: 'Ticket', value: `#${channel.name}`, inline: true },
            { name: 'Opened by', value: `<@${ticket.user_id}>`, inline: true },
            { name: 'Type', value: truncate(ticket.type_name, 100), inline: true }
          )
          .setFooter({ text: `Polar Bot • Ticket #${ticket.id}` })
          .setTimestamp();
        await logChannel.send({
          embeds: [embed],
          files: [new AttachmentBuilder(Buffer.from(text, 'utf8'), { name: `ticket-${ticket.id}.txt` })]
        });
      }
    }
  } catch (error) {
    console.error('[tickets] transcript failed:', error.message);
  }
  closeTicket(channel.id);
  await channel.setName(ticketChannelName('closed', ticket.id), 'Ticket closed').catch(() => null);
  await new Promise((resolve) => setTimeout(resolve, 2500));
  await channel.delete('Ticket closed').catch(() => null);
}

export async function handleButton(interaction) {
  if (interaction.customId === 'ticket:claim') {
    const ticket = getTicketByChannel(interaction.channelId);
    if (!ticket) {
      return interaction.reply({ content: 'This channel is not a ticket.', flags: MessageFlags.Ephemeral });
    }
    const settings = getSettings(interaction.guildId);
    if (!canManageTicket(interaction, ticket, settings)) {
      return interaction.reply({ content: 'Only staff can claim tickets.', flags: MessageFlags.Ephemeral });
    }
    if (ticket.claimed_by === interaction.user.id) {
      return interaction.reply({ content: 'You already claimed this ticket.', flags: MessageFlags.Ephemeral });
    }
    claimTicket(ticket.channel_id, interaction.user.id);
    await awardTicketPoints(interaction.guild, interaction.member).catch(() => null);
    await interaction.channel
      .setName(ticketChannelName('claimed', ticket.id), `Claimed by ${interaction.user.tag}`)
      .catch(() => null);
    await interaction.channel.send({
      content: `${renderEmoji(interaction.guild, 'functs_check')} <@${interaction.user.id}> claimed this ticket.`
    });
    return interaction.reply({ content: 'Ticket claimed.', flags: MessageFlags.Ephemeral });
  }

  if (interaction.customId === 'ticket:close') {
    const ticket = getTicketByChannel(interaction.channelId);
    if (!ticket) {
      return interaction.reply({ content: 'This channel is not a ticket.', flags: MessageFlags.Ephemeral });
    }
    const settings = getSettings(interaction.guildId);
    if (!canManageTicket(interaction, ticket, settings)) {
      return interaction.reply({ content: 'Only the ticket owner or staff can close it.', flags: MessageFlags.Ephemeral });
    }
    const yes = new ButtonBuilder().setCustomId('ticket:close:yes').setLabel('Close ticket').setStyle(ButtonStyle.Danger);
    const no = new ButtonBuilder().setCustomId('ticket:close:no').setLabel('Cancel').setStyle(ButtonStyle.Secondary);
    return interaction.reply({
      content: 'Close this ticket? A transcript will be sent to the log channel, then the channel is deleted.',
      components: [new ActionRowBuilder().addComponents(yes, no)],
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.customId === 'ticket:close:no') {
    return interaction.update({ content: 'Ticket kept open.', components: [] });
  }

  if (interaction.customId === 'ticket:close:yes') {
    const ticket = getTicketByChannel(interaction.channelId);
    if (!ticket) {
      return interaction.reply({ content: 'This channel is not a ticket.', flags: MessageFlags.Ephemeral });
    }
    const settings = getSettings(interaction.guildId);
    if (!canManageTicket(interaction, ticket, settings)) {
      return interaction.reply({ content: 'Only the ticket owner or staff can close it.', flags: MessageFlags.Ephemeral });
    }
    await interaction.deferUpdate();
    await archiveAndDelete(interaction, ticket);
  }
}

export async function postTicketPanel(client, guild, settings, channelId) {
  const targetId = channelId || settings.tickets.panelChannelId;
  if (!targetId) throw new Error('Choose a ticket panel channel in the dashboard first.');
  const channel = await guild.channels.fetch(targetId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The ticket panel channel was not found.');
  return channel.send(ticketPanelPayload(guild, settings));
}

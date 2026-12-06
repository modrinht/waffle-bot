import {
  ActionRowBuilder,
  AttachmentBuilder,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import {
  addVouch,
  findActiveVouch,
  getSettings,
  listVouchesFor,
  removeVouchById,
  vouchCountFor
} from '../core/db.js';
import { renderEmoji } from '../core/assets.js';
import { renderTrustCard, trustLabel, trustScore } from '../core/cards.js';
import { vouchMessagePayload, vouchPanelPayload } from '../core/panels.js';
import { truncate } from '../core/templates.js';

export const prefixes = ['vouch:'];

const cooldowns = new Map();
const COOLDOWN_MS = 45_000;

export async function resolveTarget(guild, raw) {
  const value = String(raw || '').trim();
  if (!value) return null;
  const mention = value.match(/^<@!?(\d+)>$/);
  const id = mention ? mention[1] : /^\d{16,22}$/.test(value) ? value : '';
  if (id) {
    const member = await guild.members.fetch(id).catch(() => null);
    if (member) return member.user;
    return guild.client.users.fetch(id).catch(() => null);
  }
  const found = await guild.members.fetch({ query: value, limit: 10 }).catch(() => new Map());
  const members = [...found.values()];
  const lowered = value.toLowerCase();
  const exact = members.find(
    (member) =>
      member.user.username.toLowerCase() === lowered || member.displayName.toLowerCase() === lowered
  );
  return (exact || members[0])?.user || null;
}

export async function openVouchModal(interaction, kind = 'vouch', targetId = '') {
  const settings = getSettings(interaction.guildId);
  if (!settings.vouches.enabled) {
    return interaction.reply({ content: 'Vouches are disabled on this server.', flags: MessageFlags.Ephemeral });
  }
  const scam = kind === 'scam';
  const modal = new ModalBuilder()
    .setCustomId(`vouch:modal:${scam ? 'scam' : 'vouch'}${targetId ? `:${targetId}` : ''}`)
    .setTitle(scam ? 'Report a scam' : 'Leave a vouch');

  if (!targetId) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('target')
          .setLabel(scam ? 'Who scammed you?' : 'Who are you vouching for?')
          .setPlaceholder('Username, @mention or user ID')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(100)
          .setRequired(true)
      )
    );
  }
  if (settings.vouches.requireRating && !scam) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('rating')
          .setLabel('Rating (1 to 5)')
          .setPlaceholder('5')
          .setStyle(TextInputStyle.Short)
          .setMaxLength(1)
          .setRequired(true)
          .setMinLength(1)
      )
    );
  }
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('message')
        .setLabel(scam ? 'What happened?' : 'Your vouch')
        .setPlaceholder(scam ? 'Describe the scam and what was lost' : 'What did you buy or how was your experience?')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(3)
        .setMaxLength(1500)
        .setRequired(true)
    )
  );
  await interaction.showModal(modal);
}

export async function openVouchCommand(interaction, kind = 'vouch') {
  const target = interaction.options.getUser('user', true);
  if (target.bot) {
    return interaction.reply({ content: 'You cannot vouch for a bot.', flags: MessageFlags.Ephemeral });
  }
  if (target.id === interaction.user.id) {
    return interaction.reply({ content: 'You cannot vouch for yourself.', flags: MessageFlags.Ephemeral });
  }
  return openVouchModal(interaction, kind, target.id);
}

export async function handleModal(interaction) {
  const parts = interaction.customId.split(':');
  if (parts[1] !== 'modal') return;
  const kind = parts[2] === 'scam' ? 'scam' : 'vouch';
  const scam = kind === 'scam';
  const settings = getSettings(interaction.guildId);

  const targetId = parts[3] || '';
  const rawTarget = targetId ? '' : interaction.fields.getTextInputValue('target').trim();
  const target = targetId
    ? await interaction.guild.members
        .fetch(targetId)
        .then((member) => member.user)
        .catch(() => interaction.client.users.fetch(targetId).catch(() => null))
    : await resolveTarget(interaction.guild, rawTarget);
  if (!target) {
    return interaction.reply({
      content: 'I could not find that member. Use their exact username, a mention or their user ID.',
      flags: MessageFlags.Ephemeral
    });
  }
  if (target.bot) {
    return interaction.reply({ content: 'You cannot vouch for a bot.', flags: MessageFlags.Ephemeral });
  }
  if (target.id === interaction.user.id) {
    return interaction.reply({ content: 'You cannot vouch for yourself.', flags: MessageFlags.Ephemeral });
  }

  const message = interaction.fields.getTextInputValue('message').trim();
  if (message.length < 3) {
    return interaction.reply({ content: 'Your vouch is too short.', flags: MessageFlags.Ephemeral });
  }
  let rating = 0;
  if (settings.vouches.requireRating && !scam) {
    rating = Number(interaction.fields.getTextInputValue('rating').trim());
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return interaction.reply({ content: 'Rating must be a number from 1 to 5.', flags: MessageFlags.Ephemeral });
    }
  }

  const key = `${interaction.guildId}:${interaction.user.id}`;
  const last = cooldowns.get(key) || 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return interaction.reply({ content: 'Please wait a moment before leaving another vouch.', flags: MessageFlags.Ephemeral });
  }

  const channelId = settings.vouches.channelId || interaction.channelId;
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return interaction.reply({ content: 'The vouch channel is not configured. Set it in the dashboard.', flags: MessageFlags.Ephemeral });
  }

  const id = addVouch({
    guildId: interaction.guildId,
    userId: interaction.user.id,
    targetId: target.id,
    rating,
    message: truncate(message, 1500),
    kind
  });
  cooldowns.set(key, Date.now());

  const counts = {
    vouches: vouchCountFor(interaction.guildId, target.id, 'vouch'),
    scams: vouchCountFor(interaction.guildId, target.id, 'scam')
  };
  const vouch = {
    id,
    guild_id: interaction.guildId,
    user_id: interaction.user.id,
    target_id: target.id,
    rating,
    message,
    kind,
    created_at: Date.now()
  };
  const sent = await channel.send(vouchMessagePayload(interaction.guild, settings, vouch, target, counts));
  return interaction.reply({
    content: `${renderEmoji(interaction.guild, scam ? 'waffle_cross' : 'waffle_heart')} ${
      scam ? 'Scam vouch submitted' : 'Thanks for your vouch'
    }! ${sent.url}`,
    flags: MessageFlags.Ephemeral
  });
}

export async function handleButton(interaction) {
  if (interaction.customId === 'vouch:open') {
    return openVouchModal(interaction, 'vouch');
  }
  if (interaction.customId.startsWith('vouch:hist:')) {
    const targetId = interaction.customId.split(':')[2];
    const rows = listVouchesFor(interaction.guildId, targetId, 5);
    if (!rows.length) {
      return interaction.reply({ content: 'No vouches recorded for that member yet.', flags: MessageFlags.Ephemeral });
    }
    const target = await interaction.guild.members.fetch(targetId).then((m) => m.user).catch(() => null);
    const lines = rows
      .map(
        (row, index) =>
          `${row.kind === 'scam' ? '⚠️' : '✅'} **#${row.id}** by <@${row.user_id}> — <t:${Math.floor(
            row.created_at / 1000
          )}:R>\n> ${truncate(row.message.replace(/\n+/g, ' '), 120)}`
      )
      .join('\n\n');
    const embed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle(`Vouch history — ${target?.username || 'member'}`)
      .setDescription(truncate(lines, 4000))
      .setFooter({ text: `Showing the last ${rows.length}` });
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
}

export async function unvouch(interaction) {
  const target = interaction.options.getUser('user', true);
  const row = findActiveVouch(interaction.guildId, interaction.user.id, target.id);
  if (!row) {
    return interaction.reply({
      content: `You have no active vouch for ${target.username}.`,
      flags: MessageFlags.Ephemeral
    });
  }
  removeVouchById(row.id);
  return interaction.reply({
    content: `Removed your vouch for **${target.username}**. They now have **${vouchCountFor(
      interaction.guildId,
      target.id,
      'vouch'
    )}** vouches.`,
    flags: MessageFlags.Ephemeral
  });
}

export async function checkTrust(interaction) {
  const target = interaction.options.getUser('user') || interaction.user;
  const settings = getSettings(interaction.guildId);
  const vouches = vouchCountFor(interaction.guildId, target.id, 'vouch');
  const scams = vouchCountFor(interaction.guildId, target.id, 'scam');
  const card = await renderTrustCard({
    username: target.username,
    avatarUrl: target.displayAvatarURL({ extension: 'png', size: 256 }),
    vouches,
    scams,
    font: settings.welcome.font
  });
  await interaction.reply({
    files: [new AttachmentBuilder(card, { name: `trust-${target.username}.png` })],
    allowedMentions: { users: [] }
  });
}

export async function postVouchPanel(client, guild, settings) {
  const channelId = settings.vouches.panelChannelId || settings.vouches.channelId;
  if (!channelId) throw new Error('Choose a vouch channel in the dashboard first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The vouch channel was not found.');
  return channel.send(vouchPanelPayload(guild, settings));
}

export { trustScore, trustLabel };

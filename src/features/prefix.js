import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits
} from 'discord.js';
import {
  addVouch,
  createGiveaway,
  findActiveVouch,
  getGiveaway,
  getSettings,
  removeVouchById,
  saveSettings,
  setGiveawayMessage,
  vouchCountFor
} from '../core/db.js';
import { giveawayComponents, giveawayEmbed, vouchMessagePayload } from '../core/panels.js';
import { renderEmoji } from '../core/assets.js';
import { renderTrustCard } from '../core/cards.js';
import { durationToMs, hexToInt, isDuration, ORANGE } from '../core/settings.js';
import { truncate } from '../core/templates.js';
import { env } from '../core/env.js';
import { resolveTarget } from './vouches.js';
import { donutStatsEmbed, lookupPlayer } from './donutstats.js';
import { repostSticky } from './sticky.js';

export const COMMANDS = [
  { key: 'stick', names: ['stick', 'sticky', 'pin'], usage: 'stick <text>', help: 'Sets the sticky note in this channel.' },
  { key: 'vouch', names: ['vouch'], usage: 'vouch @user [1-5] [reason]', help: 'Leaves a vouch for a member.' },
  { key: 'scamvouch', names: ['scamvouch', 'scam'], usage: 'scamvouch @user [reason]', help: 'Reports a scam vouch.' },
  { key: 'unvouch', names: ['unvouch'], usage: 'unvouch @user', help: 'Removes your vouch for a member.' },
  { key: 'check', names: ['check'], usage: 'check [@user]', help: 'Shows a trust card with vouch counts.' },
  { key: 'giveaway', names: ['giveaway', 'gw'], usage: 'giveaway <title> | [prize] | [winners] | [4d]', help: 'Starts a giveaway with the Enter button.' },
  { key: 'stats', names: ['stats', 'donutstats'], usage: 'stats <ign>', help: 'Shows a DonutSMP player card.' },
  { key: 'prefix', names: ['prefix'], usage: 'prefix', help: 'Shows the current prefix.' },
  { key: 'waffle', names: ['waffle', 'dashboard'], usage: 'waffle', help: 'Links the dashboard and support server.' },
  { key: 'help', names: ['help', 'commands'], usage: 'help', help: 'Lists every prefix command.' }
];

const ALIASES = new Map();
for (const command of COMMANDS) {
  for (const name of command.names) ALIASES.set(name, command.key);
}

const cooldowns = new Map();
const COOLDOWN_MS = 45_000;

function notice(message, text, ms = 6000) {
  return message
    .reply({ content: text, allowedMentions: { parse: [] } })
    .then((sent) => {
      if (ms > 0) {
        const timer = setTimeout(() => sent.delete().catch(() => null), ms);
        timer.unref?.();
      }
      return sent;
    })
    .catch(() => null);
}

function isStaff(message, settings) {
  const member = message.member;
  if (!member) return false;
  if (member.permissions?.has(PermissionFlagsBits.ManageGuild)) return true;
  if (member.permissions?.has(PermissionFlagsBits.ManageChannels)) return true;
  const roleIds = [
    settings.staffRoleId,
    settings.tickets?.staffRoleId,
    ...(settings.staff?.roleIds || [])
  ].filter(Boolean);
  return roleIds.some((id) => member.roles?.cache?.has(id));
}

async function stickCommand(message, { text }, settings) {
  const prefix = settings.prefix.value;
  if (!isStaff(message, settings)) {
    return notice(message, `You need **Manage Channels** or a staff role to set the sticky note.`);
  }
  const body = text.trim();
  if (!body) return notice(message, `Usage: \`${prefix}stick Your rules or text\``);
  const stickies = (settings.stickies || []).filter((item) => item.channelId !== message.channelId);
  if (stickies.length >= 10) {
    return notice(message, 'This server already has 10 sticky notes. Remove one on the dashboard first.');
  }
  const content = truncate(body, 2000);
  stickies.push({ channelId: message.channelId, content });
  saveSettings(message.guild.id, { ...settings, stickies });
  const sent = await repostSticky(message.channel, message.guild.id, content, { cleanup: true });
  if (!sent) return notice(message, 'I could not post the sticky note here. Check my Send Messages permission.');
  await message.react('✅').catch(() => null);
}

async function vouchCommand(message, { args }, settings, kind = 'vouch') {
  const scam = kind === 'scam';
  const prefix = settings.prefix.value;
  if (!settings.vouches.enabled) return notice(message, 'Vouches are disabled on this server.');
  const usage = scam ? `${prefix}scamvouch @user [reason]` : `${prefix}vouch @user [1-5] [reason]`;
  const target = args.length ? await resolveTarget(message.guild, args[0]) : null;
  if (!target) return notice(message, `Usage: \`${usage}\``);
  if (target.bot) return notice(message, 'You cannot vouch for a bot.');
  if (target.id === message.author.id) return notice(message, 'You cannot vouch for yourself.');

  const key = `${message.guild.id}:${message.author.id}`;
  const last = cooldowns.get(key) || 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return notice(message, 'Please wait a moment before leaving another vouch.');
  }

  let rest = args.slice(1);
  let rating = 0;
  if (!scam && settings.vouches.requireRating) {
    rating = rest.length && /^[1-5]$/.test(rest[0]) ? Number(rest.shift()) : 5;
  }
  let reason = rest.join(' ').trim();
  if (reason.length < 3) reason = rating ? `Rated ${rating}/5` : 'No extra details provided.';

  const channelId = settings.vouches.channelId || message.channelId;
  const channel = await message.guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return notice(message, 'The vouch channel is not configured. Set it in the dashboard.');
  }

  const id = addVouch({
    guildId: message.guild.id,
    userId: message.author.id,
    targetId: target.id,
    rating,
    message: truncate(reason, 1500),
    kind
  });
  cooldowns.set(key, Date.now());

  const counts = {
    vouches: vouchCountFor(message.guild.id, target.id, 'vouch'),
    scams: vouchCountFor(message.guild.id, target.id, 'scam')
  };
  const vouch = {
    id,
    guild_id: message.guild.id,
    user_id: message.author.id,
    target_id: target.id,
    rating,
    message: reason,
    kind,
    created_at: Date.now()
  };
  const sent = await channel.send(vouchMessagePayload(message.guild, settings, vouch, target, counts)).catch(() => null);
  if (!sent) return notice(message, 'I could not post the vouch. Check my permissions in the vouch channel.');
  await message.react('✅').catch(() => null);
}

async function unvouchCommand(message, { args }, settings) {
  const prefix = settings.prefix.value;
  const target = args.length ? await resolveTarget(message.guild, args[0]) : null;
  if (!target) return notice(message, `Usage: \`${prefix}unvouch @user\``);
  const row = findActiveVouch(message.guild.id, message.author.id, target.id);
  if (!row) return notice(message, `You have no active vouch for ${target.username}.`);
  removeVouchById(row.id);
  return notice(
    message,
    `Removed your vouch for **${target.username}**. They now have **${vouchCountFor(
      message.guild.id,
      target.id,
      'vouch'
    )}** vouches.`,
    8000
  );
}

async function checkCommand(message, { args }, settings) {
  const target = args.length ? await resolveTarget(message.guild, args[0]) : message.author;
  if (!target) return notice(message, 'I could not find that member.');
  const card = await renderTrustCard({
    username: target.username,
    avatarUrl: target.displayAvatarURL({ extension: 'png', size: 256 }),
    vouches: vouchCountFor(message.guild.id, target.id, 'vouch'),
    scams: vouchCountFor(message.guild.id, target.id, 'scam'),
    font: settings.welcome.font
  });
  return message
    .reply({
      files: [new AttachmentBuilder(card, { name: `trust-${target.username}.png` })],
      allowedMentions: { users: [] }
    })
    .catch(() => null);
}

async function giveawayCommand(message, { text }, settings) {
  const prefix = settings.prefix.value;
  if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
    return notice(message, 'You need **Manage Server** to start a giveaway.');
  }
  const parts = text.split('|').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) {
    return notice(message, `Usage: \`${prefix}giveaway <title> | [prize] | [winners] | [4d]\``);
  }
  const title = truncate(parts[0], 80);
  const prize = truncate(parts[1] || parts[0], 200);
  const winners = parts[2] && /^\d{1,2}$/.test(parts[2]) ? Number(parts[2]) : 1;
  const rawDuration = (parts[3] || settings.giveaways.defaultDuration || '4d').toLowerCase();
  const duration = isDuration(rawDuration) ? rawDuration : settings.giveaways.defaultDuration || '4d';
  if (winners < 1 || winners > 20) return notice(message, 'Winners must be a number between 1 and 20.');
  const ms = durationToMs(duration);
  if (ms < 60_000 || ms > 30 * 86_400_000) {
    return notice(message, 'Duration must be between 1 minute and 30 days (like `30m`, `12h`, `4d`).');
  }

  const configured = settings.giveaways.channelId
    ? await message.guild.channels.fetch(settings.giveaways.channelId).catch(() => null)
    : null;
  const channel = configured?.isTextBased?.() ? configured : message.channel;
  if (!channel?.isTextBased?.()) return notice(message, 'Run this command inside a text channel.');

  const endsAt = Date.now() + ms;
  const id = createGiveaway({
    guildId: message.guild.id,
    channelId: channel.id,
    hostId: message.author.id,
    title,
    prize,
    winners,
    endsAt
  });
  const giveaway = getGiveaway(id);
  const ping = settings.giveaways.pingRoleId ? `<@&${settings.giveaways.pingRoleId}>` : undefined;
  const sent = await channel
    .send({
      content: ping,
      embeds: [
        giveawayEmbed(message.guild, settings, giveaway, {
          count: 0,
          hostName: message.member?.displayName || message.author.username
        })
      ],
      components: giveawayComponents(message.guild, giveaway),
      allowedMentions: { roles: settings.giveaways.pingRoleId ? [settings.giveaways.pingRoleId] : [] }
    })
    .catch(() => null);
  if (!sent) return notice(message, 'I could not post the giveaway. Check my Send Messages permission.');
  setGiveawayMessage(id, sent.id);
  return notice(message, `${renderEmoji(message.guild, 'waffle_gift')} Giveaway started: ${sent.url}`, 10_000);
}

async function statsCommand(message, { text, prefix }) {
  const name = text.trim();
  if (!name) return notice(message, `Usage: \`${prefix}stats <ign>\``);
  await message.channel.sendTyping().catch(() => null);
  try {
    const player = await lookupPlayer(name);
    return message.reply({ embeds: [donutStatsEmbed(player)] }).catch(() => null);
  } catch (error) {
    const textOut =
      error.message === 'not_found'
        ? `DonutStats has no record for **${name}**. Check the exact Minecraft username (Bedrock names start with a dot).`
        : `Could not reach DonutStats right now: ${error.message}`;
    return notice(message, textOut, 12_000);
  }
}

function prefixCommand(message, _ctx, settings) {
  return notice(
    message,
    `The prefix on this server is \`${settings.prefix.value}\`. You can change it in the dashboard → **Prefix commands**.`,
    12_000
  );
}

function waffleCommand(message, _ctx, settings) {
  const embed = new EmbedBuilder()
    .setColor(hexToInt(ORANGE))
    .setTitle(`${renderEmoji(message.guild, 'waffle_logo')} Waffle Bot`)
    .setDescription(
      `Tickets, giveaways, vouches, sticky notes, moderation and more.\n\nType \`${settings.prefix.value}help\` to see every prefix command.`
    );
  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open dashboard').setURL(env.publicUrl),
    new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Support server').setURL(env.supportServer)
  );
  return message.reply({ embeds: [embed], components: [buttons] }).catch(() => null);
}

function helpCommand(message, _ctx, settings) {
  const prefix = settings.prefix.value;
  const enabled = COMMANDS.filter((command) => settings.prefix.commands[command.key] !== false);
  const lines = enabled.map(
    (command) => `\`${prefix}${command.usage}\`\n${command.help}`
  );
  const embed = new EmbedBuilder()
    .setColor(hexToInt(ORANGE))
    .setTitle(`${renderEmoji(message.guild, 'waffle_logo')} Prefix commands`)
    .setDescription(lines.join('\n\n') || 'No prefix commands are turned on.')
    .setFooter({ text: `Prefix: ${prefix} • change it on the dashboard` });
  return message.reply({ embeds: [embed] }).catch(() => null);
}

const HANDLERS = {
  stick: stickCommand,
  vouch: (message, ctx, settings) => vouchCommand(message, ctx, settings, 'vouch'),
  scamvouch: (message, ctx, settings) => vouchCommand(message, ctx, settings, 'scam'),
  unvouch: unvouchCommand,
  check: checkCommand,
  giveaway: giveawayCommand,
  stats: statsCommand,
  prefix: prefixCommand,
  waffle: waffleCommand,
  help: helpCommand
};

export function parsePrefix(content, config) {
  if (!config?.enabled) return null;
  const prefix = config.value;
  if (!prefix || typeof content !== 'string' || !content.startsWith(prefix)) return null;
  const body = content.slice(prefix.length).trim();
  if (!body) return null;
  const [rawName, ...args] = body.split(/\s+/);
  const key = ALIASES.get(rawName.toLowerCase());
  if (!key) return null;
  if (config.commands?.[key] === false) return null;
  return { key, args, text: body.slice(rawName.length).trim(), prefix };
}

export async function handlePrefix(message) {
  if (!message.guild || message.author.bot || message.system || message.webhookId) return;
  const settings = getSettings(message.guild.id);
  if (!settings.prefix?.enabled) return;
  if (settings.honeypot?.enabled && message.channelId === settings.honeypot.channelId) return;

  const parsed = parsePrefix(message.content || '', settings.prefix);
  if (!parsed) return;

  const ctx = { args: parsed.args, text: parsed.text, prefix: parsed.prefix };
  try {
    await HANDLERS[parsed.key](message, ctx, settings);
  } catch (error) {
    console.error(`[prefix] ${parsed.key} failed:`, error.message);
    await notice(message, `That command failed: ${error.message}`, 8000);
  }
}

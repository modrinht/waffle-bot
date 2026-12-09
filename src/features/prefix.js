import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits
} from 'discord.js';
import {
  addPointEvent,
  addPoints,
  addVouch,
  addWarning,
  createGiveaway,
  findActiveVouch,
  getGiveaway,
  getLevelRow,
  getPointsRow,
  getSettings,
  removeVouchById,
  saveSettings,
  setGiveawayMessage,
  vouchCountFor
} from '../core/db.js';
import { giveawayComponents, giveawayEmbed, vouchMessagePayload } from '../core/panels.js';
import { renderEmoji } from '../core/assets.js';
import { renderTrustCard } from '../core/cards.js';
import {
  durationToMs,
  hexToInt,
  isDuration,
  MAX_GIVEAWAY_MS,
  MIN_GIVEAWAY_MS,
  ACCENT
} from '../core/settings.js';
import { truncate } from '../core/templates.js';
import { env } from '../core/env.js';
import { resolveTarget } from './vouches.js';
import { donutStatsEmbed, lookupPlayer } from './donutstats.js';
import { pickGiveawayChannel, resolvePresetWinner } from './giveaways.js';
import { repostSticky } from './sticky.js';
import { grantCommandXp, levelSummary } from './levels.js';
import { demoteMember, promoteMember, weekKey } from './points.js';
import { logStaffMovement } from './stafflog.js';
import { aiReady, runAssistant } from './ai.js';
import { jailMember, muteMember, releaseJail } from './jail.js';

export const COMMANDS = [
  { key: 'stick', names: ['stick', 'sticky', 'pin'], usage: 'stick <text>', help: 'Sets the sticky note in this channel.' },
  { key: 'vouch', names: ['vouch'], usage: 'vouch @user [1-5] [reason]', help: 'Leaves a vouch for a member.' },
  { key: 'scamvouch', names: ['scamvouch', 'scam'], usage: 'scamvouch @user [reason]', help: 'Reports a scam vouch.' },
  { key: 'unvouch', names: ['unvouch'], usage: 'unvouch @user', help: 'Removes your vouch for a member.' },
  { key: 'check', names: ['check'], usage: 'check [@user]', help: 'Shows a trust card with vouch counts.' },
  { key: 'giveaway', names: ['giveaway', 'gw'], usage: 'giveaway <title> | [prize] | [winners] | [4d] | [winner id]', help: 'Starts a giveaway with the Enter button. Time runs from `10s` to `1mo` (also `30m`, `12h`, `4d`). Add a user ID to pre-choose the winner.' },
  { key: 'stats', names: ['stats', 'donutstats'], usage: 'stats <ign>', help: 'Shows a DonutSMP player card.' },
  { key: 'prefix', names: ['prefix'], usage: 'prefix', help: 'Shows the current prefix.' },
  { key: 'functs', names: ['functs', 'dashboard'], usage: 'functs', help: 'Links the dashboard and support server.' },
  { key: 'help', names: ['help', 'commands'], usage: 'help', help: 'Lists every prefix command.' },
  { key: 'mute', names: ['mute', 'timeout'], usage: 'mute @user [10m] <reason>', help: 'Times a member out and gives them the Muted role. Accepts `67s`, `10m`, `2h`, `1d`.' },
  { key: 'jail', names: ['jail'], usage: 'jail <time> @user <reason>', help: 'Jails a member: strips their roles and gives them only the jail channel. Time comes first, like `2h`.' },
  { key: 'unjail', names: ['unjail', 'release'], usage: 'unjail @user', help: 'Releases a jailed member and restores their old roles.' },
  { key: 'strike', names: ['strike'], usage: 'strike @user <reason>', help: 'Adds a strike (warning) with a required reason.' },
  { key: 'ban', names: ['ban'], usage: 'ban <user|id> [reason]', help: 'Bans a member or user ID.' },
  { key: 'unban', names: ['unban'], usage: 'unban <id> [reason]', help: 'Removes a ban by user ID.' },
  { key: 'role', names: ['role', 'roles'], usage: 'role add|remove @user <role name>', help: 'Adds or removes the closest matching role.' },
  { key: 'purge', names: ['purge', 'clear'], usage: 'purge <1-100>', help: 'Deletes the newest messages in this channel.' },
  { key: 'points', names: ['points', 'pts'], usage: 'points [@user] · points add|remove @user <n>', help: 'Shows staff points, or changes them.' },
  { key: 'demo', names: ['demo', 'demote'], usage: 'demo @user [reason]', help: 'Demotes a staff or builder member one rank.' },
  { key: 'promo', names: ['promo', 'promote'], usage: 'promo @user [reason]', help: 'Promotes a staff or builder member one rank.' },
  { key: 'ai', names: ['ai', 'assistant'], usage: 'ai <message>', help: 'Asks the staff assistant to do something.' }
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

const TIMEOUT_DURATION = /^(\d{1,4})\s*(s|m|h|d)$/i;
const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

export function parseTimeout(value) {
  const match = String(value || '').match(TIMEOUT_DURATION);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!amount) return null;
  return amount * UNIT_MS[match[2].toLowerCase()];
}

export function timeoutLabel(ms) {
  if (ms >= 86_400_000) return `${Math.round(ms / 86_400_000)}d`;
  if (ms >= 3_600_000) return `${Math.round(ms / 3_600_000)}h`;
  if (ms >= 60_000) return `${Math.round(ms / 60_000)}m`;
  return `${Math.round(ms / 1000)}s`;
}

async function resolveMember(guild, raw) {
  const user = raw ? await resolveTarget(guild, raw) : null;
  if (!user) return { user: null, member: null };
  const member = await guild.members.fetch(user.id).catch(() => null);
  return { user, member };
}

function findRole(guild, query) {
  const clean = String(query || '').trim().toLowerCase();
  if (!clean) return null;
  const byId = guild.roles.cache.get(clean.replace(/[<@&>]/g, ''));
  if (byId) return byId;
  const roles = [...guild.roles.cache.values()].filter((role) => role.id !== guild.id && !role.managed);
  return (
    roles.find((role) => role.name.toLowerCase() === clean) ||
    roles.find((role) => role.name.toLowerCase().includes(clean)) ||
    null
  );
}

function roleProblem(message, role) {
  const me = message.guild.members.me;
  if (!me?.permissions?.has(PermissionFlagsBits.ManageRoles)) return 'I need the **Manage Roles** permission.';
  if (role.managed) return 'That role belongs to an integration.';
  if (role.position >= me.roles.highest.position) return 'That role is above my highest role, so I cannot change it.';
  const authorHighest = message.member?.roles?.highest?.position ?? 0;
  const admin = message.member?.permissions?.has(PermissionFlagsBits.Administrator);
  if (!admin && role.position >= authorHighest) return 'That role is above your highest role.';
  return '';
}

export function actionSummary(actions = []) {
  const done = actions.filter((action) => !action.result?.error).map((action) => action.tool);
  const failed = actions.filter((action) => action.result?.error).map((action) => `${action.tool} (${action.result.error})`);
  if (!done.length && !failed.length) return '';
  return `\n-# Actions: ${done.join(', ') || 'none'}${failed.length ? ` · failed: ${failed.join(', ')}` : ''}`;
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
    return notice(
      message,
      `Usage: \`${prefix}giveaway <title> | [prize] | [winners] | [4d] | [winner user id]\``
    );
  }
  const title = truncate(parts[0], 80);
  const prize = truncate(parts[1] || parts[0], 200);
  const winners = parts[2] && /^\d{1,2}$/.test(parts[2]) ? Number(parts[2]) : 1;
  const rawDuration = (parts[3] || settings.giveaways.defaultDuration || '4d').toLowerCase();
  const duration = isDuration(rawDuration) ? rawDuration : settings.giveaways.defaultDuration || '4d';
  if (winners < 1 || winners > 20) return notice(message, 'Winners must be a number between 1 and 20.');
  const ms = durationToMs(duration);
  if (ms < MIN_GIVEAWAY_MS || ms > MAX_GIVEAWAY_MS) {
    return notice(message, 'Duration must be between 10 seconds and 1 month (like `10s`, `30m`, `4d`, `1mo`).');
  }
  const presetWinner = await resolvePresetWinner(message.guild, parts[4]);
  if (presetWinner.error) return notice(message, presetWinner.error, 12_000);

  const channel = await pickGiveawayChannel(message.guild, settings, { current: message.channel });
  if (!channel?.isTextBased?.()) return notice(message, 'Run this command inside a text channel.');

  const endsAt = Date.now() + ms;
  const id = createGiveaway({
    guildId: message.guild.id,
    channelId: channel.id,
    hostId: message.author.id,
    title,
    prize,
    winners,
    endsAt,
    forcedWinner: presetWinner.userId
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
  return notice(message, `${renderEmoji(message.guild, 'functs_gift')} Giveaway started: ${sent.url}`, 10_000);
}

async function statsCommand(message, { text, prefix }, settings) {
  const name = text.trim();
  if (!name) return notice(message, `Usage: \`${prefix}stats <ign>\``);
  // The DonutStats channel keeps a single panel: clean up the lookup card so it does not pile up.
  const soloChannel = settings?.donutstats?.channelId === message.channelId;
  if (soloChannel) await message.delete().catch(() => null);
  await message.channel.sendTyping().catch(() => null);
  try {
    const player = await lookupPlayer(name);
    const sent = await message.reply({ embeds: [donutStatsEmbed(player)] }).catch(() => null);
    if (sent && soloChannel) {
      const timer = setTimeout(() => sent.delete().catch(() => null), 60_000);
      timer.unref?.();
    }
    return sent;
  } catch (error) {
    const textOut =
      error.message === 'not_found'
        ? `DonutStats has no record for **${name}**. Check the exact Minecraft username (Bedrock names start with a dot).`
        : `Could not reach DonutStats right now: ${error.message}`;
    return notice(message, textOut, 12_000);
  }
}

async function muteCommand(message, { args, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to mute members.');
  const { user, member } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}mute @user [10m] <reason>\``);
  if (!member) return notice(message, `**${user.username}** is not in this server. Use a timeout on a member who is here.`);
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) {
    return notice(message, 'You cannot mute an administrator.');
  }
  let rest = args.slice(1);
  let durationMs = 10 * 60_000;
  const parsed = parseTimeout(rest[0]);
  if (parsed) {
    durationMs = parsed;
    rest = rest.slice(1);
  }
  durationMs = Math.min(durationMs, 28 * 86_400_000);
  const reason = rest.join(' ').trim();
  if (reason.length < 2) {
    return notice(message, `A reason is required: \`${prefix}mute @user ${timeoutLabel(durationMs)} reason\``);
  }
  try {
    await member.timeout(durationMs, `${message.author.tag}: ${truncate(reason, 400)}`);
  } catch (error) {
    return notice(message, `I could not mute **${user.username}**: ${error.message}`);
  }
  let roleNote = '';
  try {
    await muteMember({ guild: message.guild, member, durationMs, reason, moderator: message.member });
    roleNote = ' Muted role applied.';
  } catch (error) {
    roleNote = ` The timeout worked, but the Muted role did not: ${error.message}`;
  }
  await notice(
    message,
    `🔇 **${user.username}** is muted for **${timeoutLabel(durationMs)}**.\nReason: ${reason}${roleNote}`,
    9000
  );
}

async function jailCommand(message, { args, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to jail members.');
  const durationMs = parseTimeout(args[0]);
  if (!durationMs) {
    return notice(
      message,
      `Usage: \`${prefix}jail <time> @user <reason>\` — time comes first.\nExample: \`${prefix}jail 2h @user spamming tickets\``
    );
  }
  if (durationMs < 60_000) return notice(message, 'Jail time must be at least 1 minute.');
  if (durationMs > 90 * 86_400_000) return notice(message, 'Jail time cannot be longer than 90 days.');
  const { user, member } = await resolveMember(message.guild, args[1]);
  if (!user) return notice(message, `Usage: \`${prefix}jail ${args[0]} @user <reason>\``);
  if (!member) return notice(message, `**${user.username}** is not in this server.`);
  if (user.id === message.author.id) return notice(message, 'You cannot jail yourself.');
  const reason = args.slice(2).join(' ').trim();
  if (reason.length < 2) {
    return notice(message, `A reason is required: \`${prefix}jail ${args[0]} @user reason\``);
  }
  try {
    const result = await jailMember({
      guild: message.guild,
      member,
      durationMs,
      reason,
      moderator: message.member
    });
    await notice(
      message,
      `🔒 **${user.username}** is jailed in <#${result.channel.id}> for **${timeoutLabel(durationMs)}**.\nReason: ${reason}\n-# Release early with \`${prefix}unjail @user\`.`,
      10_000
    );
  } catch (error) {
    return notice(message, `I could not jail **${user.username}**: ${error.message}`);
  }
}

async function unjailCommand(message, { args, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to release jailed members.');
  const { user } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}unjail @user\``);
  const result = await releaseJail(message.guild, user.id, { moderator: message.member });
  if (!result.ok) return notice(message, `I could not release **${user.username}**: ${result.error}`);
  const note = result.lostRoles
    ? ' No saved roles were found, so only the Jail role was removed.'
    : ` Restored **${result.restored}** role${result.restored === 1 ? '' : 's'}.`;
  return notice(message, `🔓 **${user.username}** was released from jail.${note}`, 10_000);
}

async function strikeCommand(message, { args, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to add strikes.');
  const { user } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}strike @user <reason>\``);
  const reason = args.slice(1).join(' ').trim();
  if (reason.length < 2) return notice(message, `A reason is required: \`${prefix}strike @user reason\``);
  const { count } = addWarning({
    guildId: message.guild.id,
    userId: user.id,
    moderatorId: message.author.id,
    source: 'strike',
    reason
  });
  await logStaffMovement(message.guild, {
    title: `⚠️ Strike #${count}`,
    description: `<@${user.id}> received a strike from <@${message.author.id}>.`,
    color: 0xed4245,
    fields: [
      { name: 'Member', value: `${user.username} (\`${user.id}\`)`, inline: true },
      { name: 'Total strikes', value: String(count), inline: true },
      { name: 'Reason', value: reason.slice(0, 1024) }
    ]
  });
  await notice(
    message,
    `⚠️ Strike **#${count}** added to **${user.username}**.\nReason: ${reason}`,
    9000
  );
}

async function banCommand(message, { args, prefix }) {
  if (!message.member?.permissions?.has(PermissionFlagsBits.BanMembers)) {
    return notice(message, 'You need the **Ban Members** permission.');
  }
  const { user } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}ban <user|id> [reason]\``);
  if (user.id === message.author.id) return notice(message, 'You cannot ban yourself.');
  const reason = args.slice(1).join(' ').trim() || 'No reason provided';
  try {
    await message.guild.bans.create(user.id, { reason: `${message.author.tag}: ${truncate(reason, 400)}` });
  } catch (error) {
    return notice(message, `I could not ban **${user.username}**: ${error.message}`);
  }
  await notice(message, `🔨 **${user.username}** was banned.\nReason: ${reason}`, 9000);
}

async function unbanCommand(message, { args, prefix }) {
  if (!message.member?.permissions?.has(PermissionFlagsBits.BanMembers)) {
    return notice(message, 'You need the **Ban Members** permission.');
  }
  const id = String(args[0] || '').replace(/[<@!>]/g, '');
  if (!/^\d{16,22}$/.test(id)) return notice(message, `Usage: \`${prefix}unban <user id> [reason]\``);
  const banned = await message.guild.bans.fetch(id).catch(() => null);
  if (!banned) return notice(message, `**${id}** is not banned in this server.`);
  const reason = args.slice(1).join(' ').trim() || 'No reason provided';
  try {
    await message.guild.bans.remove(id, `${message.author.tag}: ${truncate(reason, 400)}`);
  } catch (error) {
    return notice(message, `I could not unban **${id}**: ${error.message}`);
  }
  await notice(message, `✅ **${banned.user.username}** was unbanned.\nReason: ${reason}`, 9000);
}

async function roleCommand(message, { args, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to change roles.');
  const mode = String(args[0] || '').toLowerCase();
  if (mode !== 'add' && mode !== 'remove') {
    return notice(message, `Usage: \`${prefix}role add|remove @user <role name>\``);
  }
  const { user, member } = await resolveMember(message.guild, args[1]);
  if (!user) return notice(message, `Usage: \`${prefix}role ${mode} @user <role name>\``);
  if (!member) return notice(message, `**${user.username}** is not in this server.`);
  const query = args.slice(2).join(' ').trim();
  if (!query) return notice(message, `Tell me which role: \`${prefix}role ${mode} @user <role name>\``);
  const role = findRole(message.guild, query);
  if (!role) return notice(message, `No role looks like **${query}**.`);
  const problem = roleProblem(message, role);
  if (problem) return notice(message, problem);
  if (mode === 'add' && member.roles.cache.has(role.id)) {
    return notice(message, `**${user.username}** already has **${role.name}**.`);
  }
  if (mode === 'remove' && !member.roles.cache.has(role.id)) {
    return notice(message, `**${user.username}** does not have **${role.name}**.`);
  }
  try {
    if (mode === 'add') await member.roles.add(role, `${message.author.tag}: role add`);
    else await member.roles.remove(role, `${message.author.tag}: role remove`);
  } catch (error) {
    return notice(message, `I could not ${mode} **${role.name}**: ${error.message}`);
  }
  await notice(message, `${mode === 'add' ? '✅' : '➖'} **${role.name}** ${mode === 'add' ? 'added to' : 'removed from'} **${user.username}**.`, 9000);
}

async function purgeCommand(message, { args, prefix }) {
  if (!message.member?.permissions?.has(PermissionFlagsBits.ManageMessages)) {
    return notice(message, 'You need the **Manage Messages** permission.');
  }
  const count = Number(String(args[0] || '').replace(/[^0-9]/g, ''));
  if (!count || count < 1 || count > 100) return notice(message, `Usage: \`${prefix}purge <1-100>\``);
  await message.delete().catch(() => null);
  const deleted = await message.channel.bulkDelete(count, true).catch(() => null);
  if (!deleted) return notice(message, 'I could not delete those messages. Messages older than 14 days cannot be bulk deleted.');
  return notice(message, `🧹 Deleted **${deleted.size}** message${deleted.size === 1 ? '' : 's'}.`, 6000);
}

async function pointsCommand(message, { args, prefix }, settings) {
  const sub = String(args[0] || '').toLowerCase();
  if (sub === 'add' || sub === 'remove') {
    if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
      return notice(message, 'You need **Manage Server** to change staff points.');
    }
    const { user } = await resolveMember(message.guild, args[1]);
    const amount = Number(args[2]);
    if (!user || !Number.isFinite(amount) || amount <= 0) {
      return notice(message, `Usage: \`${prefix}points ${sub} @user <number>\``);
    }
    const current = getPointsRow(message.guild.id, user.id);
    const currentPoints = Number(current?.points || 0);
    if (sub === 'remove' && currentPoints <= 0) {
      return notice(message, `**${user.username}** already has 0 points.`);
    }
    const delta = sub === 'add' ? amount : -Math.min(amount, currentPoints);
    const row = addPoints({ guildId: message.guild.id, userId: user.id, points: delta, weekPoints: delta, weekKey: weekKey() });
    addPointEvent({
      guildId: message.guild.id,
      userId: user.id,
      kind: 'manual',
      amount: delta,
      note: `${message.author.tag}: points ${sub}`
    });
    const total = Number(row?.points || 0).toFixed(2);
    const week = Number(row?.week_points || 0).toFixed(2);
    return notice(message, `✅ **${user.username}** now has **${total} points** this season (week: ${week}).`, 9000);
  }

  const { user } = args.length ? await resolveMember(message.guild, args[0]) : { user: message.author };
  if (!user) return notice(message, 'I could not find that member.');
  const level = levelSummary(getLevelRow(message.guild.id, user.id));
  const row = getPointsRow(message.guild.id, user.id);
  const embed = new EmbedBuilder()
    .setColor(hexToInt(ACCENT))
    .setTitle(`📊 ${user.displayName || user.username}`)
    .setThumbnail(user.displayAvatarURL({ extension: 'png', size: 128 }))
    .addFields(
      { name: 'Level', value: `**${level.level}** · ${level.tier}`, inline: true },
      { name: 'XP', value: `${level.xp} / ${level.nextAt} (${level.remaining} to go)`, inline: true },
      { name: 'Messages', value: String(level.messages), inline: true },
      { name: 'Voice time', value: `${Math.round(level.voiceSeconds / 60)} min`, inline: true },
      { name: 'Staff points', value: `**${Number(row?.points || 0).toFixed(2)}**`, inline: true },
      { name: 'This week', value: `${Number(row?.week_points || 0).toFixed(2)}`, inline: true },
      { name: 'Builder points', value: `${Number(row?.builder_points || 0).toFixed(2)}`, inline: true },
      { name: 'Tickets claimed', value: String(Number(row?.tickets || 0)), inline: true },
      { name: 'Giveaways hosted', value: String(Number(row?.giveaways || 0)), inline: true }
    )
    .setTimestamp();
  return message.reply({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => null);
}

async function demoCommand(message, { args, prefix }) {
  if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
    return notice(message, 'You need **Manage Server** to demote members.');
  }
  const { user, member } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}demo @user [reason]\``);
  if (!member) return notice(message, `**${user.username}** is not in this server.`);
  const reason = args.slice(1).join(' ').trim() || 'No reason provided';
  const result = await demoteMember(member, message.guild);
  if (!result.ok) return notice(message, result.reason);
  await logStaffMovement(message.guild, {
    title: '🔻 Staff demotion',
    description: `<@${user.id}> was demoted by <@${message.author.id}>.`,
    color: 0xed4245,
    fields: [
      { name: 'Rank', value: `${result.from} → ${result.to}`, inline: true },
      { name: 'Reason', value: reason.slice(0, 1024) }
    ]
  });
  return notice(message, `🔻 **${user.username}** demoted: **${result.from}** → **${result.to}**.\nReason: ${reason}`, 9000);
}

async function promoCommand(message, { args, prefix }) {
  if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
    return notice(message, 'You need **Manage Server** to promote members.');
  }
  const { user, member } = await resolveMember(message.guild, args[0]);
  if (!user) return notice(message, `Usage: \`${prefix}promo @user [reason]\``);
  if (!member) return notice(message, `**${user.username}** is not in this server.`);
  const reason = args.slice(1).join(' ').trim() || 'No reason provided';
  const result = await promoteMember(member, message.guild);
  if (!result.ok) return notice(message, result.reason);
  await logStaffMovement(message.guild, {
    title: '🔼 Staff promotion',
    description: `<@${user.id}> was promoted by <@${message.author.id}>.`,
    color: 0x57f287,
    fields: [
      { name: 'Rank', value: `${result.from} → ${result.to}`, inline: true },
      { name: 'Reason', value: reason.slice(0, 1024) }
    ]
  });
  return notice(message, `🔼 **${user.username}** promoted: **${result.from}** → **${result.to}**.\nReason: ${reason}`, 9000);
}

async function aiCommand(message, { text, prefix }, settings) {
  if (!isStaff(message, settings)) return notice(message, 'You need a staff role to use the assistant.');
  if (!aiReady()) {
    return notice(message, `The assistant needs an AI key first. Add \`AI_API_KEY\` to the bot environment, then restart.`);
  }
  const prompt = text.trim();
  if (!prompt) return notice(message, `Usage: \`${prefix}ai create a channel called vip-lounge\``);
  await message.channel.sendTyping().catch(() => null);
  try {
    const { reply, actions } = await runAssistant({
      guild: message.guild,
      actor: message.member || message.author,
      prompt,
      historyKey: `${message.guild.id}:${message.channelId}`,
      context: { channelId: message.channelId }
    });
    return message
      .reply({ content: `${truncate(reply, 1700)}${actionSummary(actions)}`, allowedMentions: { parse: [] } })
      .catch(() => null);
  } catch (error) {
    return notice(message, `The assistant failed: ${error.message}`, 12_000);
  }
}

function prefixCommand(message, _ctx, settings) {
  return notice(
    message,
    `The prefix on this server is \`${settings.prefix.value}\`. You can change it in the dashboard → **Prefix commands**.`,
    12_000
  );
}

function functsCommand(message, _ctx, settings) {
  const embed = new EmbedBuilder()
    .setColor(hexToInt(ACCENT))
    .setTitle(`${renderEmoji(message.guild, 'functs_logo')} Functs Bot`)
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
    .setColor(hexToInt(ACCENT))
    .setTitle(`${renderEmoji(message.guild, 'functs_logo')} Prefix commands`)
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
  functs: functsCommand,
  help: helpCommand,
  mute: muteCommand,
  jail: jailCommand,
  unjail: unjailCommand,
  strike: strikeCommand,
  ban: banCommand,
  unban: unbanCommand,
  role: roleCommand,
  purge: purgeCommand,
  points: pointsCommand,
  demo: demoCommand,
  promo: promoCommand,
  ai: aiCommand
};

const XP_EXEMPT = new Set(['help', 'prefix', 'functs']);
const commandXpAt = new Map();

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
    if (!XP_EXEMPT.has(parsed.key)) {
      const key = `${message.guild.id}:${message.author.id}`;
      if (Date.now() - (commandXpAt.get(key) || 0) > 30_000) {
        commandXpAt.set(key, Date.now());
        await grantCommandXp(message, settings).catch(() => null);
      }
    }
  } catch (error) {
    console.error(`[prefix] ${parsed.key} failed:`, error.message);
    await notice(message, `That command failed: ${error.message}`, 8000);
  }
}

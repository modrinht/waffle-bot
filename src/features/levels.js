import { ChannelType } from 'discord.js';
import { addLevelXp, getLevelRow, getSettings } from '../core/db.js';
import { hexToInt } from '../core/settings.js';

export const LEVEL_TIERS = [
  { level: 1, name: '🌱 Level 1 | Rookie', label: '🌱 Rookie', color: '#57F287' },
  { level: 5, name: '🍯 Level 5 | Beginner', label: '🍯 Beginner', color: '#1ABC9C' },
  { level: 10, name: '🍦 Level 10 | Grinder', label: '🍦 Grinder', color: '#E67E22' },
  { level: 15, name: '⚔️ Level 15 | Warrior', label: '⚔️ Warrior', color: '#ED4245' },
  { level: 20, name: '🔥 Level 20 | Rising Star', label: '🔥 Rising Star', color: '#E67E22' },
  { level: 25, name: '💰 Level 25 | Money Maker', label: '💰 Money Maker', color: '#992D22' },
  { level: 30, name: '💎 Level 30 | Elite', label: '💎 Elite', color: '#EB459E' },
  { level: 35, name: '⚡ Level 35 | Veteran', label: '⚡ Veteran', color: '#9B59B6' },
  { level: 40, name: '🌞 Level 40 | Legend', label: '🌞 Legend', color: '#57F287' },
  { level: 50, name: '🏆 Level 50 | Champion', label: '🏆 Champion', color: '#EB459E' },
  { level: 100, name: '🪃 Level 100 | Immortal', label: '🪃 Immortal', color: '#F5A623' },
  { level: 125, name: '🪽 Level 125 | Divine', label: '🪽 Divine', color: '#FEE75C' }
];

export function xpForLevel(level) {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return 25 * (n - 1) * (n + 2);
}

export function levelForXp(xp) {
  let level = 1;
  while (level < 500 && xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export function tierForLevel(level) {
  let tier = LEVEL_TIERS[0];
  for (const item of LEVEL_TIERS) {
    if (level >= item.level) tier = item;
  }
  return tier;
}

const roleCaches = new Map();
const voiceSince = new Map();

async function ensureLevelRoles(guild) {
  const cached = roleCaches.get(guild.id);
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.roles;
  const roles = new Map();
  for (const tier of LEVEL_TIERS) {
    let role = guild.roles.cache.find((item) => item.name === tier.name && !item.managed);
    if (!role) {
      role = await guild.roles
        .create({
          name: tier.name,
          colors: { primaryColor: hexToInt(tier.color) },
          permissions: [],
          reason: 'Waffle Bot level role'
        })
        .catch(() => null);
    }
    if (role) roles.set(tier.level, role);
  }
  if (roles.size) roleCaches.set(guild.id, { at: Date.now(), roles });
  return roles;
}

function pickXp(min, max) {
  const low = Math.max(1, Number(min) || 15);
  const high = Math.max(low, Number(max) || low);
  return low + Math.floor(Math.random() * (high - low + 1));
}

function announceChannel(guild, settings) {
  const id = settings.levels?.announceChannelId;
  if (id) {
    const channel = guild.channels.cache.get(id);
    if (channel?.isTextBased?.()) return channel;
  }
  const named = [...guild.channels.cache.values()].find(
    (channel) => channel.type === ChannelType.GuildText && channel.name.toLowerCase().includes('level')
  );
  return named || guild.systemChannel || null;
}

export function rankUpMessage(memberId, level, fromLevel, tier) {
  const moved = fromLevel && level - fromLevel > 1 ? `**Levels ${fromLevel} → ${level}**` : `**Level ${level}**`;
  return `<@${memberId}> reached ${moved}! ${tier.label}`;
}

export async function applyLevelUp(guild, member, level, settings, fromLevel = level - 1) {
  const roles = await ensureLevelRoles(guild);
  const tier = tierForLevel(level);
  const next = roles.get(tier.level);
  if (next) {
    const stale = [...roles.values()].filter((role) => role.id !== next.id);
    const owned = stale.filter((role) => member.roles?.cache?.has(role.id));
    if (owned.length) await member.roles.remove(owned, 'Waffle Bot level up').catch(() => null);
    if (!member.roles?.cache?.has(next.id)) await member.roles.add(next, 'Waffle Bot level up').catch(() => null);
  }
  if (settings.levels?.announce !== false) {
    const channel = announceChannel(guild, settings);
    if (channel) {
      await channel
        .send({ content: rankUpMessage(member.id, level, fromLevel, tier), allowedMentions: { users: [member.id] } })
        .catch(() => null);
    }
  }
}

async function grantXp(guild, member, { xp = 0, messages = 0, voiceSeconds = 0 }, settings) {
  const before = getLevelRow(guild.id, member.id);
  const oldLevel = levelForXp(Number(before?.xp || 0));
  const row = addLevelXp({ guildId: guild.id, userId: member.id, xp, messages, voiceSeconds });
  const newLevel = levelForXp(Number(row?.xp || 0));
  if (newLevel > oldLevel) await applyLevelUp(guild, member, newLevel, settings, oldLevel);
  return row;
}

function isExcludedChannel(message, settings) {
  const id = message.channelId;
  if (!id) return true;
  if (settings.honeypot?.channelId === id) return true;
  if (settings.donutstats?.channelId === id) return true;
  if (settings.logging?.channelId === id) return true;
  if (settings.logChannelId === id) return true;
  return false;
}

export async function handleMessage(message) {
  const guild = message?.guild;
  if (!guild || message.author?.bot || message.system || message.webhookId) return;
  const settings = getSettings(guild.id);
  if (!settings.levels?.enabled) return;
  if (isExcludedChannel(message, settings)) return;
  let member = message.member;
  if (!member) member = await guild.members.fetch(message.author.id).catch(() => null);
  if (!member) return;
  await grantXp(guild, member, { xp: pickXp(settings.levels.xpMessageMin, settings.levels.xpMessageMax), messages: 1 }, settings);
}

export async function grantCommandXp(message, settings) {
  const guild = message.guild;
  const member = message.member;
  if (!guild || !member || !settings.levels?.enabled || !settings.levels.xpCommand) return;
  await grantXp(guild, member, { xp: settings.levels.xpCommand }, settings).catch(() => null);
}

export function handleVoiceState(oldState, newState) {
  const member = newState?.member;
  if (!member || member.user?.bot) return;
  const guildId = newState.guild?.id;
  if (!guildId) return;
  const key = `${guildId}:${member.id}`;
  const moving = !oldState.channelId && newState.channelId;
  if (moving) {
    voiceSince.set(key, Date.now());
    return;
  }
  const leaving = oldState.channelId && !newState.channelId;
  if (!leaving) return;
  const since = voiceSince.get(key);
  voiceSince.delete(key);
  if (!since) return;
  const minutes = Math.floor((Date.now() - since) / 60_000);
  if (minutes < 1) return;
  const guild = newState.guild;
  const settings = getSettings(guildId);
  if (!settings.levels?.enabled || !settings.levels.xpVoiceMinute) return;
  grantXp(guild, member, { xp: minutes * settings.levels.xpVoiceMinute, voiceSeconds: minutes * 60 }, settings).catch(
    () => null
  );
}

export function levelSummary(row) {
  const xp = Number(row?.xp || 0);
  const level = levelForXp(xp);
  const tier = tierForLevel(level);
  const nextLevel = level + 1;
  const nextAt = xpForLevel(nextLevel);
  return {
    xp,
    level,
    tier: tier.name,
    tierLabel: tier.label,
    tierLevel: tier.level,
    messages: Number(row?.messages || 0),
    voiceSeconds: Number(row?.voice_seconds || 0),
    nextAt,
    remaining: Math.max(0, nextAt - xp)
  };
}

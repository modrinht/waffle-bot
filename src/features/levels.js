import { ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { addLevelXp, getLevelRow, getSettings, saveSettings } from '../core/db.js';
import { hexToInt } from '../core/settings.js';
import { scheduleLevelBackup } from './levelbackup.js';

const P = PermissionFlagsBits;

export const LEVELS_CHANNEL_NAME = '🚀︱levels';
export const LEVELS_PANEL_TITLE = '🏆 Levels';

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
  { level: 100, name: '🪃 Level 100 | Immortal', label: '🪃 Immortal', color: '#C4C8CE' },
  { level: 125, name: '🪽 Level 125 | Divine', label: '🪽 Divine', color: '#FEE75C' },
  { level: 150, name: '🌊 Level 150 | Mythic', label: '🌊 Mythic', color: '#00BFFF' },
  { level: 200, name: '🌌 Level 200 | Celestial', label: '🌌 Celestial', color: '#9B59B6' },
  { level: 300, name: '👑 Level 300 | Overlord', label: '👑 Overlord', color: '#F1C40F' },
  { level: 400, name: '☄️ Level 400 | Cosmic', label: '☄️ Cosmic', color: '#E67E22' },
  { level: 500, name: '🌠 Level 500 | Starborn', label: '🌠 Starborn', color: '#EB459E' },
  { level: 750, name: '🔱 Level 750 | Ascended', label: '🔱 Ascended', color: '#57F287' },
  { level: 1000, name: 'ƒ Level 1000 | Polar God', label: 'ƒ Polar God', color: '#C4C8CE' }
];

export const MAX_LEVEL = 1000;

export function xpForLevel(level) {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return 25 * (n - 1) * (n + 2);
}

export function levelForXp(xp) {
  let level = 1;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level += 1;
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

// Recognises both the new "Level 6" roles and the old "🌱 Level 1 | Rookie"
// tier roles, so legacy roles can be reused and cleared from members.
export function levelRoleNumber(name) {
  const match = String(name || '').match(/^(?:[^\p{L}\p{N}]*\s*)?level\s+(\d+)(?:\s*\|.*)?$/iu);
  return match ? Number(match[1]) : null;
}

function roleCacheFor(guild) {
  let cache = roleCaches.get(guild.id);
  if (!cache || Date.now() - cache.at >= 10 * 60_000) {
    cache = { at: Date.now(), roles: new Map() };
    roleCaches.set(guild.id, cache);
  }
  return cache;
}

async function ensureLevelRole(guild, level) {
  const cache = roleCacheFor(guild);
  const known = cache.roles.get(level);
  if (known && guild.roles.cache.has(known.id)) return known;

  let role = [...guild.roles.cache.values()].find(
    (item) => !item.managed && levelRoleNumber(item.name) === level
  );
  if (!role) {
    if (guild.roles.cache.size >= 245) return null;
    const tier = tierForLevel(level);
    role = await guild.roles
      .create({
        name: `Level ${level}`,
        colors: { primaryColor: hexToInt(tier.color) },
        permissions: [],
        reason: 'Polar Bot level role'
      })
      .catch(() => null);
  }
  if (role) cache.roles.set(level, role);
  return role || null;
}

// Keeps the next few levels ready so the role list always shows a run like
// Level 1, Level 2, Level 3 instead of a single role.
const LOOKAHEAD_LEVELS = 5;

async function ensureLevelRoleRange(guild, upTo) {
  const target = Math.min(Math.max(1, Math.floor(Number(upTo) || 1)), 125);
  for (let level = 1; level <= target; level += 1) {
    if (guild.roles.cache.size >= 245) return;
    const role = await ensureLevelRole(guild, level);
    if (!role) return;
  }
}

export async function setupLevelRoles(guild) {
  await ensureLevelRoleRange(guild, 1 + LOOKAHEAD_LEVELS);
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
  const tier = tierForLevel(level);
  await ensureLevelRoleRange(guild, level + LOOKAHEAD_LEVELS);
  const next = await ensureLevelRole(guild, level);
  if (next) {
    const stale = [...guild.roles.cache.values()].filter(
      (role) =>
        role.id !== next.id &&
        !role.managed &&
        levelRoleNumber(role.name) !== null &&
        member.roles?.cache?.has(role.id)
    );
    if (stale.length) await member.roles.remove(stale, 'Polar Bot level up').catch(() => null);
    if (!member.roles?.cache?.has(next.id)) await member.roles.add(next, 'Polar Bot level up').catch(() => null);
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
  if (newLevel > oldLevel) {
    await applyLevelUp(guild, member, newLevel, settings, oldLevel);
  }
  // Every gain schedules a debounced snapshot, so a restart can never roll back
  // more than ~45s of progress.
  scheduleLevelBackup(guild);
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
  const maxed = level >= MAX_LEVEL;
  const nextLevel = Math.min(MAX_LEVEL, level + 1);
  const nextAt = maxed ? xpForLevel(MAX_LEVEL) : xpForLevel(nextLevel);
  return {
    xp,
    level,
    maxLevel: MAX_LEVEL,
    tier: tier.name,
    tierLabel: tier.label,
    tierLevel: tier.level,
    messages: Number(row?.messages || 0),
    voiceSeconds: Number(row?.voice_seconds || 0),
    nextAt,
    remaining: maxed ? 0 : Math.max(0, nextAt - xp)
  };
}

export function levelsPanelEmbed() {
  const embed = new EmbedBuilder()
    .setColor(hexToInt('#C4C8CE'))
    .setTitle(LEVELS_PANEL_TITLE)
    .setDescription(
      'Earn XP by chatting and hanging out in voice channels. Every level gives you a role — here is every level and how much XP it takes to reach it.'
    );
  for (const tier of LEVEL_TIERS) {
    embed.addFields({
      name: tier.label,
      value: `Level ${tier.level} · **${xpForLevel(tier.level).toLocaleString('en-US')} XP**`,
      inline: true
    });
  }
  return embed;
}

function isLevelsPanel(message, botId) {
  return message?.author?.id === botId && message.embeds?.some((embed) => embed.title === LEVELS_PANEL_TITLE);
}

export function findLevelsChannel(guild, settings) {
  const id = settings?.levels?.channelId;
  if (id) {
    const cached = guild.channels?.cache?.get?.(id);
    if (cached) return cached;
  }
  return (
    [...(guild.channels?.cache?.values?.() || [])].find(
      (channel) => channel.type === ChannelType.GuildText && /level/i.test(channel.name || '')
    ) || null
  );
}

async function resolveTextChannel(guild, id) {
  const cached = guild.channels?.cache?.get?.(id);
  if (cached) return cached;
  if (typeof guild.channels?.fetch === 'function') return guild.channels.fetch(id).catch(() => null);
  return null;
}

async function fetchRecentMessages(channel) {
  try {
    if (!channel?.messages?.fetch) return null;
    return await channel.messages.fetch({ limit: 50 });
  } catch {
    return null;
  }
}

// Keeps exactly one levels panel in the channel, pinned at the top.
export async function postLevelsPanel(client, guild, settings) {
  const channelId = settings?.levels?.channelId;
  if (!channelId) throw new Error('Choose a levels channel first.');
  const channel = await resolveTextChannel(guild, channelId);
  if (!channel?.isTextBased?.()) throw new Error('The levels channel was not found.');
  const botId = client?.user?.id || guild.members?.me?.id;
  const recent = await fetchRecentMessages(channel);
  const panels = recent
    ? [...recent.values()]
        .filter((message) => isLevelsPanel(message, botId))
        .sort((a, b) => Number(b.createdTimestamp || 0) - Number(a.createdTimestamp || 0))
    : [];
  const embed = levelsPanelEmbed();
  if (panels.length) {
    const keep = panels[0];
    for (const extra of panels.slice(1)) await extra.delete?.().catch?.(() => null);
    const edited = keep.edit ? await keep.edit({ embeds: [embed] }).catch(() => null) : null;
    if (edited) {
      await keep.pin?.().catch?.(() => null);
      return keep;
    }
  }
  const sent = await channel.send({ embeds: [embed] }).catch(() => null);
  if (sent) await sent.pin?.().catch?.(() => null);
  return sent;
}

// The dashboard "Create levels channel" button: reuses the picked channel or
// any #level channel, otherwise makes a read-only channel and posts the list.
export async function setupLevelsChannel(guild, client) {
  const settings = getSettings(guild.id);
  let channel = settings.levels.channelId ? await resolveTextChannel(guild, settings.levels.channelId) : null;
  if (!channel?.isTextBased?.()) channel = findLevelsChannel(guild, { levels: { channelId: '' } });
  let created = false;
  if (!channel) {
    const me = guild.members?.me;
    if (!me?.permissions?.has?.(P.ManageChannels)) {
      throw new Error('Polar Bot needs the Manage Channels permission.');
    }
    const botId = me.id || client?.user?.id;
    channel = await guild.channels.create({
      name: LEVELS_CHANNEL_NAME,
      type: ChannelType.GuildText,
      topic: 'Every Polar Bot level and the XP needed to reach it.',
      permissionOverwrites: [
        {
          id: guild.roles.everyone.id,
          allow: [P.ViewChannel, P.ReadMessageHistory, P.UseExternalEmojis],
          deny: [
            P.SendMessages,
            P.SendMessagesInThreads,
            P.CreatePublicThreads,
            P.CreatePrivateThreads,
            P.AddReactions,
            P.AttachFiles
          ]
        },
        {
          id: botId,
          allow: [
            P.ViewChannel,
            P.SendMessages,
            P.ReadMessageHistory,
            P.EmbedLinks,
            P.AttachFiles,
            P.ManageMessages,
            P.PinMessages
          ]
        }
      ],
      reason: 'Polar Bot levels channel'
    });
    created = true;
  }
  const next = JSON.parse(JSON.stringify(getSettings(guild.id)));
  next.levels = {
    ...next.levels,
    channelId: channel.id,
    announceChannelId: next.levels.announceChannelId || channel.id
  };
  saveSettings(guild.id, next);
  const panel = await postLevelsPanel(client, guild, next).catch(() => null);
  return {
    ok: true,
    channelId: channel.id,
    channelName: channel.name,
    created,
    posted: Boolean(panel)
  };
}

export async function refreshLevelsPanel(client, guild, settings) {
  const current = settings || getSettings(guild.id);
  if (!current.levels?.channelId) return { posted: false };
  const channel = await resolveTextChannel(guild, current.levels.channelId);
  if (!channel?.isTextBased?.()) return { posted: false };
  const panel = await postLevelsPanel(client, guild, current).catch(() => null);
  return { posted: Boolean(panel), panelId: panel?.id || null };
}

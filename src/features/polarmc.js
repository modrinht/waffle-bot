import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';
import { applyPresence, getAdminConfig } from './admin.js';

export const POLARMC_HOST = 'n-cal-6.folium.host:25568';
export const POLARMC_API = `https://api.mcsrvstat.us/3/${POLARMC_HOST}`;
const POLL_MS = 60_000;
// Discord only allows 2 channel renames per 10 minutes, so the voice channel
// follows the count at most once every 5 minutes.
const RENAME_MS = 5 * 60_000;
const P = PermissionFlagsBits;
const VOICE_NAME_RE = /^Players Online: \d+$/;

let status = { at: 0, fetchedAt: null, online: false, players: 0, max: 0, error: null };
let timer = null;
const lastRename = new Map();

export function polarMcLabel(count = status.players) {
  return `Players Online: ${Math.max(0, Number(count) || 0)}`;
}

export function polarMcStatus() {
  return { ...status, label: polarMcLabel() };
}

export async function fetchPolarMc(fetchImpl = fetch) {
  try {
    const response = await fetchImpl(POLARMC_API, {
      headers: { 'user-agent': 'PolarBot/1.0 (Discord bot)' },
      signal: AbortSignal.timeout(10_000)
    });
    if (!response.ok) throw new Error(`PolarMC API responded ${response.status}`);
    const data = await response.json();
    const online = Boolean(data?.online);
    const players = Math.max(0, Number(data?.players?.online ?? 0) || 0);
    const max = Math.max(0, Number(data?.players?.max ?? 0) || 0);
    status = {
      at: Date.now(),
      fetchedAt: new Date().toISOString(),
      online,
      players: online ? players : 0,
      max: online ? max : 0,
      error: null
    };
  } catch (error) {
    status = { ...status, at: Date.now(), error: error.message };
  }
  return polarMcStatus();
}

function guildShowsCount(guild) {
  const settings = getSettings(guild.id);
  return Boolean(settings.polarmc?.enabled && settings.polarmc?.presence);
}

export function applyEffectivePresence(client) {
  const config = getAdminConfig();
  let showCount = false;
  try {
    for (const guild of client?.guilds?.cache?.values?.() || []) {
      if (guildShowsCount(guild)) {
        showCount = true;
        break;
      }
    }
  } catch {
    showCount = false;
  }
  if (!showCount) {
    applyPresence(client, config.presence);
    return config.presence;
  }
  const presence = {
    status: config.presence?.status || 'online',
    activityType: 'Watching',
    activity: polarMcLabel()
  };
  applyPresence(client, presence);
  return presence;
}

function voiceOverwrites(guild, botId) {
  return [
    {
      id: guild.roles.everyone.id,
      allow: [P.ViewChannel, P.ReadMessageHistory],
      deny: [
        P.Connect,
        P.Speak,
        P.Stream,
        P.SendMessages,
        P.SendMessagesInThreads,
        P.AddReactions,
        P.AttachFiles,
        P.CreatePublicThreads,
        P.CreatePrivateThreads
      ]
    },
    {
      id: botId,
      allow: [P.ViewChannel, P.Connect, P.SendMessages, P.ReadMessageHistory, P.ManageChannels]
    }
  ];
}

function findVoiceChannel(guild, id) {
  const cached = id ? guild.channels?.cache?.get?.(id) : null;
  if (cached) return cached;
  return (
    [...(guild.channels?.cache?.values?.() || [])].find(
      (channel) => channel.type === ChannelType.GuildVoice && VOICE_NAME_RE.test(channel.name || '')
    ) || null
  );
}

export async function ensureVoiceChannel(guild, { force = false } = {}) {
  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  const pm = settings.polarmc || {};
  if (!pm.enabled || !pm.voiceChannel) return { ok: false, reason: 'disabled' };
  const label = polarMcLabel();
  let channel = findVoiceChannel(guild, pm.voiceChannelId);
  let created = false;
  if (!channel) {
    const me = guild.members?.me;
    if (!me?.permissions?.has?.(P.ManageChannels)) {
      throw new Error('Polar Bot needs the Manage Channels permission.');
    }
    const botId = me.id || guild.client?.user?.id;
    channel = await guild.channels.create({
      name: label,
      type: ChannelType.GuildVoice,
      permissionOverwrites: voiceOverwrites(guild, botId),
      reason: 'Polar Bot PolarMC player counter'
    });
    created = true;
    lastRename.set(channel.id, Date.now());
  }
  let renamed = false;
  if (channel.name !== label) {
    const since = Date.now() - (lastRename.get(channel.id) || 0);
    if (created || force || since >= RENAME_MS) {
      const ok = await channel
        .setName(label, 'PolarMC players online')
        .then(() => true)
        .catch(() => false);
      if (ok) {
        renamed = true;
        lastRename.set(channel.id, Date.now());
      }
    }
  }
  if (pm.voiceChannelId !== channel.id) {
    settings.polarmc.voiceChannelId = channel.id;
    saveSettings(guild.id, settings);
  }
  return { ok: true, channelId: channel.id, name: channel.name, label, created, renamed };
}

export async function removeVoiceChannel(guild) {
  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  const channel = findVoiceChannel(guild, settings.polarmc?.voiceChannelId);
  let removed = false;
  if (channel && VOICE_NAME_RE.test(channel.name || '')) {
    removed = await channel
      .delete('Polar Bot PolarMC player counter off')
      .then(() => true)
      .catch(() => false);
    lastRename.delete(channel.id);
  }
  if (settings.polarmc?.voiceChannelId) {
    settings.polarmc.voiceChannelId = '';
    saveSettings(guild.id, settings);
  }
  return { ok: true, removed };
}

export async function refreshPolarMc(client) {
  await fetchPolarMc();
  applyEffectivePresence(client);
  for (const guild of client?.guilds?.cache?.values?.() || []) {
    await ensureVoiceChannel(guild).catch((error) =>
      console.warn(`[polarmc] voice channel in ${guild.name}: ${error.message}`)
    );
  }
  return polarMcStatus();
}

export function startPolarMcScheduler(client) {
  if (timer) return timer;
  const run = () => refreshPolarMc(client).catch((error) => console.warn('[polarmc] refresh:', error.message));
  run();
  timer = setInterval(run, POLL_MS);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

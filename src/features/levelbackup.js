import { AttachmentBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import { allLevelRows, getSettings, importLevelRows, saveSettings } from '../core/db.js';

// Render's free disk is wiped on every deploy. Level XP and the dashboard
// settings are mirrored to a private Discord channel so both survive redeploys.
const CHANNEL_NAME = 'functs-level-backup';
const LEGACY_CHANNEL_NAME = 'waffle-level-backup';
const FILE_NAME = 'levels.json';
const MARKER = 'Functs level backup';
const SETTINGS_FILE_NAME = 'settings.json';
const SETTINGS_MARKER = 'Functs settings backup';
const ADMIN_FILE_NAME = 'admin.json';
const ADMIN_MARKER = 'Polar admin backup';
const P = PermissionFlagsBits;
const BACKUP_INTERVAL_MS = 5 * 60_000;
const LEVEL_DEBOUNCE_MS = 45_000;
const SETTINGS_DEBOUNCE_MS = 10_000;
const inFlight = new Set();
const timers = new Map();
const settingsTimers = new Map();
const settingsSnapshots = new Map();

// The channel was renamed during the rebrand; snapshots left in the old
// waffle-level-backup channel must still be read or everyone loses progress.
function findBackupChannels(guild) {
  return [...guild.channels.cache.values()].filter(
    (channel) =>
      channel.type === ChannelType.GuildText &&
      (channel.name === CHANNEL_NAME || channel.name === LEGACY_CHANNEL_NAME)
  );
}

function findBackupChannel(guild) {
  const channels = findBackupChannels(guild);
  return channels.find((channel) => channel.name === CHANNEL_NAME) || channels[0] || null;
}

async function ensureBackupChannel(guild) {
  const existing = findBackupChannel(guild);
  if (existing) {
    if (existing.name === LEGACY_CHANNEL_NAME && guild.members.me?.permissions.has(P.ManageChannels)) {
      await existing.setName(CHANNEL_NAME, 'Polar Bot rename').catch(() => null);
    }
    return existing;
  }
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageChannels)) return null;
  const channel = await guild.channels
    .create({
      name: CHANNEL_NAME,
      type: ChannelType.GuildText,
      topic: 'Automatic backups for levels and dashboard settings. Keep this channel and its pinned messages — they are restored after a restart.',
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
        {
          id: me.id,
          allow: [
            P.ViewChannel,
            P.SendMessages,
            P.ReadMessageHistory,
            P.AttachFiles,
            P.EmbedLinks,
            P.ManageMessages,
            P.PinMessages
          ]
        }
      ],
      reason: 'Polar Bot level backup'
    })
    .catch(() => null);
  return channel;
}

function backupFile(payload) {
  return new AttachmentBuilder(Buffer.from(JSON.stringify(payload), 'utf8'), { name: FILE_NAME });
}

function backupText() {
  return `${MARKER} — do not delete. Updated <t:${Math.floor(Date.now() / 1000)}:R>.`;
}

export async function backupLevels(guild) {
  if (!guild || inFlight.has(guild.id)) return { skipped: true };
  const rows = allLevelRows(guild.id);
  if (!rows.length) return { skipped: true, reason: 'no_levels' };
  inFlight.add(guild.id);
  try {
    const channel = await ensureBackupChannel(guild);
    if (!channel) return { error: 'backup_channel_unavailable' };
    const payload = {
      version: 1,
      guildId: guild.id,
      savedAt: new Date().toISOString(),
      levels: rows
    };
    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const botId = guild.client?.user?.id;
    const previous = messages
      ? [...messages.values()].find(
          (message) => message.author?.id === botId && String(message.content || '').startsWith(MARKER)
        )
      : null;
    if (previous) {
      const edited = await previous
        .edit({ content: backupText(), files: [backupFile(payload)] })
        .catch(() => null);
      if (edited) return { ok: true, count: rows.length };
    }
    const sent = await channel
      .send({ content: backupText(), files: [backupFile(payload)] })
      .catch(() => null);
    if (!sent) return { error: 'backup_send_failed' };
    await sent.pin().catch(() => null);
    return { ok: true, count: rows.length };
  } catch (error) {
    console.error(`[levelbackup] backup failed in ${guild.name}:`, error.message);
    return { error: error.message };
  } finally {
    inFlight.delete(guild.id);
  }
}

async function readSnapshots(guild, fileName) {
  const found = [];
  for (const channel of findBackupChannels(guild)) {
    const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
    if (!messages) continue;
    for (const message of messages.values()) {
      for (const attachment of message.attachments?.values?.() || []) {
        if (attachment.name !== fileName) continue;
        const response = await fetch(attachment.url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
        const data = response?.ok ? await response.json().catch(() => null) : null;
        if (data && String(data.guildId) === String(guild.id)) found.push(data);
      }
    }
  }
  return found;
}

export async function restoreLevels(guild) {
  if (!guild) return { restored: 0 };
  try {
    // Every snapshot ever written is merged with MAX, so a newer deploy can
    // never lower anyone's XP even if an old snapshot sits in a stale channel.
    const members = new Set();
    let newest = null;
    for (const data of await readSnapshots(guild, FILE_NAME)) {
      if (!Array.isArray(data.levels)) continue;
      importLevelRows(guild.id, data.levels.slice(0, 10_000));
      for (const row of data.levels) {
        const userId = String(row?.user_id ?? row?.userId ?? '').trim();
        if (userId) members.add(userId);
      }
      if (data.savedAt && (!newest || data.savedAt > newest)) newest = data.savedAt;
    }
    return members.size ? { restored: members.size, savedAt: newest } : { restored: 0 };
  } catch (error) {
    console.error(`[levelbackup] restore failed in ${guild.name}:`, error.message);
    return { error: error.message };
  }
}

export function scheduleLevelBackup(guild) {
  if (!guild?.id || timers.has(guild.id)) return;
  const timer = setTimeout(() => {
    timers.delete(guild.id);
    backupLevels(guild).catch((error) => console.error('[levelbackup] scheduled backup:', error.message));
  }, LEVEL_DEBOUNCE_MS);
  if (typeof timer.unref === 'function') timer.unref();
  timers.set(guild.id, timer);
}

export async function backupSettings(guild) {
  if (!guild || inFlight.has(`${guild.id}:settings`)) return { skipped: true };
  const settings = getSettings(guild.id);
  const json = JSON.stringify(settings);
  if (settingsSnapshots.get(guild.id) === json) return { skipped: true, reason: 'unchanged' };
  inFlight.add(`${guild.id}:settings`);
  try {
    const channel = await ensureBackupChannel(guild);
    if (!channel) return { error: 'backup_channel_unavailable' };
    const payload = { version: 1, guildId: guild.id, savedAt: new Date().toISOString(), settings };
    const content = `${SETTINGS_MARKER} — do not delete. Updated <t:${Math.floor(Date.now() / 1000)}:R>.`;
    const file = () =>
      new AttachmentBuilder(Buffer.from(JSON.stringify(payload), 'utf8'), { name: SETTINGS_FILE_NAME });
    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const botId = guild.client?.user?.id;
    const previous = messages
      ? [...messages.values()].find(
          (message) => message.author?.id === botId && String(message.content || '').startsWith(SETTINGS_MARKER)
        )
      : null;
    if (previous) {
      const edited = await previous.edit({ content, files: [file()] }).catch(() => null);
      if (edited) {
        settingsSnapshots.set(guild.id, json);
        return { ok: true };
      }
    }
    const sent = await channel.send({ content, files: [file()] }).catch(() => null);
    if (!sent) return { error: 'backup_send_failed' };
    await sent.pin().catch(() => null);
    settingsSnapshots.set(guild.id, json);
    return { ok: true };
  } catch (error) {
    console.error(`[levelbackup] settings backup failed in ${guild.name}:`, error.message);
    return { error: error.message };
  } finally {
    inFlight.delete(`${guild.id}:settings`);
  }
}

export async function restoreSettings(guild) {
  if (!guild) return { restored: false };
  try {
    const snapshots = (await readSnapshots(guild, SETTINGS_FILE_NAME))
      .filter((data) => data.settings && typeof data.settings === 'object')
      .sort((a, b) => String(b.savedAt || '').localeCompare(String(a.savedAt || '')));
    if (!snapshots.length) return { restored: false };
    const newest = snapshots[0];
    const settings = saveSettings(guild.id, newest.settings);
    settingsSnapshots.set(guild.id, JSON.stringify(settings));
    return { restored: true, savedAt: newest.savedAt || null };
  } catch (error) {
    console.error(`[levelbackup] settings restore failed in ${guild.name}:`, error.message);
    return { error: error.message };
  }
}

export async function backupAdminConfig(client, config) {
  if (!client?.guilds?.cache || !config) return { skipped: true };
  try {
    let target = null;
    for (const guild of client.guilds.cache.values()) {
      if (findBackupChannel(guild)) {
        target = guild;
        break;
      }
    }
    if (!target) target = [...client.guilds.cache.values()][0];
    if (!target) return { skipped: true };
    const channel = await ensureBackupChannel(target);
    if (!channel) return { error: 'backup_channel_unavailable' };
    const payload = {
      version: 1,
      savedAt: config.savedAt || new Date().toISOString(),
      config
    };
    const content = `${ADMIN_MARKER} — do not delete. Updated <t:${Math.floor(Date.now() / 1000)}:R>.`;
    const file = () => new AttachmentBuilder(Buffer.from(JSON.stringify(payload), 'utf8'), { name: ADMIN_FILE_NAME });
    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const botId = target.client?.user?.id;
    const previous = messages
      ? [...messages.values()].find(
          (message) => message.author?.id === botId && String(message.content || '').startsWith(ADMIN_MARKER)
        )
      : null;
    if (previous) {
      const edited = await previous.edit({ content, files: [file()] }).catch(() => null);
      if (edited) return { ok: true };
    }
    const sent = await channel.send({ content, files: [file()] }).catch(() => null);
    if (!sent) return { error: 'backup_send_failed' };
    await sent.pin().catch(() => null);
    return { ok: true };
  } catch (error) {
    console.error('[levelbackup] admin backup failed:', error.message);
    return { error: error.message };
  }
}

export async function restoreAdminConfig(client) {
  if (!client?.guilds?.cache) return null;
  try {
    let newest = null;
    for (const guild of client.guilds.cache.values()) {
      for (const channel of findBackupChannels(guild)) {
        const messages = await channel.messages?.fetch?.({ limit: 100 }).catch(() => null);
        if (!messages) continue;
        for (const message of messages.values?.() || []) {
          for (const attachment of message.attachments?.values?.() || []) {
            if (attachment.name !== ADMIN_FILE_NAME) continue;
            const response = await fetch(attachment.url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
            const data = response?.ok ? await response.json().catch(() => null) : null;
            if (data?.config && (!newest || String(data.savedAt || '') > String(newest.savedAt || ''))) newest = data;
          }
        }
      }
    }
    if (!newest?.config) return null;
    return { ...newest.config, savedAt: newest.savedAt || newest.config.savedAt || null };
  } catch (error) {
    console.error('[levelbackup] admin restore failed:', error.message);
    return null;
  }
}

export function scheduleSettingsBackup(guild) {
  if (!guild?.id || settingsTimers.has(guild.id)) return;
  const timer = setTimeout(() => {
    settingsTimers.delete(guild.id);
    backupSettings(guild).catch((error) => console.error('[levelbackup] settings backup:', error.message));
  }, SETTINGS_DEBOUNCE_MS);
  if (typeof timer.unref === 'function') timer.unref();
  settingsTimers.set(guild.id, timer);
}

export async function backupAllGuilds(client) {
  if (!client?.guilds?.cache) return;
  for (const guild of client.guilds.cache.values()) {
    await backupLevels(guild);
    await backupSettings(guild);
  }
}

export function startLevelBackupScheduler(client) {
  const run = () => backupAllGuilds(client).catch((error) => console.error('[levelbackup] scheduled backup:', error.message));
  const initial = setTimeout(run, 60_000);
  if (typeof initial.unref === 'function') initial.unref();
  const interval = setInterval(run, BACKUP_INTERVAL_MS);
  if (typeof interval.unref === 'function') interval.unref();
  return interval;
}

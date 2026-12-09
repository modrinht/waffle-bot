import { AttachmentBuilder, ChannelType, PermissionFlagsBits } from 'discord.js';
import { allLevelRows, getSettings, importLevelRows, saveSettings } from '../core/db.js';

// Render's free disk is wiped on every deploy. Level XP and the dashboard
// settings are mirrored to a private Discord channel so both survive redeploys.
const CHANNEL_NAME = 'functs-level-backup';
const FILE_NAME = 'levels.json';
const MARKER = 'Functs level backup';
const SETTINGS_FILE_NAME = 'settings.json';
const SETTINGS_MARKER = 'Functs settings backup';
const P = PermissionFlagsBits;
const BACKUP_INTERVAL_MS = 5 * 60_000;
const LEVEL_DEBOUNCE_MS = 45_000;
const SETTINGS_DEBOUNCE_MS = 10_000;
const inFlight = new Set();
const timers = new Map();
const settingsTimers = new Map();
const settingsSnapshots = new Map();

function findBackupChannel(guild) {
  return [...guild.channels.cache.values()].find(
    (channel) => channel.type === ChannelType.GuildText && channel.name === CHANNEL_NAME
  );
}

async function ensureBackupChannel(guild) {
  const existing = findBackupChannel(guild);
  if (existing) return existing;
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
      reason: 'Functs Bot level backup'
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

export async function restoreLevels(guild) {
  if (!guild) return { restored: 0 };
  const channel = findBackupChannel(guild);
  if (!channel) return { restored: 0 };
  try {
    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    if (!messages) return { restored: 0 };
    let attachment = null;
    for (const message of messages.values()) {
      const found = [...(message.attachments?.values?.() || [])].find((item) => item.name === FILE_NAME);
      if (found) {
        attachment = found;
        break;
      }
    }
    if (!attachment) return { restored: 0 };
    const response = await fetch(attachment.url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!response?.ok) return { error: 'backup_download_failed' };
    const data = await response.json().catch(() => null);
    if (!data || String(data.guildId) !== String(guild.id) || !Array.isArray(data.levels)) {
      return { error: 'backup_invalid' };
    }
    const restored = importLevelRows(guild.id, data.levels.slice(0, 10_000));
    return { restored, savedAt: data.savedAt || null };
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
  const channel = findBackupChannel(guild);
  if (!channel) return { restored: false };
  try {
    const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    if (!messages) return { restored: false };
    let attachment = null;
    for (const message of messages.values()) {
      const found = [...(message.attachments?.values?.() || [])].find((item) => item.name === SETTINGS_FILE_NAME);
      if (found) {
        attachment = found;
        break;
      }
    }
    if (!attachment) return { restored: false };
    const response = await fetch(attachment.url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!response?.ok) return { error: 'backup_download_failed' };
    const data = await response.json().catch(() => null);
    if (!data || String(data.guildId) !== String(guild.id) || !data.settings || typeof data.settings !== 'object') {
      return { error: 'backup_invalid' };
    }
    const settings = saveSettings(guild.id, data.settings);
    settingsSnapshots.set(guild.id, JSON.stringify(settings));
    return { restored: true, savedAt: data.savedAt || null };
  } catch (error) {
    console.error(`[levelbackup] settings restore failed in ${guild.name}:`, error.message);
    return { error: error.message };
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

export function startLevelBackupScheduler(client) {
  const run = async () => {
    for (const guild of client.guilds.cache.values()) {
      await backupLevels(guild);
      await backupSettings(guild);
    }
  };
  const initial = setTimeout(run, 60_000);
  if (typeof initial.unref === 'function') initial.unref();
  const interval = setInterval(run, BACKUP_INTERVAL_MS);
  if (typeof interval.unref === 'function') interval.unref();
  return interval;
}

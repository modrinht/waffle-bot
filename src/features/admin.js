import { ActivityType } from 'discord.js';
import { getMeta, setMeta } from '../core/db.js';

const META_KEY = 'admin_config';

export const DEFAULT_BOT_USERNAME = 'Polar Bot';
export const DEFAULT_PRESENCE = {
  status: 'online',
  activityType: 'Watching',
  activity: 'Best Discord Bot | Polar Bot'
};

const STATUSES = ['online', 'idle', 'dnd', 'invisible'];
const ACTIVITY_TYPES = {
  Playing: ActivityType.Playing,
  Watching: ActivityType.Watching,
  Listening: ActivityType.Listening,
  Competing: ActivityType.Competing
};
const USERNAME_RE = /^[A-Za-z0-9_. -]{2,32}$/;

export function defaultAdminConfig() {
  return {
    privateMode: false,
    allowedGuildIds: [],
    username: DEFAULT_BOT_USERNAME,
    presence: { ...DEFAULT_PRESENCE },
    savedAt: null
  };
}

export function sanitizeAdminConfig(input = {}) {
  const allowed = Array.isArray(input.allowedGuildIds)
    ? input.allowedGuildIds.map(String).filter((id) => /^\d{16,22}$/.test(id))
    : [];
  const p = input.presence && typeof input.presence === 'object' ? input.presence : {};
  const usernameRaw = typeof input.username === 'string' ? input.username.trim() : '';
  const username = USERNAME_RE.test(usernameRaw) ? usernameRaw : DEFAULT_BOT_USERNAME;
  const status = STATUSES.includes(p.status) ? p.status : DEFAULT_PRESENCE.status;
  const activityType = Object.hasOwn(ACTIVITY_TYPES, p.activityType) ? p.activityType : DEFAULT_PRESENCE.activityType;
  const activity = typeof p.activity === 'string' ? p.activity.trim().slice(0, 128) : DEFAULT_PRESENCE.activity;
  return {
    privateMode: Boolean(input.privateMode),
    allowedGuildIds: [...new Set(allowed)],
    username,
    presence: { status, activityType, activity },
    savedAt: typeof input.savedAt === 'string' ? input.savedAt : null
  };
}

export function getAdminConfig() {
  try {
    const raw = getMeta(META_KEY);
    if (raw) return sanitizeAdminConfig(JSON.parse(raw));
  } catch {
    /* fall through to defaults */
  }
  return defaultAdminConfig();
}

export function saveAdminConfig(input = {}) {
  const current = getAdminConfig();
  const next = sanitizeAdminConfig({
    ...current,
    ...input,
    presence: { ...current.presence, ...(input.presence || {}) },
    savedAt: new Date().toISOString()
  });
  setMeta(META_KEY, JSON.stringify(next));
  return next;
}

export function isGuildAllowed(guildId, config = getAdminConfig()) {
  return !config.privateMode || config.allowedGuildIds.includes(String(guildId));
}

export function presencePayload(presence = DEFAULT_PRESENCE) {
  const status = STATUSES.includes(presence.status) ? presence.status : DEFAULT_PRESENCE.status;
  const type = ACTIVITY_TYPES[presence.activityType] ?? ActivityType.Watching;
  const name = String(presence.activity || '').trim().slice(0, 128);
  return { status, activities: name ? [{ name, type }] : [] };
}

export function applyPresence(client, presence = getAdminConfig().presence) {
  try {
    client?.user?.setPresence?.(presencePayload(presence));
    return true;
  } catch {
    return false;
  }
}

export function guildOverview(client, config = getAdminConfig()) {
  const guilds = client?.guilds?.cache;
  if (!guilds) return [];
  const rows = [];
  for (const guild of guilds.values()) {
    let icon = null;
    try {
      icon = guild.iconURL?.({ size: 128 }) || null;
    } catch {
      icon = null;
    }
    const ownerId = guild.ownerId || null;
    const ownerMember = ownerId ? guild.members?.cache?.get?.(ownerId) : null;
    rows.push({
      id: guild.id,
      name: guild.name || 'Unnamed server',
      icon,
      memberCount: guild.memberCount ?? guild.members?.cache?.size ?? 0,
      owner: ownerMember?.user?.tag || ownerId || null,
      joinedAt: guild.joinedTimestamp || null,
      allowed: isGuildAllowed(guild.id, config)
    });
  }
  return rows.sort((a, b) => (b.joinedAt || 0) - (a.joinedAt || 0) || a.name.localeCompare(b.name));
}

export function validateBotProfile(input = {}) {
  const username = String(input.username ?? '').trim();
  if (!USERNAME_RE.test(username)) {
    return { error: 'Username must be 2-32 characters: letters, numbers, spaces, _ . or -.' };
  }
  const status = STATUSES.includes(input.status) ? input.status : DEFAULT_PRESENCE.status;
  const activityType = Object.hasOwn(ACTIVITY_TYPES, input.activityType)
    ? input.activityType
    : DEFAULT_PRESENCE.activityType;
  const activity = String(input.activity ?? '').trim().slice(0, 128);
  return { username, presence: { status, activityType, activity } };
}

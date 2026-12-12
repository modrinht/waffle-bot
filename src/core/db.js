import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { env } from './env.js';
import { sanitizeSettings } from './settings.js';

let db;
const settingsCache = new Map();

export function initDb() {
  if (db) return db;
  fs.mkdirSync(env.dataDir, { recursive: true });
  const file = path.join(env.dataDir, 'functs.db');
  db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS guilds (
      guild_id TEXT PRIMARY KEY,
      settings TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS giveaways (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT,
      host_id TEXT NOT NULL,
      title TEXT NOT NULL,
      prize TEXT NOT NULL,
      winners INTEGER NOT NULL,
      forced_winner TEXT,
      ends_at INTEGER NOT NULL,
      ended INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_giveaways_due ON giveaways (ended, ends_at);
    CREATE TABLE IF NOT EXISTS giveaway_entries (
      giveaway_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (giveaway_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      type_id TEXT NOT NULL,
      type_name TEXT NOT NULL,
      claimed_by TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL,
      closed_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_tickets_guild ON tickets (guild_id, status);
    CREATE TABLE IF NOT EXISTS vouches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vouches_guild ON vouches (guild_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS giveaway_winners (
      giveaway_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      claimed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (giveaway_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS functspot_kicks (
      guild_id TEXT PRIMARY KEY,
      kicks INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT,
      user_id TEXT NOT NULL,
      text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS suggestion_votes (
      suggestion_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      value INTEGER NOT NULL,
      PRIMARY KEY (suggestion_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS sticky_messages (
      guild_id TEXT NOT NULL,
      channel_id TEXT PRIMARY KEY,
      message_id TEXT,
      content TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS emojis (
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      emoji_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, name)
    );
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS webhook_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS warnings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT,
      source TEXT NOT NULL DEFAULT 'swear',
      reason TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_warnings_user ON warnings (guild_id, user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      actor_id TEXT,
      target_id TEXT,
      summary TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_guild ON audit_log (guild_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions (expires_at);
    CREATE TABLE IF NOT EXISTS levels (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      xp INTEGER NOT NULL DEFAULT 0,
      messages INTEGER NOT NULL DEFAULT 0,
      voice_seconds INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_levels_xp ON levels (guild_id, xp DESC);
    CREATE TABLE IF NOT EXISTS staff_points (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      points REAL NOT NULL DEFAULT 0,
      builder_points REAL NOT NULL DEFAULT 0,
      week_points REAL NOT NULL DEFAULT 0,
      week_key TEXT NOT NULL DEFAULT '',
      messages INTEGER NOT NULL DEFAULT 0,
      tickets INTEGER NOT NULL DEFAULT 0,
      giveaways INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_points_week ON staff_points (guild_id, week_points DESC);
    CREATE TABLE IF NOT EXISTS point_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_point_events ON point_events (guild_id, user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS promo_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL DEFAULT 'weekly',
      created_at INTEGER NOT NULL,
      used_at INTEGER,
      used_channel TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_promo_user ON promo_codes (guild_id, user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS punishments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      role_ids TEXT NOT NULL DEFAULT '[]',
      moderator_id TEXT,
      reason TEXT NOT NULL DEFAULT '',
      channel_id TEXT,
      started_at INTEGER NOT NULL,
      ends_at INTEGER,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_punishments_active ON punishments (guild_id, active, ends_at);
    CREATE TABLE IF NOT EXISTS ai_history (
      key TEXT PRIMARY KEY,
      messages TEXT NOT NULL DEFAULT '[]',
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reaction_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT NOT NULL DEFAULT '',
      role_id TEXT NOT NULL,
      label TEXT NOT NULL,
      emoji TEXT NOT NULL DEFAULT '',
      unique_group INTEGER NOT NULL DEFAULT 0,
      mode TEXT NOT NULL DEFAULT 'buttons',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reaction_roles_message ON reaction_roles (guild_id, message_id);
    CREATE INDEX IF NOT EXISTS idx_reaction_roles_guild ON reaction_roles (guild_id);
  `);

  const vouchColumns = db.prepare('PRAGMA table_info(vouches)').all().map((column) => column.name);
  if (!vouchColumns.includes('target_id')) db.exec('ALTER TABLE vouches ADD COLUMN target_id TEXT');
  if (!vouchColumns.includes('kind')) db.exec("ALTER TABLE vouches ADD COLUMN kind TEXT NOT NULL DEFAULT 'vouch'");
  if (!vouchColumns.includes('removed')) db.exec('ALTER TABLE vouches ADD COLUMN removed INTEGER NOT NULL DEFAULT 0');
  db.exec('UPDATE vouches SET target_id = user_id WHERE target_id IS NULL');
  const reactionColumns = db.prepare('PRAGMA table_info(reaction_roles)').all().map((column) => column.name);
  if (!reactionColumns.includes('mode')) {
    db.exec("ALTER TABLE reaction_roles ADD COLUMN mode TEXT NOT NULL DEFAULT 'buttons'");
  }
  const giveawayColumns = db.prepare('PRAGMA table_info(giveaways)').all().map((column) => column.name);
  if (!giveawayColumns.includes('forced_winner')) {
    db.exec('ALTER TABLE giveaways ADD COLUMN forced_winner TEXT');
  }

  return db;
}

export function closeDb() {
  try {
    db?.close();
  } catch {
    /* ignore */
  }
  db = undefined;
}

function getDb() {
  if (!db) initDb();
  return db;
}

export function ensureGuild(guildId) {
  const existing = getDb().prepare('SELECT guild_id FROM guilds WHERE guild_id = ?').get(guildId);
  if (existing) return false;
  const now = Date.now();
  const settings = sanitizeSettings({});
  getDb()
    .prepare('INSERT INTO guilds (guild_id, settings, created_at, updated_at) VALUES (?, ?, ?, ?)')
    .run(guildId, JSON.stringify(settings), now, now);
  settingsCache.set(guildId, settings);
  return true;
}

export function getSettings(guildId) {
  if (settingsCache.has(guildId)) return settingsCache.get(guildId);
  ensureGuild(guildId);
  const row = getDb().prepare('SELECT settings FROM guilds WHERE guild_id = ?').get(guildId);
  let parsed = {};
  try {
    parsed = row ? JSON.parse(row.settings) : {};
  } catch {
    parsed = {};
  }
  const settings = sanitizeSettings(parsed);
  settingsCache.set(guildId, settings);
  return settings;
}

export function saveSettings(guildId, input) {
  ensureGuild(guildId);
  const current = getSettings(guildId);
  const settings = sanitizeSettings(input, { base: current });
  getDb()
    .prepare('UPDATE guilds SET settings = ?, updated_at = ? WHERE guild_id = ?')
    .run(JSON.stringify(settings), Date.now(), guildId);
  settingsCache.set(guildId, settings);
  return settings;
}

export function patchSettings(guildId, section, value) {
  const current = getSettings(guildId);
  return saveSettings(guildId, { ...current, [section]: value });
}

export function listGuildIds() {
  return getDb().prepare('SELECT guild_id FROM guilds').all().map((r) => r.guild_id);
}

/* ---------------- Giveaways ---------------- */

export function createGiveaway({ guildId, channelId, messageId, hostId, title, prize, winners, endsAt, forcedWinner = null }) {
  const result = getDb()
    .prepare(
      'INSERT INTO giveaways (guild_id, channel_id, message_id, host_id, title, prize, winners, forced_winner, ends_at, ended, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
    )
    .run(guildId, channelId, messageId || null, hostId, title, prize, winners, forcedWinner || null, endsAt, Date.now());
  return Number(result.lastInsertRowid);
}

export function setGiveawayMessage(id, messageId) {
  getDb().prepare('UPDATE giveaways SET message_id = ? WHERE id = ?').run(messageId, id);
}

export function getGiveaway(id) {
  return getDb().prepare('SELECT * FROM giveaways WHERE id = ?').get(id);
}

export function getGiveawayByMessage(messageId) {
  return getDb().prepare('SELECT * FROM giveaways WHERE message_id = ?').get(messageId);
}

export function listGiveaways(guildId, { includeEnded = true } = {}) {
  const rows = getDb()
    .prepare(
      `SELECT g.*, (SELECT COUNT(*) FROM giveaway_entries e WHERE e.giveaway_id = g.id) AS entries
       FROM giveaways g WHERE g.guild_id = ? ${includeEnded ? '' : 'AND g.ended = 0'}
       ORDER BY g.ended ASC, g.ends_at ASC LIMIT 100`
    )
    .all(guildId);
  return rows;
}

export function dueGiveaways(now = Date.now()) {
  return getDb().prepare('SELECT * FROM giveaways WHERE ended = 0 AND ends_at <= ? ORDER BY ends_at ASC LIMIT 25').all(now);
}

export function addEntry(giveawayId, userId) {
  const result = getDb()
    .prepare('INSERT OR IGNORE INTO giveaway_entries (giveaway_id, user_id, created_at) VALUES (?, ?, ?)')
    .run(giveawayId, userId, Date.now());
  return result.changes > 0;
}

export function removeEntry(giveawayId, userId) {
  const result = getDb().prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?').run(giveawayId, userId);
  return result.changes > 0;
}

export function hasEntry(giveawayId, userId) {
  return Boolean(
    getDb().prepare('SELECT 1 FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?').get(giveawayId, userId)
  );
}

export function entryCount(giveawayId) {
  return Number(getDb().prepare('SELECT COUNT(*) AS c FROM giveaway_entries WHERE giveaway_id = ?').get(giveawayId).c);
}

export function listEntries(giveawayId) {
  return getDb().prepare('SELECT user_id FROM giveaway_entries WHERE giveaway_id = ?').all(giveawayId).map((r) => r.user_id);
}

export function markGiveawayEnded(id) {
  getDb().prepare('UPDATE giveaways SET ended = 1 WHERE id = ?').run(id);
}

export function setGiveawayForcedWinner(giveawayId, userId) {
  getDb().prepare('UPDATE giveaways SET forced_winner = ? WHERE id = ?').run(userId || null, giveawayId);
}

export function setGiveawayWinners(giveawayId, userIds) {
  getDb().prepare('DELETE FROM giveaway_winners WHERE giveaway_id = ?').run(giveawayId);
  const insert = getDb().prepare(
    'INSERT OR IGNORE INTO giveaway_winners (giveaway_id, user_id, claimed) VALUES (?, ?, 0)'
  );
  for (const userId of userIds) insert.run(giveawayId, userId);
}

export function getGiveawayWinners(giveawayId) {
  return getDb()
    .prepare('SELECT user_id FROM giveaway_winners WHERE giveaway_id = ?')
    .all(giveawayId)
    .map((row) => row.user_id);
}

export function isGiveawayWinner(giveawayId, userId) {
  return Boolean(
    getDb()
      .prepare('SELECT 1 FROM giveaway_winners WHERE giveaway_id = ? AND user_id = ?')
      .get(giveawayId, userId)
  );
}

export function claimGiveawayPrize(giveawayId, userId) {
  const row = getDb()
    .prepare('SELECT claimed FROM giveaway_winners WHERE giveaway_id = ? AND user_id = ?')
    .get(giveawayId, userId);
  if (!row) return null;
  if (row.claimed) return 'claimed';
  getDb()
    .prepare('UPDATE giveaway_winners SET claimed = 1 WHERE giveaway_id = ? AND user_id = ?')
    .run(giveawayId, userId);
  return 'ok';
}

/* ---------------- Functspot ---------------- */

export function functspotKicks(guildId) {
  return Number(getDb().prepare('SELECT kicks FROM functspot_kicks WHERE guild_id = ?').get(guildId)?.kicks || 0);
}

export function addFunctspotKick(guildId) {
  getDb()
    .prepare(
      'INSERT INTO functspot_kicks (guild_id, kicks) VALUES (?, 1) ON CONFLICT(guild_id) DO UPDATE SET kicks = kicks + 1'
    )
    .run(guildId);
  return functspotKicks(guildId);
}

/* ---------------- Tickets ---------------- */

export function createTicket({ guildId, channelId, userId, typeId, typeName }) {
  const result = getDb()
    .prepare(
      'INSERT INTO tickets (guild_id, channel_id, user_id, type_id, type_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(guildId, channelId, userId, typeId, typeName, 'open', Date.now());
  return Number(result.lastInsertRowid);
}

export function getTicketByChannel(channelId) {
  return getDb().prepare('SELECT * FROM tickets WHERE channel_id = ?').get(channelId);
}

export function claimTicket(channelId, userId) {
  getDb().prepare('UPDATE tickets SET claimed_by = ? WHERE channel_id = ?').run(userId, channelId);
}

export function closeTicket(channelId) {
  getDb().prepare("UPDATE tickets SET status = 'closed', closed_at = ? WHERE channel_id = ?").run(Date.now(), channelId);
}

export function countOpenTickets(guildId) {
  return Number(
    getDb().prepare("SELECT COUNT(*) AS c FROM tickets WHERE guild_id = ? AND status = 'open'").get(guildId).c
  );
}

/* ---------------- Vouches ---------------- */

export function addVouch({ guildId, userId, targetId, rating, message, kind = 'vouch' }) {
  const result = getDb()
    .prepare(
      'INSERT INTO vouches (guild_id, user_id, target_id, rating, message, kind, removed, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
    )
    .run(guildId, userId, targetId || userId, rating, message, kind === 'scam' ? 'scam' : 'vouch', Date.now());
  return Number(result.lastInsertRowid);
}

export function vouchCount(guildId) {
  return Number(
    getDb()
      .prepare("SELECT COUNT(*) AS c FROM vouches WHERE guild_id = ? AND kind = 'vouch' AND removed = 0")
      .get(guildId).c
  );
}

export function vouchCountFor(guildId, targetId, kind = 'vouch') {
  return Number(
    getDb()
      .prepare('SELECT COUNT(*) AS c FROM vouches WHERE guild_id = ? AND target_id = ? AND kind = ? AND removed = 0')
      .get(guildId, targetId, kind === 'scam' ? 'scam' : 'vouch').c
  );
}

export function listVouches(guildId, limit = 10) {
  return getDb()
    .prepare('SELECT * FROM vouches WHERE guild_id = ? AND removed = 0 ORDER BY id DESC LIMIT ?')
    .all(guildId, limit);
}

export function listVouchesFor(guildId, targetId, limit = 5) {
  return getDb()
    .prepare('SELECT * FROM vouches WHERE guild_id = ? AND target_id = ? AND removed = 0 ORDER BY id DESC LIMIT ?')
    .all(guildId, targetId, limit);
}

export function findActiveVouch(guildId, userId, targetId) {
  return getDb()
    .prepare(
      'SELECT * FROM vouches WHERE guild_id = ? AND user_id = ? AND target_id = ? AND kind = ? AND removed = 0 ORDER BY id DESC LIMIT 1'
    )
    .get(guildId, userId, targetId, 'vouch');
}

export function removeVouchById(id) {
  return getDb().prepare('UPDATE vouches SET removed = 1 WHERE id = ?').run(id).changes > 0;
}

/* ---------------- Suggestions ---------------- */

export function createSuggestion({ guildId, channelId, userId, text }) {
  const result = getDb()
    .prepare('INSERT INTO suggestions (guild_id, channel_id, user_id, text, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(guildId, channelId, userId, text, 'pending', Date.now());
  return Number(result.lastInsertRowid);
}

export function getSuggestion(id) {
  return getDb().prepare('SELECT * FROM suggestions WHERE id = ?').get(id);
}

export function setSuggestionMessage(id, messageId) {
  getDb().prepare('UPDATE suggestions SET message_id = ? WHERE id = ?').run(messageId, id);
}

export function setSuggestionStatus(id, status) {
  getDb().prepare('UPDATE suggestions SET status = ? WHERE id = ?').run(status, id);
}

export function voteSuggestion(id, userId, value) {
  const existing = getDb()
    .prepare('SELECT value FROM suggestion_votes WHERE suggestion_id = ? AND user_id = ?')
    .get(id, userId);
  if (existing && existing.value === value) {
    getDb().prepare('DELETE FROM suggestion_votes WHERE suggestion_id = ? AND user_id = ?').run(id, userId);
    return null;
  }
  getDb()
    .prepare(
      'INSERT INTO suggestion_votes (suggestion_id, user_id, value) VALUES (?, ?, ?) ON CONFLICT(suggestion_id, user_id) DO UPDATE SET value = excluded.value'
    )
    .run(id, userId, value);
  return value;
}

export function suggestionVotes(id) {
  const row = getDb()
    .prepare(
      "SELECT SUM(CASE WHEN value = 1 THEN 1 ELSE 0 END) AS up, SUM(CASE WHEN value = -1 THEN 1 ELSE 0 END) AS down FROM suggestion_votes WHERE suggestion_id = ?"
    )
    .get(id);
  return { up: Number(row?.up || 0), down: Number(row?.down || 0) };
}

/* ---------------- Sticky ---------------- */

export function getSticky(channelId) {
  return getDb().prepare('SELECT * FROM sticky_messages WHERE channel_id = ?').get(channelId);
}

export function listStickies(guildId) {
  return getDb().prepare('SELECT * FROM sticky_messages WHERE guild_id = ?').all(guildId);
}

export function upsertSticky({ guildId, channelId, messageId, content }) {
  getDb()
    .prepare(
      `INSERT INTO sticky_messages (guild_id, channel_id, message_id, content, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(channel_id) DO UPDATE SET message_id = excluded.message_id, content = excluded.content, updated_at = excluded.updated_at`
    )
    .run(guildId, channelId, messageId || null, content, Date.now());
}

export function deleteSticky(channelId) {
  getDb().prepare('DELETE FROM sticky_messages WHERE channel_id = ?').run(channelId);
}

/* ---------------- Emoji cache & meta ---------------- */

export function rememberEmoji(guildId, name, emojiId) {
  getDb()
    .prepare('INSERT OR REPLACE INTO emojis (guild_id, name, emoji_id) VALUES (?, ?, ?)')
    .run(guildId, name, emojiId);
}

export function listEmojis(guildId) {
  return getDb().prepare('SELECT name, emoji_id FROM emojis WHERE guild_id = ?').all(guildId);
}

export function getMeta(key) {
  return getDb().prepare('SELECT value FROM app_meta WHERE key = ?').get(key)?.value;
}

export function setMeta(key, value) {
  getDb().prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(key, value);
}

export function logWebhook({ guildId, channelId, userId, content }) {
  getDb()
    .prepare('INSERT INTO webhook_log (guild_id, channel_id, user_id, content, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(guildId, channelId, userId, content.slice(0, 500), Date.now());
}

export function guildStats(guildId) {
  return {
    openTickets: countOpenTickets(guildId),
    activeGiveaways: Number(
      getDb().prepare('SELECT COUNT(*) AS c FROM giveaways WHERE guild_id = ? AND ended = 0').get(guildId).c
    ),
    vouches: vouchCount(guildId),
    suggestions: Number(
      getDb().prepare('SELECT COUNT(*) AS c FROM suggestions WHERE guild_id = ?').get(guildId).c
    ),
    warnings: Number(getDb().prepare('SELECT COUNT(*) AS c FROM warnings WHERE guild_id = ?').get(guildId).c)
  };
}

/* ---------------- Warnings & audit log ---------------- */

export function addWarning({ guildId, userId, moderatorId = null, source = 'swear', reason = '' }) {
  const result = getDb()
    .prepare(
      'INSERT INTO warnings (guild_id, user_id, moderator_id, source, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(guildId, userId, moderatorId, source, String(reason || '').slice(0, 500), Date.now());
  return {
    id: Number(result.lastInsertRowid),
    count: warningCount(guildId, userId),
    sourceCount: warningCount(guildId, userId, source)
  };
}

export function warningCount(guildId, userId, source = null) {
  if (source) {
    return Number(
      getDb()
        .prepare('SELECT COUNT(*) AS c FROM warnings WHERE guild_id = ? AND user_id = ? AND source = ?')
        .get(guildId, userId, source).c
    );
  }
  return Number(
    getDb().prepare('SELECT COUNT(*) AS c FROM warnings WHERE guild_id = ? AND user_id = ?').get(guildId, userId).c
  );
}

export function listWarnings(guildId, userId, limit = 50) {
  return getDb()
    .prepare('SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?')
    .all(guildId, userId, limit);
}

export function clearWarnings(guildId, userId) {
  return getDb().prepare('DELETE FROM warnings WHERE guild_id = ? AND user_id = ?').run(guildId, userId).changes;
}

/* ---------------- Punishments (jail / mute roles) ---------------- */

function punishmentRoleIds(value) {
  try {
    const list = JSON.parse(value || '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string' && /^\d{16,22}$/.test(id)) : [];
  } catch {
    return [];
  }
}

export function addPunishment({
  guildId,
  userId,
  kind,
  roleIds = [],
  moderatorId = null,
  reason = '',
  channelId = null,
  endsAt = null
}) {
  const result = getDb()
    .prepare(
      'INSERT INTO punishments (guild_id, user_id, kind, role_ids, moderator_id, reason, channel_id, started_at, ends_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
    )
    .run(
      guildId,
      userId,
      kind,
      JSON.stringify(roleIds),
      moderatorId,
      String(reason || '').slice(0, 500),
      channelId,
      Date.now(),
      endsAt
    );
  return Number(result.lastInsertRowid);
}

export function getActivePunishment(guildId, userId, kind) {
  const row = getDb()
    .prepare(
      'SELECT * FROM punishments WHERE guild_id = ? AND user_id = ? AND kind = ? AND active = 1 ORDER BY id DESC LIMIT 1'
    )
    .get(guildId, userId, kind);
  return row ? { ...row, role_ids: punishmentRoleIds(row.role_ids) } : null;
}

export function listActivePunishments(guildId, kind = null) {
  const rows = kind
    ? getDb()
        .prepare('SELECT * FROM punishments WHERE guild_id = ? AND kind = ? AND active = 1 ORDER BY id DESC')
        .all(guildId, kind)
    : getDb().prepare('SELECT * FROM punishments WHERE guild_id = ? AND active = 1 ORDER BY id DESC').all(guildId);
  return rows.map((row) => ({ ...row, role_ids: punishmentRoleIds(row.role_ids) }));
}

export function listDuePunishments(now = Date.now()) {
  return getDb()
    .prepare('SELECT * FROM punishments WHERE active = 1 AND ends_at IS NOT NULL AND ends_at <= ? ORDER BY ends_at')
    .all(now)
    .map((row) => ({ ...row, role_ids: punishmentRoleIds(row.role_ids) }));
}

export function endPunishment(id) {
  return getDb().prepare('UPDATE punishments SET active = 0 WHERE id = ?').run(id).changes;
}

/* ---------------- AI assistant history ---------------- */

export function loadAiHistory(key) {
  const row = getDb().prepare('SELECT messages FROM ai_history WHERE key = ?').get(String(key));
  if (!row) return [];
  try {
    const list = JSON.parse(row.messages);
    return Array.isArray(list) ? list.filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string') : [];
  } catch {
    return [];
  }
}

export function saveAiHistory(key, messages) {
  const list = Array.isArray(messages) ? messages.slice(-40) : [];
  getDb()
    .prepare(
      'INSERT INTO ai_history (key, messages, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET messages = excluded.messages, updated_at = excluded.updated_at'
    )
    .run(String(key), JSON.stringify(list).slice(0, 200_000), Date.now());
}

export function clearAiHistory(key) {
  return getDb().prepare('DELETE FROM ai_history WHERE key = ?').run(String(key)).changes;
}

export function addAudit({ guildId, kind, actorId = null, targetId = null, summary = '' }) {
  const result = getDb()
    .prepare('INSERT INTO audit_log (guild_id, kind, actor_id, target_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(guildId, kind, actorId, targetId, String(summary || '').slice(0, 500), Date.now());
  return Number(result.lastInsertRowid);
}

export function listAudit(guildId, limit = 100) {
  return getDb()
    .prepare('SELECT * FROM audit_log WHERE guild_id = ? ORDER BY id DESC LIMIT ?')
    .all(guildId, Math.min(Math.max(1, limit), 500));
}

export function getSession(sid) {
  return getDb().prepare('SELECT data, expires_at FROM sessions WHERE sid = ?').get(sid);
}

export function saveSession(sid, data, expiresAt) {
  getDb()
    .prepare(
      'INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at'
    )
    .run(sid, data, expiresAt);
}

export function touchSession(sid, expiresAt) {
  getDb().prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?').run(expiresAt, sid);
}

export function deleteSession(sid) {
  getDb().prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
}

export function pruneSessions() {
  try {
    return getDb().prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now()).changes;
  } catch {
    return 0;
  }
}

/* ---------------- Levels ---------------- */

export function getLevelRow(guildId, userId) {
  return getDb().prepare('SELECT * FROM levels WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
}

export function addLevelXp({ guildId, userId, xp = 0, messages = 0, voiceSeconds = 0 }) {
  getDb()
    .prepare(
      `INSERT INTO levels (guild_id, user_id, xp, messages, voice_seconds, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         xp = xp + excluded.xp,
         messages = messages + excluded.messages,
         voice_seconds = voice_seconds + excluded.voice_seconds,
         updated_at = excluded.updated_at`
    )
    .run(guildId, userId, Math.max(0, Math.round(xp)), Math.max(0, messages), Math.max(0, Math.round(voiceSeconds)), Date.now());
  return getLevelRow(guildId, userId);
}

export function listLevels(guildId, limit = 25) {
  return getDb()
    .prepare('SELECT * FROM levels WHERE guild_id = ? ORDER BY xp DESC LIMIT ?')
    .all(guildId, Math.min(Math.max(1, Number(limit) || 25), 200));
}

export function allLevelRows(guildId) {
  return getDb()
    .prepare('SELECT user_id, xp, messages, voice_seconds FROM levels WHERE guild_id = ? ORDER BY xp DESC')
    .all(guildId);
}

// Restores rows from a Discord-hosted backup without ever lowering progress.
export function importLevelRows(guildId, rows = []) {
  const statement = getDb().prepare(
    `INSERT INTO levels (guild_id, user_id, xp, messages, voice_seconds, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, user_id) DO UPDATE SET
       xp = MAX(levels.xp, excluded.xp),
       messages = MAX(levels.messages, excluded.messages),
       voice_seconds = MAX(levels.voice_seconds, excluded.voice_seconds),
       updated_at = excluded.updated_at`
  );
  let count = 0;
  for (const row of rows) {
    const userId = String(row?.user_id ?? row?.userId ?? '').trim();
    if (!userId) continue;
    const xp = Math.max(0, Math.round(Number(row?.xp) || 0));
    const messages = Math.max(0, Math.round(Number(row?.messages) || 0));
    const voiceSeconds = Math.max(0, Math.round(Number(row?.voice_seconds ?? row?.voiceSeconds) || 0));
    statement.run(guildId, userId, xp, messages, voiceSeconds, Date.now());
    count += 1;
  }
  return count;
}

/* ---------------- Staff points ---------------- */

export function getPointsRow(guildId, userId) {
  return getDb().prepare('SELECT * FROM staff_points WHERE guild_id = ? AND user_id = ?').get(guildId, userId);
}

export function addPoints({ guildId, userId, points = 0, builder = 0, weekPoints = 0, messages = 0, tickets = 0, giveaways = 0, weekKey = '' }) {
  const existing = getPointsRow(guildId, userId);
  const sameWeek = Boolean(weekKey) && existing?.week_key === weekKey;
  const row = {
    points: Number(existing?.points || 0) + (Number(points) || 0),
    builder: Number(existing?.builder_points || 0) + (Number(builder) || 0),
    week: (weekKey && !sameWeek ? 0 : Number(existing?.week_points || 0)) + (Number(weekPoints) || 0),
    weekKey: weekKey || existing?.week_key || '',
    messages: Number(existing?.messages || 0) + Math.max(0, messages),
    tickets: Number(existing?.tickets || 0) + Math.max(0, tickets),
    giveaways: Number(existing?.giveaways || 0) + Math.max(0, giveaways)
  };
  getDb()
    .prepare(
      `INSERT INTO staff_points (guild_id, user_id, points, builder_points, week_points, week_key, messages, tickets, giveaways, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         points = excluded.points,
         builder_points = excluded.builder_points,
         week_points = excluded.week_points,
         week_key = excluded.week_key,
         messages = excluded.messages,
         tickets = excluded.tickets,
         giveaways = excluded.giveaways,
         updated_at = excluded.updated_at`
    )
    .run(guildId, userId, row.points, row.builder, row.week, row.weekKey, row.messages, row.tickets, row.giveaways, Date.now());
  return getPointsRow(guildId, userId);
}

export function listPoints(guildId, { week = false, limit = 50 } = {}) {
  const column = week ? 'week_points' : 'points';
  return getDb()
    .prepare(`SELECT * FROM staff_points WHERE guild_id = ? ORDER BY ${column} DESC, updated_at DESC LIMIT ?`)
    .all(guildId, Math.min(Math.max(1, Number(limit) || 50), 200));
}

export function resetWeekPoints(guildId, weekKey) {
  return getDb()
    .prepare('UPDATE staff_points SET week_points = 0, week_key = ? WHERE guild_id = ?')
    .run(weekKey, guildId).changes;
}

export function addPointEvent({ guildId, userId, kind, amount, note = '' }) {
  getDb()
    .prepare('INSERT INTO point_events (guild_id, user_id, kind, amount, note, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(guildId, userId, kind, Number(amount) || 0, String(note || '').slice(0, 300), Date.now());
}

export function listPointEvents(guildId, userId, limit = 10) {
  return getDb()
    .prepare('SELECT * FROM point_events WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?')
    .all(guildId, userId, Math.min(Math.max(1, Number(limit) || 10), 100));
}

/* ---------------- Promotion codes ---------------- */

export function createPromoCode({ guildId, userId, code, kind = 'weekly' }) {
  const result = getDb()
    .prepare('INSERT INTO promo_codes (guild_id, user_id, code, kind, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(guildId, userId, code, kind, Date.now());
  return Number(result.lastInsertRowid);
}

export function findPromoCode(guildId, code) {
  return getDb()
    .prepare('SELECT * FROM promo_codes WHERE guild_id = ? AND code = ?')
    .get(guildId, String(code || '').trim().toUpperCase());
}

export function usePromoCode(id, channelId) {
  return getDb()
    .prepare('UPDATE promo_codes SET used_at = ?, used_channel = ? WHERE id = ? AND used_at IS NULL')
    .run(Date.now(), channelId, id).changes > 0;
}

export function latestPromoCode(guildId, userId) {
  return getDb()
    .prepare('SELECT * FROM promo_codes WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1')
    .get(guildId, userId);
}

/* ---------------- Reaction roles ---------------- */

export function addReactionRoleOption({ guildId, channelId, roleId, label, emoji = '', unique = false, mode = 'buttons' }) {
  const result = getDb()
    .prepare(
      'INSERT INTO reaction_roles (guild_id, channel_id, message_id, role_id, label, emoji, unique_group, mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(guildId, channelId, '', roleId, label, emoji, unique ? 1 : 0, mode, Date.now());
  return Number(result.lastInsertRowid);
}

export function setReactionRoleMessage(id, messageId) {
  return getDb().prepare('UPDATE reaction_roles SET message_id = ? WHERE id = ?').run(messageId, id).changes;
}

export function getReactionRoleOption(id) {
  return getDb().prepare('SELECT * FROM reaction_roles WHERE id = ?').get(Number(id)) || null;
}

export function deleteReactionRoleOption(id) {
  return Number(getDb().prepare('DELETE FROM reaction_roles WHERE id = ?').run(Number(id)).changes);
}

export function listReactionRoleOptionsByMessage(guildId, messageId) {
  return getDb()
    .prepare('SELECT * FROM reaction_roles WHERE guild_id = ? AND message_id = ? ORDER BY id')
    .all(guildId, messageId);
}

export function listReactionRolePanels(guildId) {
  const rows = getDb()
    .prepare('SELECT * FROM reaction_roles WHERE guild_id = ? AND message_id != ? ORDER BY message_id, id')
    .all(guildId, '');
  const panels = new Map();
  for (const row of rows) {
    if (!panels.has(row.message_id)) {
      panels.set(row.message_id, { messageId: row.message_id, channelId: row.channel_id, options: [] });
    }
    panels.get(row.message_id).options.push(row);
  }
  return [...panels.values()];
}

export function deleteReactionRolePanel(guildId, messageId) {
  const result = getDb()
    .prepare('DELETE FROM reaction_roles WHERE guild_id = ? AND message_id = ?')
    .run(guildId, messageId);
  return Number(result.changes);
}

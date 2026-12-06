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
  const file = path.join(env.dataDir, 'waffle.db');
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
    CREATE TABLE IF NOT EXISTS wafflepot_kicks (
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
  `);

  const vouchColumns = db.prepare('PRAGMA table_info(vouches)').all().map((column) => column.name);
  if (!vouchColumns.includes('target_id')) db.exec('ALTER TABLE vouches ADD COLUMN target_id TEXT');
  if (!vouchColumns.includes('kind')) db.exec("ALTER TABLE vouches ADD COLUMN kind TEXT NOT NULL DEFAULT 'vouch'");
  if (!vouchColumns.includes('removed')) db.exec('ALTER TABLE vouches ADD COLUMN removed INTEGER NOT NULL DEFAULT 0');
  db.exec('UPDATE vouches SET target_id = user_id WHERE target_id IS NULL');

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

export function createGiveaway({ guildId, channelId, messageId, hostId, title, prize, winners, endsAt }) {
  const result = getDb()
    .prepare(
      'INSERT INTO giveaways (guild_id, channel_id, message_id, host_id, title, prize, winners, ends_at, ended, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)'
    )
    .run(guildId, channelId, messageId || null, hostId, title, prize, winners, endsAt, Date.now());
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

/* ---------------- Wafflepot ---------------- */

export function wafflepotKicks(guildId) {
  return Number(getDb().prepare('SELECT kicks FROM wafflepot_kicks WHERE guild_id = ?').get(guildId)?.kicks || 0);
}

export function addWafflepotKick(guildId) {
  getDb()
    .prepare(
      'INSERT INTO wafflepot_kicks (guild_id, kicks) VALUES (?, 1) ON CONFLICT(guild_id) DO UPDATE SET kicks = kicks + 1'
    )
    .run(guildId);
  return wafflepotKicks(guildId);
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

import express from 'express';
import session from 'express-session';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../core/env.js';
import { getClient, isBotReady } from '../bot.js';
import {
  addAudit,
  addEntry,
  addLevelXp,
  addPoints,
  createGiveaway,
  ensureGuild,
  getMeta,
  getSettings,
  getGiveaway,
  guildStats,
  listAudit,
  loadAiHistory,
  listEntries,
  listGiveaways,
  listLevels,
  listPoints,
  listReactionRolePanels,
  deleteReactionRolePanel,
  listVouches,
  patchSettings,
  saveSettings,
  setMeta
} from '../core/db.js';
import {
  EMOJI_NAMES,
  durationToMs,
  isDuration,
  MAX_GIVEAWAY_MS,
  MIN_GIVEAWAY_MS
} from '../core/settings.js';
import { ensureFunctsAdminRole, uploadFunctsEmojis } from '../core/assets.js';
import { sendBroadcast } from '../features/webhook.js';
import { postTicketPanel } from '../features/tickets.js';
import {
  clearGiveawayWinner,
  endGiveaway,
  lockGiveawayWinner,
  pickGiveawayChannel,
  rerollGiveaway,
  resolvePresetWinner
} from '../features/giveaways.js';
import { levelSummary, refreshLevelsPanel, setupLevelsChannel } from '../features/levels.js';
import { postPromotionPanel, weekKey } from '../features/points.js';
import { backfillDefaultRole, giveAllRoles, roleAssignable } from '../features/member-role.js';
import { aiProviderLabels, aiReady, clearHistory, runAssistant } from '../features/ai.js';
import { postVouchPanel } from '../features/vouches.js';
import { postSuggestionPanel } from '../features/suggestions.js';
import { postNotifierPanel } from '../features/notifier.js';
import { postFunctspotPanel } from '../features/honeypot.js';
import { postDonutStatsPanel } from '../features/donutstats.js';
import { ensureFeatureChannels } from '../features/channels.js';
import { unprivateChannels } from '../features/channel-access.js';
import { backupAdminConfig, scheduleSettingsBackup } from '../features/levelbackup.js';
import {
  applyEffectivePresence,
  ensureVoiceChannel,
  fetchPolarMc,
  polarMcLabel,
  polarMcStatus,
  refreshPolarMc,
  removeVoiceChannel
} from '../features/polarmc.js';
import {
  getAdminConfig,
  guildOverview,
  isGuildAllowed,
  saveAdminConfig,
  validateBotProfile
} from '../features/admin.js';
import { SERVER_TEMPLATES, generateServer, generatorStatus, getLastRun, undoGeneration } from '../features/generator.js';
import { syncGuildStickies } from '../features/sticky.js';
import { commands } from '../commands/index.js';
import { giveawayComponents, giveawayEmbed, welcomePayload } from '../core/panels.js';
import { renderWelcomeCard } from '../core/cards.js';
import { AttachmentBuilder, PermissionFlagsBits } from 'discord.js';
import { SqliteSessionStore } from './session-store.js';
import { REMEMBER_COOKIE, REMEMBER_MAX_AGE, readRemember, seal } from './remember.js';
import { ADMIN_COOKIE, ADMIN_MAX_AGE, adminKeyMatches, readAdmin, sealAdmin } from './admin-auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const API = 'https://discord.com/api/v10';

const DEMO = {
  user: { id: '999000000000000001', username: 'functs_tester', global_name: 'Polar Tester', avatar: null },
  guild: {
    id: '900000000000000001',
    name: 'Polar Test Server',
    icon: null,
    owner: true,
    manageable: true,
    botPresent: true
  },
  channels: {
    general: '910000000000000001',
    welcome: '910000000000000002',
    tickets: '910000000000000003',
    vouches: '910000000000000004',
    suggestions: '910000000000000005',
    sticky: '910000000000000006',
    honeypot: '910000000000000007',
    notifier: '910000000000000008',
    log: '910000000000000009',
    announcements: '910000000000000010',
    staff: '910000000000000011',
    donutstats: '910000000000000012',
    staffMedia: '910000000000000013',
    staffLogs: '910000000000000014',
    levels: '910000000000000015',
    polarmcVoice: '910000000000000016',
    category: '910000000000000020'
  },
  roles: { staff: '920000000000000001', news: '920000000000000002', giveaway: '920000000000000003', members: '920000000000000004' }
};

const DEMO_ADMIN_GUILDS = [
  {
    id: '900000000000000001',
    name: 'Polar Test Server',
    icon: null,
    memberCount: 128,
    owner: 'functs_tester',
    joinedAt: Date.parse('2026-12-01T12:00:00Z')
  },
  {
    id: '900000000000000002',
    name: 'PolarMC | MacePVP',
    icon: null,
    memberCount: 8420,
    owner: '914000000000000001',
    joinedAt: Date.parse('2026-12-03T09:15:00Z')
  },
  {
    id: '900000000000000004',
    name: "Lonewolf's Hangout",
    icon: null,
    memberCount: 312,
    owner: '914000000000000002',
    joinedAt: Date.parse('2026-12-05T18:40:00Z')
  }
];

function demoMeta() {
  const text = (id, name, extra = {}) => ({ id, name, type: 0, parentId: null, position: 0, ...extra });
  return {
    channels: [
      { id: DEMO.channels.category, name: 'Polar Tickets', type: 4, parentId: null, position: 0 },
      text(DEMO.channels.general, 'general', { position: 1 }),
      text(DEMO.channels.welcome, 'welcome', { position: 2 }),
      text(DEMO.channels.tickets, 'open-a-ticket', { position: 3 }),
      text(DEMO.channels.vouches, 'vouches', { position: 4 }),
      text(DEMO.channels.suggestions, 'suggestions', { position: 5 }),
      text(DEMO.channels.sticky, 'rules', { position: 6 }),
      text(DEMO.channels.honeypot, 'ƒ︱functspot', { position: 7 }),
      text(DEMO.channels.notifier, 'notification-roles', { position: 8 }),
      text(DEMO.channels.log, 'functs-logs', { position: 9 }),
      text(DEMO.channels.announcements, '📢︱announcements', { position: 10 }),
      text(DEMO.channels.donutstats, '📊︱donutstats', { position: 11 }),
      text(DEMO.channels.staff, 'staff-chat', { position: 12 }),
      text(DEMO.channels.staffMedia, '🖼️︱staff-media', { position: 13 }),
      text(DEMO.channels.staffLogs, '📋︱staff-logs', { position: 14 }),
      text(DEMO.channels.levels, '🚀︱levels', { position: 15 }),
      { id: DEMO.channels.polarmcVoice, name: 'Players Online: 123', type: 2, parentId: null, position: 16 }
    ],
    roles: [
      { id: DEMO.roles.staff, name: 'Staff', color: '#C4C8CE', position: 5 },
      { id: DEMO.roles.news, name: 'Server News', color: '#3B82F6', position: 4 },
      { id: DEMO.roles.giveaway, name: 'Giveaway Pings', color: '#57F287', position: 3 },
      { id: DEMO.roles.members, name: 'Members', color: '#B5BAC1', position: 2 }
    ],
    emojis: EMOJI_NAMES,
    memberCount: 128,
    setup: { botPresent: true, adminRole: true, emojiCount: EMOJI_NAMES.length, commands: true }
  };
}

function seedDemoProgress() {
  if (getMeta('demo_levels') === '1') return;
  const sample = [
    ['950000000000010001', 4200],
    ['950000000000010002', 2500],
    ['950000000000010003', 1800],
    ['950000000000010004', 900],
    ['950000000000010005', 600],
    ['950000000000010006', 300],
    ['950000000000010007', 120],
    ['950000000000010008', 60]
  ];
  for (const [userId, xp] of sample) {
    addLevelXp({ guildId: DEMO.guild.id, userId, xp, messages: Math.round(xp / 20), voiceSeconds: xp * 6 });
  }
  const key = weekKey();
  addPoints({
    guildId: DEMO.guild.id,
    userId: DEMO.user.id,
    points: 18.5,
    weekPoints: 6.5,
    messages: 3200,
    tickets: 15,
    giveaways: 2,
    weekKey: key
  });
  sample.slice(0, 4).forEach(([userId], index) => {
    addPoints({
      guildId: DEMO.guild.id,
      userId,
      points: 12 - index * 2.5,
      weekPoints: 5 - index,
      messages: 1800 - index * 300,
      tickets: 8 - index,
      giveaways: 1,
      weekKey: key
    });
  });
  setMeta('demo_levels', '1');
}

function seedDemo() {
  ensureGuild(DEMO.guild.id);
  seedDemoProgress();
  const current = getSettings(DEMO.guild.id);
  if (!current.memberRoleId) {
    saveSettings(DEMO.guild.id, { ...current, memberRoleId: DEMO.roles.members });
  }
  const demoCurrent = getSettings(DEMO.guild.id);
  if (getMeta('demo_seeded') === '1') {
    if (!demoCurrent.levels?.channelId || !demoCurrent.polarmc?.voiceChannelId) {
      saveSettings(DEMO.guild.id, {
        ...demoCurrent,
        levels: {
          ...demoCurrent.levels,
          announceChannelId: demoCurrent.levels?.announceChannelId || DEMO.channels.levels,
          channelId: demoCurrent.levels?.channelId || DEMO.channels.levels
        },
        polarmc: {
          ...demoCurrent.polarmc,
          enabled: true,
          presence: true,
          voiceChannel: true,
          voiceChannelId: demoCurrent.polarmc?.voiceChannelId || DEMO.channels.polarmcVoice
        }
      });
    }
    return;
  }
  const settings = getSettings(DEMO.guild.id);
  settings.staffRoleId = DEMO.roles.staff;
  settings.memberRoleId = DEMO.roles.members;
  settings.logChannelId = DEMO.channels.log;
  settings.tickets.enabled = true;
  settings.tickets.panelChannelId = DEMO.channels.tickets;
  settings.tickets.staffRoleId = DEMO.roles.staff;
  settings.tickets.categoryId = DEMO.channels.category;
  settings.tickets.types = settings.tickets.types.map((type) => ({
    ...type,
    staffRoleId: DEMO.roles.staff,
    categoryId: DEMO.channels.category
  }));
  settings.welcome = {
    ...settings.welcome,
    enabled: true,
    channelId: DEMO.channels.welcome,
    message: 'Welcome {user} to **{server}**! You are member **#{count}**. Grab a role in <#910000000000000008>.'
  };
  settings.giveaways.pingRoleId = DEMO.roles.giveaway;
  settings.giveaways.channelId = DEMO.channels.announcements;
  settings.vouches.channelId = DEMO.channels.vouches;
  settings.vouches.panelChannelId = DEMO.channels.vouches;
  settings.suggestions.channelId = DEMO.channels.suggestions;
  settings.suggestions.panelChannelId = DEMO.channels.suggestions;
  settings.suggestions.staffRoleId = DEMO.roles.staff;
  settings.stickies = [
    {
      channelId: DEMO.channels.sticky,
      content:
        '📌 **Server rules**\n\n1. Be respectful.\n2. No advertising in DMs.\n3. Open a ticket for support.\n4. Have fun!'
    }
  ];
  settings.honeypot = {
    enabled: true,
    channelId: DEMO.channels.honeypot,
    action: 'timeout',
    timeoutMinutes: 1440,
    logChannelId: DEMO.channels.log
  };
  settings.notifier = {
    ...settings.notifier,
    channelId: DEMO.channels.notifier,
    roles: [
      { roleId: DEMO.roles.news, label: 'Server news', emoji: 'functs_bell' },
      { roleId: DEMO.roles.giveaway, label: 'Giveaway pings', emoji: 'functs_gift' }
    ]
  };
  settings.donutstats = { enabled: true, channelId: DEMO.channels.donutstats };
  settings.levels = {
    ...settings.levels,
    announceChannelId: DEMO.channels.levels,
    channelId: DEMO.channels.levels
  };
  settings.polarmc = {
    enabled: true,
    presence: true,
    voiceChannel: true,
    voiceChannelId: DEMO.channels.polarmcVoice
  };
  settings.welcome = { ...settings.welcome, card: true };
  settings.logging = { ...settings.logging, enabled: true, channelId: DEMO.channels.log };
  settings.moderation = { ...settings.moderation, logChannelId: DEMO.channels.log };
  settings.staff = {
    ...settings.staff,
    roleIds: [DEMO.roles.staff],
    chatChannelId: DEMO.channels.staff,
    announcementsChannelId: DEMO.channels.announcements,
    mediaChannelId: DEMO.channels.staffMedia,
    logsChannelId: DEMO.channels.log,
    ticketCategoryId: DEMO.channels.category
  };
  saveSettings(DEMO.guild.id, settings);
  if (!listAudit(DEMO.guild.id, 1).length) {
    addAudit({ guildId: DEMO.guild.id, kind: 'member-join', targetId: DEMO.user.id, summary: '@functs_tester joined the server' });
    addAudit({ guildId: DEMO.guild.id, kind: 'channel-create', targetId: DEMO.channels.announcements, summary: 'Channel #announcements created' });
    addAudit({ guildId: DEMO.guild.id, kind: 'command', actorId: DEMO.user.id, summary: '/giveaway used in #announcements' });
    addAudit({ guildId: DEMO.guild.id, kind: 'moderation-swear', targetId: '900000000000000099', summary: 'Swear filter removed a message (warning 1)' });
    addAudit({ guildId: DEMO.guild.id, kind: 'role-update', summary: 'Role @Staff permissions updated' });
  }

  const existing = listGiveaways(DEMO.guild.id);
  if (!existing.length) {
    const id = createGiveaway({
      guildId: DEMO.guild.id,
      channelId: DEMO.channels.announcements,
      hostId: DEMO.user.id,
      title: 'Giveaway',
      prize: '1x DonutAC client',
      winners: 1,
      endsAt: Date.now() + 4 * 86_400_000
    });
    for (let i = 0; i < 121; i += 1) {
      addEntry(id, `9500000000000${String(10000 + i).padStart(5, '0')}`);
    }
  }
  setMeta('demo_seeded', '1');
}

function avatarUrl(user) {
  if (!user?.avatar) return null;
  const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
}

function iconUrl(guild) {
  if (!guild?.icon) return null;
  const ext = guild.icon.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${ext}?size=128`;
}

const MANAGE_GUILD = 0x20n;
const ADMINISTRATOR = 0x8n;

function canManage(guild) {
  if (guild.owner) return true;
  try {
    const permissions = BigInt(guild.permissions || '0');
    return (permissions & MANAGE_GUILD) !== 0n || (permissions & ADMINISTRATOR) !== 0n;
  } catch {
    return false;
  }
}

function mapGuilds(list, client) {
  return list
    .filter((guild) => canManage(guild))
    .map((guild) => ({
      id: guild.id,
      name: guild.name,
      icon: iconUrl(guild),
      owner: Boolean(guild.owner),
      manageable: true,
      botPresent: client ? client.guilds.cache.has(guild.id) : false
    }))
    .sort((a, b) => Number(b.botPresent) - Number(a.botPresent) || a.name.localeCompare(b.name));
}

async function fetchDiscord(pathname, token, options = {}) {
  const response = await fetch(`${API}${pathname}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const error = new Error(`Discord API ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const REFRESH_CACHE_MS = 120_000;
const refreshInflight = new Map();
const refreshRotated = new Map();

/* Render's disk is wiped on every restart, so the SQLite session dies while the
   browser still holds its cookie. The remember cookie keeps the refresh token
   itself (encrypted), letting a fresh process rebuild the session. */
function exchangeRefreshToken(refreshToken) {
  if (!refreshToken || !env.oauthReady) return Promise.resolve(null);
  const cached = refreshRotated.get(refreshToken);
  if (cached && Date.now() - cached.at < REFRESH_CACHE_MS) return Promise.resolve({ token: cached.token });
  const inflight = refreshInflight.get(refreshToken);
  if (inflight) return inflight;
  const body = new URLSearchParams({
    client_id: env.clientId,
    client_secret: env.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken
  });
  const task = fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })
    .then(async (response) => {
      if (!response.ok) return { invalid: response.status < 500 && response.status !== 429 };
      return { token: await response.json() };
    })
    .catch(() => null)
    .then((result) => {
      if (result?.token?.access_token) {
        refreshRotated.set(refreshToken, { token: result.token, at: Date.now() });
        if (refreshRotated.size > 50) {
          const stale = [...refreshRotated.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 10);
          for (const [key] of stale) refreshRotated.delete(key);
        }
      }
      return result;
    })
    .finally(() => refreshInflight.delete(refreshToken));
  refreshInflight.set(refreshToken, task);
  return task;
}

function setRemember(res, refreshToken) {
  if (!refreshToken || !env.oauthReady) return;
  const value = seal({ r: refreshToken, e: Date.now() + REMEMBER_MAX_AGE }, env.sessionSecret);
  res.cookie(REMEMBER_COOKIE, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    maxAge: REMEMBER_MAX_AGE,
    path: '/'
  });
}

function clearRemember(res) {
  res.clearCookie(REMEMBER_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/'
  });
}

async function refreshAccessToken(req, res) {
  if (!req.session.refreshToken || !env.oauthReady) return false;
  const result = await exchangeRefreshToken(req.session.refreshToken);
  if (!result?.token?.access_token) {
    if (result?.invalid) {
      req.session.token = undefined;
      req.session.refreshToken = undefined;
      if (res) clearRemember(res);
    }
    return false;
  }
  req.session.token = result.token.access_token;
  if (result.token.refresh_token) {
    req.session.refreshToken = result.token.refresh_token;
    if (res) setRemember(res, result.token.refresh_token);
  }
  return true;
}

async function refreshGuilds(req, force = false, res = null) {
  if (req.session.demo) return req.session.guilds;
  if (!force && Date.now() - (req.session.guildsAt || 0) < 120_000) return req.session.guilds;
  if (!req.session.token && !(await refreshAccessToken(req, res))) return req.session.guilds;
  const apply = (guilds) => {
    req.session.guilds = mapGuilds(guilds, getClient());
    req.session.guildsAt = Date.now();
    return req.session.guilds;
  };
  try {
    return apply(await fetchDiscord('/users/@me/guilds', req.session.token));
  } catch (error) {
    if (error.status !== 401) throw error;
    if (!(await refreshAccessToken(req, res))) return req.session.guilds;
    return apply(await fetchDiscord('/users/@me/guilds', req.session.token));
  }
}

function guildMeta(guild) {
  if (!guild) return { channels: [], roles: [], emojis: [], memberCount: 0, setup: {} };
  const me = guild.members.me;
  const channels = [...guild.channels.cache.values()]
    .filter((channel) => [0, 4, 5].includes(channel.type))
    .map((channel) => ({
      id: channel.id,
      name: channel.name,
      type: channel.type,
      parentId: channel.parentId || null,
      position: channel.rawPosition ?? channel.position ?? 0
    }))
    .sort((a, b) => a.position - b.position);
  const roles = [...guild.roles.cache.values()]
    .filter((role) => role.id !== guild.id && !role.managed)
    .map((role) => ({ id: role.id, name: role.name, color: role.hexColor, position: role.position }))
    .sort((a, b) => b.position - a.position);
  const emojis = [...guild.emojis.cache.values()].map((emoji) => emoji.name);
  const adminRole = guild.roles.cache.some(
    (role) => (role.name === 'Polar Bot' || role.name === 'Functs Bot') && !role.managed
  );
  return {
    channels,
    roles,
    emojis,
    memberCount: guild.memberCount,
    setup: {
      botPresent: true,
      adminRole,
      emojiCount: EMOJI_NAMES.filter((name) => emojis.includes(name)).length,
      commands: Boolean(getMeta(`commands_${guild.id}`)),
      highestRole: me?.roles?.highest?.position ?? 0
    }
  };
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

const jsonLimit = express.json({ limit: '256kb' });
const imageLimit = express.json({ limit: '14mb' });

const WEB_IMAGE_PATTERN = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const WEB_MAX_IMAGES = 4;
const WEB_MAX_IMAGE_BYTES = 7 * 1024 * 1024;
const WEB_MAX_TOTAL_IMAGE_BYTES = 10 * 1024 * 1024;

function readWebImages(raw) {
  if (!Array.isArray(raw)) return [];
  const images = [];
  let total = 0;
  for (const entry of raw.slice(0, WEB_MAX_IMAGES * 2)) {
    if (images.length >= WEB_MAX_IMAGES) break;
    const match = String(entry || '').match(WEB_IMAGE_PATTERN);
    if (!match) continue;
    const bytes = Math.floor((match[2].length * 3) / 4);
    if (bytes > WEB_MAX_IMAGE_BYTES) continue;
    if (total + bytes > WEB_MAX_TOTAL_IMAGE_BYTES) break;
    total += bytes;
    images.push(String(entry));
  }
  return images;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: https://cdn.discordapp.com https://media.discordapp.net; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'"
    );
    next();
  });

  app.use(
    session({
      name: 'functs.sid',
      secret: env.sessionSecret,
      store: new SqliteSessionStore(),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.cookieSecure,
        maxAge: 90 * 86_400_000
      }
    })
  );

  if (env.demo) {
    seedDemo();
    app.get('/demo', (req, res) => {
      req.session.user = DEMO.user;
      req.session.demo = true;
      req.session.guilds = [{ ...DEMO.guild }];
      res.redirect('/dashboard');
    });
  } else {
    app.use(
      asyncHandler(async (req, res, next) => {
        if (req.session.user || !env.oauthReady) return next();
        if (/^\/(assets|js|css|fonts)\//.test(req.path) || req.path === '/favicon.ico') return next();
        const saved = readRemember(req.headers.cookie, env.sessionSecret);
        if (!saved) return next();
        const result = await exchangeRefreshToken(saved.r);
        if (!result?.token?.access_token) {
          if (result?.invalid) clearRemember(res);
          return next();
        }
        try {
          const token = result.token;
          const user = await fetchDiscord('/users/@me', token.access_token);
          const guilds = await fetchDiscord('/users/@me/guilds', token.access_token);
          req.session.user = {
            id: user.id,
            username: user.username,
            global_name: user.global_name || user.username,
            avatar: avatarUrl(user)
          };
          req.session.token = token.access_token;
          req.session.refreshToken = token.refresh_token || saved.r;
          req.session.demo = false;
          req.session.guilds = mapGuilds(guilds, getClient());
          req.session.guildsAt = Date.now();
          setRemember(res, req.session.refreshToken);
        } catch {
          clearRemember(res);
        }
        next();
      })
    );
  }

  const postHits = new Map();
  app.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    if (req.headers.origin) {
      const allowed = new Set([env.publicUrl, `${req.protocol}://${req.headers.host}`]);
      if (!allowed.has(req.headers.origin)) {
        return res.status(403).json({ error: 'Invalid origin.' });
      }
    }
    const key = req.ip || 'unknown';
    const entry = postHits.get(key) || { count: 0, reset: Date.now() + 60_000 };
    if (Date.now() > entry.reset) {
      entry.count = 0;
      entry.reset = Date.now() + 60_000;
    }
    entry.count += 1;
    postHits.set(key, entry);
    if (entry.count > 90) return res.status(429).json({ error: 'Too many requests, slow down.' });
    next();
  });

  function requireAuth(req, res, next) {
    if (!req.session.user) return res.status(401).json({ error: 'login_required' });
    next();
  }

  function guildAccess(req, res, next) {
    const settingsGuild = (req.session.guilds || []).find((guild) => guild.id === req.params.id);
    if (!settingsGuild) return res.status(403).json({ error: 'You do not have Manage Server in that server.' });
    req.guildEntry = settingsGuild;
    next();
  }

  function liveGuild(req, res) {
    const client = getClient();
    if (!client?.isReady()) {
      res.status(400).json({ error: 'Polar Bot is not connected yet. Add your token in .env and restart.' });
      return null;
    }
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild) {
      res.status(400).json({ error: 'Polar Bot is not in that server yet. Invite it first.' });
      return null;
    }
    return guild;
  }

  /* ---------- pages ---------- */

  app.get('/', (req, res) => {
    if (req.session.user) return res.redirect('/dashboard');
    res.sendFile(path.join(publicDir, 'index.html'));
  });
  app.get('/dashboard', (req, res) => {
    if (!req.session.user) return res.redirect('/?login=1');
    res.sendFile(path.join(publicDir, 'dashboard.html'));
  });
  app.get('/dashboard.html', (req, res) => res.redirect('/dashboard'));
  app.get('/admin', (req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.sendFile(path.join(publicDir, 'admin.html'));
  });
  app.get('/admin.html', (req, res) => res.redirect('/admin'));
  app.get('/favicon.ico', (req, res) => res.redirect('/assets/avatar.png'));

  /* ---------- auth ---------- */

  app.get('/auth/login', (req, res) => {
    if (!env.oauthReady) return res.redirect('/?error=oauth');
    const state = crypto.randomBytes(16).toString('hex');
    req.session.oauthState = state;
    const params = new URLSearchParams({
      client_id: env.clientId,
      redirect_uri: `${env.publicUrl}/auth/callback`,
      response_type: 'code',
      scope: 'identify guilds',
      state
    });
    res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
  });

  app.get(
    '/auth/callback',
    asyncHandler(async (req, res) => {
      if (!env.oauthReady) return res.redirect('/?error=oauth');
      if (!req.query.code || req.query.state !== req.session.oauthState) {
        return res.redirect('/?error=state');
      }
      delete req.session.oauthState;
      const body = new URLSearchParams({
        client_id: env.clientId,
        client_secret: env.clientSecret,
        grant_type: 'authorization_code',
        code: String(req.query.code),
        redirect_uri: `${env.publicUrl}/auth/callback`
      });
      const tokenResponse = await fetch(`${API}/oauth2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
      if (!tokenResponse.ok) return res.redirect('/?error=token');
      const token = await tokenResponse.json();
      const user = await fetchDiscord('/users/@me', token.access_token);
      const guilds = await fetchDiscord('/users/@me/guilds', token.access_token);
      req.session.user = {
        id: user.id,
        username: user.username,
        global_name: user.global_name || user.username,
        avatar: avatarUrl(user)
      };
      req.session.token = token.access_token;
      req.session.refreshToken = token.refresh_token || undefined;
      req.session.demo = false;
      req.session.guilds = mapGuilds(guilds, getClient());
      req.session.guildsAt = Date.now();
      setRemember(res, req.session.refreshToken);
      res.redirect('/dashboard');
    })
  );

  app.post('/auth/logout', (req, res) => {
    clearRemember(res);
    req.session.destroy(() => {
      res.clearCookie('functs.sid');
      res.json({ ok: true });
    });
  });

  app.use('/assets', express.static(path.join(env.root, 'assets'), { maxAge: '7d' }));
  app.get('/assets/functs-bg.png', (req, res) => res.sendFile(path.join(env.root, 'assets', 'functs-bg.png')));
  app.use(express.static(publicDir));
  app.use('/assets/emojis', express.static(env.emojiDir, { maxAge: '7d' }));

  /* ---------- session / config ---------- */

  app.get('/api/config', (req, res) => {
    res.json({
      oauthReady: env.oauthReady,
      demo: env.demo,
      botReady: isBotReady(),
      aiReady: aiReady(),
      aiProviders: aiProviderLabels(),
      clientId: env.clientId || null,
      supportServer: env.supportServer,
      publicUrl: env.publicUrl,
      permissions: '8'
    });
  });

  app.get(
    '/api/session',
    asyncHandler(async (req, res) => {
      if (!req.session.user) return res.json({ user: null, guilds: [], demo: env.demo });
      try {
        await refreshGuilds(req, req.query.refresh === '1', res);
      } catch (error) {
        console.warn('[web] guild refresh failed, using cached list:', error.message);
      }
      res.json({
        user: req.session.user,
        guilds: req.session.guilds || [],
        demo: Boolean(req.session.demo),
        botReady: isBotReady()
      });
    })
  );

  /* ---------- guild data ---------- */

  app.get(
    '/api/guilds/:id',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      ensureGuild(id);
      const settings = getSettings(id);
      const demo = Boolean(req.session.demo);
      let meta;
      let giveawayChannelId = '';
      let clientGuild = null;
      if (demo) {
        meta = demoMeta();
        giveawayChannelId = settings.giveaways.channelId || '';
      } else {
        const client = getClient();
        clientGuild = client?.guilds?.cache?.get(id) || null;
        meta = guildMeta(clientGuild);
        if (clientGuild) {
          const picked = await pickGiveawayChannel(clientGuild, settings);
          giveawayChannelId = picked?.id || '';
        }
      }
      const giveaways = [];
      for (const giveaway of listGiveaways(id)) {
        const row = {
          id: giveaway.id,
          title: giveaway.title,
          prize: giveaway.prize,
          winners: giveaway.winners,
          entries: giveaway.entries,
          ends_at: giveaway.ends_at,
          ended: Boolean(giveaway.ended),
          channel_id: giveaway.channel_id,
          host_id: giveaway.host_id,
          forced_winner: giveaway.forced_winner || '',
          entrants: []
        };
        if (!giveaway.ended) {
          const entryIds = listEntries(giveaway.id).slice(0, 100);
          let members = null;
          if (!demo && clientGuild && entryIds.length) {
            members = await clientGuild.members.fetch({ user: entryIds }).catch(() => null);
          }
          row.entrants = entryIds.map((userId) => {
            const member = members?.get?.(userId) || clientGuild?.members?.cache?.get?.(userId);
            return {
              id: userId,
              name: member?.displayName || member?.user?.username || `Member ${userId.slice(-4)}`
            };
          });
        }
        giveaways.push(row);
      }
      const levels = listLevels(id, 50).map((row) => ({ userId: row.user_id, ...levelSummary(row) }));
      const reactionRoles = listReactionRolePanels(id).map((panel) => ({
        messageId: panel.messageId,
        channelId: panel.channelId,
        url: `https://discord.com/channels/${id}/${panel.channelId}/${panel.messageId}`,
        roles: panel.options.map((option) => option.label)
      }));
      const mc = polarMcStatus();
      if (!demo && Date.now() - (mc.at || 0) > 120_000) fetchPolarMc().catch(() => null);
      res.json({
        guild: {
          ...req.guildEntry,
          memberCount: meta.memberCount,
          botPresent: demo ? true : Boolean(getClient()?.guilds?.cache?.has(id))
        },
        settings,
        giveawayChannelId,
        meta,
        stats: guildStats(id),
        giveaways,
        recentVouches: listVouches(id, 5),
        audit: listAudit(id, 80),
        levels,
        reactionRoles,
        points: listPoints(id, { week: false, limit: 50 }),
        pointsWeek: listPoints(id, { week: true, limit: 50 }),
        generator: demo ? { canUndo: false, canRedo: false } : generatorStatus(id),
        templates: SERVER_TEMPLATES.map(({ id: templateId, name, emoji, description }) => ({
          id: templateId,
          name,
          emoji,
          description
        })),
        polarmc: demo
          ? { ...mc, online: true, players: 123, max: 500, label: polarMcLabel(123), demo: true }
          : mc,
        demo
      });
    })
  );

  app.get(
    '/api/guilds/:id/audit',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      const limit = Number(req.query.limit) || 80;
      res.json({ ok: true, audit: listAudit(req.params.id, limit) });
    })
  );

  app.post(
    '/api/guilds/:id/roles/backfill',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const settings = getSettings(req.params.id);
      if (!settings.memberRoleId) return res.status(400).json({ error: 'Pick a default role first.' });
      if (req.session.demo) {
        const role = demoMeta().roles.find((entry) => entry.id === settings.memberRoleId);
        return res.json({ ok: true, demo: true, role: role?.name || 'Member', added: 124, checked: 128 });
      }
      const guild = liveGuild(req, res);
      if (!guild) return;
      let result;
      try {
        result = await backfillDefaultRole(guild, { includeBots: settings.roles.includeBots });
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      addAudit({
        guildId: req.params.id,
        kind: 'role-update',
        actorId: req.session.user.id,
        summary: `Default role @${result.role} given to ${result.added} members`
      });
      res.json({ ok: true, ...result });
    })
  );

  app.post(
    '/api/guilds/:id/roles/give-all',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
      if (!/^\d{16,22}$/.test(userId)) return res.status(400).json({ error: 'Enter a valid Discord user ID.' });
      if (req.session.demo) {
        return res.json({ ok: true, demo: true, user: 'functs_tester', userId, added: 4 });
      }
      const guild = liveGuild(req, res);
      if (!guild) return;
      let result;
      try {
        result = await giveAllRoles(guild, userId);
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      addAudit({
        guildId: req.params.id,
        kind: 'role-update',
        actorId: req.session.user.id,
        targetId: userId,
        summary: `Gave ${result.added} roles to <@${userId}>`
      });
      res.json({ ok: true, ...result });
    })
  );

  app.patch(
    '/api/guilds/:id/settings',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const { section, value } = req.body || {};
      const allowed = [
        'tickets',
        'welcome',
        'giveaways',
        'vouches',
        'suggestions',
        'stickies',
        'honeypot',
        'notifier',
        'donutstats',
        'moderation',
        'logging',
        'staff',
        'prefix',
        'levels',
        'polarmc',
        'points',
        'ai',
        'roles',
        'general'
      ];
      if (!allowed.includes(section)) return res.status(400).json({ error: 'Unknown settings section.' });

      let settings;
      if (section === 'general') {
        settings = patchSettings(req.params.id, 'staffRoleId', value?.staffRoleId);
        settings = patchSettings(req.params.id, 'logChannelId', value?.logChannelId);
      } else if (section === 'roles') {
        settings = patchSettings(req.params.id, 'memberRoleId', value?.defaultRoleId);
        settings = patchSettings(req.params.id, 'roles', { includeBots: Boolean(value?.includeBots) });
      } else {
        settings = patchSettings(req.params.id, section, value);
      }

      let backfilled = null;
      if (section === 'roles' && settings.memberRoleId) {
        if (req.session.demo) {
          const role = demoMeta().roles.find((entry) => entry.id === settings.memberRoleId);
          backfilled = { demo: true, role: role?.name || 'Member', added: 124, checked: 128 };
          addAudit({
            guildId: req.params.id,
            kind: 'role-update',
            actorId: req.session.user.id,
            summary: `Default role @${backfilled.role} given to ${backfilled.added} members`
          });
        } else {
          const client = getClient();
          const guild = client?.isReady() ? client.guilds.cache.get(req.params.id) : null;
          const role = guild?.roles.cache.get(settings.memberRoleId);
          if (!guild) {
            backfilled = { error: 'Polar Bot is not connected yet. The role will be given on join once it is online.' };
          } else if (!role) {
            backfilled = { error: 'That role no longer exists in this server.' };
          } else if (!roleAssignable(guild, role)) {
            backfilled = { error: `Move @${role.name} below Polar Bot's highest role, then try again.` };
          } else {
            const actorId = req.session.user.id;
            backfilled = { role: role.name, started: true };
            backfillDefaultRole(guild, { includeBots: settings.roles.includeBots })
              .then((result) =>
                addAudit({
                  guildId: req.params.id,
                  kind: 'role-update',
                  actorId,
                  summary: `Default role @${result.role} given to ${result.added} members`
                })
              )
              .catch((error) => console.warn('[dashboard] default role backfill:', error.message));
          }
        }
      }

      let synced = false;
      let polarmcResult = null;
      if (section === 'stickies' && !req.session.demo) {
        const client = getClient();
        if (client?.isReady()) {
          await syncGuildStickies(client, req.params.id).catch((error) =>
            console.warn('[dashboard] sticky sync:', error.message)
          );
          synced = true;
        }
      }
      if (!req.session.demo) {
        const client = getClient();
        const guild = client?.isReady() ? client.guilds.cache.get(req.params.id) : null;
        if (guild) {
          if (section === 'levels' && settings.levels?.channelId) {
            await refreshLevelsPanel(client, guild, settings).catch((error) =>
              console.warn('[dashboard] levels panel:', error.message)
            );
            synced = true;
          }
          if (section === 'polarmc') {
            try {
              polarmcResult =
                settings.polarmc.enabled && settings.polarmc.voiceChannel
                  ? await ensureVoiceChannel(guild)
                  : settings.polarmc.voiceChannelId
                    ? await removeVoiceChannel(guild)
                    : { ok: true, removed: false };
            } catch (error) {
              polarmcResult = { ok: false, error: error.message };
            }
            applyEffectivePresence(client);
            synced = true;
          }
          scheduleSettingsBackup(guild);
        } else if (section === 'polarmc') {
          applyEffectivePresence(client);
        }
      }
      res.json({ ok: true, settings, synced, backfilled, polarmc: polarmcResult });
    })
  );

  app.post(
    '/api/guilds/:id/levels/channel',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) {
        return res.json({
          ok: true,
          demo: true,
          channelId: DEMO.channels.levels,
          channelName: '🚀︱levels',
          created: true,
          posted: true
        });
      }
      const guild = liveGuild(req, res);
      if (!guild) return;
      let result;
      try {
        result = await setupLevelsChannel(guild, getClient());
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      addAudit({
        guildId: guild.id,
        kind: 'channel-update',
        actorId: req.session.user.id,
        summary: `Levels channel ${result.created ? 'created' : 'updated'} (#${result.channelName})`
      });
      scheduleSettingsBackup(guild);
      res.json(result);
    })
  );

  app.post(
    '/api/guilds/:id/polarmc/refresh',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) {
        return res.json({ ok: true, demo: true, online: true, players: 123, max: 500, label: polarMcLabel(123) });
      }
      const status = await refreshPolarMc(getClient()).catch(() => polarMcStatus());
      res.json({ ok: true, ...status });
    })
  );

  app.post(
    '/api/guilds/:id/panels/:kind',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) {
        return res.status(400).json({ error: 'Demo mode: connect the bot to post panels for real.' });
      }
      const guild = liveGuild(req, res);
      if (!guild) return;
      const kind = req.params.kind;
      const settings = getSettings(req.params.id);
      const requestedChannel = typeof req.body?.channelId === 'string' ? req.body.channelId : '';

      let message;
      if (kind === 'tickets') {
        const channelId = requestedChannel || settings.tickets.panelChannelId;
        message = await postTicketPanel(getClient(), guild, settings, channelId);
        if (requestedChannel && requestedChannel !== settings.tickets.panelChannelId) {
          settings.tickets.panelChannelId = requestedChannel;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'vouches') {
        const channelId = requestedChannel || settings.vouches.panelChannelId || settings.vouches.channelId;
        message = await postVouchPanel(getClient(), guild, {
          ...settings,
          vouches: {
            ...settings.vouches,
            channelId: settings.vouches.channelId || channelId,
            panelChannelId: channelId
          }
        });
        if (channelId && (!settings.vouches.channelId || !settings.vouches.panelChannelId)) {
          settings.vouches.channelId = settings.vouches.channelId || channelId;
          settings.vouches.panelChannelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'suggestions') {
        const channelId =
          requestedChannel || settings.suggestions.panelChannelId || settings.suggestions.channelId;
        message = await postSuggestionPanel(getClient(), guild, {
          ...settings,
          suggestions: {
            ...settings.suggestions,
            channelId: settings.suggestions.channelId || channelId,
            panelChannelId: channelId
          }
        });
        if (channelId && (!settings.suggestions.channelId || !settings.suggestions.panelChannelId)) {
          settings.suggestions.channelId = settings.suggestions.channelId || channelId;
          settings.suggestions.panelChannelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'notifier') {
        const channelId = requestedChannel || settings.notifier.channelId;
        message = await postNotifierPanel(getClient(), guild, {
          ...settings,
          notifier: { ...settings.notifier, channelId }
        });
        if (channelId && channelId !== settings.notifier.channelId) {
          settings.notifier.channelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'functspot') {
        const channelId = requestedChannel || settings.honeypot.channelId;
        message = await postFunctspotPanel(getClient(), guild, {
          ...settings,
          honeypot: { ...settings.honeypot, channelId }
        });
        if (channelId && channelId !== settings.honeypot.channelId) {
          settings.honeypot.channelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'donutstats') {
        const channelId = requestedChannel || settings.donutstats.channelId;
        message = await postDonutStatsPanel(getClient(), guild, {
          ...settings,
          donutstats: { ...settings.donutstats, channelId }
        });
        if (channelId && channelId !== settings.donutstats.channelId) {
          settings.donutstats.channelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else if (kind === 'promotion') {
        const channelId =
          requestedChannel || settings.points.promoteChannelId || settings.staff?.chatChannelId;
        message = await postPromotionPanel(getClient(), guild, settings, channelId);
        if (channelId && channelId !== settings.points.promoteChannelId) {
          settings.points.promoteChannelId = channelId;
          saveSettings(req.params.id, settings);
        }
      } else {
        return res.status(400).json({ error: 'Unknown panel type.' });
      }
      res.json({ ok: true, url: message.url });
    })
  );

  app.post(
    '/api/guilds/:id/stickies/post',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const client = getClient();
      await syncGuildStickies(client, req.params.id);
      res.json({ ok: true });
    })
  );

  app.post(
    '/api/guilds/:id/test/welcome',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const settings = getSettings(req.params.id);
      const channelId = settings.welcome.channelId;
      if (!channelId) return res.status(400).json({ error: 'Choose a welcome channel first.' });
      const channel = await guild.channels.fetch(channelId).catch(() => null);
      if (!channel?.isTextBased()) return res.status(400).json({ error: 'Welcome channel not found.' });
      const member =
        (await guild.members.fetch(req.session.user.id).catch(() => null)) || guild.members.me;
      let message;
      if (settings.welcome.card) {
        const card = await renderWelcomeCard({
          username: member.user.username,
          avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 256 }),
          memberCount: guild.memberCount,
          font: settings.welcome.font
        });
        message = await channel.send({
          content: `<@${member.id}>`,
          files: [new AttachmentBuilder(card, { name: 'welcome.png' })],
          allowedMentions: { users: [member.id] }
        });
      } else {
        message = await channel.send(welcomePayload(member, settings));
      }
      res.json({ ok: true, url: message.url });
    })
  );

  app.post(
    '/api/guilds/:id/messages',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const result = await sendBroadcast(getClient(), guild, { ...req.body, userId: req.session.user.id });
      res.json({ ok: true, url: result.message.url, viaWebhook: result.viaWebhook });
    })
  );

  app.post(
    '/api/guilds/:id/giveaways',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const settings = getSettings(req.params.id);
      const prize = String(req.body?.prize || '').trim().slice(0, 200);
      if (!prize) return res.status(400).json({ error: 'Enter a prize.' });
      const title = String(req.body?.title || 'Giveaway').trim().slice(0, 80) || 'Giveaway';
      const winners = Math.min(20, Math.max(1, Math.round(Number(req.body?.winners) || 1)));
      const duration = String(req.body?.duration || settings.giveaways.defaultDuration || '4d')
        .trim()
        .toLowerCase();
      if (!isDuration(duration)) {
        return res.status(400).json({ error: 'Duration must look like 10s, 30m, 12h, 4d or 1mo.' });
      }
      const ms = durationToMs(duration);
      if (ms < MIN_GIVEAWAY_MS || ms > MAX_GIVEAWAY_MS) {
        return res.status(400).json({ error: 'Duration must be between 10 seconds and 1 month.' });
      }
      const channel = await pickGiveawayChannel(guild, settings, { explicit: req.body?.channelId });
      if (!channel?.isTextBased?.()) {
        return res.status(400).json({ error: 'Pick a text channel for the giveaway.' });
      }
      let forcedWinner = null;
      if (String(req.body?.winnerId || '').trim()) {
        const preset = await resolvePresetWinner(guild, req.body.winnerId);
        if (preset.error) return res.status(400).json({ error: preset.error });
        forcedWinner = preset.userId;
      }
      const id = createGiveaway({
        guildId: guild.id,
        channelId: channel.id,
        hostId: req.session.user.id,
        title,
        prize,
        winners,
        endsAt: Date.now() + ms,
        forcedWinner
      });
      const giveaway = getGiveaway(id);
      const hostMember = await guild.members.fetch(req.session.user.id).catch(() => null);
      const embed = giveawayEmbed(guild, settings, giveaway, {
        count: 0,
        hostName: hostMember?.displayName || req.session.user.username
      });
      const pingRole = settings.giveaways.pingRoleId;
      const message = await channel
        .send({
          content: pingRole ? `<@&${pingRole}>` : undefined,
          embeds: [embed],
          components: giveawayComponents(guild, giveaway),
          allowedMentions: { roles: pingRole ? [pingRole] : [] }
        })
        .catch(() => null);
      if (!message) {
        return res.status(400).json({ error: 'I could not post the giveaway. Check my Send Messages permission there.' });
      }
      setGiveawayMessage(id, message.id);
      addAudit({
        guildId: guild.id,
        kind: 'command',
        actorId: req.session.user.id,
        summary: `Giveaway started from the dashboard in #${channel.name}`
      });
      res.json({ ok: true, id, url: message.url, forced: Boolean(forcedWinner) });
    })
  );

  app.post(
    '/api/guilds/:id/giveaways/:giveawayId/end',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const giveaway = getGiveaway(Number(req.params.giveawayId));
      if (!giveaway || giveaway.guild_id !== req.params.id) {
        return res.status(404).json({ error: 'Giveaway not found.' });
      }
      if (giveaway.ended) return res.status(400).json({ error: 'That giveaway already ended.' });
      const winners = await endGiveaway(getClient(), giveaway);
      res.json({ ok: true, winners });
    })
  );

  app.post(
    '/api/guilds/:id/giveaways/:giveawayId/reroll',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const giveaway = getGiveaway(Number(req.params.giveawayId));
      if (!giveaway || giveaway.guild_id !== req.params.id) {
        return res.status(404).json({ error: 'Giveaway not found.' });
      }
      if (!giveaway.ended) return res.status(400).json({ error: 'End the giveaway before rerolling.' });
      const winners = await rerollGiveaway(getClient(), giveaway);
      res.json({ ok: true, winners });
    })
  );

  app.post(
    '/api/guilds/:id/giveaways/:giveawayId/winner',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const giveaway = getGiveaway(Number(req.params.giveawayId));
      if (!giveaway || giveaway.guild_id !== req.params.id) {
        return res.status(404).json({ error: 'Giveaway not found.' });
      }
      const result = lockGiveawayWinner(giveaway, req.body?.userId);
      if (result.error) return res.status(400).json({ error: result.error });
      let name = '';
      if (!req.session.demo) {
        const guild = liveGuild(req, res);
        if (!guild) return;
        const member = await guild.members.fetch(result.userId).catch(() => null);
        name = member?.displayName || member?.user?.username || '';
        addAudit({
          guildId: req.params.id,
          kind: 'giveaway',
          actorId: req.session.user.id,
          summary: `Winner picked for "${giveaway.title}" (locked until it ends)`
        });
      }
      res.json({ ok: true, demo: Boolean(req.session.demo), userId: result.userId, name });
    })
  );

  app.delete(
    '/api/guilds/:id/giveaways/:giveawayId/winner',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      const giveaway = getGiveaway(Number(req.params.giveawayId));
      if (!giveaway || giveaway.guild_id !== req.params.id) {
        return res.status(404).json({ error: 'Giveaway not found.' });
      }
      const result = clearGiveawayWinner(giveaway);
      if (result.error) return res.status(400).json({ error: result.error });
      if (!req.session.demo) {
        const guild = liveGuild(req, res);
        if (!guild) return;
        addAudit({
          guildId: req.params.id,
          kind: 'giveaway',
          actorId: req.session.user.id,
          summary: `Winner pick cleared for "${giveaway.title}"`
        });
      }
      res.json({ ok: true, demo: Boolean(req.session.demo) });
    })
  );

  app.post(
    '/api/guilds/:id/setup/repair',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      let roleCreated = false;
      let emojiUploaded = 0;
      try {
        const role = await ensureFunctsAdminRole(guild);
        roleCreated = role.created;
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      try {
        const emoji = await uploadFunctsEmojis(guild);
        emojiUploaded = emoji.uploaded.length;
      } catch {
        /* reported below via meta */
      }
      try {
        await guild.commands.set(commands.map((command) => command.data.toJSON()));
        setMeta(`commands_${guild.id}`, String(Date.now()));
      } catch {
        /* commands can fail without applications.commands scope */
      }
      let channelsCreated = [];
      try {
        const result = await ensureFeatureChannels(guild, { force: true });
        channelsCreated = result.created || [];
      } catch (error) {
        console.warn('[dashboard] channels:', error.message);
      }
      res.json({ ok: true, roleCreated, emojiUploaded, channelsCreated, setup: guildMeta(guild).setup });
    })
  );

  app.post(
    '/api/guilds/:id/generate',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const scope = ['all', 'channels', 'roles'].includes(req.body?.scope) ? req.body.scope : 'all';
      const keepChannels = Boolean(req.body?.keepChannels);
      const keepRoles = Boolean(req.body?.keepRoles);
      const destructive = (scope !== 'roles' && !keepChannels) || (scope !== 'channels' && !keepRoles);
      if (destructive && String(req.body?.confirm || '') !== 'DELETE-ALL') {
        return res.status(400).json({
          error: 'Type DELETE-ALL to confirm. This deletes channels and/or roles first.'
        });
      }
      const template = SERVER_TEMPLATES.some((entry) => entry.id === req.body?.template)
        ? req.body.template
        : 'community';
      const result = await generateServer(guild, { scope, keepChannels, keepRoles, template });
      res.json({ ok: true, ...result });
    })
  );

  app.post(
    '/api/guilds/:id/channels/unprivate',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) {
        return res.json({ ok: true, demo: true, changed: 11, alreadyPublic: 2, keptPrivate: 4, failed: 0, total: 17 });
      }
      const guild = liveGuild(req, res);
      if (!guild) return;
      if (!guild.members?.me?.permissions?.has?.(PermissionFlagsBits.ManageChannels)) {
        return res.status(400).json({ error: 'Polar Bot needs Manage Channels to change channel visibility.' });
      }
      const result = await unprivateChannels(guild, getSettings(guild.id));
      addAudit({
        guildId: guild.id,
        kind: 'channel-update',
        actorId: req.session.user.id,
        summary: `Unprivated channels — opened ${result.changed}, kept ${result.keptPrivate} staff/private hidden`
      });
      res.json({ ok: true, ...result });
    })
  );

  app.post(
    '/api/guilds/:id/generator/undo',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const result = await undoGeneration(guild);
      if (!result.ok) return res.status(400).json({ error: result.reason });
      res.json(result);
    })
  );

  app.post(
    '/api/guilds/:id/generator/redo',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot first.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      const last = getLastRun(req.params.id);
      if (!last) return res.status(400).json({ error: 'There is no generator run to repeat.' });
      const destructive =
        (last.scope !== 'roles' && !last.keepChannels) || (last.scope !== 'channels' && !last.keepRoles);
      if (destructive) {
        return res.status(400).json({
          error: 'The last run deleted channels or roles. Use Run generator with DELETE-ALL to repeat it.'
        });
      }
      const result = await generateServer(guild, {
        scope: last.scope,
        keepChannels: last.keepChannels,
        keepRoles: last.keepRoles,
        template: last.template || 'community'
      });
      res.json({ ok: true, ...result });
    })
  );

  app.post(
    '/api/guilds/:id/assistant',
    requireAuth,
    guildAccess,
    imageLimit,
    asyncHandler(async (req, res) => {
      if (req.session.demo) return res.status(400).json({ error: 'Demo mode: connect the bot to use the assistant.' });
      const guild = liveGuild(req, res);
      if (!guild) return;
      if (!aiReady()) {
        return res.status(400).json({ error: 'The assistant needs AI_API_KEY or GROQ_API_KEY in the bot environment.' });
      }
      const images = readWebImages(req.body?.images);
      const prompt = String(req.body?.prompt || '').trim();
      if (!prompt && !images.length) return res.status(400).json({ error: 'Type a message first.' });
      if (prompt.length > 2000) return res.status(400).json({ error: 'Keep the message under 2000 characters.' });
      const actor =
        (await guild.members.fetch(req.session.user.id).catch(() => null)) ||
        { id: req.session.user.id, tag: req.session.user.username };
      const { reply, actions, provider } = await runAssistant({
        guild,
        actor,
        prompt: prompt || 'Look at the screenshot I sent and tell me what you see.',
        images,
        historyKey: `${guild.id}:web:${req.session.user.id}`
      });
      res.json({ ok: true, reply, actions, provider });
    })
  );

  app.get(
    '/api/guilds/:id/assistant/history',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      const messages = loadAiHistory(`${req.params.id}:web:${req.session.user.id}`);
      res.json({
        ok: true,
        messages: messages.map((item) => ({ role: item.role === 'assistant' ? 'bot' : 'user', text: item.content }))
      });
    })
  );

  app.post(
    '/api/guilds/:id/assistant/reset',
    requireAuth,
    guildAccess,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const cleared = clearHistory(`${req.params.id}:web:${req.session.user.id}`);
      res.json({ ok: true, cleared: Boolean(cleared) });
    })
  );

  app.delete(
    '/api/guilds/:id/reactionroles/:messageId',
    requireAuth,
    guildAccess,
    asyncHandler(async (req, res) => {
      const panel = listReactionRolePanels(req.params.id).find((item) => item.messageId === req.params.messageId);
      if (!panel) return res.status(404).json({ error: 'That reaction-role panel was not found.' });
      deleteReactionRolePanel(req.params.id, panel.messageId);
      const guild = getClient()?.guilds?.cache?.get(req.params.id);
      const channel = guild?.channels?.cache?.get(panel.channelId);
      const message = await channel?.messages?.fetch(panel.messageId).catch(() => null);
      if (message) await message.delete().catch(() => null);
      res.json({ ok: true });
    })
  );

  /* ---------- admin panel ---------- */

  const adminAttempts = new Map();
  const demoLeft = new Set();
  const demoStart = Date.now();

  function adminAuthed(req) {
    if (readAdmin(req.headers.cookie, env.sessionSecret)) return true;
    const header = req.headers['x-admin-key'];
    return typeof header === 'string' && adminKeyMatches(header, env.adminKey);
  }

  function requireAdmin(req, res, next) {
    if (adminAuthed(req)) return next();
    res.status(401).json({ error: 'admin_login_required' });
  }

  function adminOverviewPayload() {
    const config = getAdminConfig();
    if (env.demo) {
      const guilds = DEMO_ADMIN_GUILDS.filter((guild) => !demoLeft.has(guild.id)).map((guild) => ({
        ...guild,
        allowed: isGuildAllowed(guild.id, config)
      }));
      return {
        demo: true,
        bot: {
          id: DEMO.user.id,
          username: config.username,
          application: 'Polar Bot',
          avatar: '/assets/avatar.png',
          ready: true,
          ping: 24,
          uptimeSeconds: Math.floor((Date.now() - demoStart) / 1000)
        },
        totals: { servers: guilds.length, members: guilds.reduce((sum, item) => sum + item.memberCount, 0) },
        config,
        guilds
      };
    }
    const client = getClient();
    const ready = Boolean(client?.isReady());
    const guilds = ready ? guildOverview(client, config) : [];
    let avatar = null;
    try {
      avatar = client?.user?.displayAvatarURL?.({ size: 128 }) || null;
    } catch {
      avatar = null;
    }
    return {
      demo: false,
      bot: {
        id: client?.user?.id || null,
        username: client?.user?.username || config.username,
        application: client?.application?.name || client?.user?.username || 'Polar Bot',
        avatar,
        ready,
        ping: Math.round(client?.ws?.ping || 0),
        uptimeSeconds: Math.floor(process.uptime())
      },
      totals: { servers: guilds.length, members: guilds.reduce((sum, item) => sum + (item.memberCount || 0), 0) },
      config,
      guilds
    };
  }

  async function persistAdminConfig(config) {
    if (env.demo) return;
    const client = getClient();
    if (client?.isReady()) await backupAdminConfig(client, config).catch(() => null);
  }

  app.get('/api/admin/session', (req, res) => {
    res.json({ authed: adminAuthed(req), demo: env.demo });
  });

  app.post('/api/admin/login', jsonLimit, (req, res) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const entry = adminAttempts.get(ip) || { count: 0, reset: now + 5 * 60_000 };
    if (now > entry.reset) {
      entry.count = 0;
      entry.reset = now + 5 * 60_000;
    }
    entry.count += 1;
    adminAttempts.set(ip, entry);
    if (entry.count > 10) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
    if (!adminKeyMatches(String(req.body?.key ?? ''), env.adminKey)) {
      return res.status(401).json({ error: 'Wrong key.' });
    }
    adminAttempts.delete(ip);
    res.cookie(ADMIN_COOKIE, sealAdmin(env.sessionSecret), {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.cookieSecure,
      maxAge: ADMIN_MAX_AGE,
      path: '/'
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (req, res) => {
    res.clearCookie(ADMIN_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, (req, res) => {
    res.json(adminOverviewPayload());
  });

  app.post(
    '/api/admin/private',
    requireAdmin,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const privateMode = Boolean(req.body?.privateMode);
      if (env.demo) {
        const ids = DEMO_ADMIN_GUILDS.filter((guild) => !demoLeft.has(guild.id)).map((guild) => guild.id);
        saveAdminConfig({ privateMode, allowedGuildIds: privateMode ? ids : [] });
        return res.json(adminOverviewPayload());
      }
      const client = getClient();
      let ids = [];
      if (privateMode) {
        if (!client?.isReady()) return res.status(400).json({ error: 'Polar Bot is not connected yet.' });
        ids = [...client.guilds.cache.keys()];
      }
      const config = saveAdminConfig({ privateMode, allowedGuildIds: ids });
      await persistAdminConfig(config);
      res.json(adminOverviewPayload());
    })
  );

  app.post(
    '/api/admin/guilds/:id/leave',
    requireAdmin,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const id = String(req.params.id || '');
      if (!/^\d{16,22}$/.test(id)) return res.status(400).json({ error: 'Invalid server ID.' });
      if (env.demo) {
        if (!DEMO_ADMIN_GUILDS.some((guild) => guild.id === id) || demoLeft.has(id)) {
          return res.status(404).json({ error: 'Polar Bot is not in that server.' });
        }
        demoLeft.add(id);
        const current = getAdminConfig();
        saveAdminConfig({ allowedGuildIds: current.allowedGuildIds.filter((item) => item !== id) });
        return res.json(adminOverviewPayload());
      }
      const client = getClient();
      if (!client?.isReady()) return res.status(400).json({ error: 'Polar Bot is not connected yet.' });
      const guild = client.guilds.cache.get(id);
      if (!guild) return res.status(404).json({ error: 'Polar Bot is not in that server.' });
      const name = guild.name;
      try {
        await guild.leave();
      } catch (error) {
        return res.status(400).json({ error: `Could not remove Polar Bot: ${error.message}` });
      }
      const current = getAdminConfig();
      const config = saveAdminConfig({ allowedGuildIds: current.allowedGuildIds.filter((item) => item !== id) });
      await persistAdminConfig(config);
      console.log(`[admin] removed Polar Bot from ${name} (${id})`);
      res.json(adminOverviewPayload());
    })
  );

  app.post(
    '/api/admin/profile',
    requireAdmin,
    jsonLimit,
    asyncHandler(async (req, res) => {
      const parsed = validateBotProfile(req.body || {});
      if (parsed.error) return res.status(400).json({ error: parsed.error });
      if (!env.demo) {
        const client = getClient();
        if (!client?.isReady()) return res.status(400).json({ error: 'Polar Bot is not connected yet.' });
        if (client.user.username !== parsed.username) {
          try {
            await client.user.setUsername(parsed.username);
          } catch (error) {
            return res.status(400).json({ error: `Discord refused the username: ${error.message}` });
          }
        }
        const config = saveAdminConfig({ username: parsed.username, presence: parsed.presence });
        applyEffectivePresence(client);
        await persistAdminConfig(config);
        return res.json(adminOverviewPayload());
      }
      saveAdminConfig({ username: parsed.username, presence: parsed.presence });
      res.json(adminOverviewPayload());
    })
  );

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found.' });
    res.status(404).sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error('[web]', error);
    res.status(500).json({ error: error.message || 'Unexpected server error.' });
  });

  return app;
}

export async function startWeb() {
  const app = createApp();
  return new Promise((resolve, reject) => {
    const server = app.listen(env.port, () => {
      console.log(`[web] http://localhost:${env.port}`);
      resolve(server);
    });
    server.on('error', reject);
  });
}

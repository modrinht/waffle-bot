import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getMeta, getSettings, saveSettings, setMeta } from '../core/db.js';
import { hexToInt } from '../core/settings.js';
import { postLevelsPanel } from './levels.js';

const P = PermissionFlagsBits;
const REASON = 'Polar Bot server generator';
const UNDO_REASON = 'Polar Bot generator undo';

const undoKey = (guildId) => `generator_undo_${guildId}`;
const lastKey = (guildId) => `generator_last_${guildId}`;

const STAFF_SEND = [
  P.ViewChannel,
  P.SendMessages,
  P.SendMessagesInThreads,
  P.ReadMessageHistory,
  P.AddReactions,
  P.EmbedLinks,
  P.AttachFiles,
  P.UseExternalEmojis,
  P.UseExternalStickers
];

const STAFF_MANAGE = [...STAFF_SEND, P.ManageMessages, P.ManageWebhooks, P.ManageThreads, P.MentionEveryone];

const READ_DENY = [
  P.SendMessages,
  P.SendMessagesInThreads,
  P.CreatePublicThreads,
  P.CreatePrivateThreads,
  P.AddReactions,
  P.AttachFiles,
  P.MentionEveryone
];

const ACCESS = {
  read: 'read',
  chat: 'chat',
  media: 'media',
  staff: 'staff'
};

export const SERVER_PLAN = {
  categories: [
    {
      name: '📁︱General',
      staffOnly: false,
      channels: [
        { key: 'announcements', name: '📢︱announcements', access: ACCESS.read },
        { key: 'sub-announcements', name: '📢︱sub-announcements', access: ACCESS.read },
        { key: 'rules', name: '📋︱rules', access: ACCESS.read },
        { key: 'welcome', name: '👋︱welcome', access: ACCESS.read },
        { key: 'boosts', name: '💎︱boosts', access: ACCESS.read },
        { key: 'role-info', name: '📋︱role-info', access: ACCESS.read },
        { key: 'applications', name: '📋︱applications', access: ACCESS.read },
        { key: 'tickets', name: '🎫︱tickets', access: ACCESS.read },
        { key: 'giveaways', name: '🎉︱giveaways', access: ACCESS.read },
        { key: 'daily-giveaways', name: '🎉︱daily-giveaways', access: ACCESS.read },
        { key: 'proof', name: '🏅︱proof', access: ACCESS.read },
        { key: 'uploads', name: '🧸︱uploads', access: ACCESS.media },
        { key: 'streams', name: '🔴︱streams', access: ACCESS.read },
        { key: 'video-suggestions', name: '🟢︱video-suggestions', access: ACCESS.chat, slowmode: 10 }
      ]
    },
    {
      name: '🗂️︱Channel',
      staffOnly: false,
      channels: [
        { key: 'chat', name: '💬︱chat', access: ACCESS.chat, slowmode: 3 },
        { key: 'commands', name: '🛠️︱commands', access: ACCESS.read },
        { key: 'stream-memes', name: '🎬︱stream-memes', access: ACCESS.media, slowmode: 5 },
        { key: 'self-promo', name: '👋︱self-promo', access: ACCESS.chat, slowmode: 60 },
        { key: 'level', name: '🚀︱level', access: ACCESS.read },
        { key: 'event', name: '🏅︱event', access: ACCESS.read },
        { key: 'temp-chat', name: '❌︱temp-chat', access: ACCESS.chat, slowmode: 5 },
        { key: 'spawner-prices', name: '💵︱spawner-prices', access: ACCESS.read },
        { key: 'packs', name: '🗂️︱packs', access: ACCESS.read },
        { key: 'market', name: '🏪︱market', access: ACCESS.media, slowmode: 15 },
        { key: 'staff-market', name: '🟩︱staff-market', access: ACCESS.staff },
        { key: 'are-we-legit', name: '✅︱are-we-legit', access: ACCESS.read },
        { key: 'vouches', name: '✅︱vouches', access: ACCESS.read },
        { key: 'staff-vouches', name: '🏅︱staff-vouches', access: ACCESS.staff }
      ]
    },
    {
      name: '🛠️︱Staff',
      staffOnly: true,
      channels: [
        { key: 'staff-chat', name: '💬︱staff-chat', access: ACCESS.staff },
        { key: 'staff-announcements', name: '📢︱staff-announcements', access: ACCESS.staff, slowmode: 10 },
        { key: 'staff-media', name: '🖼️︱staff-media', access: ACCESS.staff },
        { key: 'staff-logs', name: '📋︱staff-logs', access: ACCESS.staff },
        { key: 'staff-promote', name: '🏆︱staff-promote', access: ACCESS.staff }
      ]
    },
    {
      name: '🎫︱Tickets',
      staffOnly: true,
      channels: []
    }
  ],
  roles: [
    { name: '👑 Owner', color: '#F1C40F', perms: [P.Administrator], hoist: true, staff: true },
    { name: '🏆 Executive Manager', color: '#E74C3C', perms: [P.Administrator], hoist: true, staff: true },
    { name: '🔵 Head Administrator', color: '#3498DB', perms: [P.Administrator], hoist: true, staff: true },
    { name: '🔵 Administrator', color: '#2980B9', perms: [P.Administrator], hoist: true, staff: true },
    {
      name: '🔧 Senior Moderator',
      color: '#E67E22',
      perms: [P.ViewAuditLog, P.KickMembers, P.ModerateMembers, P.ManageMessages, P.ManageNicknames],
      hoist: true,
      staff: true
    },
    {
      name: '🟡 Moderator',
      color: '#F1C40F',
      perms: [P.ViewAuditLog, P.ModerateMembers, P.ManageMessages, P.ManageNicknames],
      hoist: true,
      staff: true
    },
    { name: '🔵 Senior Helper', color: '#3498DB', perms: [P.ViewAuditLog, P.ManageMessages, P.ManageNicknames], hoist: true, staff: true },
    { name: '🟢 Helper', color: '#2ECC71', perms: [P.ManageMessages], hoist: true, staff: true },
    { name: '🟢 Trial Staff', color: '#27AE60', perms: [], hoist: true, staff: true },
    { name: '🔨 Trial Builder', color: '#27AE60', perms: [], hoist: true, builder: true },
    { name: '🔨 T1 Builder', color: '#2ECC71', perms: [], hoist: true, builder: true },
    { name: '🔨 T2 Builder', color: '#1ABC9C', perms: [], hoist: true, builder: true },
    { name: '🔨 T3 Builder', color: '#16A085', perms: [], hoist: true, builder: true },
    { name: '⚪ Staff Team', color: '#95A5A6', perms: [], hoist: true, staff: true },
    { name: '🎉 Giveaway Manager', color: '#9B59B6', perms: [P.ManageMessages], hoist: true },
    { name: '⚪ Exclusive Sponsor', color: '#E5E5E5', perms: [], hoist: true },
    { name: '⚪ Diamond Sponsor', color: '#B9F2FF', perms: [], hoist: true },
    { name: '⚪ Gold Sponsor', color: '#FFD700', perms: [], hoist: true },
    { name: '⚪ Silver Sponsor', color: '#C0C0C0', perms: [], hoist: true },
    { name: '⚪ Bronze Sponsor', color: '#CD7F32', perms: [], hoist: true },
    { name: '🏅 Giveaway Winner', color: '#F1C40F', perms: [] },
    { name: '🎨 Content Creator', color: '#E91E63', perms: [P.EmbedLinks, P.AttachFiles], hoist: true, mentionable: true },
    { name: '🔵 Member', color: '#3498DB', perms: [], member: true },
    { name: '🔔 Giveaway Pings', color: '#57F287', perms: [], mentionable: true },
    { name: '📢 Announcement Pings', color: '#C4C8CE', perms: [], mentionable: true },
    { name: '🎉 Event Pings', color: '#EB459E', perms: [], mentionable: true },
    { name: '🏆 Big Giveaway Pings', color: '#FEE75C', perms: [], mentionable: true },
    { name: '🎬 Stream Pings', color: '#9146FF', perms: [], mentionable: true },
    { name: '🌟 Community Updates', color: '#5865F2', perms: [], mentionable: true },
    { name: '🔵 Sponsor Pings', color: '#3BA55D', perms: [], mentionable: true },
    { name: '🎉 Giveaway Perms', color: '#E67E22', perms: [P.ManageMessages] },
    { name: '📋 Shop Updates', color: '#F1C40F', perms: [], mentionable: true },
    { name: '🏪 Market Trader', color: '#2ECC71', perms: [] },
    { name: '💎 VIP', color: '#EB459E', perms: [], hoist: true, mentionable: true },
    { name: '🏆 Promote Opportunity', color: '#F1C40F', perms: [], hoist: true, promote: true },
    { name: '🌱 Level 1 | Rookie', color: '#57F287', perms: [] },
    { name: '🍯 Level 5 | Beginner', color: '#1ABC9C', perms: [] },
    { name: '🍦 Level 10 | Grinder', color: '#E67E22', perms: [] },
    { name: '⚔️ Level 15 | Warrior', color: '#ED4245', perms: [] },
    { name: '🔥 Level 20 | Rising Star', color: '#E67E22', perms: [] },
    { name: '💰 Level 25 | Money Maker', color: '#992D22', perms: [] },
    { name: '💎 Level 30 | Elite', color: '#EB459E', perms: [] },
    { name: '⚡ Level 35 | Veteran', color: '#9B59B6', perms: [] },
    { name: '🌞 Level 40 | Legend', color: '#57F287', perms: [] },
    { name: '🏆 Level 50 | Champion', color: '#EB459E', perms: [] },
    { name: '🪃 Level 100 | Immortal', color: '#C4C8CE', perms: [] },
    { name: '🪽 Level 125 | Divine', color: '#FEE75C', perms: [] },
    { name: '🌐 NA EAST', color: '#3498DB', perms: [], mentionable: true },
    { name: '🌐 EUROPE', color: '#2ECC71', perms: [], mentionable: true }
  ]
};

const isStaffRole = (spec) => Boolean(spec.staff);

const DEFAULT_TEMPLATE_PLAN = { categories: SERVER_PLAN.categories, roles: SERVER_PLAN.roles };

// Five templates, all with the same generator options. Every template shares
// the current channel/role plan until each one gets its own channel list.
export const SERVER_TEMPLATES = [
  {
    id: 'community',
    name: 'Community Server',
    emoji: '🏠',
    description: 'Announcements, chat, media, staff and ticket channels for a general community.',
    plan: DEFAULT_TEMPLATE_PLAN
  },
  {
    id: 'gaming',
    name: 'Gaming & Events',
    emoji: '🎮',
    description: 'Clipped layout for gaming servers with events, streams and giveaways.',
    plan: DEFAULT_TEMPLATE_PLAN
  },
  {
    id: 'market',
    name: 'Market & Trading',
    emoji: '🏪',
    description: 'Vouches, proof, market and price channels for trading servers.',
    plan: DEFAULT_TEMPLATE_PLAN
  },
  {
    id: 'creators',
    name: 'Content Creators',
    emoji: '🎬',
    description: 'Streams, uploads, self-promo and sponsor channels for creators.',
    plan: DEFAULT_TEMPLATE_PLAN
  },
  {
    id: 'minimal',
    name: 'Minimal Starter',
    emoji: '🌱',
    description: 'A small, simple server layout with just the essentials.',
    plan: DEFAULT_TEMPLATE_PLAN
  }
];

export function getServerTemplate(id) {
  return SERVER_TEMPLATES.find((template) => template.id === id) || SERVER_TEMPLATES[0];
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

function staffCategoryOverwrites(guild, staffRoleIds) {
  const overwrites = [{ id: guild.roles.everyone.id, deny: [P.ViewChannel] }];
  for (const id of staffRoleIds) overwrites.push({ id, allow: [...STAFF_MANAGE] });
  overwrites.push({ id: guild.members.me.id, allow: [...STAFF_MANAGE] });
  return overwrites;
}

function channelOverwrites(guild, spec, staffRoleIds) {
  if (spec.access === ACCESS.staff) return undefined;
  const overwrites = [];
  if (spec.access === ACCESS.read) {
    overwrites.push({
      id: guild.roles.everyone.id,
      allow: [P.ViewChannel, P.ReadMessageHistory, P.UseExternalEmojis],
      deny: [...READ_DENY]
    });
  } else {
    overwrites.push({
      id: guild.roles.everyone.id,
      allow: [
        P.ViewChannel,
        P.SendMessages,
        P.ReadMessageHistory,
        P.AddReactions,
        P.EmbedLinks,
        P.AttachFiles,
        P.UseExternalEmojis
      ]
    });
  }
  if (spec.access === ACCESS.read) {
    for (const id of staffRoleIds) overwrites.push({ id, allow: [...STAFF_SEND] });
  }
  overwrites.push({
    id: guild.members.me.id,
    allow: [
      ...STAFF_SEND,
      P.ManageMessages,
      P.ManageChannels,
      P.ManageWebhooks,
      P.ManageThreads,
      P.MentionEveryone
    ]
  });
  return overwrites;
}

function overwriteSnapshot(overwrite) {
  return {
    id: overwrite.id,
    type: overwrite.type,
    allow: overwrite.allow.bitfield.toString(),
    deny: overwrite.deny.bitfield.toString()
  };
}

function roleSnapshot(role) {
  return {
    id: role.id,
    name: role.name,
    position: role.position,
    color: role.hexColor,
    hoist: Boolean(role.hoist),
    mentionable: Boolean(role.mentionable),
    permissions: role.permissions.bitfield.toString()
  };
}

function channelSnapshot(channel) {
  return {
    id: channel.id,
    name: channel.name,
    type: channel.type,
    parentId: channel.parentId || null,
    position: Number(channel.rawPosition ?? channel.position ?? 0),
    topic: channel.topic ?? null,
    nsfw: Boolean(channel.nsfw),
    rateLimitPerUser: Number(channel.rateLimitPerUser || 0),
    bitrate: channel.bitrate ?? null,
    userLimit: Number(channel.userLimit || 0),
    overwrites: [...channel.permissionOverwrites.cache.values()].map(overwriteSnapshot)
  };
}

export function snapshotGuild(guild) {
  return {
    createdAt: Date.now(),
    roles: [...guild.roles.cache.values()]
      .filter((role) => role.id !== guild.id && !role.managed)
      .map(roleSnapshot),
    channels: [...guild.channels.cache.values()].map(channelSnapshot),
    settings: JSON.parse(JSON.stringify(getSettings(guild.id)))
  };
}

export function remapIds(value, map) {
  if (typeof value === 'string') return map[value] || value;
  if (Array.isArray(value)) return value.map((item) => remapIds(item, map));
  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, item] of Object.entries(value)) output[key] = remapIds(item, map);
    return output;
  }
  return value;
}

function isDestructive(options) {
  return (
    (options.scope !== 'roles' && !options.keepChannels) ||
    (options.scope !== 'channels' && !options.keepRoles)
  );
}

export function getLastRun(guildId) {
  try {
    return JSON.parse(getMeta(lastKey(guildId)) || 'null');
  } catch {
    return null;
  }
}

export function generatorStatus(guildId) {
  let undo = null;
  try {
    undo = JSON.parse(getMeta(undoKey(guildId)) || 'null');
  } catch {
    undo = null;
  }
  const last = getLastRun(guildId);
  return {
    canUndo: Boolean(undo),
    undoAt: undo?.at || 0,
    canRedo: Boolean(last) && !isDestructive(last),
    lastAt: last?.at || 0,
    destructive: Boolean(last) && isDestructive(last)
  };
}

export async function undoGeneration(guild) {
  const raw = getMeta(undoKey(guild.id));
  if (!raw) return { ok: false, reason: 'There is no generator run to undo.' };
  let undo;
  try {
    undo = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'The saved generator snapshot is unreadable.' };
  }
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageChannels) || !me.permissions.has(P.ManageRoles)) {
    throw new Error('Polar Bot needs the Manage Channels and Manage Roles permissions.');
  }

  const errors = [];
  let removedChannels = 0;
  let removedRoles = 0;
  let createdChannels = 0;
  let createdRoles = 0;

  const doomedChannels = (undo.createdChannelIds || [])
    .map((id) => guild.channels.cache.get(id))
    .filter(Boolean)
    .sort((a, b) => Number(a.type === ChannelType.GuildCategory) - Number(b.type === ChannelType.GuildCategory));
  await mapLimit(doomedChannels, 5, async (channel) => {
    try {
      await channel.delete(UNDO_REASON);
      removedChannels += 1;
    } catch (error) {
      errors.push(`Channel ${channel.name}: ${error.message}`);
    }
  });

  const myHighest = me.roles.highest.position;
  const doomedRoles = (undo.createdRoleIds || [])
    .map((id) => guild.roles.cache.get(id))
    .filter((role) => role && !role.managed && role.position < myHighest);
  await mapLimit(doomedRoles, 5, async (role) => {
    try {
      await role.delete(UNDO_REASON);
      removedRoles += 1;
    } catch (error) {
      errors.push(`Role ${role.name}: ${error.message}`);
    }
  });

  const roleMap = new Map();
  const roleSpecs = [...(undo.before?.roles || [])].sort((a, b) => a.position - b.position);
  for (const spec of roleSpecs) {
    const existing = guild.roles.cache.get(spec.id);
    if (existing) {
      roleMap.set(spec.id, existing.id);
      continue;
    }
    const base = {
      name: spec.name,
      colors: { primaryColor: Number.parseInt(String(spec.color || '#000000').replace('#', ''), 16) || 0 },
      hoist: spec.hoist,
      mentionable: spec.mentionable,
      reason: UNDO_REASON
    };
    try {
      let role;
      try {
        role = await guild.roles.create({ ...base, permissions: BigInt(spec.permissions || '0') });
      } catch {
        role = await guild.roles.create({ ...base, permissions: [] });
        errors.push(`Role ${spec.name}: recreated without permissions (above the bot)`);
      }
      roleMap.set(spec.id, role.id);
      createdRoles += 1;
    } catch (error) {
      errors.push(`Role ${spec.name}: ${error.message}`);
    }
  }

  const positions = roleSpecs
    .map((spec) => ({ role: roleMap.get(spec.id), position: spec.position }))
    .filter((entry) => entry.role);
  if (positions.length) {
    await guild.roles.setPositions(positions).catch((error) => errors.push(`Role order: ${error.message}`));
  }

  const channelMap = new Map();
  const channelSpecs = [...(undo.before?.channels || [])];
  const overwritesFor = (list = []) =>
    list
      .map((overwrite) => {
        if (Number(overwrite.type) === 0) {
          if (overwrite.id === guild.id) return { id: guild.id, allow: BigInt(overwrite.allow), deny: BigInt(overwrite.deny) };
          const mapped = roleMap.get(overwrite.id);
          if (!mapped) return null;
          return { id: mapped, allow: BigInt(overwrite.allow), deny: BigInt(overwrite.deny) };
        }
        if (overwrite.id !== guild.members.me.id && !guild.members.cache.has(overwrite.id)) return null;
        return { id: overwrite.id, allow: BigInt(overwrite.allow), deny: BigInt(overwrite.deny) };
      })
      .filter(Boolean);

  const createChannel = async (spec, parent) => {
    const options = {
      name: spec.name,
      type: spec.type,
      position: spec.position,
      permissionOverwrites: overwritesFor(spec.overwrites),
      reason: UNDO_REASON
    };
    if (parent) options.parent = parent;
    if ([ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum].includes(spec.type)) {
      if (spec.topic) options.topic = spec.topic;
      options.nsfw = spec.nsfw;
      options.rateLimitPerUser = spec.rateLimitPerUser;
    }
    if ([ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(spec.type)) {
      if (spec.bitrate) options.bitrate = spec.bitrate;
      options.userLimit = spec.userLimit;
    }
    const channel = await guild.channels.create(options);
    channelMap.set(spec.id, channel.id);
    createdChannels += 1;
    return channel;
  };

  const categories = channelSpecs
    .filter((spec) => spec.type === ChannelType.GuildCategory)
    .sort((a, b) => a.position - b.position);
  const others = channelSpecs
    .filter((spec) => spec.type !== ChannelType.GuildCategory)
    .sort((a, b) => a.position - b.position);

  for (const spec of categories) {
    const existing = guild.channels.cache.get(spec.id);
    if (existing) {
      channelMap.set(spec.id, existing.id);
      continue;
    }
    try {
      await createChannel(spec, null);
    } catch (error) {
      errors.push(`Category ${spec.name}: ${error.message}`);
    }
  }

  for (const spec of others) {
    const existing = guild.channels.cache.get(spec.id);
    if (existing) {
      channelMap.set(spec.id, existing.id);
      continue;
    }
    const parent = spec.parentId ? channelMap.get(spec.parentId) : null;
    try {
      await createChannel(spec, parent);
    } catch (error) {
      errors.push(`Channel ${spec.name}: ${error.message}`);
    }
  }

  for (const spec of [...categories, ...others]) {
    const currentId = channelMap.get(spec.id);
    if (!currentId || currentId === spec.id) continue;
    const channel = guild.channels.cache.get(currentId);
    if (channel) await channel.setPosition(spec.position).catch(() => null);
  }

  const idMap = {};
  for (const [oldId, newId] of roleMap) if (oldId !== newId) idMap[oldId] = newId;
  for (const [oldId, newId] of channelMap) if (oldId !== newId) idMap[oldId] = newId;

  if (undo.before?.settings) {
    try {
      saveSettings(guild.id, remapIds(undo.before.settings, idMap));
    } catch (error) {
      errors.push(`Settings: ${error.message}`);
    }
  }

  setMeta(undoKey(guild.id), '');

  return {
    ok: true,
    removedChannels,
    removedRoles,
    createdChannels,
    createdRoles,
    restoredChannels: channelMap.size,
    restoredRoles: roleMap.size,
    errors: errors.slice(0, 20),
    errorCount: errors.length
  };
}

export async function generateServer(
  guild,
  { scope = 'all', keepChannels = false, keepRoles = false, template = 'community' } = {}
) {
  const startedAt = Date.now();
  const selected = getServerTemplate(template);
  const plan = selected.plan;
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageChannels)) {
    throw new Error('Polar Bot needs the Manage Channels permission.');
  }
  if (!me.permissions.has(P.ManageRoles)) {
    throw new Error('Polar Bot needs the Manage Roles permission.');
  }

  const doChannels = scope !== 'roles';
  const doRoles = scope !== 'channels';
  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  const before = snapshotGuild(guild);
  before.settings = JSON.parse(JSON.stringify(settings));

  const errors = [];
  let deletedChannelCount = 0;
  let deletedRoleCount = 0;
  let keptChannels = 0;
  let keptRoles = 0;
  let createdChannelCount = 0;
  let createdRoleCount = 0;
  const createdChannelIds = [];
  const createdRoleIds = [];

  if (doChannels && !keepChannels) {
    const channels = [...guild.channels.cache.values()].sort(
      (a, b) => Number(a.type === ChannelType.GuildCategory) - Number(b.type === ChannelType.GuildCategory)
    );
    await mapLimit(channels, 8, async (channel) => {
      try {
        await channel.delete(REASON);
        deletedChannelCount += 1;
      } catch (error) {
        errors.push(`Channel ${channel.name}: ${error.message}`);
      }
    });
  }

  const myHighest = me.roles.highest.position;
  if (doRoles && !keepRoles) {
    const roles = [...guild.roles.cache.values()]
      .filter((role) => role.id !== guild.id && !role.managed && role.position < myHighest)
      .sort((a, b) => a.position - b.position);
    await mapLimit(roles, 6, async (role) => {
      try {
        await role.delete(REASON);
        deletedRoleCount += 1;
      } catch (error) {
        errors.push(`Role ${role.name}: ${error.message}`);
      }
    });
  }

  const planRoles = plan.roles;
  const builtRoles = await mapLimit(planRoles, 5, async (spec, index) => {
    const existing = !doRoles || keepRoles ? guild.roles.cache.find((role) => role.name === spec.name) : null;
    if (existing) {
      keptRoles += 1;
      return { index, id: existing.id, name: existing.name, spec, created: false };
    }
    if (!doRoles) return null;
    try {
      const role = await guild.roles.create({
        name: spec.name,
        colors: { primaryColor: hexToInt(spec.color) },
        hoist: Boolean(spec.hoist),
        mentionable: Boolean(spec.mentionable),
        permissions: [...(spec.perms || [])],
        reason: REASON
      });
      createdRoleCount += 1;
      createdRoleIds.push(role.id);
      return { index, id: role.id, name: role.name, spec, created: true };
    } catch (error) {
      errors.push(`Role ${spec.name}: ${error.message}`);
      return null;
    }
  });
  const resolvedRoles = builtRoles.filter(Boolean).sort((a, b) => a.index - b.index);

  if (doRoles && !keepRoles) {
    try {
      const count = resolvedRoles.length;
      const positions = resolvedRoles.map((role, index) => ({ role: role.id, position: count - index }));
      if (positions.length) await guild.roles.setPositions(positions);
    } catch (error) {
      errors.push(`Role order: ${error.message}`);
    }
  }

  let staffRoleIds = resolvedRoles.filter((role) => isStaffRole(role.spec)).map((role) => role.id);
  if (!staffRoleIds.length) {
    staffRoleIds = [settings.staffRoleId, ...(settings.staff?.roleIds || [])].filter(Boolean);
  }

  const createdCategories = [];
  for (const spec of plan.categories) {
    const match = (item) => item.type === ChannelType.GuildCategory && item.name === spec.name;
    if (!doChannels || keepChannels) {
      const existing = guild.channels.cache.find(match);
      if (existing) {
        keptChannels += 1;
        createdCategories.push({ spec, category: existing });
        continue;
      }
    }
    if (!doChannels) continue;
    try {
      const category = await guild.channels.create({
        name: spec.name,
        type: ChannelType.GuildCategory,
        permissionOverwrites: spec.staffOnly ? staffCategoryOverwrites(guild, staffRoleIds) : undefined,
        reason: REASON
      });
      createdChannelCount += 1;
      createdChannelIds.push(category.id);
      createdCategories.push({ spec, category });
    } catch (error) {
      errors.push(`Category ${spec.name}: ${error.message}`);
    }
  }

  const map = {};
  for (const entry of createdCategories) {
    map[`category:${entry.spec.name}`] = entry.category.id;
  }

  await Promise.all(
    createdCategories.map(async ({ spec, category }) => {
      for (const channelSpec of spec.channels) {
        const match = (item) =>
          item.type === ChannelType.GuildText && item.name === channelSpec.name && (item.parentId || null) === category.id;
        if (!doChannels || keepChannels) {
          const existing =
            guild.channels.cache.find(match) ||
            guild.channels.cache.find(
              (item) => item.type === ChannelType.GuildText && item.name === channelSpec.name
            );
          if (existing) {
            keptChannels += 1;
            map[channelSpec.key] = existing.id;
            continue;
          }
        }
        if (!doChannels) continue;
        try {
          const channel = await guild.channels.create({
            name: channelSpec.name,
            type: ChannelType.GuildText,
            parent: category.id,
            rateLimitPerUser: channelSpec.slowmode || 0,
            permissionOverwrites: channelOverwrites(guild, channelSpec, staffRoleIds),
            reason: REASON
          });
          createdChannelCount += 1;
          createdChannelIds.push(channel.id);
          map[channelSpec.key] = channel.id;
        } catch (error) {
          errors.push(`Channel ${channelSpec.name}: ${error.message}`);
        }
      }
    })
  );

  const findResolved = (needle) => resolvedRoles.find((role) => role.name.includes(needle));
  const staffTeam = findResolved('Staff Team');
  const trialStaff = findResolved('Trial Staff');
  const trialBuilder = findResolved('Trial Builder');
  const promoteRole = resolvedRoles.find((role) => role.spec.promote) || findResolved('Promote Opportunity');
  const ownerRole = findResolved('Owner');
  const memberRole = resolvedRoles.find((role) => role.spec.member);

  const promoteChannelId = map['staff-promote'];
  if (promoteChannelId && promoteRole) {
    const channel = guild.channels.cache.get(promoteChannelId);
    await channel?.permissionOverwrites
      .edit(promoteRole.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true })
      .catch((error) => errors.push(`Promote channel: ${error.message}`));
  }

  settings.setup = { autoChannels: false };
  settings.staff = {
    categoryId: map['category:🛠️︱Staff'] || '',
    roleIds: staffRoleIds,
    chatChannelId: map['staff-chat'] || '',
    announcementsChannelId: map['staff-announcements'] || '',
    mediaChannelId: map['staff-media'] || '',
    logsChannelId: map['staff-logs'] || '',
    ticketCategoryId: map['category:🎫︱Tickets'] || ''
  };
  settings.staffRoleId = staffTeam?.id || staffRoleIds[0] || '';
  settings.memberRoleId = memberRole?.id || settings.memberRoleId || '';
  settings.logChannelId = map['staff-logs'] || '';
  settings.logging = { ...settings.logging, enabled: true, channelId: map['staff-logs'] || '' };
  settings.moderation = { ...settings.moderation, logChannelId: map['staff-logs'] || '' };
  settings.tickets = {
    ...settings.tickets,
    enabled: true,
    panelChannelId: map.tickets || '',
    categoryId: map['category:🎫︱Tickets'] || '',
    staffRoleId: settings.staffRoleId
  };
  settings.giveaways.channelId = map.giveaways || '';
  settings.welcome.channelId = map.welcome || '';
  settings.welcome.enabled = Boolean(map.welcome);
  settings.vouches.channelId = map.vouches || '';
  settings.vouches.panelChannelId = map.vouches || '';
  settings.suggestions.channelId = '';
  settings.suggestions.panelChannelId = '';
  settings.donutstats.channelId = '';
  settings.honeypot.channelId = '';
  settings.honeypot.enabled = false;
  settings.notifier.channelId = '';
  settings.stickies = [];
  settings.levels = {
    ...settings.levels,
    announceChannelId: map.level || settings.levels.announceChannelId || '',
    channelId: map.level || settings.levels.channelId || ''
  };
  settings.points = {
    ...settings.points,
    accessRoleIds: [trialStaff?.id || settings.points.accessRoleIds?.[0]].filter(Boolean),
    builderRoleIds: [trialBuilder?.id || settings.points.builderRoleIds?.[0]].filter(Boolean),
    promoteRoleId: promoteRole?.id || settings.points.promoteRoleId || '',
    promoteChannelId: promoteChannelId || settings.points.promoteChannelId || '',
    promoteCategoryId: map['category:🛠️︱Staff'] || settings.points.promoteCategoryId || '',
    ownerRoleId: ownerRole?.id || settings.points.ownerRoleId || '',
    pointsChannelId: map['staff-logs'] || settings.points.pointsChannelId || ''
  };
  settings.ai = {
    ...settings.ai,
    channelIds: [map['staff-chat'] || settings.ai?.channelIds?.[0]].filter(Boolean)
  };
  saveSettings(guild.id, settings);

  if (map.level) {
    await postLevelsPanel(guild.client, guild, settings).catch((error) =>
      errors.push(`Levels panel: ${error.message}`)
    );
  }

  setMeta(
    undoKey(guild.id),
    JSON.stringify({
      at: Date.now(),
      before,
      createdChannelIds,
      createdRoleIds
    })
  );
  setMeta(
    lastKey(guild.id),
    JSON.stringify({ scope, keepChannels, keepRoles, template: selected.id, at: Date.now() })
  );

  return {
    scope,
    keepChannels,
    keepRoles,
    template: selected.id,
    deletedChannels: deletedChannelCount,
    deletedRoles: deletedRoleCount,
    keptChannels,
    keptRoles,
    createdChannels: createdChannelCount,
    createdRoles: createdRoleCount,
    errors: errors.slice(0, 20),
    errorCount: errors.length,
    elapsedMs: Date.now() - startedAt,
    map
  };
}

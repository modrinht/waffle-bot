import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';
import { hexToInt } from '../core/settings.js';

const P = PermissionFlagsBits;
const REASON = 'Waffle Bot server generator';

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
    { name: '📢 Announcement Pings', color: '#F5A623', perms: [], mentionable: true },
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
    { name: '🪃 Level 100 | Immortal', color: '#F5A623', perms: [] },
    { name: '🪽 Level 125 | Divine', color: '#FEE75C', perms: [] },
    { name: '🌐 NA EAST', color: '#3498DB', perms: [], mentionable: true },
    { name: '🌐 EUROPE', color: '#2ECC71', perms: [], mentionable: true }
  ]
};

const isStaffRole = (spec) => Boolean(spec.staff);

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

export async function generateServer(guild, { scope = 'all', keepChannels = false, keepRoles = false } = {}) {
  const startedAt = Date.now();
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageChannels)) {
    throw new Error('Waffle Bot needs the Manage Channels permission.');
  }
  if (!me.permissions.has(P.ManageRoles)) {
    throw new Error('Waffle Bot needs the Manage Roles permission.');
  }

  const doChannels = scope !== 'roles';
  const doRoles = scope !== 'channels';
  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));

  const errors = [];
  let deletedChannelCount = 0;
  let deletedRoleCount = 0;
  let keptChannels = 0;
  let keptRoles = 0;
  let createdChannelCount = 0;
  let createdRoleCount = 0;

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

  const planRoles = SERVER_PLAN.roles;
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
  for (const spec of SERVER_PLAN.categories) {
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
  settings.levels = { ...settings.levels, announceChannelId: map.level || settings.levels.announceChannelId || '' };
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

  return {
    scope,
    keepChannels,
    keepRoles,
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

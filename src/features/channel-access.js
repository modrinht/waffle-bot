import { ChannelType, PermissionFlagsBits } from 'discord.js';

const P = PermissionFlagsBits;
const REASON = 'Polar Bot: unprivate channels';

const THREAD_TYPES = new Set([ChannelType.PublicThread, ChannelType.PrivateThread, ChannelType.AnnouncementThread]);
const STAFF_NAME = /staff/i;
const PRIVATE_CATEGORY = /ticket|claim|jail/i;
const PRIVATE_CHANNEL = /(open|claimed|closed)-ticket-|^claim-|level-backup|︱jail|^jail$/i;

function configuredStaffIds(settings) {
  const ids = new Set();
  const add = (value) => {
    if (typeof value === 'string' && /^\d{16,22}$/.test(value)) ids.add(value);
  };
  const staff = settings?.staff || {};
  add(staff.categoryId);
  add(staff.chatChannelId);
  add(staff.announcementsChannelId);
  add(staff.mediaChannelId);
  add(staff.logsChannelId);
  add(settings?.logChannelId);
  add(settings?.logging?.channelId);
  add(settings?.moderation?.logChannelId);
  add(settings?.honeypot?.logChannelId);
  add(settings?.points?.promoteCategoryId);
  add(settings?.points?.promoteChannelId);
  add(settings?.points?.pointsChannelId);
  for (const id of settings?.ai?.channelIds || []) add(id);
  return ids;
}

function configuredPrivateCategoryIds(settings) {
  const ids = new Set();
  const add = (value) => {
    if (typeof value === 'string' && /^\d{16,22}$/.test(value)) ids.add(value);
  };
  add(settings?.tickets?.categoryId);
  add(settings?.staff?.ticketCategoryId);
  return ids;
}

export function planUnprivate(guild, settings = {}) {
  const channels = [...(guild?.channels?.cache?.values?.() || [])].filter(
    (channel) => channel && !THREAD_TYPES.has(channel.type)
  );
  const staffIds = configuredStaffIds(settings);
  const privateCategoryIds = configuredPrivateCategoryIds(settings);

  const staffCategoryIds = new Set();
  const protectedCategoryIds = new Set();
  for (const channel of channels) {
    if (channel.type !== ChannelType.GuildCategory) continue;
    if (staffIds.has(channel.id) || STAFF_NAME.test(channel.name || '')) staffCategoryIds.add(channel.id);
    if (privateCategoryIds.has(channel.id) || PRIVATE_CATEGORY.test(channel.name || '')) protectedCategoryIds.add(channel.id);
  }

  const target = [];
  const kept = [];
  for (const channel of channels) {
    const parentId = channel.parentId || channel.parent?.id || null;
    const isCategory = channel.type === ChannelType.GuildCategory;
    let keepPrivate;
    if (isCategory) {
      keepPrivate = staffCategoryIds.has(channel.id) || protectedCategoryIds.has(channel.id);
    } else if (parentId && staffCategoryIds.has(parentId)) {
      keepPrivate = true;
    } else if (parentId && protectedCategoryIds.has(parentId)) {
      keepPrivate = true;
    } else {
      keepPrivate =
        STAFF_NAME.test(channel.name || '') ||
        staffIds.has(channel.id) ||
        PRIVATE_CHANNEL.test(channel.name || '');
    }
    if (keepPrivate) kept.push(channel);
    else target.push(channel);
  }
  return { target, kept };
}

export async function unprivateChannels(guild, settings = {}) {
  const everyoneId = guild.roles?.everyone?.id || guild.id;
  const { target, kept } = planUnprivate(guild, settings);
  let changed = 0;
  let alreadyPublic = 0;
  let failed = 0;
  for (const channel of target) {
    const overwrite = channel.permissionOverwrites?.cache?.get?.(everyoneId);
    const hidden = Boolean(overwrite?.deny?.has?.(P.ViewChannel));
    if (!hidden) {
      alreadyPublic += 1;
      continue;
    }
    try {
      await channel.permissionOverwrites.edit(everyoneId, { ViewChannel: true }, { reason: REASON });
      changed += 1;
    } catch (error) {
      failed += 1;
      console.warn(`[channels] could not unprivate #${channel.name}:`, error.message);
    }
  }
  return { changed, alreadyPublic, keptPrivate: kept.length, failed, total: target.length + kept.length };
}

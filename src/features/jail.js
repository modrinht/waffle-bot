import { ChannelType, PermissionFlagsBits as P } from 'discord.js';
import {
  addPunishment,
  endPunishment,
  getActivePunishment,
  getSettings,
  listActivePunishments,
  listDuePunishments,
  saveSettings
} from '../core/db.js';

const JAIL_ROLE_NAME = '🔒 Jail';
const MUTE_ROLE_NAME = '🔇 Muted';
const JAIL_CATEGORY_NAME = '⛓️︱Jail';
const JAIL_CHANNEL_NAME = '💬︱jail';
const NOTE_PREFIX = 'Saved roles:';
const REASON = 'Waffle Bot punishment role';

const JAIL_ALLOW = [
  P.ViewChannel,
  P.SendMessages,
  P.ReadMessageHistory,
  P.AddReactions,
  P.AttachFiles,
  P.EmbedLinks
];
const STAFF_ALLOW = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AddReactions, P.AttachFiles, P.EmbedLinks];
const BOT_ALLOW = [
  P.ViewChannel,
  P.SendMessages,
  P.ReadMessageHistory,
  P.ManageChannels,
  P.ManageMessages,
  P.AddReactions,
  P.AttachFiles,
  P.EmbedLinks
];

export function durationLabel(ms) {
  if (ms >= 86_400_000) return `${Math.round(ms / 86_400_000)}d`;
  if (ms >= 3_600_000) return `${Math.round(ms / 3_600_000)}h`;
  if (ms >= 60_000) return `${Math.round(ms / 60_000)}m`;
  return `${Math.round(ms / 1000)}s`;
}

function staffRoleIds(settings) {
  return [
    settings.staffRoleId,
    settings.tickets?.staffRoleId,
    settings.points?.ownerRoleId,
    ...(settings.staff?.roleIds || [])
  ].filter(Boolean);
}

async function overwriteMatches(overwrite, spec) {
  for (const [key, value] of Object.entries(spec)) {
    const bit = P[key];
    if (!bit) continue;
    if (value ? !overwrite.allow.has(bit) : !overwrite.deny.has(bit)) return false;
  }
  return true;
}

async function ensureOverwrite(channel, id, spec) {
  const existing = channel.permissionOverwrites.cache.get(id);
  if (existing && (await overwriteMatches(existing, spec))) return false;
  await channel.permissionOverwrites.edit(id, spec, { reason: REASON }).catch(() => null);
  return true;
}

export async function ensurePunishmentRoles(guild) {
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageRoles)) throw new Error('Waffle Bot needs the Manage Roles permission.');
  let settings = getSettings(guild.id);
  let jailRole =
    (settings.moderation?.jailRoleId && guild.roles.cache.get(settings.moderation.jailRoleId)) ||
    guild.roles.cache.find((role) => role.name === JAIL_ROLE_NAME && !role.managed) ||
    null;
  let muteRole =
    (settings.moderation?.muteRoleId && guild.roles.cache.get(settings.moderation.muteRoleId)) ||
    guild.roles.cache.find((role) => role.name === MUTE_ROLE_NAME && !role.managed) ||
    null;

  if (!jailRole) {
    jailRole = await guild.roles.create({
      name: JAIL_ROLE_NAME,
      colors: { primaryColor: 0x8b2f2f },
      hoist: false,
      mentionable: false,
      permissions: [],
      reason: REASON
    });
  }
  if (!muteRole) {
    muteRole = await guild.roles.create({
      name: MUTE_ROLE_NAME,
      colors: { primaryColor: 0x6b6b6b },
      hoist: false,
      mentionable: false,
      permissions: [],
      reason: REASON
    });
  }
  if (settings.moderation?.jailRoleId !== jailRole.id || settings.moderation?.muteRoleId !== muteRole.id) {
    settings = getSettings(guild.id);
    saveSettings(guild.id, {
      ...settings,
      moderation: { ...settings.moderation, jailRoleId: jailRole.id, muteRoleId: muteRole.id }
    });
  }
  return { jailRole, muteRole };
}

export async function ensureJailChannel(guild, jailRole, muteRole) {
  const me = guild.members.me;
  if (!me?.permissions.has(P.ManageChannels)) throw new Error('Waffle Bot needs the Manage Channels permission.');
  let settings = getSettings(guild.id);
  const staff = staffRoleIds(settings);

  const storedChannel =
    settings.moderation?.jailChannelId && guild.channels.cache.get(settings.moderation.jailChannelId);
  const storedCategory =
    settings.moderation?.jailCategoryId && guild.channels.cache.get(settings.moderation.jailCategoryId);
  let channel =
    (storedChannel?.isTextBased?.() && storedChannel) ||
    guild.channels.cache.find((c) => c.name === JAIL_CHANNEL_NAME && c.type === ChannelType.GuildText) ||
    null;
  let category =
    (storedCategory?.type === ChannelType.GuildCategory && storedCategory) ||
    guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === JAIL_CATEGORY_NAME) ||
    null;

  if (!category) {
    category = await guild.channels.create({
      name: JAIL_CATEGORY_NAME,
      type: ChannelType.GuildCategory,
      permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [P.ViewChannel] }],
      reason: REASON
    });
  }
  if (!channel) {
    channel = await guild.channels.create({
      name: JAIL_CHANNEL_NAME,
      type: ChannelType.GuildText,
      parent: category.id,
      topic: 'Jailed members can talk with each other and with staff. Staff release with !unjail.',
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
        { id: jailRole.id, allow: JAIL_ALLOW },
        { id: muteRole.id, deny: [P.SendMessages, P.AddReactions] },
        { id: me.id, allow: BOT_ALLOW },
        ...staff.map((id) => ({ id, allow: STAFF_ALLOW }))
      ],
      reason: REASON
    });
  } else {
    await ensureOverwrite(channel, guild.roles.everyone.id, { ViewChannel: false });
    await ensureOverwrite(channel, jailRole.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AddReactions: true,
      AttachFiles: true,
      EmbedLinks: true
    });
    await ensureOverwrite(channel, muteRole.id, { SendMessages: false, AddReactions: false });
    await ensureOverwrite(channel, me.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      ManageChannels: true,
      ManageMessages: true
    });
    for (const id of staff) {
      await ensureOverwrite(channel, id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
    }
  }

  settings = getSettings(guild.id);
  if (
    settings.moderation?.jailChannelId !== channel.id ||
    settings.moderation?.jailCategoryId !== category.id
  ) {
    saveSettings(guild.id, {
      ...settings,
      moderation: { ...settings.moderation, jailChannelId: channel.id, jailCategoryId: category.id }
    });
  }
  return { channel, category };
}

async function sweepJailVisibility(guild, jailRole, channelId, categoryId) {
  const targets = [...guild.channels.cache.values()].filter(
    (channel) =>
      channel.id !== channelId &&
      channel.id !== categoryId &&
      channel.parentId !== categoryId &&
      channel.type !== ChannelType.GuildDirectory
  );
  let updated = 0;
  for (const channel of targets) {
    const existing = channel.permissionOverwrites.cache.get(jailRole.id);
    if (existing && existing.deny.has(P.ViewChannel) && !existing.allow.has(P.ViewChannel)) continue;
    const changed = await channel.permissionOverwrites
      .edit(jailRole.id, { ViewChannel: false }, { reason: 'Waffle Bot jail isolation' })
      .then(() => true)
      .catch(() => false);
    if (changed) updated += 1;
  }
  return updated;
}

function noteContent({ member, moderator, reason, durationMs, endsAt, roleIds, punishmentId }) {
  return [
    `🔒 <@${member.id}> jailed by ${moderator ? `<@${moderator.id}>` : 'Waffle Bot'}`,
    `Reason: ${reason}`,
    `Time: ${durationLabel(durationMs)} (releases <t:${Math.floor(endsAt / 1000)}:R>)`,
    `Punishment: ${punishmentId}`,
    `${NOTE_PREFIX} \`${roleIds.join(' ')}\``
  ].join('\n');
}

async function postJailNote(channel, data) {
  return channel
    .send({
      content: noteContent(data),
      allowedMentions: { parse: [] }
    })
    .catch(() => null);
}

async function readSavedRolesFromChannel(channel, userId) {
  try {
    const messages = await channel.messages.fetch({ limit: 100 });
    for (const message of messages.values()) {
      if (!message.content?.includes(`<@${userId}>`)) continue;
      const match = message.content.match(/Saved roles: `([^`]*)`/);
      if (match) return match[1].split(/\s+/).filter((id) => /^\d{16,22}$/.test(id));
    }
  } catch {
    /* ignore */
  }
  return [];
}

export async function jailMember({ guild, member, durationMs, reason, moderator }) {
  const me = guild.members.me;
  if (member.id === guild.ownerId) throw new Error('You cannot jail the server owner.');
  if (member.permissions?.has(P.Administrator)) throw new Error('You cannot jail an administrator.');
  if (member.user.bot) throw new Error('You cannot jail a bot.');
  const authorHighest = moderator?.roles?.highest?.position ?? 0;
  if (!moderator?.permissions?.has(P.Administrator) && member.roles.highest.position >= authorHighest) {
    throw new Error('That member is equal to or above your highest role.');
  }

  const { jailRole, muteRole } = await ensurePunishmentRoles(guild);
  if (jailRole.position >= me.roles.highest.position) {
    throw new Error('The Jail role sits above my highest role. Move the Jail role below the bot role.');
  }
  if (member.roles.highest.position >= me.roles.highest.position) {
    throw new Error('That member has a role at or above my highest role, so I cannot take their roles.');
  }
  if (getActivePunishment(guild.id, member.id, 'jail') || member.roles.cache.has(jailRole.id)) {
    throw new Error(`${member.user.username} is already jailed.`);
  }

  const { channel, category } = await ensureJailChannel(guild, jailRole, muteRole);
  const savedRoleIds = member.roles.cache
    .filter((role) => role.id !== guild.id && !role.managed && role.id !== jailRole.id && role.id !== muteRole.id)
    .map((role) => role.id);
  const reasonText = String(reason || '').slice(0, 400) || 'No reason provided';
  const actor = moderator?.user?.tag || 'Waffle Bot';
  await sweepJailVisibility(guild, jailRole, channel.id, category.id);
  try {
    await member.roles.set([...savedRoleIds, jailRole.id], `${actor}: jail`);
  } catch (error) {
    throw new Error(`I could not swap the roles: ${error.message}`);
  }

  const endsAt = Date.now() + durationMs;
  const id = addPunishment({
    guildId: guild.id,
    userId: member.id,
    kind: 'jail',
    roleIds: savedRoleIds,
    moderatorId: moderator?.id || null,
    reason: reasonText,
    channelId: channel.id,
    endsAt
  });
  await postJailNote(channel, {
    member,
    moderator,
    reason: reasonText,
    durationMs,
    endsAt,
    roleIds: savedRoleIds,
    punishmentId: id
  });
  await channel
    .send({
      content: `🔒 <@${member.id}> was jailed for **${durationLabel(durationMs)}**.\nReason: ${reasonText}\n-# Staff can release them with \`!unjail @user\`.`,
      allowedMentions: { users: [member.id] }
    })
    .catch(() => null);
  return { id, channel, endsAt, savedRoleIds };
}

export async function releaseJail(guild, userId, { moderator = null, reason = 'Time served' } = {}) {
  const settings = getSettings(guild.id);
  const jailRole =
    (settings.moderation?.jailRoleId && guild.roles.cache.get(settings.moderation.jailRoleId)) ||
    guild.roles.cache.find((role) => role.name === JAIL_ROLE_NAME && !role.managed) ||
    null;
  const muteRole =
    (settings.moderation?.muteRoleId && guild.roles.cache.get(settings.moderation.muteRoleId)) ||
    guild.roles.cache.find((role) => role.name === MUTE_ROLE_NAME && !role.managed) ||
    null;
  const row = getActivePunishment(guild.id, userId, 'jail');
  const member = await guild.members.fetch(userId).catch(() => null);
  const channel =
    (row?.channel_id && guild.channels.cache.get(row.channel_id)) ||
    (settings.moderation?.jailChannelId && guild.channels.cache.get(settings.moderation.jailChannelId)) ||
    null;
  const jailed = Boolean(row) || Boolean(member && jailRole && member.roles.cache.has(jailRole.id));
  if (!jailed) return { ok: false, error: 'That member is not in jail.' };

  let saved = row?.role_ids || [];
  if (!saved.length && channel) saved = await readSavedRolesFromChannel(channel, userId);
  if (row) endPunishment(row.id);

  if (!member) {
    await channel?.send(`🔓 <@${userId}>'s jail time ended, but they are no longer in the server.`).catch(() => null);
    return { ok: true, member: null, restored: 0, lostRoles: false };
  }

  const actor = moderator?.user?.tag || 'Waffle Bot';
  if (!saved.length) {
    if (jailRole && member.roles.cache.has(jailRole.id)) {
      const removed = await member.roles
        .remove(jailRole, `${actor}: ${reason}`)
        .then(() => true)
        .catch(() => false);
      if (!removed) return { ok: false, error: 'I could not remove the Jail role.', member, restored: 0 };
    }
    await channel?.send(`🔓 <@${userId}> was released from jail. I could not find their saved roles, so only the Jail role was removed.`).catch(() => null);
    return { ok: true, member, restored: 0, lostRoles: true };
  }

  const keep = new Set(
    saved
      .map((id) => guild.roles.cache.get(id))
      .filter((role) => role && !role.managed && role.id !== guild.id && role.position < guild.members.me.roles.highest.position)
      .map((role) => role.id)
  );
  if (muteRole) {
    const mute = getActivePunishment(guild.id, userId, 'mute');
    if (mute && (!mute.ends_at || mute.ends_at > Date.now())) keep.add(muteRole.id);
  }
  try {
    await member.roles.set([...keep], `${actor}: ${reason}`);
  } catch (error) {
    return { ok: false, error: error.message, member, restored: 0 };
  }
  await channel
    ?.send(
      `🔓 <@${userId}> was released from jail${moderator ? ` by <@${moderator.id}>` : ''}. Restored **${keep.size}** role${keep.size === 1 ? '' : 's'}.`
    )
    .catch(() => null);
  return { ok: true, member, restored: keep.size, lostRoles: false };
}

export async function muteMember({ guild, member, durationMs, reason, moderator }) {
  const { muteRole } = await ensurePunishmentRoles(guild);
  const existing = getActivePunishment(guild.id, member.id, 'mute');
  if (existing) endPunishment(existing.id);
  const endsAt = Date.now() + durationMs;
  const actor = moderator?.user?.tag || 'Waffle Bot';
  await member.roles.add(muteRole, `${actor}: mute`).catch((error) => {
    throw new Error(`I could not add the Muted role: ${error.message}`);
  });
  const id = addPunishment({
    guildId: guild.id,
    userId: member.id,
    kind: 'mute',
    moderatorId: moderator?.id || null,
    reason: String(reason || '').slice(0, 400),
    endsAt
  });
  return { id, muteRole, endsAt };
}

export async function reapplyPunishment(member) {
  const jail = getActivePunishment(member.guild.id, member.id, 'jail');
  const mute = getActivePunishment(member.guild.id, member.id, 'mute');
  if (!jail && !mute) return;
  const remaining = (row) => (row?.ends_at ? row.ends_at - Date.now() : 0);
  if (jail || mute) {
    const { jailRole, muteRole } = await ensurePunishmentRoles(member.guild).catch(() => ({ jailRole: null, muteRole: null }));
    if (jail && jailRole && !member.roles.cache.has(jailRole.id)) {
      await member.roles.add(jailRole, 'Waffle Bot: jail re-applied after rejoin').catch(() => null);
    }
    if (mute && muteRole && !member.roles.cache.has(muteRole.id)) {
      await member.roles.add(muteRole, 'Waffle Bot: mute re-applied after rejoin').catch(() => null);
    }
  }
  if (mute) {
    const ms = remaining(mute);
    if (ms > 0) await member.timeout(ms, 'Waffle Bot: mute re-applied after rejoin').catch(() => null);
  }
}

async function reconcileGuild(guild) {
  const rows = listActivePunishments(guild.id);
  if (!rows.length) return;
  const now = Date.now();
  const active = rows.filter((row) => !row.ends_at || row.ends_at > now);
  if (!active.length) return;
  let jailRole = null;
  let muteRole = null;
  if (active.some((row) => row.kind === 'jail') || active.some((row) => row.kind === 'mute')) {
    ({ jailRole, muteRole } = await ensurePunishmentRoles(guild).catch(() => ({ jailRole: null, muteRole: null })));
  }
  for (const row of active) {
    const member = await guild.members.fetch(row.user_id).catch(() => null);
    if (!member) continue;
    if (row.kind === 'jail' && jailRole && !member.roles.cache.has(jailRole.id)) {
      await member.roles.add(jailRole, 'Waffle Bot: jail re-applied').catch(() => null);
    }
    if (row.kind === 'mute') {
      if (muteRole && !member.roles.cache.has(muteRole.id)) {
        await member.roles.add(muteRole, 'Waffle Bot: mute re-applied').catch(() => null);
      }
      const ms = row.ends_at ? row.ends_at - now : 0;
      if (ms > 0) await member.timeout(ms, 'Waffle Bot: mute re-applied').catch(() => null);
    }
  }
}

export function startJailScheduler(client) {
  const tick = async () => {
    for (const guild of client.guilds.cache.values()) {
      await reconcileGuild(guild).catch((error) =>
        console.error(`[jail] could not re-check punishments in ${guild.name}:`, error.message)
      );
    }
    let due = [];
    try {
      due = listDuePunishments(Date.now());
    } catch (error) {
      console.error('[jail] could not read punishments:', error.message);
      return;
    }
    for (const row of due) {
      const guild = client.guilds.cache.get(row.guild_id);
      if (!guild) {
        endPunishment(row.id);
        continue;
      }
      try {
        if (row.kind === 'jail') {
          const result = await releaseJail(guild, row.user_id, { reason: 'Jail time served' });
          if (!result.ok) {
            endPunishment(row.id);
            console.error(`[jail] could not release ${row.user_id}: ${result.error}`);
          }
        } else if (row.kind === 'mute') {
          const settings = getSettings(guild.id);
          const muteRole = settings.moderation?.muteRoleId
            ? guild.roles.cache.get(settings.moderation.muteRoleId)
            : guild.roles.cache.find((role) => role.name === MUTE_ROLE_NAME && !role.managed);
          const member = await guild.members.fetch(row.user_id).catch(() => null);
          if (member && muteRole && member.roles.cache.has(muteRole.id)) {
            await member.roles.remove(muteRole, 'Waffle Bot: mute time served').catch(() => null);
          }
          endPunishment(row.id);
        }
      } catch (error) {
        console.error(`[jail] could not release ${row.kind} for ${row.user_id}:`, error.message);
        endPunishment(row.id);
      }
    }
  };
  setInterval(tick, 60_000).unref();
  setTimeout(tick, 15_000).unref();
}

import { AuditLogEvent, EmbedBuilder } from 'discord.js';
import { addAudit, getSettings } from '../core/db.js';

export const LOG_COLORS = {
  accent: 0xc4c8ce,
  green: 0x57f287,
  red: 0xed4245,
  blue: 0x8a9099,
  gray: 0x6e737b,
  yellow: 0xd8dbdf
};

const CHANNEL_TYPES = {
  0: 'text',
  2: 'voice',
  4: 'category',
  5: 'announcement',
  10: 'announcement thread',
  11: 'public thread',
  12: 'private thread',
  13: 'stage',
  15: 'forum',
  16: 'media'
};

export function logChannelId(settings) {
  return settings?.logging?.channelId || settings?.logChannelId || '';
}

function enabled(settings, key) {
  return Boolean(settings?.logging?.enabled && settings.logging[key]);
}

function time(ms) {
  return `<t:${Math.floor(Number(ms) / 1000)}:f> (<t:${Math.floor(Number(ms) / 1000)}:R>)`;
}

function userTag(user) {
  return user?.tag || user?.username || 'unknown';
}

async function resolveChannel(guild, settings) {
  const id = logChannelId(settings);
  if (!id) return null;
  const cached = guild.channels.cache.get(id);
  if (cached) return cached;
  return guild.channels.fetch(id).catch(() => null);
}

export async function logEvent(
  guild,
  { kind = 'event', title, description = '', fields = [], color = LOG_COLORS.accent, actorId = null, targetId = null, summary = '' }
) {
  if (!guild) return;
  try {
    const settings = getSettings(guild.id);
    const summaryText = String(summary || `${title}${description ? ` — ${description}` : ''}`)
      .replace(/\s+/g, ' ')
      .slice(0, 500);
    addAudit({ guildId: guild.id, kind, actorId, targetId, summary: summaryText });
    if (!settings.logging?.enabled) return;
    const channel = await resolveChannel(guild, settings);
    if (!channel?.isTextBased?.()) return;
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(String(title || 'Log').slice(0, 256))
      .setTimestamp();
    if (description) embed.setDescription(description.slice(0, 4000));
    if (fields.length) {
      embed.addFields(
        fields.slice(0, 25).map((field) => ({
          name: String(field.name || '—').slice(0, 256),
          value: String(field.value ?? '—').slice(0, 1024),
          inline: Boolean(field.inline)
        }))
      );
    }
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => null);
  } catch (error) {
    console.error('[logging]', error.message);
  }
}

async function auditExecutor(guild, type, targetId) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 8 });
    const entry = logs.entries.find(
      (item) => item.targetId === targetId && Date.now() - item.createdTimestamp < 20_000
    );
    return entry || null;
  } catch {
    return null;
  }
}

/* ---------------- channels ---------------- */

export async function onChannelCreate(channel) {
  const guild = channel?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'channels')) return;
  await logEvent(guild, {
    kind: 'channel-create',
    title: '📁 Channel created',
    description: `<#${channel.id}> \`${channel.name}\``,
    color: LOG_COLORS.green,
    targetId: channel.id,
    fields: [
      { name: 'Type', value: CHANNEL_TYPES[channel.type] || String(channel.type), inline: true },
      { name: 'Category', value: channel.parent?.name || 'None', inline: true }
    ]
  });
}

export async function onChannelDelete(channel) {
  const guild = channel?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'channels')) return;
  await logEvent(guild, {
    kind: 'channel-delete',
    title: '🗑️ Channel deleted',
    description: `\`${channel.name}\``,
    color: LOG_COLORS.red,
    targetId: channel.id,
    fields: [
      { name: 'Type', value: CHANNEL_TYPES[channel.type] || String(channel.type), inline: true },
      { name: 'Category', value: channel.parent?.name || 'None', inline: true }
    ]
  });
}

export async function onChannelUpdate(oldChannel, newChannel) {
  const guild = newChannel?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'channels')) return;
  const changes = [];
  if (oldChannel.name !== newChannel.name) {
    changes.push({ name: 'Name', value: `\`${oldChannel.name}\` → \`${newChannel.name}\`` });
  }
  if ((oldChannel.topic || '') !== (newChannel.topic || '')) {
    changes.push({ name: 'Topic', value: `\`${(oldChannel.topic || 'none').slice(0, 300)}\` → \`${(newChannel.topic || 'none').slice(0, 300)}\`` });
  }
  if (oldChannel.parentId !== newChannel.parentId) {
    changes.push({ name: 'Category', value: `${oldChannel.parent?.name || 'None'} → ${newChannel.parent?.name || 'None'}` });
  }
  if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) {
    changes.push({ name: 'Slowmode', value: `${oldChannel.rateLimitPerUser || 0}s → ${newChannel.rateLimitPerUser || 0}s` });
  }
  if (oldChannel.nsfw !== newChannel.nsfw) {
    changes.push({ name: 'NSFW', value: String(Boolean(newChannel.nsfw)) });
  }
  if (!changes.length) return;
  await logEvent(guild, {
    kind: 'channel-update',
    title: '✏️ Channel updated',
    description: `<#${newChannel.id}> \`${newChannel.name}\``,
    color: LOG_COLORS.yellow,
    targetId: newChannel.id,
    fields: changes
  });
}

/* ---------------- members ---------------- */

export async function onMemberAdd(member) {
  const guild = member?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'members')) return;
  if (member.user.bot) return;
  await logEvent(guild, {
    kind: 'member-join',
    title: '📥 Member joined',
    description: `<@${member.id}> **${userTag(member.user)}**`,
    color: LOG_COLORS.green,
    targetId: member.id,
    fields: [
      { name: 'Account created', value: time(member.user.createdTimestamp), inline: true },
      { name: 'Members', value: String(guild.memberCount || ''), inline: true }
    ]
  });
}

export async function onMemberRemove(member) {
  const guild = member?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'members')) return;
  if (member.user?.bot) return;
  const kick = await auditExecutor(guild, AuditLogEvent.MemberKick, member.id);
  await logEvent(guild, {
    kind: kick ? 'member-kick' : 'member-leave',
    title: kick ? '👢 Member kicked' : '📤 Member left',
    description: `<@${member.id}> **${userTag(member.user)}**`,
    color: kick ? LOG_COLORS.red : LOG_COLORS.gray,
    actorId: kick?.executorId || null,
    targetId: member.id,
    fields: [
      { name: 'Joined', value: member.joinedTimestamp ? time(member.joinedTimestamp) : 'Unknown', inline: true },
      ...(kick ? [{ name: 'Kicked by', value: `<@${kick.executorId}>`, inline: true }] : [])
    ]
  });
}

export async function onMemberUpdate(oldMember, newMember) {
  const guild = newMember?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'members')) return;
  if (newMember.user?.bot || !oldMember?.user) return;

  const fields = [];
  const oldUser = oldMember.user;
  const newUser = newMember.user;

  if (oldUser.username !== newUser.username) {
    fields.push({ name: 'Username', value: `\`${oldUser.username}\` → \`${newUser.username}\`` });
  }
  if ((oldUser.globalName || '') !== (newUser.globalName || '')) {
    fields.push({ name: 'Display name', value: `\`${oldUser.globalName || 'none'}\` → \`${newUser.globalName || 'none'}\`` });
  }
  if (oldUser.avatar !== newUser.avatar) {
    fields.push({ name: 'Profile picture', value: newUser.avatar ? 'Updated' : 'Removed' });
  }
  if ((oldMember.nickname || '') !== (newMember.nickname || '')) {
    fields.push({ name: 'Nickname', value: `\`${oldMember.nickname || 'none'}\` → \`${newMember.nickname || 'none'}\`` });
  }

  const added = newMember.roles.cache.filter((role) => !oldMember.roles.cache.has(role.id) && role.id !== guild.id);
  const removed = oldMember.roles.cache.filter((role) => !newMember.roles.cache.has(role.id) && role.id !== guild.id);
  if (added.size) fields.push({ name: 'Roles added', value: added.map((role) => `<@&${role.id}>`).join(' ').slice(0, 1024) });
  if (removed.size) fields.push({ name: 'Roles removed', value: removed.map((role) => `<@&${role.id}>`).join(' ').slice(0, 1024) });

  const oldTimeout = oldMember.communicationDisabledUntilTimestamp || 0;
  const newTimeout = newMember.communicationDisabledUntilTimestamp || 0;
  if (oldTimeout !== newTimeout) {
    fields.push({
      name: newTimeout > Date.now() ? 'Timed out' : 'Timeout removed',
      value: newTimeout > Date.now() ? `Until ${time(newTimeout)}` : 'Member can talk again'
    });
  }

  if (!fields.length) return;
  await logEvent(guild, {
    kind: 'member-update',
    title: '👤 Member updated',
    description: `<@${newMember.id}> **${userTag(newMember.user)}**`,
    color: LOG_COLORS.blue,
    targetId: newMember.id,
    fields
  });
}

/* ---------------- messages ---------------- */

export async function onMessageDelete(message) {
  const guild = message?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'messages')) return;
  if (!message.author || message.author.bot) return;
  if (logChannelId(getSettings(guild.id)) === message.channelId) return;
  const content = String(message.content || '').trim();
  const attachments = [...(message.attachments?.values?.() || [])];
  const fields = [
    {
      name: 'Message',
      value: content ? content.slice(0, 1024) : '*No text (attachment, embed or sticker)*'
    }
  ];
  if (attachments.length) {
    fields.push({
      name: `Attachments (${attachments.length})`,
      value: attachments
        .slice(0, 5)
        .map((file) => `[${file.name}](<${file.url}>)`)
        .join('\n')
        .slice(0, 1024)
    });
  }
  if (message.embeds?.length) {
    fields.push({ name: 'Embeds', value: String(message.embeds.length), inline: true });
  }
  await logEvent(guild, {
    kind: 'message-delete',
    title: '🧹 Message deleted',
    description: `<@${message.author.id}> in <#${message.channelId}>`,
    color: LOG_COLORS.red,
    targetId: message.author.id,
    summary: `Deleted in ${message.channel?.name ? `#${message.channel.name}` : 'a channel'}: ${
      content ? content.slice(0, 200) : '(no text)'
    }`,
    fields
  });
}

export async function onMessageUpdate(oldMessage, newMessage) {
  const guild = newMessage?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'messages')) return;
  if (newMessage.author?.bot) return;
  const changed =
    oldMessage.content !== newMessage.content ||
    oldMessage.embeds?.length !== newMessage.embeds?.length ||
    oldMessage.attachments?.size !== newMessage.attachments?.size ||
    oldMessage.pinned !== newMessage.pinned;
  if (!changed) return;
  await logEvent(guild, {
    kind: 'message-update',
    title: '✏️ Message edited',
    description: `<@${newMessage.author?.id}> in <#${newMessage.channelId}>`,
    color: LOG_COLORS.yellow,
    targetId: newMessage.author?.id || null
  });
}

/* ---------------- bans, roles, server ---------------- */

export async function onBanAdd(ban) {
  const guild = ban?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'members')) return;
  const entry = await auditExecutor(guild, AuditLogEvent.MemberBanAdd, ban.user.id);
  await logEvent(guild, {
    kind: 'ban-add',
    title: '🔨 Member banned',
    description: `**${userTag(ban.user)}** (<@${ban.user.id}>)`,
    color: LOG_COLORS.red,
    actorId: entry?.executorId || null,
    targetId: ban.user.id,
    fields: [
      ...(entry?.executorId ? [{ name: 'Banned by', value: `<@${entry.executorId}>`, inline: true }] : []),
      { name: 'Reason', value: (ban.reason || entry?.reason || 'No reason given').slice(0, 1024), inline: false }
    ]
  });
}

export async function onBanRemove(ban) {
  const guild = ban?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'members')) return;
  const entry = await auditExecutor(guild, AuditLogEvent.MemberBanRemove, ban.user.id);
  await logEvent(guild, {
    kind: 'ban-remove',
    title: '♻️ Member unbanned',
    description: `**${userTag(ban.user)}** (<@${ban.user.id}>)`,
    color: LOG_COLORS.green,
    actorId: entry?.executorId || null,
    targetId: ban.user.id,
    fields: entry?.executorId ? [{ name: 'Unbanned by', value: `<@${entry.executorId}>`, inline: true }] : []
  });
}

export async function onRoleCreate(role) {
  const guild = role?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'roles')) return;
  await logEvent(guild, {
    kind: 'role-create',
    title: '🎭 Role created',
    description: `<@&${role.id}> \`${role.name}\``,
    color: LOG_COLORS.green,
    targetId: role.id,
    fields: [{ name: 'Color', value: role.hexColor || '#000000', inline: true }]
  });
}

export async function onRoleDelete(role) {
  const guild = role?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'roles')) return;
  await logEvent(guild, {
    kind: 'role-delete',
    title: '🎭 Role deleted',
    description: `\`${role.name}\``,
    color: LOG_COLORS.red,
    targetId: role.id
  });
}

export async function onRoleUpdate(oldRole, newRole) {
  const guild = newRole?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'roles')) return;
  const fields = [];
  if (oldRole.name !== newRole.name) fields.push({ name: 'Name', value: `\`${oldRole.name}\` → \`${newRole.name}\`` });
  if (oldRole.hexColor !== newRole.hexColor) {
    fields.push({ name: 'Color', value: `${oldRole.hexColor} → ${newRole.hexColor}` });
  }
  if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) {
    fields.push({ name: 'Permissions', value: 'Updated' });
  }
  if (oldRole.hoist !== newRole.hoist) fields.push({ name: 'Separate from others', value: String(newRole.hoist) });
  if (!fields.length) return;
  await logEvent(guild, {
    kind: 'role-update',
    title: '🎭 Role updated',
    description: `<@&${newRole.id}> \`${newRole.name}\``,
    color: LOG_COLORS.yellow,
    targetId: newRole.id,
    fields
  });
}

export async function onGuildUpdate(oldGuild, newGuild) {
  if (!newGuild || !enabled(getSettings(newGuild.id), 'server')) return;
  const fields = [];
  if (oldGuild.name !== newGuild.name) fields.push({ name: 'Server name', value: `\`${oldGuild.name}\` → \`${newGuild.name}\`` });
  if (oldGuild.icon !== newGuild.icon) fields.push({ name: 'Server icon', value: newGuild.icon ? 'Updated' : 'Removed' });
  if (!fields.length) return;
  await logEvent(newGuild, {
    kind: 'server-update',
    title: '🛠️ Server updated',
    color: LOG_COLORS.blue,
    fields
  });
}

/* ---------------- commands ---------------- */

export async function onCommand(interaction) {
  const guild = interaction?.guild;
  if (!guild || !enabled(getSettings(guild.id), 'commands')) return;
  await logEvent(guild, {
    kind: 'command',
    title: '⌨️ Command used',
    description: `**/${interaction.commandName}** by <@${interaction.user.id}> in <#${interaction.channelId}>`,
    color: LOG_COLORS.blue,
    actorId: interaction.user.id,
    targetId: interaction.channelId
  });
}

import { PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';

const plainName = (name) => String(name || '').replace(/[^\p{L}]/gu, '').toLowerCase();

export function findMemberRole(guild, settings = getSettings(guild.id)) {
  if (settings.memberRoleId) {
    const saved = guild.roles.cache.get(settings.memberRoleId);
    if (saved) return saved;
  }
  return (
    guild.roles.cache.find((role) => !role.managed && plainName(role.name) === 'member') || null
  );
}

export async function ensureMemberRole(guild) {
  const settings = getSettings(guild.id);
  const existing = findMemberRole(guild, settings);
  if (existing) {
    if (settings.memberRoleId !== existing.id) {
      saveSettings(guild.id, { ...settings, memberRoleId: existing.id });
    }
    return existing;
  }

  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) return null;

  const role = await guild
    .roles.create({
      name: '🔵 Member',
      colors: { primaryColor: 0x3498db },
      hoist: false,
      mentionable: false,
      permissions: [],
      reason: 'Waffle Bot auto member role'
    })
    .catch(() => null);
  if (!role) return null;

  saveSettings(guild.id, { ...getSettings(guild.id), memberRoleId: role.id });
  return role;
}

export async function applyMemberRole(member) {
  if (!member?.guild || member.user?.bot) return false;
  const role = await ensureMemberRole(member.guild);
  if (!role) return false;
  if (member.roles.cache.has(role.id)) return true;
  const added = await member.roles.add(role, 'Waffle Bot member role').then(() => true).catch(() => false);
  return added;
}

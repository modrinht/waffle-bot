import { PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';

const plainName = (name) => String(name || '').replace(/[^\p{L}]/gu, '').toLowerCase();
const MEMBER_ROLE_REASON = 'Functs Bot member role';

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
      reason: 'Functs Bot auto member role'
    })
    .catch(() => null);
  if (!role) return null;

  saveSettings(guild.id, { ...getSettings(guild.id), memberRoleId: role.id });
  return role;
}

/* Discord only lets the bot touch roles below its own highest role. Positions
   are missing in a few test doubles, so treat those as assignable. */
export function roleAssignable(guild, role) {
  if (!role || role.managed || role.id === guild.id) return false;
  const botTop = guild.members?.me?.roles?.highest?.position;
  if (Number.isFinite(botTop) && Number.isFinite(role.position) && role.position >= botTop) return false;
  return true;
}

export async function applyMemberRole(member, { includeBots } = {}) {
  if (!member?.guild) return false;
  const settings = getSettings(member.guild.id);
  const botsAllowed = includeBots ?? Boolean(settings.roles?.includeBots);
  if (member.user?.bot && !botsAllowed) return false;
  const role = await ensureMemberRole(member.guild);
  if (!role || !roleAssignable(member.guild, role)) return false;
  if (member.roles.cache.has(role.id)) return true;
  return member.roles.add(role, MEMBER_ROLE_REASON).then(() => true).catch(() => false);
}

export async function backfillDefaultRole(guild, { includeBots = false } = {}) {
  const settings = getSettings(guild.id);
  const role = settings.memberRoleId ? guild.roles.cache.get(settings.memberRoleId) : null;
  if (!role) throw new Error('Pick a default role first.');
  if (role.managed) throw new Error('That role is managed by an integration and cannot be assigned.');
  if (!roleAssignable(guild, role)) {
    throw new Error(`Move @${role.name} below Functs Bot's highest role, then try again.`);
  }

  const members = await guild.members.fetch();
  let added = 0;
  let checked = 0;
  for (const member of members.values()) {
    checked += 1;
    if (member.user?.bot && !includeBots) continue;
    if (member.roles.cache.has(role.id)) continue;
    const ok = await member.roles.add(role, 'Functs Bot default role backfill').then(() => true).catch(() => false);
    if (ok) added += 1;
  }
  return { role: role.name, roleId: role.id, added, checked, includeBots: Boolean(includeBots) };
}

export async function giveAllRoles(guild, userId) {
  const me = guild.members.me;
  if (!me?.permissions?.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error('Functs Bot needs the Manage Roles permission.');
  }
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) throw new Error('That user ID is not a member of this server.');

  const roles = [...guild.roles.cache.values()].filter(
    (role) => roleAssignable(guild, role) && !member.roles.cache.has(role.id)
  );
  if (!roles.length) return { added: 0, user: member.user?.username || userId, userId };

  await member.roles.add(roles, 'Functs Bot give every role');
  return { added: roles.length, user: member.user?.username || userId, userId };
}

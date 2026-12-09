import fs from 'node:fs';
import path from 'node:path';
import { PermissionsBitField } from 'discord.js';
import { env } from './env.js';
import { EMOJI_NAMES, UNICODE_EMOJI, ACCENT } from './settings.js';
import { rememberEmoji } from './db.js';

export function findCustomEmoji(guild, name) {
  if (!guild || !name) return null;
  return guild.emojis.cache.find((emoji) => emoji.name === name) || null;
}

export function renderEmoji(guild, name) {
  if (!name) return '';
  if (name.startsWith('<')) return name;
  if (name.startsWith('functs_')) {
    const custom = findCustomEmoji(guild, name);
    return custom ? `<:${custom.name}:${custom.id}>` : UNICODE_EMOJI[name] || '';
  }
  return name;
}

export function emojiComponent(guild, name) {
  if (!name) return undefined;
  const custom = name.startsWith('functs_') ? findCustomEmoji(guild, name) : null;
  if (custom) return { id: custom.id, name: custom.name };
  if (name.startsWith('functs_')) return UNICODE_EMOJI[name];
  return name.length <= 16 ? name : undefined;
}

export async function uploadFunctsEmojis(guild, { delayMs = 1200 } = {}) {
  const result = { uploaded: [], skipped: [], errors: [] };
  for (const name of EMOJI_NAMES) {
    if (findCustomEmoji(guild, name)) {
      result.skipped.push(name);
      continue;
    }
    const file = path.join(env.emojiDir, `${name}.png`);
    if (!fs.existsSync(file)) {
      result.errors.push(`${name}: missing asset`);
      continue;
    }
    try {
      const created = await guild.emojis.create({
        attachment: file,
        name,
        reason: 'Functs Bot setup'
      });
      rememberEmoji(guild.id, name, created.id);
      result.uploaded.push(name);
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    } catch (error) {
      result.errors.push(`${name}: ${error.message}`);
      break;
    }
  }
  return result;
}

async function wearRole(guild, role) {
  const me = guild.members.me;
  if (!me || me.roles.cache.has(role.id)) return;
  await me.roles.add(role, 'Functs Bot setup').catch(() => null);
}

export async function ensureFunctsAdminRole(guild) {
  if (!guild.members.me?.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    throw new Error('Functs Bot needs the Manage Roles permission to create the role.');
  }
  let role = guild.roles.cache.find((item) => item.name === 'Functs Bot' && !item.managed);
  if (role) {
    await wearRole(guild, role);
    return { role, created: false };
  }
  role = await guild.roles.create({
    name: 'Functs Bot',
    colors: { primaryColor: 0xc4c8ce },
    permissions: [PermissionsBitField.Flags.Administrator],
    reason: 'Functs Bot setup'
  });
  await wearRole(guild, role);
  return { role, created: true };
}

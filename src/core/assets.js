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

const LEGACY_EMOJI_PREFIX = 'waffle_';
const sleep = (ms) => (ms ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

function legacyEmojis(guild) {
  return [...guild.emojis.cache.values()].filter((emoji) =>
    emoji.name?.toLowerCase().startsWith(LEGACY_EMOJI_PREFIX)
  );
}

async function removeLegacyEmojis(guild, { delayMs = 600 } = {}) {
  let removed = 0;
  for (const emoji of legacyEmojis(guild)) {
    try {
      await emoji.delete('Replaced by the functs_ emoji set');
      removed += 1;
      await sleep(delayMs);
    } catch {
      /* one stuck emoji should not block the rest */
    }
  }
  return removed;
}

async function removeOneLegacyEmoji(guild) {
  const [emoji] = legacyEmojis(guild);
  if (!emoji) return false;
  try {
    await emoji.delete('Replaced by the functs_ emoji set');
    return true;
  } catch {
    return false;
  }
}

export async function uploadFunctsEmojis(guild, { delayMs = 1400 } = {}) {
  const result = { uploaded: [], skipped: [], errors: [], removed: 0 };

  // Guilds cap at 50 static emojis (tier 0). The old orange waffle_* set only
  // eats slots now, so clear it before uploading the functs_ set.
  result.removed = await removeLegacyEmojis(guild);
  if (result.removed) await sleep(800);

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
    let created = null;
    for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
      try {
        created = await guild.emojis.create({
          attachment: file,
          name,
          reason: 'Polar Bot setup'
        });
      } catch (error) {
        const full = /maximum|limit|slots|full/i.test(error.message || '');
        if (full && (await removeOneLegacyEmoji(guild))) {
          result.removed += 1;
          await sleep(900);
          continue;
        }
        if (attempt < 2 && !full) {
          await sleep(2500);
          continue;
        }
        result.errors.push(`${name}: ${error.message}`);
      }
    }
    if (!created) continue;
    rememberEmoji(guild.id, name, created.id);
    result.uploaded.push(name);
    await sleep(delayMs);
  }
  return result;
}

async function wearRole(guild, role) {
  const me = guild.members.me;
  if (!me || me.roles.cache.has(role.id)) return;
  await me.roles.add(role, 'Polar Bot setup').catch(() => null);
}

export async function ensureFunctsAdminRole(guild) {
  if (!guild.members.me?.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    throw new Error('Polar Bot needs the Manage Roles permission to create the role.');
  }
  let role =
    guild.roles.cache.find((item) => item.name === 'Polar Bot' && !item.managed) ||
    guild.roles.cache.find((item) => item.name === 'Functs Bot' && !item.managed);
  if (role) {
    if (role.name !== 'Polar Bot') await role.setName('Polar Bot').catch(() => null);
    await wearRole(guild, role);
    return { role, created: false };
  }
  role = await guild.roles.create({
    name: 'Polar Bot',
    colors: { primaryColor: 0xc4c8ce },
    permissions: [PermissionsBitField.Flags.Administrator],
    reason: 'Polar Bot setup'
  });
  await wearRole(guild, role);
  return { role, created: true };
}

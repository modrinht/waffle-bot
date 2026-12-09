import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { addWarning, getSettings, listWarnings, warningCount } from '../core/db.js';
import { logEvent, LOG_COLORS } from './logging.js';
import { muteMember } from './jail.js';

export const prefixes = [];

const spamBuckets = new Map();
const MAX_BUCKETS = 5000;

export function durationLabel(minutes) {
  const value = Number(minutes) || 0;
  if (value >= 10080) return '1 week';
  if (value >= 1440) return `${Math.round(value / 1440)} day${Math.round(value / 1440) === 1 ? '' : 's'}`;
  if (value >= 60) return `${Math.round(value / 60)} hour${Math.round(value / 60) === 1 ? '' : 's'}`;
  return `${value} minute${value === 1 ? '' : 's'}`;
}

export function escalationFor(count, escalation) {
  if (!escalation) return null;
  if (count >= escalation.banAt) return { action: 'ban', minutes: 0 };
  const steps = {
    3: escalation.step1Minutes,
    6: escalation.step2Minutes,
    9: escalation.step3Minutes,
    12: escalation.step4Minutes
  };
  const minutes = steps[count];
  if (!minutes) return null;
  return { action: 'timeout', minutes };
}

export function nextPunishment(count, escalation) {
  if (!escalation) return 'No escalation configured';
  if (count >= escalation.banAt) return 'Permanent ban';
  const steps = [
    [3, escalation.step1Minutes],
    [6, escalation.step2Minutes],
    [9, escalation.step3Minutes],
    [12, escalation.step4Minutes],
    [escalation.banAt, 0]
  ];
  for (const [threshold, minutes] of steps) {
    if (count < threshold) {
      return minutes ? `${threshold - count} more warning${threshold - count === 1 ? '' : 's'} → mute for ${durationLabel(minutes)}` : `${threshold - count} more warning${threshold - count === 1 ? '' : 's'} → permanent ban`;
    }
  }
  return 'Permanent ban';
}

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;
const COMBINING = /\p{M}/gu;

// Look-alike characters people swap in to dodge plain-text filters.
const HOMOGLYPHS = {
  а: 'a', в: 'b', г: 'r', д: 'd', е: 'e', ё: 'e', з: 'z', и: 'n', і: 'i', ї: 'i', ј: 'j',
  к: 'k', м: 'm', н: 'h', о: 'o', п: 'n', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ѕ: 's',
  ғ: 'f', ӏ: 'l', ԁ: 'd', һ: 'h', ү: 'y', ց: 'g', օ: 'o', ս: 'u', ա: 'w', ր: 'n', ք: 'p',
  α: 'a', β: 'b', γ: 'y', δ: 'd', ε: 'e', ζ: 'z', η: 'n', θ: 'o', ι: 'i', κ: 'k', λ: 'l',
  μ: 'u', ν: 'v', ξ: 'x', ο: 'o', π: 'n', ρ: 'p', σ: 's', ς: 's', τ: 't', υ: 'u', φ: 'f',
  χ: 'x', ψ: 'y', ω: 'w'
};

const LEET = {
  0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g',
  '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e', '£': 'e'
};

const SUFFIXES = ['iest', 'ier', 'ers', 'ing', 'est', 'er', 'es', 'ed', 'ly', 'in', 's', 'y', 'z'];
const patternCache = new Map();
const MAX_PATTERN_CACHE = 500;

// Lowercases, folds accents and look-alikes to plain a-z, and turns every
// other character (dots, dashes, asterisks, spaces) into a single separator so
// "f.u.c.k", "f u c k" and "F*CK" all collapse to the same letters.
function normalize(text) {
  const raw = String(text ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(COMBINING, '')
    .replace(ZERO_WIDTH, '');
  let out = '';
  for (const char of raw) {
    const mapped = HOMOGLYPHS[char] ?? LEET[char];
    if (mapped) {
      out += mapped;
    } else if (char >= 'a' && char <= 'z') {
      out += char;
    } else {
      out += ' ';
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

// Builds a matcher that tolerates the usual evasions: letters split by
// separators, stretched letters ("fuuuck"), dropped vowels on longer words
// ("fck", "btch") and common word endings ("-ing", "-ers").
function patternFor(entry) {
  const cached = patternCache.get(entry);
  if (cached) return cached;
  const letters = entry.replace(/\s+/g, '');
  if (letters.length < 2) return null;
  const allowDrops = letters.length >= 4;
  let body = '';
  for (let index = 0; index < letters.length; index += 1) {
    if (index > 0) body += '\\s*';
    const letter = letters[index];
    const vowel = 'aeiou'.includes(letter);
    body += vowel && allowDrops ? `(?:${letter}+)?` : `${letter}+`;
  }
  const suffix = letters.length >= 3 ? `(?:${SUFFIXES.join('|')})?` : '';
  const pattern = new RegExp(`(?<![a-z])${body}${suffix}(?![a-z])`);
  if (patternCache.size >= MAX_PATTERN_CACHE) patternCache.clear();
  patternCache.set(entry, pattern);
  return pattern;
}

export function findFilteredWord(text, moderation) {
  const normalized = normalize(text);
  if (normalized.length < 2) return null;
  const lists = [];
  if (moderation.filterSwears) lists.push({ kind: 'swear', words: moderation.swearWords || [] });
  if (moderation.filterSlurs) lists.push({ kind: 'slur', words: moderation.slurs || [] });
  for (const list of lists) {
    for (const raw of list.words) {
      const entry = normalize(raw);
      if (!entry) continue;
      const pattern = patternFor(entry);
      if (pattern?.test(normalized)) return { word: raw, kind: list.kind };
    }
  }
  return null;
}

function isExempt(member, moderation, channelId) {
  if (!member || member.user?.bot) return true;
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions?.has(PermissionFlagsBits.ManageMessages)) return true;
  const exemptRoles = moderation.exemptRoleIds || [];
  if (exemptRoles.some((id) => member.roles?.cache?.has(id))) return true;
  if ((moderation.exemptChannelIds || []).includes(channelId)) return true;
  return false;
}

function spamReason(message, moderation) {
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const windowMs = moderation.spamWindowSeconds * 1000;
  let bucket = spamBuckets.get(key);
  if (!bucket) {
    if (spamBuckets.size > MAX_BUCKETS) spamBuckets.clear();
    bucket = { times: [], texts: [] };
    spamBuckets.set(key, bucket);
  }
  bucket.times = bucket.times.filter((stamp) => now - stamp < windowMs);
  bucket.times.push(now);
  const text = String(message.content || '').trim().toLowerCase();
  bucket.texts = bucket.texts.filter((item) => now - item.at < windowMs);
  if (text) bucket.texts.push({ at: now, text });

  if (moderation.antiSpam === false) return null;
  if (bucket.times.length >= moderation.spamMaxMessages) return 'sending messages too fast';
  if (text.length > 2) {
    const repeats = bucket.texts.filter((item) => item.text === text).length;
    if (repeats >= 3) return 'repeating the same message';
  }
  const mentions = (message.mentions?.users?.size || 0) + (message.mentions?.roles?.size || 0);
  if (mentions >= 5) return 'mass mentioning members';
  return null;
}

async function notice(channel, content) {
  const sent = await channel.send({ content, allowedMentions: { parse: [] } }).catch(() => null);
  if (sent) {
    setTimeout(() => sent.delete().catch(() => null), 9000);
  }
  return sent;
}

async function handleSwear(message, member, settings, hit) {
  const moderation = settings.moderation;
  await message.delete().catch(() => null);
  const { count } = addWarning({
    guildId: message.guild.id,
    userId: member.id,
    source: 'swear',
    reason: `Blocked ${hit.kind}: ${hit.word}`
  });
  const escalation = escalationFor(count, moderation.escalation);
  let outcome = '';
  let color = LOG_COLORS.accent;
  if (escalation?.action === 'ban') {
    const banned = await member
      .ban({ reason: `Functs Bot: ${count} warnings (blocked words)` })
      .then(() => true)
      .catch(() => false);
    color = LOG_COLORS.red;
    outcome = banned ? 'You reached the final warning and were **permanently banned**.' : 'You reached the final warning. Staff will review this.';
  } else if (escalation?.action === 'timeout' && escalation.minutes) {
    const muted = await member
      .timeout(escalation.minutes * 60_000, `Functs Bot: ${count} warnings (blocked words)`)
      .then(() => true)
      .catch(() => false);
    color = LOG_COLORS.red;
    outcome = muted ? `You are muted for **${durationLabel(escalation.minutes)}**.` : '';
    if (muted) {
      await muteMember({
        guild: message.guild,
        member,
        durationMs: escalation.minutes * 60_000,
        reason: `${count} warnings (blocked words)`,
        moderator: null
      }).catch(() => null);
    }
  }

  await notice(
    message.channel,
    `⚠️ <@${member.id}> that message contained a blocked word and was removed. Warning **${count}**.${outcome ? ` ${outcome}` : ''}`
  );

  await logEvent(message.guild, {
    kind: 'moderation-swear',
    title: '🚫 Swear filter triggered',
    description: `<@${member.id}> in <#${message.channelId}>`,
    color,
    targetId: member.id,
    fields: [
      { name: 'Warning', value: `${count} total`, inline: true },
      { name: 'Match', value: `${hit.kind}: \`${hit.word}\``, inline: true },
      ...(escalation ? [{ name: 'Action', value: escalation.action === 'ban' ? 'Permanent ban' : `${durationLabel(escalation.minutes)} mute`, inline: true }] : []),
      { name: 'Next', value: nextPunishment(count, moderation.escalation), inline: false }
    ],
    summary: `Swear filter removed a message from ${member.user.tag} (warning ${count})`
  });
}

async function handleSpam(message, member, settings, reason) {
  const moderation = settings.moderation;
  await message.delete().catch(() => null);
  spamBuckets.delete(`${message.guild.id}:${member.id}`);
  const { sourceCount, count } = addWarning({
    guildId: message.guild.id,
    userId: member.id,
    source: 'spam',
    reason: `Spam: ${reason}`
  });
  let muted = false;
  if (sourceCount >= moderation.spamWarnings && sourceCount % moderation.spamWarnings === 0) {
    muted = await member
      .timeout(moderation.spamMuteMinutes * 60_000, `Functs Bot: spam (${sourceCount} spam warnings)`)
      .then(() => true)
      .catch(() => false);
    if (muted) {
      await muteMember({
        guild: message.guild,
        member,
        durationMs: moderation.spamMuteMinutes * 60_000,
        reason: `Spam (${sourceCount} spam warnings)`,
        moderator: null
      }).catch(() => null);
    }
  }

  await notice(
    message.channel,
    `⚠️ <@${member.id}> slow down, that was spam and the message was removed. Spam warning **${sourceCount}**.${
      muted ? ` You are muted for **${durationLabel(moderation.spamMuteMinutes)}** (it does not stack).` : ''
    }`
  );

  await logEvent(message.guild, {
    kind: 'moderation-spam',
    title: '⏱️ Anti-spam triggered',
    description: `<@${member.id}> in <#${message.channelId}>`,
    color: muted ? LOG_COLORS.red : LOG_COLORS.accent,
    targetId: member.id,
    fields: [
      { name: 'Reason', value: reason, inline: true },
      { name: 'Spam warnings', value: `${sourceCount} (${count} total)`, inline: true },
      ...(muted ? [{ name: 'Mute', value: `${durationLabel(moderation.spamMuteMinutes)} (no stacking)`, inline: true }] : [])
    ],
    summary: `Anti-spam removed a message from ${member.user.tag} (${reason})`
  });
}

export async function handleMessage(message) {
  const guild = message?.guild;
  if (!guild || message.author?.bot || message.system) return;
  const settings = getSettings(guild.id);
  const moderation = settings.moderation;
  if (!moderation?.enabled) return;
  if (settings.honeypot?.channelId === message.channelId) return;
  if (settings.donutstats?.channelId === message.channelId) return;
  if (settings.logging?.channelId === message.channelId || settings.logChannelId === message.channelId) return;

  let member = message.member;
  if (!member) member = await guild.members.fetch(message.author.id).catch(() => null);
  if (!member || isExempt(member, moderation, message.channelId)) return;

  const hit = findFilteredWord(message.content, moderation);
  if (hit) {
    await handleSwear(message, member, settings, hit);
    return;
  }

  if (moderation.antiSpam) {
    const reason = spamReason(message, moderation);
    if (reason) await handleSpam(message, member, settings, reason);
  }
}

export async function warningsCommand(interaction) {
  const guild = interaction.guild;
  if (!guild) {
    return interaction.reply({ content: 'This command only works in a server.', flags: MessageFlags.Ephemeral });
  }
  const target = interaction.options.getUser('user') || interaction.user;
  const settings = getSettings(guild.id);
  const isSelf = target.id === interaction.user.id;
  const staffRoles = settings.staff?.roleIds || [];
  const isStaff =
    interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages) ||
    staffRoles.some((id) => interaction.member?.roles?.cache?.has(id));
  if (!isSelf && !isStaff) {
    return interaction.reply({
      content: 'You can only view your own warnings.',
      flags: MessageFlags.Ephemeral
    });
  }

  const rows = listWarnings(guild.id, target.id, 25);
  const total = warningCount(guild.id, target.id);
  const swear = warningCount(guild.id, target.id, 'swear');
  const spam = warningCount(guild.id, target.id, 'spam');
  const color = total >= 9 ? LOG_COLORS.red : total >= 3 ? LOG_COLORS.accent : LOG_COLORS.green;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`📋 Warnings — ${target.tag || target.username}`)
    .setThumbnail(target.displayAvatarURL({ extension: 'png', size: 128 }))
    .addFields(
      { name: 'Total warnings', value: `**${total}**`, inline: true },
      { name: 'Swear / slur', value: String(swear), inline: true },
      { name: 'Spam', value: String(spam), inline: true },
      { name: 'Next punishment', value: nextPunishment(total, settings.moderation.escalation), inline: false }
    )
    .setTimestamp();

  if (rows.length) {
    const lines = rows.map((row) => {
      const stamp = `<t:${Math.floor(row.created_at / 1000)}:R>`;
      const label = row.source === 'spam' ? 'Spam' : row.source === 'manual' ? 'Manual' : 'Swear';
      return `**#${row.id}** ${stamp} · ${label} · ${String(row.reason || '').slice(0, 120)}`;
    });
    embed.setDescription(lines.join('\n').slice(0, 4000));
    if (total > rows.length) {
      embed.setFooter({ text: `Showing the last ${rows.length} of ${total} warnings` });
    }
  } else {
    embed.setDescription('No warnings. Keep it up!');
  }

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

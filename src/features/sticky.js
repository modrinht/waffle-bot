import { deleteSticky, getSettings, getSticky, listStickies, upsertSticky } from '../core/db.js';

const timers = new Map();
const posting = new Set();
const lastCleanup = new Map();

async function fetchMessage(channel, id) {
  if (!id) return null;
  return channel.messages.fetch(id).catch(() => null);
}

function stickyContent(content) {
  const body = String(content || '').trim();
  if (/^\*\*Stickied Message:?\*\*/i.test(body)) return body;
  return `**Stickied Message:**\n\n${body}`;
}

function isStickyMessage(message, botId) {
  return (
    message.author?.id === botId &&
    /^\*\*Stickied Message:?\*\*/i.test(String(message.content || ''))
  );
}

// Two bot instances (PC + host) each keep their own sticky row, so both try to
// own the channel. Sweep the bot's own sticky-shaped messages so only the
// newest survives. Never touches other users' messages.
async function removeDuplicateStickies(channel, keepId) {
  const botId = channel.client?.user?.id;
  if (!botId) return;
  const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  if (!recent) return;
  for (const message of recent.values()) {
    if (message.id === keepId) continue;
    if (!isStickyMessage(message, botId)) continue;
    await message.delete().catch(() => null);
  }
}

export async function repostSticky(channel, guildId, content, { cleanup = false } = {}) {
  if (posting.has(channel.id)) return null;
  posting.add(channel.id);
  try {
    const existing = getSticky(channel.id);
    if (existing?.message_id) {
      const old = await fetchMessage(channel, existing.message_id);
      await old?.delete().catch(() => null);
    }
    const sent = await channel
      .send({ content: stickyContent(content).slice(0, 2000), allowedMentions: { parse: [] } })
      .catch((error) => {
        console.error(`[sticky] failed to post in ${channel.id}:`, error.message);
        return null;
      });
    if (sent) {
      upsertSticky({ guildId, channelId: channel.id, messageId: sent.id, content });
      if (cleanup) await removeDuplicateStickies(channel, sent.id);
    }
    return sent;
  } finally {
    posting.delete(channel.id);
  }
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;
  const settings = getSettings(message.guild.id);
  const prefix = settings.prefix?.value;
  if (prefix && settings.prefix?.enabled && (message.content || '').startsWith(prefix)) return;
  const config = settings.stickies.find((item) => item.channelId === message.channelId);
  if (!config) return;

  clearTimeout(timers.get(message.channelId));
  const timer = setTimeout(() => {
    timers.delete(message.channelId);
    const due = Date.now() - (lastCleanup.get(message.channelId) || 0) > 60_000;
    if (due) lastCleanup.set(message.channelId, Date.now());
    repostSticky(message.channel, message.guild.id, config.content, { cleanup: due }).catch((error) =>
      console.error('[sticky] repost failed:', error.message)
    );
  }, 1500);
  timers.set(message.channelId, timer);
}

export async function postSticky(client, guildId, channelId, content) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) throw new Error('Waffle Bot is not in that server.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('Sticky channel not found.');
  return repostSticky(channel, guildId, content, { cleanup: true });
}

export async function removeSticky(client, guildId, channelId) {
  const row = getSticky(channelId);
  if (row?.message_id) {
    const guild = client.guilds.cache.get(guildId);
    const channel = await guild?.channels.fetch(channelId).catch(() => null);
    const message = await fetchMessage(channel, row.message_id);
    await message?.delete().catch(() => null);
  }
  deleteSticky(channelId);
}

export async function syncGuildStickies(client, guildId) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const settings = getSettings(guildId);
  const rows = listStickies(guildId);
  const wanted = new Map(settings.stickies.map((item) => [item.channelId, item.content]));

  for (const row of rows) {
    if (!wanted.has(row.channel_id)) {
      await removeSticky(client, guildId, row.channel_id);
    }
  }

  for (const [channelId, content] of wanted) {
    const row = rows.find((item) => item.channel_id === channelId);
    const channel = await guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased()) continue;
    if (row?.content === content) {
      const message = await fetchMessage(channel, row.message_id);
      if (message) continue;
    }
    await repostSticky(channel, guildId, content, { cleanup: true });
  }
}

export async function restoreStickies(client) {
  for (const guild of client.guilds.cache.values()) {
    try {
      await syncGuildStickies(client, guild.id);
    } catch (error) {
      console.error(`[sticky] restore failed for ${guild.id}:`, error.message);
    }
  }
}

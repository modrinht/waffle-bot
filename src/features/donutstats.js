import { EmbedBuilder, MessageFlags } from 'discord.js';
import { getMeta, getSettings, setMeta } from '../core/db.js';
import { hexToInt } from '../core/settings.js';

export const prefixes = [];

const API = 'https://donutstats.ink/api/player?name=';
const panelKey = (guildId) => `donutstats_panel_${guildId}`;

export function formatMoney(value) {
  const amount = Number(value || 0);
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `$${amount.toLocaleString('en-US')}`;
}

export function formatPlaytime(seconds) {
  const total = Math.max(0, Number(seconds || 0));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

async function fetchPlayer(name) {
  const response = await fetch(`${API}${encodeURIComponent(name)}`, {
    headers: { 'user-agent': 'WaffleBot/1.0 (dashboard bot)' },
    signal: AbortSignal.timeout(12_000)
  });
  if (response.status === 404) throw new Error('not_found');
  if (!response.ok) throw new Error(`donutstats responded ${response.status}`);
  const data = await response.json();
  if (!data?.player) throw new Error('not_found');
  return data.player;
}

export { fetchPlayer as lookupPlayer };

export function donutStatsEmbed(player) {
  const stats = player.stats || {};
  const kills = Number(stats.kills || 0).toLocaleString('en-US');
  const deaths = Number(stats.deaths || 0).toLocaleString('en-US');
  return new EmbedBuilder()
    .setColor(hexToInt('#F5A623'))
    .setTitle(player.name)
    .setDescription(
      `**${player.name}** on DonutSMP${player.online ? '\n🟢 Online' : ''}`
    )
    .setThumbnail(`https://mc-heads.net/avatar/${encodeURIComponent(player.name)}/128`)
    .addFields(
      { name: '💰 Balance', value: `**${formatMoney(stats.money)}**`, inline: true },
      { name: '⏱️ Playtime', value: `**${formatPlaytime(stats.playtime)}**`, inline: true },
      { name: '⚔️ Kills', value: `**${kills}**`, inline: true },
      { name: '💀 Deaths', value: `**${deaths}**`, inline: true }
    )
    .setFooter({ text: 'Powered by donutstats.ink • donutstats.ink/player' })
    .setTimestamp();
}

export async function handleCommand(interaction) {
  const name = interaction.options.getString('player', true).trim();
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const player = await fetchPlayer(name);
    return interaction.editReply({ embeds: [donutStatsEmbed(player)] });
  } catch (error) {
    const text =
      error.message === 'not_found'
        ? `DonutStats has no record for **${name}**. Check the exact Minecraft username (Bedrock names start with a dot).`
        : `Could not reach DonutStats right now: ${error.message}`;
    return interaction.editReply({ content: text });
  }
}

function panelEmbed() {
  return new EmbedBuilder()
    .setColor(hexToInt('#F5A623'))
    .setTitle('DonutSMP stats')
    .setDescription(
      'Use `/donutstats <player>` here to show a player card with their balance, playtime, kills and deaths.\n\nPowered by [donutstats.ink](https://donutstats.ink/player)'
    );
}

function isPanel(message, botId) {
  return message.author?.id === botId && message.embeds?.some((embed) => embed.title === 'DonutSMP stats');
}

function isPlayerCard(message) {
  return message.embeds?.some((embed) => /donutstats\.ink/.test(embed.footer?.text || ''));
}

async function sweepChannel(channel, botId) {
  const recent = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!recent) return { panels: [] };
  const messages = [...recent.values()];
  const panels = messages
    .filter((message) => isPanel(message, botId))
    .sort((a, b) => b.createdTimestamp - a.createdTimestamp);
  const cards = messages.filter(
    (message) => message.author?.id === botId && !isPanel(message, botId) && isPlayerCard(message)
  );
  for (const message of [...panels.slice(1), ...cards]) await message.delete().catch(() => null);
  return { panels: panels.slice(0, 1) };
}

export function findDonutChannel(guild, settings) {
  const id = settings?.donutstats?.channelId;
  if (id) {
    const cached = guild.channels.cache.get(id);
    if (cached) return cached;
  }
  return (
    [...guild.channels.cache.values()].find(
      (channel) => channel.isTextBased?.() && !channel.isThread?.() && /donut\s*stats/i.test(channel.name || '')
    ) || null
  );
}

export async function postDonutStatsPanel(client, guild, settings) {
  const channelId = settings.donutstats?.channelId;
  if (!channelId) throw new Error('Choose a DonutStats channel first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The DonutStats channel was not found.');
  const botId = client?.user?.id || guild.members?.me?.id;
  const embed = panelEmbed();

  const existingId = getMeta(panelKey(guild.id));
  if (existingId) {
    const existing = await channel.messages.fetch(existingId).catch(() => null);
    if (existing) return existing;
  }

  // Meta is wiped on every redeploy, so reuse the panel that is already in the channel
  // instead of stacking a new copy on top of it.
  const { panels } = await sweepChannel(channel, botId);
  if (panels.length) {
    const keep = panels[0];
    const refreshed = await keep.edit({ embeds: [embed] }).catch(() => keep);
    setMeta(panelKey(guild.id), refreshed.id);
    return refreshed;
  }

  const message = await channel.send({ embeds: [embed] });
  setMeta(panelKey(guild.id), message.id);
  return message;
}

// Runs on every boot: clears old duplicate panels and stale player cards so the
// DonutStats channel only ever holds the one panel message.
export async function tidyDonutStatsChannel(client, guild, settings) {
  const channel = findDonutChannel(guild, settings);
  if (!channel?.isTextBased?.()) return { tidied: false };
  const botId = client?.user?.id || guild.members?.me?.id;
  const { panels } = await sweepChannel(channel, botId);
  if (!panels.length) return { tidied: true, panelId: null };
  const keep = panels[0];
  const refreshed = await keep.edit({ embeds: [panelEmbed()] }).catch(() => keep);
  setMeta(panelKey(guild.id), refreshed.id);
  return { tidied: true, panelId: refreshed.id };
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;
  const settings = getSettings(message.guild.id);
  if (!settings.donutstats?.enabled || !settings.donutstats.channelId) return;
  if (message.channelId !== settings.donutstats.channelId) return;
  const prefix = settings.prefix?.value;
  const body = (message.content || '').trim();
  if (prefix && settings.prefix?.enabled && body.startsWith(prefix)) {
    const name = body.slice(prefix.length).trim().split(/\s+/)[0].toLowerCase();
    if (name === 'stats' || name === 'donutstats') return;
  }
  await message.delete().catch(() => null);
}

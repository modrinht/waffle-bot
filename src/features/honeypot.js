import { EmbedBuilder } from 'discord.js';
import { addFunctspotKick, getMeta, getSettings, setMeta, functspotKicks } from '../core/db.js';
import { functspotPanelPayload } from '../core/panels.js';
import { truncate } from '../core/templates.js';

const ACTION_LABEL = {
  timeout: 'Timed out',
  ban: 'Banned',
  kick: 'Kicked',
  none: 'Message deleted'
};

const panelKey = (guildId) => `functspot_panel_${guildId}`;
const PANEL_TITLE = 'DO NOT SEND MESSAGES IN THIS CHANNEL';

function isPanel(message, botId) {
  return message.author?.id === botId && message.embeds?.some((embed) => embed.title === PANEL_TITLE);
}

async function sweepChannel(channel, botId) {
  const recent = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!recent) return [];
  const panels = [...recent.values()]
    .filter((message) => isPanel(message, botId))
    .sort((a, b) => b.createdTimestamp - a.createdTimestamp);
  for (const message of panels.slice(1)) await message.delete().catch(() => null);
  return panels.slice(0, 1);
}

function editPayload(guild, settings, kicks) {
  return functspotPanelPayload(guild, settings, kicks);
}

export async function postFunctspotPanel(client, guild, settings) {
  const channelId = settings.honeypot.channelId;
  if (!channelId) throw new Error('Choose a Functspot channel first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The Functspot channel was not found.');

  const kicks = functspotKicks(guild.id);
  const botId = client?.user?.id || guild.members?.me?.id;
  const panels = await sweepChannel(channel, botId);
  const existingId = getMeta(panelKey(guild.id));
  let existing = existingId ? await channel.messages.fetch(existingId).catch(() => null) : null;
  if (!existing && panels.length) {
    existing = panels[0];
    setMeta(panelKey(guild.id), existing.id);
  }
  if (existing) {
    await existing.edit(editPayload(guild, settings, kicks)).catch(() => null);
    return existing;
  }

  const message = await channel.send(functspotPanelPayload(guild, settings, kicks));
  setMeta(panelKey(guild.id), message.id);
  return message;
}

async function refreshPanel(client, guildId) {
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const settings = getSettings(guildId);
  if (!settings.honeypot.channelId) return;
  const channel = await guild.channels.fetch(settings.honeypot.channelId).catch(() => null);
  if (!channel?.isTextBased()) return;
  const id = getMeta(panelKey(guildId));
  const message = id ? await channel.messages.fetch(id).catch(() => null) : null;
  if (message) {
    await message.edit(editPayload(guild, settings, functspotKicks(guildId))).catch(() => null);
  } else {
    await postFunctspotPanel(client, guild, settings).catch(() => null);
  }
}

export async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.system) return;
  const settings = getSettings(message.guild.id);
  const config = settings.honeypot;
  if (!config.enabled || !config.channelId || message.channelId !== config.channelId) return;

  const member =
    message.member || (await message.guild.members.fetch(message.author.id).catch(() => null));
  const content = message.content || '';

  await message.delete().catch(() => null);

  let outcome = ACTION_LABEL.none;
  let errorText = '';
  if (member && config.action !== 'none') {
    try {
      if (config.action === 'timeout') {
        await member.timeout(config.timeoutMinutes * 60_000, 'Functs Bot functspot');
        outcome = `Timed out for ${config.timeoutMinutes} minutes`;
      } else if (config.action === 'kick') {
        await member.kick('Functs Bot functspot');
        outcome = ACTION_LABEL.kick;
      } else if (config.action === 'ban') {
        await member.ban({ reason: 'Functs Bot functspot' });
        outcome = ACTION_LABEL.ban;
      }
    } catch (error) {
      errorText = error.message;
      outcome = 'Message deleted (punishment failed)';
    }
  }

  addFunctspotKick(message.guild.id);
  await refreshPanel(message.client, message.guild.id);

  const logId = config.logChannelId || settings.logChannelId;
  if (!logId) return;
  const logChannel = await message.guild.channels.fetch(logId).catch(() => null);
  if (!logChannel?.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(0xc4c8ce)
    .setTitle('ƒ Functspot triggered')
    .addFields(
      { name: 'User', value: `${message.author.tag} (<@${message.author.id}>)`, inline: false },
      { name: 'Channel', value: `<#${message.channelId}>`, inline: true },
      { name: 'Action', value: truncate(outcome, 200), inline: true },
      { name: 'Total kicks', value: `**${functspotKicks(message.guild.id)}**`, inline: true },
      { name: 'Message', value: truncate(content || '*empty*', 1000), inline: false }
    )
    .setTimestamp();
  if (errorText) embed.setFooter({ text: truncate(errorText, 1000) });

  await logChannel.send({ embeds: [embed] }).catch(() => null);
}

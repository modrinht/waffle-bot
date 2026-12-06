import { EmbedBuilder } from 'discord.js';
import { addWafflepotKick, getMeta, getSettings, setMeta, wafflepotKicks } from '../core/db.js';
import { wafflepotPanelPayload } from '../core/panels.js';
import { truncate } from '../core/templates.js';

const ACTION_LABEL = {
  timeout: 'Timed out',
  ban: 'Banned',
  kick: 'Kicked',
  none: 'Message deleted'
};

const panelKey = (guildId) => `wafflepot_panel_${guildId}`;

function editPayload(guild, settings, kicks) {
  return wafflepotPanelPayload(guild, settings, kicks);
}

export async function postWafflepotPanel(client, guild, settings) {
  const channelId = settings.honeypot.channelId;
  if (!channelId) throw new Error('Choose a Wafflepot channel first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The Wafflepot channel was not found.');

  const kicks = wafflepotKicks(guild.id);
  const existingId = getMeta(panelKey(guild.id));
  const existing = existingId ? await channel.messages.fetch(existingId).catch(() => null) : null;
  if (existing) {
    await existing.edit(editPayload(guild, settings, kicks)).catch(() => null);
    return existing;
  }

  const message = await channel.send(wafflepotPanelPayload(guild, settings, kicks));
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
    await message.edit(editPayload(guild, settings, wafflepotKicks(guildId))).catch(() => null);
  } else {
    await postWafflepotPanel(client, guild, settings).catch(() => null);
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
        await member.timeout(config.timeoutMinutes * 60_000, 'Waffle Bot wafflepot');
        outcome = `Timed out for ${config.timeoutMinutes} minutes`;
      } else if (config.action === 'kick') {
        await member.kick('Waffle Bot wafflepot');
        outcome = ACTION_LABEL.kick;
      } else if (config.action === 'ban') {
        await member.ban({ reason: 'Waffle Bot wafflepot' });
        outcome = ACTION_LABEL.ban;
      }
    } catch (error) {
      errorText = error.message;
      outcome = 'Message deleted (punishment failed)';
    }
  }

  addWafflepotKick(message.guild.id);
  await refreshPanel(message.client, message.guild.id);

  const logId = config.logChannelId || settings.logChannelId;
  if (!logId) return;
  const logChannel = await message.guild.channels.fetch(logId).catch(() => null);
  if (!logChannel?.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(0xf5a623)
    .setTitle('🧇 Wafflepot triggered')
    .addFields(
      { name: 'User', value: `${message.author.tag} (<@${message.author.id}>)`, inline: false },
      { name: 'Channel', value: `<#${message.channelId}>`, inline: true },
      { name: 'Action', value: truncate(outcome, 200), inline: true },
      { name: 'Total kicks', value: `**${wafflepotKicks(message.guild.id)}**`, inline: true },
      { name: 'Message', value: truncate(content || '*empty*', 1000), inline: false }
    )
    .setTimestamp();
  if (errorText) embed.setFooter({ text: truncate(errorText, 1000) });

  await logChannel.send({ embeds: [embed] }).catch(() => null);
}

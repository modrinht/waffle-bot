import { EmbedBuilder } from 'discord.js';
import { getSettings } from '../core/db.js';

export function staffMovementChannelId(settings) {
  return (
    settings?.staff?.logsChannelId ||
    settings?.moderation?.logChannelId ||
    settings?.logging?.channelId ||
    settings?.logChannelId ||
    ''
  );
}

export async function logStaffMovement(guild, { title, description = '', color = 0xf5a623, fields = [] }) {
  if (!guild) return false;
  try {
    const settings = getSettings(guild.id);
    const id = staffMovementChannelId(settings);
    if (!id) return false;
    const channel = guild.channels.cache.get(id) || (await guild.channels.fetch(id).catch(() => null));
    if (!channel?.isTextBased?.()) return false;
    const embed = new EmbedBuilder().setColor(color).setTitle(String(title || 'Staff movement').slice(0, 256)).setTimestamp();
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
    return true;
  } catch (error) {
    console.error('[stafflog]', error.message);
    return false;
  }
}

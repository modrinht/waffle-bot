import { MessageFlags, PermissionsBitField } from 'discord.js';
import { getSettings } from '../core/db.js';
import { notifierPanelPayload } from '../core/panels.js';
import { renderEmoji } from '../core/assets.js';

export const prefixes = ['notify:'];

export async function handleButton(interaction) {
  if (!interaction.customId.startsWith('notify:role:')) return;
  const roleId = interaction.customId.slice('notify:role:'.length);
  const settings = getSettings(interaction.guildId);
  const entry = settings.notifier.roles.find((item) => item.roleId === roleId);
  if (!entry) {
    return interaction.reply({ content: 'That notification role is no longer configured.', flags: MessageFlags.Ephemeral });
  }
  const member = interaction.member;
  const me = interaction.guild.members.me;
  if (!me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    return interaction.reply({ content: 'Functs Bot needs the Manage Roles permission.', flags: MessageFlags.Ephemeral });
  }
  const role = interaction.guild.roles.cache.get(roleId);
  if (!role) {
    return interaction.reply({ content: 'That role was deleted.', flags: MessageFlags.Ephemeral });
  }
  if (role.position >= me.roles.highest.position) {
    return interaction.reply({
      content: 'I cannot manage that role because it is above my highest role. Move my role higher.',
      flags: MessageFlags.Ephemeral
    });
  }

  const has = member.roles.cache.has(roleId);
  try {
    if (has) {
      await member.roles.remove(roleId, 'Functs Bot notifier');
    } else {
      await member.roles.add(roleId, 'Functs Bot notifier');
    }
  } catch (error) {
    return interaction.reply({ content: `Failed to update role: ${error.message}`, flags: MessageFlags.Ephemeral });
  }

  return interaction.reply({
    content: has
      ? `Removed <@&${roleId}>.`
      : `${renderEmoji(interaction.guild, 'functs_bell')} Added <@&${roleId}>. You will be pinged here.`,
    flags: MessageFlags.Ephemeral
  });
}

export async function postNotifierPanel(client, guild, settings) {
  const channelId = settings.notifier.channelId;
  if (!channelId) throw new Error('Choose a notifier channel in the dashboard first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The notifier channel was not found.');
  if (!settings.notifier.roles.length) throw new Error('Add at least one notification role first.');
  return channel.send(notifierPanelPayload(guild, settings));
}

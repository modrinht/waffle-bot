import {
  ActionRowBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionsBitField,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';
import {
  createSuggestion,
  getSettings,
  getSuggestion,
  setSuggestionMessage,
  setSuggestionStatus,
  suggestionVotes,
  voteSuggestion
} from '../core/db.js';
import { renderEmoji } from '../core/assets.js';
import { suggestionMessagePayload, suggestionPanelPayload } from '../core/panels.js';
import { truncate } from '../core/templates.js';

export const prefixes = ['sugg:'];

export async function openSuggestionModal(interaction) {
  const settings = getSettings(interaction.guildId);
  if (!settings.suggestions.enabled) {
    return interaction.reply({ content: 'Suggestions are disabled on this server.', flags: MessageFlags.Ephemeral });
  }
  const modal = new ModalBuilder().setCustomId('suggest:modal').setTitle('Submit a suggestion');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('text')
        .setLabel('Your suggestion')
        .setPlaceholder('Describe your idea and why it would help the server')
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(10)
        .setMaxLength(1500)
        .setRequired(true)
    )
  );
  await interaction.showModal(modal);
}

export async function handleModal(interaction) {
  if (interaction.customId !== 'suggest:modal') return;
  const settings = getSettings(interaction.guildId);
  const text = interaction.fields.getTextInputValue('text').trim();
  if (text.length < 10) {
    return interaction.reply({ content: 'Please write at least 10 characters.', flags: MessageFlags.Ephemeral });
  }
  const channelId = settings.suggestions.channelId || interaction.channelId;
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    return interaction.reply({ content: 'The suggestion channel is not configured.', flags: MessageFlags.Ephemeral });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = createSuggestion({
    guildId: interaction.guildId,
    channelId: channel.id,
    userId: interaction.user.id,
    text: truncate(text, 1500)
  });
  const suggestion = getSuggestion(id);
  const message = await channel.send(suggestionMessagePayload(interaction.guild, settings, suggestion, { up: 0, down: 0 }));
  setSuggestionMessage(id, message.id);

  if (settings.suggestions.createThread && channel.type === 0) {
    const thread = await message
      .startThread({
        name: `suggestion-${interaction.user.username}`.slice(0, 100),
        autoArchiveDuration: 1440,
        reason: 'Suggestion discussion'
      })
      .catch(() => null);
    if (thread) {
      await thread.send({ content: `Discuss <@${interaction.user.id}>'s suggestion here.` }).catch(() => null);
    }
  }

  return interaction.editReply({
    content: `${renderEmoji(interaction.guild, 'functs_sparkles')} Suggestion posted: ${message.url}`
  });
}

function isStaff(interaction, settings) {
  if (interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) return true;
  const roleId = settings.suggestions.staffRoleId;
  return Boolean(roleId && interaction.member?.roles?.cache?.has(roleId));
}

export async function handleButton(interaction) {
  if (interaction.customId.startsWith('sugg:vote:')) {
    const [, , idRaw, valueRaw] = interaction.customId.split(':');
    const id = Number(idRaw);
    const value = Number(valueRaw);
    if (![1, -1].includes(value)) return;
    const suggestion = getSuggestion(id);
    if (!suggestion) {
      return interaction.reply({ content: 'This suggestion no longer exists.', flags: MessageFlags.Ephemeral });
    }
    const settings = getSettings(interaction.guildId);
    const state = voteSuggestion(id, interaction.user.id, value);
    const votes = suggestionVotes(id);
    await interaction.message
      .edit(suggestionMessagePayload(interaction.guild, settings, suggestion, votes))
      .catch(() => null);
    return interaction.reply({
      content: state === null ? 'Your vote was removed.' : 'Vote saved.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.customId.startsWith('sugg:status:')) {
    const [, , idRaw, status] = interaction.customId.split(':');
    if (!['approved', 'denied'].includes(status)) return;
    const id = Number(idRaw);
    const suggestion = getSuggestion(id);
    if (!suggestion) {
      return interaction.reply({ content: 'This suggestion no longer exists.', flags: MessageFlags.Ephemeral });
    }
    const settings = getSettings(interaction.guildId);
    if (!isStaff(interaction, settings)) {
      return interaction.reply({ content: 'Only staff can change the suggestion status.', flags: MessageFlags.Ephemeral });
    }
    setSuggestionStatus(id, status);
    const fresh = getSuggestion(id);
    await interaction.message
      .edit(suggestionMessagePayload(interaction.guild, settings, fresh, suggestionVotes(id)))
      .catch(() => null);
    return interaction.reply({ content: `Suggestion marked as **${status}**.`, flags: MessageFlags.Ephemeral });
  }
}

export async function postSuggestionPanel(client, guild, settings) {
  const channelId = settings.suggestions.panelChannelId || settings.suggestions.channelId;
  if (!channelId) throw new Error('Choose a suggestions channel in the dashboard first.');
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('The suggestions channel was not found.');
  return channel.send(suggestionPanelPayload(guild, settings));
}

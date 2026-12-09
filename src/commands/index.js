import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import { env } from '../core/env.js';
import { getSettings, saveSettings } from '../core/db.js';
import { renderEmoji } from '../core/assets.js';
import { openGiveawayModal } from '../features/giveaways.js';
import {
  checkTrust,
  openVouchCommand,
  openVouchModal,
  postVouchPanel,
  unvouch
} from '../features/vouches.js';
import { handleCommand as donutStatsCommand } from '../features/donutstats.js';
import { warningsCommand } from '../features/moderation.js';
import { openSuggestionModal, postSuggestionPanel } from '../features/suggestions.js';
import { postNotifierPanel } from '../features/notifier.js';
import { postTicketPanel } from '../features/tickets.js';

const giveawayCommand = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription('Create a click-to-enter giveaway')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

const ticketPanelCommand = new SlashCommandBuilder()
  .setName('ticketpanel')
  .setDescription('Post the ticket panel configured on the dashboard')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

const vouchPanelCommand = new SlashCommandBuilder()
  .setName('vouchpanel')
  .setDescription('Post the vouch panel configured on the dashboard')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

const suggestionPanelCommand = new SlashCommandBuilder()
  .setName('suggestionpanel')
  .setDescription('Post the suggestions panel configured on the dashboard')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

const notifierPanelCommand = new SlashCommandBuilder()
  .setName('notifierpanel')
  .setDescription('Post the notification roles panel configured on the dashboard')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false);

const vouchCommand = new SlashCommandBuilder()
  .setName('vouch')
  .setDescription('Leave a vouch for a member')
  .setDMPermission(false)
  .addUserOption((option) =>
    option.setName('user').setDescription('Who are you vouching for? (leave empty to type a name)')
  );

const scamVouchCommand = new SlashCommandBuilder()
  .setName('scamvouch')
  .setDescription('Report that a member scammed you')
  .setDMPermission(false)
  .addUserOption((option) =>
    option.setName('user').setDescription('Who scammed you? (leave empty to type a name)')
  );

const unvouchCommand = new SlashCommandBuilder()
  .setName('unvouch')
  .setDescription('Remove your vouch for a member')
  .setDMPermission(false)
  .addUserOption((option) =>
    option.setName('user').setDescription('Whose vouch do you want to remove?').setRequired(true)
  );

const checkCommand = new SlashCommandBuilder()
  .setName('check')
  .setDescription('Show a trust card with how many vouches a member has')
  .setDMPermission(false)
  .addUserOption((option) => option.setName('user').setDescription('Member to check (defaults to you)'));

const donutStatsSlashCommand = new SlashCommandBuilder()
  .setName('donutstats')
  .setDescription('Look up DonutSMP stats with DonutStats')
  .setDMPermission(false)
  .addStringOption((option) =>
    option.setName('player').setDescription('Minecraft username (Bedrock names start with a dot)').setRequired(true)
  );

const warningsSlashCommand = new SlashCommandBuilder()
  .setName('warnings')
  .setDescription('Show the warnings a member has')
  .setDMPermission(false)
  .addUserOption((option) => option.setName('user').setDescription('Member to check (defaults to you)'));

const functsCommand = new SlashCommandBuilder()
  .setName('functs')
  .setDescription('Open the Functs Bot dashboard and help')
  .setDMPermission(false);

async function ensureAdmin(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: 'You need **Manage Server** to use this.', flags: MessageFlags.Ephemeral });
    return false;
  }
  return true;
}

async function postPanel(interaction, kind) {
  if (!(await ensureAdmin(interaction))) return;
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const guild = interaction.guild;
    const settings = getSettings(guild.id);
    let message;
    if (kind === 'tickets') {
      const channelId = settings.tickets.panelChannelId || interaction.channelId;
      message = await postTicketPanel(interaction.client, guild, settings, channelId);
      if (!settings.tickets.panelChannelId) {
        saveSettings(guild.id, {
          ...settings,
          tickets: { ...settings.tickets, panelChannelId: channelId }
        });
      }
    } else if (kind === 'vouches') {
      const channelId =
        settings.vouches.panelChannelId || settings.vouches.channelId || interaction.channelId;
      message = await postVouchPanel(interaction.client, guild, {
        ...settings,
        vouches: {
          ...settings.vouches,
          channelId: settings.vouches.channelId || channelId,
          panelChannelId: channelId
        }
      });
      if (!settings.vouches.channelId || !settings.vouches.panelChannelId) {
        saveSettings(guild.id, {
          ...settings,
          vouches: {
            ...settings.vouches,
            channelId: settings.vouches.channelId || channelId,
            panelChannelId: channelId
          }
        });
      }
    } else if (kind === 'suggestions') {
      const channelId =
        settings.suggestions.panelChannelId || settings.suggestions.channelId || interaction.channelId;
      message = await postSuggestionPanel(interaction.client, guild, {
        ...settings,
        suggestions: {
          ...settings.suggestions,
          channelId: settings.suggestions.channelId || channelId,
          panelChannelId: channelId
        }
      });
      if (!settings.suggestions.channelId || !settings.suggestions.panelChannelId) {
        saveSettings(guild.id, {
          ...settings,
          suggestions: {
            ...settings.suggestions,
            channelId: settings.suggestions.channelId || channelId,
            panelChannelId: channelId
          }
        });
      }
    } else if (kind === 'notifier') {
      const channelId = settings.notifier.channelId || interaction.channelId;
      message = await postNotifierPanel(interaction.client, guild, {
        ...settings,
        notifier: { ...settings.notifier, channelId }
      });
      if (!settings.notifier.channelId) {
        saveSettings(guild.id, { ...settings, notifier: { ...settings.notifier, channelId } });
      }
    }
    await interaction.editReply({ content: `${renderEmoji(guild, 'functs_check')} Panel posted: ${message.url}` });
  } catch (error) {
    await interaction.editReply({ content: `Could not post the panel: ${error.message}` });
  }
}

export const commands = [
  {
    data: giveawayCommand,
    execute: (interaction) => openGiveawayModal(interaction)
  },
  {
    data: ticketPanelCommand,
    execute: (interaction) => postPanel(interaction, 'tickets')
  },
  {
    data: vouchPanelCommand,
    execute: (interaction) => postPanel(interaction, 'vouches')
  },
  {
    data: suggestionPanelCommand,
    execute: (interaction) => postPanel(interaction, 'suggestions')
  },
  {
    data: notifierPanelCommand,
    execute: (interaction) => postPanel(interaction, 'notifier')
  },
  {
    data: vouchCommand,
    execute: (interaction) =>
      interaction.options.getUser('user')
        ? openVouchCommand(interaction, 'vouch')
        : openVouchModal(interaction, 'vouch')
  },
  {
    data: scamVouchCommand,
    execute: (interaction) =>
      interaction.options.getUser('user')
        ? openVouchCommand(interaction, 'scam')
        : openVouchModal(interaction, 'scam')
  },
  {
    data: unvouchCommand,
    execute: (interaction) => unvouch(interaction)
  },
  {
    data: checkCommand,
    execute: (interaction) => checkTrust(interaction)
  },
  {
    data: donutStatsSlashCommand,
    execute: (interaction) => donutStatsCommand(interaction)
  },
  {
    data: warningsSlashCommand,
    execute: (interaction) => warningsCommand(interaction)
  },
  {
    data: functsCommand,
    execute: async (interaction) => {
      const embed = new EmbedBuilder()
        .setColor(0xc4c8ce)
        .setTitle(`${renderEmoji(interaction.guild, 'functs_logo')} Functs Bot`)
        .setDescription(
          'Tickets, giveaways, welcome messages, vouches, suggestions, sticky notes, functspot, DonutStats, notification roles, logging and moderation.\n\nConfigure everything from the web dashboard.'
        )
        .addFields(
          { name: 'Giveaways', value: '`/giveaway` creates a click-to-enter giveaway.', inline: false },
          {
            name: 'Vouches',
            value:
              '`/vouch` leaves a vouch, `/scamvouch` reports a scam, `/unvouch` removes your vouch, `/check` shows a trust card.',
            inline: false
          },
          { name: 'DonutSMP', value: '`/donutstats player:<name>` shows balance, playtime, kills and deaths.', inline: false },
          { name: 'Moderation', value: '`/warnings [user]` shows a member’s warnings. Swear and spam filters run automatically.', inline: false },
          { name: 'Tickets', value: '`/ticketpanel` posts your configured ticket panel.', inline: false }
        );
      const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open dashboard').setURL(env.publicUrl),
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Support server').setURL(env.supportServer)
      );
      await interaction.reply({ embeds: [embed], components: [buttons], flags: MessageFlags.Ephemeral });
    }
  }
];

export const commandMap = new Map(commands.map((command) => [command.data.name, command]));

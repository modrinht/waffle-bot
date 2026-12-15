import fs from 'node:fs';
import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  Partials
} from 'discord.js';
import { env } from './core/env.js';
import {
  ensureGuild,
  getMeta,
  getSettings,
  initDb,
  setMeta
} from './core/db.js';
import { ensureFunctsAdminRole, uploadFunctsEmojis } from './core/assets.js';
import { commands, commandMap } from './commands/index.js';
import { routeComponent, handleMessage, handleMemberAdd, memberRole, reactionroles } from './features/index.js';
import { ensureFeatureChannels, noteChannelDeleted } from './features/channels.js';
import { tidyDonutStatsChannel } from './features/donutstats.js';
import { applyEffectivePresence, ensureVoiceChannel, startPolarMcScheduler } from './features/polarmc.js';
import { startGiveawayScheduler } from './features/giveaways.js';
import { startPointsScheduler } from './features/points.js';
import { startJailScheduler } from './features/jail.js';
import * as levels from './features/levels.js';
import {
  DEFAULT_BOT_USERNAME,
  getAdminConfig,
  isGuildAllowed,
  saveAdminConfig
} from './features/admin.js';
import {
  startLevelBackupScheduler,
  backupAllGuilds,
  restoreLevels,
  restoreSettings,
  restoreAdminConfig
} from './features/levelbackup.js';
import { restoreStickies } from './features/sticky.js';
import * as logging from './features/logging.js';

let client = null;

export function getClient() {
  return client;
}

export function isBotReady() {
  return Boolean(client?.isReady());
}

async function setupGuild(guild) {
  const freshSettings = ensureGuild(guild.id);
  try {
    if (freshSettings) {
      const settings = await restoreSettings(guild);
      if (settings.restored) console.log(`[setup] restored dashboard settings in ${guild.name}`);
    }
  } catch (error) {
    console.warn(`[setup] settings restore in ${guild.name}: ${error.message}`);
  }
  try {
    const restored = await restoreLevels(guild);
    if (restored.restored) {
      console.log(`[setup] restored level XP for ${restored.restored} members in ${guild.name}`);
    }
  } catch (error) {
    console.warn(`[setup] level restore in ${guild.name}: ${error.message}`);
  }
  try {
    const { created } = await ensureFunctsAdminRole(guild);
    if (created) console.log(`[setup] created "Polar Bot" admin role in ${guild.name}`);
  } catch (error) {
    console.warn(`[setup] role in ${guild.name}: ${error.message}`);
  }
  try {
    await memberRole.ensureMemberRole(guild);
  } catch (error) {
    console.warn(`[setup] member role in ${guild.name}: ${error.message}`);
  }
  try {
    if (getSettings(guild.id).levels?.enabled) await levels.setupLevelRoles(guild);
  } catch (error) {
    console.warn(`[setup] level roles in ${guild.name}: ${error.message}`);
  }
  try {
    const emoji = await uploadFunctsEmojis(guild);
    if (emoji.uploaded.length) {
      console.log(`[setup] uploaded ${emoji.uploaded.length} emojis in ${guild.name}`);
    }
    if (emoji.errors.length) console.warn(`[setup] emoji issue in ${guild.name}: ${emoji.errors[0]}`);
  } catch (error) {
    console.warn(`[setup] emojis in ${guild.name}: ${error.message}`);
  }
  try {
    await guild.commands.set(commands.map((command) => command.data.toJSON()));
    setMeta(`commands_${guild.id}`, String(Date.now()));
  } catch (error) {
    console.warn(
      `[setup] commands in ${guild.name}: ${error.message} (invite the bot with the applications.commands scope)`
    );
  }
  try {
    const channels = await ensureFeatureChannels(guild);
    if (channels.created?.length) {
      console.log(`[setup] created channels in ${guild.name}: ${channels.created.join(', ')}`);
    }
    if (channels.error) console.warn(`[setup] channels in ${guild.name}: ${channels.error}`);
  } catch (error) {
    console.warn(`[setup] channels in ${guild.name}: ${error.message}`);
  }
  try {
    const donut = await tidyDonutStatsChannel(guild.client, guild, getSettings(guild.id));
    if (donut.panelId) console.log(`[setup] donutstats panel kept in ${guild.name}`);
  } catch (error) {
    console.warn(`[setup] donutstats in ${guild.name}: ${error.message}`);
  }
  try {
    const panel = await levels.refreshLevelsPanel(guild.client, guild, getSettings(guild.id));
    if (panel.posted) console.log(`[setup] levels panel kept in ${guild.name}`);
  } catch (error) {
    console.warn(`[setup] levels panel in ${guild.name}: ${error.message}`);
  }
  try {
    await ensureVoiceChannel(guild);
  } catch (error) {
    console.warn(`[setup] polarmc voice channel in ${guild.name}: ${error.message}`);
  }
}

async function sendOnboarding(guild) {
  const me = guild.members.me;
  if (!me) return;
  const channel =
    guild.systemChannel ||
    guild.channels.cache.find(
      (item) =>
        item.isTextBased?.() &&
        !item.isThread?.() &&
        item.permissionsFor(me)?.has('SendMessages')
    );
  if (!channel) return;
  const content = [
    `## ƒ Thanks for adding Polar Bot!`,
    '',
    'Everything is configured from the web dashboard, not with long command lists.',
    '',
    `1. Open ${env.publicUrl} and log in with Discord.`,
    '2. Pick this server and set up tickets, welcome, vouches, suggestions, sticky notes, honeypot and notifications.',
    '3. Post the panels from the dashboard with one click.',
    '',
    `Giveaways: use \`/giveaway\` and click **Enter** on the panel.`,
    '',
    `Need help? ${env.supportServer}`
  ].join('\n');
  await channel.send({ content }).catch(() => null);
}

async function restoreAdminState() {
  try {
    const restored = await restoreAdminConfig(client);
    if (!restored) return;
    const local = getAdminConfig();
    if (!local.savedAt || String(restored.savedAt || '') > String(local.savedAt || '')) {
      saveAdminConfig(restored);
      console.log('[admin] restored admin panel settings from backup');
    }
  } catch (error) {
    console.warn('[admin] restore:', error.message);
  }
}

async function applyAdminUsername() {
  const wanted = getAdminConfig().username || DEFAULT_BOT_USERNAME;
  if (client.user.username === wanted) return;
  await client.user.setUsername(wanted).catch((error) => console.warn('[admin] could not rename:', error.message));
}

async function setBotProfile() {
  try {
    const version = 'polar-profile-1';
    if (getMeta('profile_version') === version) return;
    // Flat polar bear mark as the pfp, the wordmark banner behind it.
    const wanted = getAdminConfig().username || DEFAULT_BOT_USERNAME;
    if (client.user.username !== wanted) {
      await client.user.setUsername(wanted).catch((error) => console.warn('[bot] could not rename:', error.message));
    }
    await client.user.setAvatar(fs.readFileSync(env.avatarPath));
    await client.user
      .setBanner(fs.readFileSync(env.bannerPath))
      .catch((error) => console.warn('[bot] could not set banner:', error.message));
    setMeta('profile_version', version);
    console.log('[bot] profile updated:', client.user.avatar, client.user.banner);
  } catch (error) {
    console.warn('[bot] could not set avatar:', error.message);
  }
}

export async function startBot() {
  if (env.demo) {
    console.warn('[bot] DEMO=1 - dashboard runs with sample data, no Discord login.');
    return null;
  }
  if (!env.botReady) {
    console.warn('[bot] DISCORD_TOKEN / DISCORD_CLIENT_ID missing - dashboard runs without a live bot.');
    return null;
  }
  initDb();

  const buildClient = (messageContent) =>
    new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildVoiceStates,
        ...(messageContent ? [GatewayIntentBits.MessageContent] : [])
      ],
      partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User]
    });

  function wire(client) {
    client.once(Events.ClientReady, async () => {
      console.log(`[bot] logged in as ${client.user.tag} in ${client.guilds.cache.size} server(s)`);
      await restoreAdminState();
      try {
        await setBotProfile();
      } catch {
        /* logged inside */
      }
      await applyAdminUsername();
      applyEffectivePresence(client);
      const adminConfig = getAdminConfig();
      for (const guild of client.guilds.cache.values()) {
        if (!isGuildAllowed(guild.id, adminConfig)) {
          console.log(`[admin] private mode: leaving unauthorized server ${guild.name} (${guild.id})`);
          await guild.leave().catch((error) => console.warn('[admin] leave failed:', error.message));
          continue;
        }
        await setupGuild(guild);
      }
      startGiveawayScheduler(client);
      startPointsScheduler(client);
      startJailScheduler(client);
      startLevelBackupScheduler(client);
      startPolarMcScheduler(client);
      await restoreStickies(client);
      console.log('[bot] ready');
    });

    client.on(Events.GuildCreate, async (guild) => {
      if (!client.isReady()) return;
      console.log(`[bot] joined ${guild.name} (${guild.id})`);
      if (!isGuildAllowed(guild.id)) {
        console.log(`[admin] private mode: leaving unauthorized server ${guild.name} (${guild.id})`);
        await guild.leave().catch((error) => console.warn('[admin] leave failed:', error.message));
        return;
      }
      await setupGuild(guild);
      await sendOnboarding(guild);
    });

    client.on(Events.InteractionCreate, async (interaction) => {
      try {
        if (interaction.isChatInputCommand()) {
          const command = commandMap.get(interaction.commandName);
          if (!command) return;
          if (interaction.guildId) {
            const donutChannel = getSettings(interaction.guildId).donutstats?.channelId;
            if (donutChannel && interaction.channelId === donutChannel && interaction.commandName !== 'donutstats') {
              await interaction.reply({
                content: 'Only `/donutstats` can be used in this channel.',
                flags: MessageFlags.Ephemeral
              });
              return;
            }
          }
          await command.execute(interaction);
          logging.onCommand(interaction).catch(() => null);
          return;
        }
        if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
          await routeComponent(interaction);
        }
      } catch (error) {
        console.error('[interaction]', error);
        const payload = {
          content: 'Something went wrong while handling that. Please try again.',
          flags: MessageFlags.Ephemeral
        };
        try {
          if (interaction.deferred || interaction.replied) {
            await interaction.followUp(payload);
          } else {
            await interaction.reply(payload);
          }
        } catch {
          /* ignore */
        }
      }
    });

    client.on(Events.MessageCreate, (message) => {
      handleMessage(message).catch((error) => console.error('[message]', error));
    });

    client.on(Events.MessageReactionAdd, (reaction, user) => {
      reactionroles
        .handleReaction(reaction, user, true)
        .catch((error) => console.error('[reaction] add:', error.message));
    });

    client.on(Events.MessageReactionRemove, (reaction, user) => {
      reactionroles
        .handleReaction(reaction, user, false)
        .catch((error) => console.error('[reaction] remove:', error.message));
    });

    client.on(Events.MessageDelete, (message) => {
      logging.onMessageDelete(message).catch((error) => console.error('[log] message delete:', error.message));
    });

    client.on(Events.ChannelDelete, (channel) => {
      try {
        const key = noteChannelDeleted(channel.guild, channel);
        if (key) console.log(`[channels] ${key} channel deleted by user - it will stay deleted`);
      } catch (error) {
        console.warn('[channels] delete note:', error.message);
      }
    });

    client.on(Events.MessageUpdate, (oldMessage, newMessage) => {
      logging.onMessageUpdate(oldMessage, newMessage).catch((error) => console.error('[log] message update:', error.message));
    });

    client.on(Events.ChannelCreate, (channel) => {
      logging.onChannelCreate(channel).catch((error) => console.error('[log] channel create:', error.message));
    });

    client.on(Events.ChannelDelete, (channel) => {
      logging.onChannelDelete(channel).catch((error) => console.error('[log] channel delete:', error.message));
    });

    client.on(Events.ChannelUpdate, (oldChannel, newChannel) => {
      logging.onChannelUpdate(oldChannel, newChannel).catch((error) => console.error('[log] channel update:', error.message));
    });

    client.on(Events.GuildMemberAdd, (member) => {
      handleMemberAdd(member).catch((error) => console.error('[welcome]', error));
      logging.onMemberAdd(member).catch((error) => console.error('[log] member add:', error.message));
    });

    client.on(Events.VoiceStateUpdate, (oldState, newState) => {
      try {
        levels.handleVoiceState(oldState, newState);
      } catch (error) {
        console.error('[levels] voice:', error.message);
      }
    });

    client.on(Events.GuildMemberRemove, (member) => {
      logging.onMemberRemove(member).catch((error) => console.error('[log] member remove:', error.message));
    });

    client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
      logging.onMemberUpdate(oldMember, newMember).catch((error) => console.error('[log] member update:', error.message));
    });

    client.on(Events.GuildBanAdd, (ban) => {
      logging.onBanAdd(ban).catch((error) => console.error('[log] ban add:', error.message));
    });

    client.on(Events.GuildBanRemove, (ban) => {
      logging.onBanRemove(ban).catch((error) => console.error('[log] ban remove:', error.message));
    });

    client.on(Events.GuildRoleCreate, (role) => {
      logging.onRoleCreate(role).catch((error) => console.error('[log] role create:', error.message));
    });

    client.on(Events.GuildRoleDelete, (role) => {
      logging.onRoleDelete(role).catch((error) => console.error('[log] role delete:', error.message));
    });

    client.on(Events.GuildRoleUpdate, (oldRole, newRole) => {
      logging.onRoleUpdate(oldRole, newRole).catch((error) => console.error('[log] role update:', error.message));
    });

    client.on(Events.GuildUpdate, (oldGuild, newGuild) => {
      logging.onGuildUpdate(oldGuild, newGuild).catch((error) => console.error('[log] server update:', error.message));
    });

    client.on(Events.Error, (error) => console.error('[client error]', error));
  }

  client = buildClient(true);
  wire(client);
  // Deploys and free-tier restarts wipe the disk, so flush a fresh snapshot
  // before the process goes down instead of losing everything since the last
  // 5-minute backup.
  if (!process.listenerCount('SIGTERM')) {
    const flushAndExit = () => {
      const flush = client ? backupAllGuilds(client).catch(() => null) : Promise.resolve(null);
      Promise.race([flush, new Promise((resolve) => setTimeout(resolve, 8000))]).finally(() => process.exit(0));
    };
    process.once('SIGTERM', flushAndExit);
    process.once('SIGINT', flushAndExit);
  }
  try {
    await client.login(env.token);
  } catch (error) {
    const disallowed = error?.code === 'DisallowedIntents' || /disallowed intents/i.test(error?.message || '');
    if (!disallowed) throw error;
    console.warn(
      '[bot] The Message Content Intent is off in the Discord Developer Portal, so the swear/slur filter cannot read messages. The bot is starting without it — turn it on under Bot > Privileged Gateway Intents to enable the filter.'
    );
    await client.destroy().catch(() => null);
    client = buildClient(false);
    wire(client);
    await client.login(env.token);
  }
  return client;
}

export async function stopBot() {
  if (client) {
    await client.destroy();
    client = null;
  }
}

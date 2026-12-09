import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';
import { postFunctspotPanel } from './honeypot.js';
import { postDonutStatsPanel } from './donutstats.js';

const CATEGORY_NAME = 'ƒ︱Functs Bot';

export async function ensureFeatureChannels(guild, { force = false } = {}) {
  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    return { created: [], error: 'Functs Bot needs Manage Channels to create the channels.' };
  }
  if (!force && getSettings(guild.id).setup?.autoChannels === false) {
    return { created: [], skipped: true };
  }

  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  const created = [];
  let category = guild.channels.cache.find(
    (channel) => channel.type === ChannelType.GuildCategory && channel.name === CATEGORY_NAME
  );

  async function ensureCategory() {
    if (category) return category;
    category = await guild.channels.create({ name: CATEGORY_NAME, type: ChannelType.GuildCategory });
    return category;
  }

  async function ensure(currentId, name, options = {}) {
    if (currentId) {
      const found =
        guild.channels.cache.get(currentId) || (await guild.channels.fetch(currentId).catch(() => null));
      if (found) return { id: currentId, channel: found, created: false };
    }
    const existing = guild.channels.cache.find(
      (channel) => channel.type === ChannelType.GuildText && channel.name === name
    );
    if (existing) return { id: existing.id, channel: existing, created: false };

    const parent = await ensureCategory();
    const channel = await guild.channels.create({
      name,
      type: ChannelType.GuildText,
      parent: parent.id,
      ...options
    });
    created.push(name);
    return { id: channel.id, channel, created: true };
  }

  settings.giveaways.channelId = (await ensure(settings.giveaways.channelId, '📢︱announcements')).id;
  settings.welcome.channelId = (await ensure(settings.welcome.channelId, '👋︱welcome')).id;
  settings.tickets.panelChannelId = (await ensure(settings.tickets.panelChannelId, '🎫︱tickets')).id;

  const vouch = await ensure(settings.vouches.channelId, '💖︱vouches');
  settings.vouches.channelId = vouch.id;
  if (!settings.vouches.panelChannelId) settings.vouches.panelChannelId = vouch.id;

  const suggestions = await ensure(settings.suggestions.channelId, '💡︱suggestions');
  settings.suggestions.channelId = suggestions.id;
  if (!settings.suggestions.panelChannelId) settings.suggestions.panelChannelId = suggestions.id;

  const functspot = await ensure(settings.honeypot.channelId, 'ƒ︱functspot');
  settings.honeypot.channelId = functspot.id;
  if (functspot.created) settings.honeypot.enabled = true;

  settings.notifier.channelId = (await ensure(settings.notifier.channelId, '🔔︱notifier')).id;

  const donut = await ensure(settings.donutstats.channelId, '📊︱donutstats', { rateLimitPerUser: 60 });
  settings.donutstats.channelId = donut.id;

  settings.logChannelId = (await ensure(settings.logChannelId, '📋︱logs')).id;

  if (donut.channel?.isTextBased()) {
    const everyone = guild.roles.everyone;
    await donut.channel.permissionOverwrites
      .edit(everyone, {
        ViewChannel: true,
        ReadMessageHistory: true,
        UseApplicationCommands: true,
        SendMessages: false,
        SendMessagesInThreads: false,
        AttachFiles: false,
        EmbedLinks: false,
        AddReactions: false,
        CreatePublicThreads: false,
        CreatePrivateThreads: false
      })
      .catch(() => null);
    await donut.channel.permissionOverwrites
      .edit(me, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        EmbedLinks: true,
        AttachFiles: true,
        ManageMessages: true
      })
      .catch(() => null);
    await donut.channel.setRateLimitPerUser(60).catch(() => null);
  }

  saveSettings(guild.id, settings);

  if (settings.honeypot.enabled) {
    await postFunctspotPanel(guild.client, guild, settings).catch((error) =>
      console.error('[channels] functspot panel:', error.message)
    );
  }
  if (settings.donutstats.enabled) {
    await postDonutStatsPanel(guild.client, guild, settings).catch((error) =>
      console.error('[channels] donutstats panel:', error.message)
    );
  }

  return { created };
}

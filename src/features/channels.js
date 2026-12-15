import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { getSettings, saveSettings } from '../core/db.js';
import { AUTO_CHANNEL_KEYS } from '../core/settings.js';
import { scheduleSettingsBackup } from './levelbackup.js';
import { postFunctspotPanel } from './honeypot.js';
import { postDonutStatsPanel } from './donutstats.js';

const CATEGORY_NAME = 'ƒ︱Polar Bot';
const LEGACY_CATEGORY_NAME = 'ƒ︱Functs Bot';

const FEATURES = {
  giveaways: {
    name: '📢︱announcements',
    set: (settings, id) => {
      settings.giveaways.channelId = id;
    }
  },
  welcome: {
    name: '👋︱welcome',
    set: (settings, id) => {
      settings.welcome.channelId = id;
    }
  },
  tickets: {
    name: '🎫︱tickets',
    set: (settings, id) => {
      settings.tickets.panelChannelId = id;
    }
  },
  vouches: {
    name: '💖︱vouches',
    set: (settings, id) => {
      settings.vouches.channelId = id;
      if (!settings.vouches.panelChannelId) settings.vouches.panelChannelId = id;
    }
  },
  suggestions: {
    name: '💡︱suggestions',
    set: (settings, id) => {
      settings.suggestions.channelId = id;
      if (!settings.suggestions.panelChannelId) settings.suggestions.panelChannelId = id;
    }
  },
  functspot: {
    name: 'ƒ︱functspot',
    set: (settings, id) => {
      settings.honeypot.channelId = id;
    }
  },
  notifier: {
    name: '🔔︱notifier',
    set: (settings, id) => {
      settings.notifier.channelId = id;
    }
  },
  donutstats: {
    name: '📊︱donutstats',
    options: { rateLimitPerUser: 60 },
    set: (settings, id) => {
      settings.donutstats.channelId = id;
    }
  },
  logs: {
    name: '📋︱logs',
    set: (settings, id) => {
      settings.logChannelId = id;
    }
  }
};

for (const key of AUTO_CHANNEL_KEYS) {
  if (!FEATURES[key]) throw new Error(`Missing channel feature: ${key}`);
}

export function clearChannelRefs(settings, id) {
  if (!id) return;
  const same = (value) => value === id;
  if (same(settings.giveaways?.channelId)) settings.giveaways.channelId = '';
  if (same(settings.welcome?.channelId)) settings.welcome.channelId = '';
  if (same(settings.tickets?.panelChannelId)) settings.tickets.panelChannelId = '';
  if (same(settings.vouches?.channelId)) settings.vouches.channelId = '';
  if (same(settings.vouches?.panelChannelId)) settings.vouches.panelChannelId = '';
  if (same(settings.suggestions?.channelId)) settings.suggestions.channelId = '';
  if (same(settings.suggestions?.panelChannelId)) settings.suggestions.panelChannelId = '';
  if (same(settings.honeypot?.channelId)) settings.honeypot.channelId = '';
  if (same(settings.notifier?.channelId)) settings.notifier.channelId = '';
  if (same(settings.donutstats?.channelId)) settings.donutstats.channelId = '';
  if (same(settings.logChannelId)) settings.logChannelId = '';
  if (same(settings.levels?.channelId)) settings.levels.channelId = '';
  if (same(settings.levels?.announceChannelId)) settings.levels.announceChannelId = '';
  if (same(settings.polarmc?.voiceChannelId)) settings.polarmc.voiceChannelId = '';
}

/* A channel the bot made and the user then deleted must stay gone.
   Remember which channels are ours and which ones were removed. */
export function noteChannelDeleted(guild, channel) {
  if (!guild?.id || !channel?.id) return null;
  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  const owned = { ...(settings.setup?.owned || {}) };
  const refs = {
    giveaways: settings.giveaways?.channelId,
    welcome: settings.welcome?.channelId,
    tickets: settings.tickets?.panelChannelId,
    vouches: [settings.vouches?.channelId, settings.vouches?.panelChannelId],
    suggestions: [settings.suggestions?.channelId, settings.suggestions?.panelChannelId],
    functspot: settings.honeypot?.channelId,
    notifier: settings.notifier?.channelId,
    donutstats: settings.donutstats?.channelId,
    logs: settings.logChannelId
  };
  const key =
    AUTO_CHANNEL_KEYS.find((name) => owned[name] === channel.id) ||
    AUTO_CHANNEL_KEYS.find((name) => {
      const ref = refs[name];
      return Array.isArray(ref) ? ref.includes(channel.id) : ref === channel.id;
    });
  const extraRef = [settings.levels?.channelId, settings.polarmc?.voiceChannelId].includes(channel.id);
  if (!key && !extraRef) return null;

  if (key) {
    delete owned[key];
    const deleted = [...new Set([...(settings.setup?.deleted || []), key])];
    settings.setup = { ...settings.setup, owned, deleted };
  }
  clearChannelRefs(settings, channel.id);
  saveSettings(guild.id, settings);
  if (guild.channels) scheduleSettingsBackup(guild);
  return key || (extraRef ? 'levels' : null);
}

export async function ensureFeatureChannels(guild, { force = false } = {}) {
  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    return { created: [], error: 'Polar Bot needs Manage Channels to create the channels.' };
  }
  if (!force && getSettings(guild.id).setup?.autoChannels === false) {
    return { created: [], skipped: true };
  }

  const settings = JSON.parse(JSON.stringify(getSettings(guild.id)));
  settings.setup = settings.setup || {};
  const owned = { ...(settings.setup.owned || {}) };
  const deleted = new Set(Array.isArray(settings.setup.deleted) ? settings.setup.deleted : []);
  const created = [];
  const findCached = (predicate) => [...guild.channels.cache.values()].find(predicate);
  let category = findCached(
    (channel) =>
      channel.type === ChannelType.GuildCategory &&
      (channel.name === CATEGORY_NAME || channel.name === LEGACY_CATEGORY_NAME)
  );
  if (category && category.name !== CATEGORY_NAME) {
    await category.setName(CATEGORY_NAME).catch(() => null);
  }

  async function ensureCategory() {
    if (category) return category;
    category = await guild.channels.create({ name: CATEGORY_NAME, type: ChannelType.GuildCategory });
    return category;
  }

  const resolveChannel = async (id) =>
    guild.channels.cache.get(id) || (await guild.channels.fetch(id).catch(() => null));

  async function ensure(key, currentId, name, options = {}) {
    if (key) {
      const current = currentId ? await resolveChannel(currentId) : null;
      if (current) {
        owned[key] = current.id;
        deleted.delete(key);
        return { id: current.id, channel: current, created: false };
      }
      if (owned[key]) {
        const removedId = owned[key];
        delete owned[key];
        deleted.add(key);
        return { id: null, removedId, created: false, removed: true };
      }
      if (deleted.has(key)) {
        return { id: null, created: false, removed: true, stayedDeleted: true };
      }
    }

    const existing = findCached(
      (channel) => channel.type === ChannelType.GuildText && channel.name === name
    );
    if (existing) {
      if (key) {
        owned[key] = existing.id;
        deleted.delete(key);
      }
      return { id: existing.id, channel: existing, created: false };
    }

    const parent = await ensureCategory();
    const channel = await guild.channels.create({
      name,
      type: ChannelType.GuildText,
      parent: parent.id,
      ...options
    });
    if (key) {
      owned[key] = channel.id;
      deleted.delete(key);
    }
    created.push(name);
    return { id: channel.id, channel, created: true };
  }

  const results = {};
  for (const [key, feature] of Object.entries(FEATURES)) {
    const currentId =
      key === 'logs'
        ? settings.logChannelId
        : key === 'functspot'
          ? settings.honeypot.channelId
          : key === 'tickets'
            ? settings.tickets.panelChannelId
            : settings[key].channelId;
    results[key] = await ensure(key, currentId, feature.name, feature.options);
    if (results[key].removed) {
      clearChannelRefs(settings, results[key].removedId || currentId);
    } else if (results[key].id) {
      feature.set(settings, results[key].id);
    }
  }

  if (results.functspot.created) settings.honeypot.enabled = true;

  const donut = results.donutstats.channel;
  if (donut?.isTextBased()) {
    const everyone = guild.roles.everyone;
    await donut.permissionOverwrites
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
    await donut.permissionOverwrites
      .edit(me, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        EmbedLinks: true,
        AttachFiles: true,
        ManageMessages: true
      })
      .catch(() => null);
    await donut.setRateLimitPerUser(60).catch(() => null);
  }

  settings.setup.owned = owned;
  settings.setup.deleted = [...deleted];
  saveSettings(guild.id, settings);

  if (settings.honeypot.enabled && settings.honeypot.channelId) {
    await postFunctspotPanel(guild.client, guild, settings).catch((error) =>
      console.error('[channels] functspot panel:', error.message)
    );
  }
  if (settings.donutstats.enabled && settings.donutstats.channelId) {
    await postDonutStatsPanel(guild.client, guild, settings).catch((error) =>
      console.error('[channels] donutstats panel:', error.message)
    );
  }

  return { created, deleted: [...deleted] };
}

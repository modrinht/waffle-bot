export const ACCENT = '#C4C8CE';
export const BLUE = '#8A9099';

export const EMOJI_NAMES = [
  'functs_logo',
  'functs_star',
  'functs_users',
  'functs_pin',
  'functs_clock',
  'functs_bell',
  'functs_ticket',
  'functs_gift',
  'functs_heart',
  'functs_megaphone',
  'functs_shield',
  'functs_check',
  'functs_cross',
  'functs_lifebuoy',
  'functs_image',
  'functs_sparkles',
  'functs_crown',
  'functs_trophy',
  'functs_flame',
  'functs_bolt',
  'functs_lock',
  'functs_key',
  'functs_eye',
  'functs_chart',
  'functs_coin',
  'functs_calendar',
  'functs_link',
  'functs_pencil',
  'functs_trash',
  'functs_search'
];

export const UNICODE_EMOJI = {
  functs_logo: 'ƒ',
  functs_star: '⭐',
  functs_users: '👥',
  functs_pin: '📍',
  functs_clock: '🕒',
  functs_bell: '🔔',
  functs_ticket: '🎫',
  functs_gift: '🎁',
  functs_heart: '💖',
  functs_megaphone: '📣',
  functs_shield: '🛡️',
  functs_check: '✅',
  functs_cross: '❌',
  functs_lifebuoy: '🛟',
  functs_image: '🖼️',
  functs_sparkles: '✨',
  functs_crown: '👑',
  functs_trophy: '🏆',
  functs_flame: '🔥',
  functs_bolt: '⚡',
  functs_lock: '🔒',
  functs_key: '🔑',
  functs_eye: '👁️',
  functs_chart: '📊',
  functs_coin: '🪙',
  functs_calendar: '🗓️',
  functs_link: '🔗',
  functs_pencil: '✏️',
  functs_trash: '🗑️',
  functs_search: '🔍'
};

export const TICKET_ACTIONS = ['timeout', 'ban', 'kick', 'none'];

export const PREFIX_COMMAND_KEYS = [
  'help',
  'prefix',
  'stick',
  'vouch',
  'scamvouch',
  'unvouch',
  'check',
  'giveaway',
  'stats',
  'functs',
  'mute',
  'jail',
  'unjail',
  'strike',
  'ban',
  'unban',
  'role',
  'purge',
  'points',
  'demo',
  'promo',
  'ai'
];

export const FONTS = [
  { id: 'segoe', label: 'Segoe UI', family: 'Segoe UI' },
  { id: 'arial', label: 'Arial', family: 'Arial' },
  { id: 'impact', label: 'Impact', family: 'Impact' },
  { id: 'verdana', label: 'Verdana', family: 'Verdana' },
  { id: 'tahoma', label: 'Tahoma', family: 'Tahoma' },
  { id: 'trebuchet', label: 'Trebuchet MS', family: 'Trebuchet MS' },
  { id: 'georgia', label: 'Georgia', family: 'Georgia' },
  { id: 'times', label: 'Times New Roman', family: 'Times New Roman' },
  { id: 'courier', label: 'Courier New', family: 'Courier New' },
  { id: 'consolas', label: 'Consolas', family: 'Consolas' },
  { id: 'comic', label: 'Comic Sans MS', family: 'Comic Sans MS' },
  { id: 'bahnschrift', label: 'Bahnschrift', family: 'Bahnschrift' },
  { id: 'candara', label: 'Candara', family: 'Candara' },
  { id: 'franklin', label: 'Franklin Gothic', family: 'Franklin Gothic Medium' },
  { id: 'palatino', label: 'Palatino Linotype', family: 'Palatino Linotype' }
];

export const FONT_IDS = FONTS.map((font) => font.id);

export const DEFAULT_SWEAR_WORDS = [
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'shitty',
  'bullshit',
  'bitch',
  'bastard',
  'asshole',
  'dickhead',
  'cunt',
  'prick',
  'whore',
  'slut',
  'retard',
  'retarded'
];

export const DEFAULT_SLURS = ['nigger', 'nigga', 'faggot', 'fag', 'kike', 'spic', 'chink', 'tranny', 'wetback'];

export function fontFamily(id) {
  return FONTS.find((font) => font.id === id)?.family || FONTS[0].family;
}

const PANEL_DESCRIPTION =
  'Need help? Choose a type and fill in the form.\n────────────────\nA staff member will help as soon as they can.\n\nDo not open troll tickets. That will get you banned.';

function defaultTicketType(id, name, description, emoji, questions) {
  return {
    id,
    name,
    description,
    emoji,
    categoryId: '',
    staffRoleId: '',
    questions
  };
}

function q(id, label, placeholder, style = 'short', required = true, minLength = 3) {
  return { id, label, placeholder, style, required, minLength };
}

export const AUTO_CHANNEL_KEYS = [
  'giveaways',
  'welcome',
  'tickets',
  'vouches',
  'suggestions',
  'functspot',
  'notifier',
  'donutstats',
  'logs'
];

export function defaultSettings() {
  return {
    version: 1,
    staffRoleId: '',
    memberRoleId: '',
    logChannelId: '',
    setup: {
      autoChannels: true,
      owned: {},
      deleted: []
    },
    roles: {
      includeBots: false
    },
    prefix: {
      enabled: true,
      value: '!',
      commands: Object.fromEntries(PREFIX_COMMAND_KEYS.map((key) => [key, true]))
    },
    moderation: {
      enabled: true,
      logChannelId: '',
      filterSwears: true,
      filterSlurs: true,
      antiSpam: true,
      swearWords: DEFAULT_SWEAR_WORDS,
      slurs: DEFAULT_SLURS,
      exemptRoleIds: [],
      exemptChannelIds: [],
      jailRoleId: '',
      muteRoleId: '',
      jailChannelId: '',
      jailCategoryId: '',
      spamMaxMessages: 5,
      spamWindowSeconds: 5,
      spamWarnings: 3,
      spamMuteMinutes: 3,
      escalation: {
        step1Minutes: 15,
        step2Minutes: 60,
        step3Minutes: 4320,
        step4Minutes: 10080,
        banAt: 15
      }
    },
    logging: {
      enabled: true,
      channelId: '',
      channels: true,
      members: true,
      messages: true,
      roles: true,
      moderation: true,
      commands: true,
      server: true
    },
    staff: {
      categoryId: '',
      roleIds: [],
      chatChannelId: '',
      announcementsChannelId: '',
      mediaChannelId: '',
      logsChannelId: '',
      ticketCategoryId: ''
    },
    tickets: {
      enabled: true,
      panelChannelId: '',
      categoryId: '',
      staffRoleId: '',
      panel: {
        title: 'Tickets',
        description: PANEL_DESCRIPTION,
        selectPlaceholder: 'Choose a ticket type',
        color: ACCENT,
        emoji: 'functs_ticket'
      },
      types: [
        defaultTicketType('general', 'General Support', 'Get help from the Polar team.', 'functs_lifebuoy', [
          q('q1', 'Subject', 'Short summary'),
          q('q2', 'Details', 'What happened and what you need', 'paragraph', true, 10),
          q('q3', 'Proof or links', 'Screenshots, links, anything useful', 'paragraph', false, 0)
        ]),
        defaultTicketType('ads', 'Advertisements', 'Promote your server, shop or project.', 'functs_megaphone', [
          q('q1', 'What are you advertising?', 'Short summary'),
          q('q2', 'Budget or offer', 'Example: $20, rev share, free'),
          q('q3', 'Links', 'Invite link, website, portfolio', 'paragraph', true, 3)
        ]),
        defaultTicketType('refund', 'Refund', 'Request a refund for a purchase.', 'functs_heart', [
          q('q1', 'Order or username', 'Order ID or Minecraft username'),
          q('q2', 'Reason', 'Why do you need a refund?', 'paragraph', true, 10),
          q('q3', 'Payment proof', 'Receipt, transaction link or screenshot', 'paragraph', true, 3)
        ]),
        defaultTicketType('media', 'Media', 'Submit content, clips or partnerships.', 'functs_image', [
          q('q1', 'Platform and link', 'YouTube, TikTok, Twitch...'),
          q('q2', 'Details', 'What are you submitting?', 'paragraph', true, 10),
          q('q3', 'Audience size', 'Average views, followers or members', 'short', false, 0)
        ]),
        defaultTicketType('anticheat', 'Anticheat Confirm Staff', 'Confirm a staff member before a screenshare.', 'functs_shield', [
          q('q1', 'Minecraft username', 'Exact in-game name'),
          q('q2', 'Staff member name', 'Who is asking you to screenshare?'),
          q('q3', 'Proof', 'Screenshot of the conversation', 'paragraph', true, 3)
        ])
      ]
    },
    welcome: {
      enabled: false,
      channelId: '',
      message: 'Welcome {user} to **{server}**! You are member **#{count}**.',
      color: ACCENT,
      embed: true,
      showAvatar: true,
      card: true,
      font: 'segoe'
    },
    giveaways: {
      color: ACCENT,
      emoji: 'functs_gift',
      defaultDuration: '4d',
      pingRoleId: '',
      channelId: ''
    },
    donutstats: {
      enabled: true,
      channelId: ''
    },
    vouches: {
      enabled: true,
      channelId: '',
      panelChannelId: '',
      color: ACCENT,
      title: 'Vouches',
      description: 'Bought something or had a good experience? Leave a vouch so others can see it.\n\nPlease only vouch for real trades.',
      buttonLabel: 'Leave a vouch',
      requireRating: true
    },
    suggestions: {
      enabled: true,
      channelId: '',
      panelChannelId: '',
      color: ACCENT,
      staffRoleId: '',
      createThread: true,
      panelTitle: 'Suggestions',
      panelDescription: 'Have an idea to make the server better? We read every suggestion.\n\nVote on others with the buttons below.',
      buttonLabel: 'Submit a suggestion',
      upEmoji: 'functs_check',
      downEmoji: 'functs_cross'
    },
    stickies: [],
    honeypot: {
      enabled: false,
      channelId: '',
      action: 'timeout',
      timeoutMinutes: 1440,
      logChannelId: ''
    },
    notifier: {
      enabled: true,
      channelId: '',
      color: ACCENT,
      title: 'Notification Roles',
      description: 'Click a button below to get pinged. Click again to remove the role.',
      roles: []
    },
    webhooks: {
      lastChannelId: ''
    },
    levels: {
      enabled: true,
      xpMessageMin: 15,
      xpMessageMax: 25,
      xpVoiceMinute: 8,
      xpCommand: 25,
      announce: true,
      announceChannelId: '',
      channelId: ''
    },
    polarmc: {
      enabled: true,
      presence: true,
      voiceChannel: false,
      voiceChannelId: ''
    },
    points: {
      enabled: true,
      accessRoleIds: [],
      builderRoleIds: [],
      messagesPerPoint: 500,
      giveawayMinutes: 10,
      giveawayPoints: 0.5,
      ticketsPerPoint: 5,
      builderWorkPerPoint: 200000000,
      promoteRoleId: '',
      promoteChannelId: '',
      promoteCategoryId: '',
      ownerRoleId: '',
      pointsChannelId: '',
      weeklyDay: 6,
      weeklyHour: 20
    },
    ai: {
      enabled: true,
      channelIds: []
    }
  };
}

export function mergeDeep(base, patch) {
  if (Array.isArray(base) || Array.isArray(patch)) return patch !== undefined ? patch : base;
  if (typeof base !== 'object' || base === null) return patch !== undefined ? patch : base;
  const out = { ...base };
  if (patch && typeof patch === 'object') {
    for (const [key, value] of Object.entries(patch)) {
      out[key] = key in base ? mergeDeep(base[key], value) : value;
    }
  }
  return out;
}

const str = (value, max = 200, fallback = '') => {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\r\n/g, '\n').slice(0, max);
};

const oneLine = (value, max = 200, fallback = '') => str(value, max, fallback).replace(/\n+/g, ' ').trim();

const color = (value, fallback = ACCENT) => {
  const match = typeof value === 'string' ? value.trim().match(/^#?([0-9a-fA-F]{6})$/) : null;
  return match ? `#${match[1].toUpperCase()}` : fallback;
};

const snowflake = (value) => (typeof value === 'string' && /^\d{16,22}$/.test(value.trim()) ? value.trim() : '');
const idList = (value, max = 25) => {
  const list = Array.isArray(value) ? value : [];
  const out = [];
  for (const item of list) {
    const id = snowflake(item);
    if (id && !out.includes(id)) out.push(id);
    if (out.length >= max) break;
  }
  return out;
};
const wordList = (value, fallback, max = 200) => {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[\n,]+/) : [];
  const out = [];
  for (const item of list) {
    const word = oneLine(item, 40, '').toLowerCase();
    if (word && !out.includes(word)) out.push(word);
    if (out.length >= max) break;
  }
  return out.length ? out : fallback.slice();
};
const bool = (value, fallback = false) => (typeof value === 'boolean' ? value : fallback);
const num = (value, min, max, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};
const flt = (value, min, max, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
};

const slug = (value, index) => {
  const cleaned = oneLine(value, 40, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `type-${index + 1}`;
};

const emojiName = (value, fallback = '') => {
  const raw = oneLine(value, 64, '');
  if (!raw) return fallback;
  if (/^functs_[a-z0-9_]+$/.test(raw)) return raw;
  if (raw.length <= 12) return raw;
  return fallback;
};

const DURATION = /^(\d{1,4})(mo|s|m|h|d)$/i;
const DURATION_UNITS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000, mo: 30 * 86_400_000 };
export const MIN_GIVEAWAY_MS = 10_000;
export const MAX_GIVEAWAY_MS = 30 * 86_400_000;

function sanitizeQuestion(raw, index) {
  const style = raw?.style === 'paragraph' ? 'paragraph' : 'short';
  return {
    id: /^[a-zA-Z0-9_-]{1,24}$/.test(raw?.id || '') ? raw.id : `q${index + 1}`,
    label: oneLine(raw?.label, 45, `Question ${index + 1}`),
    placeholder: oneLine(raw?.placeholder, 100, ''),
    style,
    required: bool(raw?.required, true),
    minLength: num(raw?.minLength, 0, style === 'paragraph' ? 4000 : 1024, 0)
  };
}

function sanitizeType(raw, index, usedIds) {
  let id = slug(raw?.id || raw?.name, index);
  while (usedIds.has(id)) id = `${id}-${index + 1}`;
  usedIds.add(id);
  const questions = Array.isArray(raw?.questions) ? raw.questions.slice(0, 30) : [];
  const sanitizedQuestions = questions.map(sanitizeQuestion);
  if (sanitizedQuestions.length === 0) {
    sanitizedQuestions.push(sanitizeQuestion({ label: 'Details', placeholder: 'Tell us what you need', style: 'paragraph', minLength: 3 }, 0));
  }
  return {
    id,
    name: oneLine(raw?.name, 80, `Ticket type ${index + 1}`),
    description: oneLine(raw?.description, 200, ''),
    emoji: emojiName(raw?.emoji, 'functs_ticket'),
    categoryId: snowflake(raw?.categoryId),
    staffRoleId: snowflake(raw?.staffRoleId),
    questions: sanitizedQuestions
  };
}

export function sanitizeSettings(input, { base = defaultSettings() } = {}) {
  const defaults = defaultSettings();
  const merged = mergeDeep(defaults, base && typeof base === 'object' ? base : {});
  const src = mergeDeep(merged, input && typeof input === 'object' ? input : {});

  const settings = { ...merged };
  settings.version = 1;
  settings.staffRoleId = snowflake(src.staffRoleId);
  settings.memberRoleId = snowflake(src.memberRoleId);
  settings.logChannelId = snowflake(src.logChannelId);
  /* owned/deleted must replace, not merge — a removed channel has to disappear
     from the stored map, which a deep merge would silently keep. */
  const setupSrc =
    input && typeof input === 'object' && input.setup && typeof input.setup === 'object'
      ? input.setup
      : src.setup;
  const ownedSrc = setupSrc?.owned && typeof setupSrc.owned === 'object' ? setupSrc.owned : {};
  const owned = {};
  for (const key of AUTO_CHANNEL_KEYS) {
    const id = snowflake(ownedSrc[key]);
    if (id) owned[key] = id;
  }
  const deletedSrc = Array.isArray(setupSrc?.deleted) ? setupSrc.deleted : [];
  const deleted = [...new Set(deletedSrc.filter((key) => AUTO_CHANNEL_KEYS.includes(key)))];
  settings.setup = { autoChannels: bool(setupSrc?.autoChannels, true), owned, deleted };
  settings.roles = { includeBots: bool(src.roles?.includeBots, false) };

  const pr = src.prefix || {};
  const rawPrefix = typeof pr.value === 'string' ? pr.value.trim() : '';
  const commands = {};
  for (const key of PREFIX_COMMAND_KEYS) commands[key] = bool(pr.commands?.[key], true);
  settings.prefix = {
    enabled: bool(pr.enabled, true),
    value: /^[!>.?+$~#%&*\-]{1,3}$/.test(rawPrefix) ? rawPrefix : '!',
    commands
  };

  const m = src.moderation || {};
  const escalation = m.escalation || {};
  settings.moderation = {
    enabled: bool(m.enabled, true),
    logChannelId: snowflake(m.logChannelId),
    filterSwears: bool(m.filterSwears, true),
    filterSlurs: bool(m.filterSlurs, true),
    antiSpam: bool(m.antiSpam, true),
    swearWords: wordList(m.swearWords, DEFAULT_SWEAR_WORDS),
    slurs: wordList(m.slurs, DEFAULT_SLURS),
    exemptRoleIds: idList(m.exemptRoleIds, 25),
    exemptChannelIds: idList(m.exemptChannelIds, 25),
    jailRoleId: snowflake(m.jailRoleId),
    muteRoleId: snowflake(m.muteRoleId),
    jailChannelId: snowflake(m.jailChannelId),
    jailCategoryId: snowflake(m.jailCategoryId),
    spamMaxMessages: num(m.spamMaxMessages, 3, 20, 5),
    spamWindowSeconds: num(m.spamWindowSeconds, 2, 60, 5),
    spamWarnings: num(m.spamWarnings, 1, 10, 3),
    spamMuteMinutes: num(m.spamMuteMinutes, 1, 40320, 3),
    escalation: {
      step1Minutes: num(escalation.step1Minutes, 1, 40320, 15),
      step2Minutes: num(escalation.step2Minutes, 1, 40320, 60),
      step3Minutes: num(escalation.step3Minutes, 1, 40320, 4320),
      step4Minutes: num(escalation.step4Minutes, 1, 40320, 10080),
      banAt: num(escalation.banAt, 5, 100, 15)
    }
  };

  const lg = src.logging || {};
  settings.logging = {
    enabled: bool(lg.enabled, true),
    channelId: snowflake(lg.channelId),
    channels: bool(lg.channels, true),
    members: bool(lg.members, true),
    messages: bool(lg.messages, true),
    roles: bool(lg.roles, true),
    moderation: bool(lg.moderation, true),
    commands: bool(lg.commands, true),
    server: bool(lg.server, true)
  };

  const st = src.staff || {};
  settings.staff = {
    categoryId: snowflake(st.categoryId),
    roleIds: idList(st.roleIds, 25),
    chatChannelId: snowflake(st.chatChannelId),
    announcementsChannelId: snowflake(st.announcementsChannelId),
    mediaChannelId: snowflake(st.mediaChannelId),
    logsChannelId: snowflake(st.logsChannelId),
    ticketCategoryId: snowflake(st.ticketCategoryId)
  };

  const t = src.tickets || {};
  const panel = t.panel || {};
  const used = new Set();
  let types = Array.isArray(t.types) ? t.types.slice(0, 25).map((x, i) => sanitizeType(x, i, used)) : [];
  if (types.length === 0) {
    types = defaults.tickets.types.map((x, i) => sanitizeType(x, i, used));
  }
  settings.tickets = {
    enabled: bool(t.enabled, true),
    panelChannelId: snowflake(t.panelChannelId),
    categoryId: snowflake(t.categoryId),
    staffRoleId: snowflake(t.staffRoleId),
    panel: {
      title: oneLine(panel.title, 100, 'Tickets'),
      description: str(panel.description, 3000, defaults.tickets.panel.description),
      selectPlaceholder: oneLine(panel.selectPlaceholder, 100, 'Choose a ticket type'),
      color: color(panel.color),
      emoji: emojiName(panel.emoji, 'functs_ticket')
    },
    types
  };

  const w = src.welcome || {};
  settings.welcome = {
    enabled: bool(w.enabled, false),
    channelId: snowflake(w.channelId),
    message: str(w.message, 1500, defaults.welcome.message),
    color: color(w.color),
    embed: bool(w.embed, true),
    showAvatar: bool(w.showAvatar, true),
    card: bool(w.card, true),
    font: FONT_IDS.includes(w.font) ? w.font : 'segoe'
  };

  const g = src.giveaways || {};
  settings.giveaways = {
    color: color(g.color),
    emoji: emojiName(g.emoji, 'functs_gift'),
    defaultDuration: durationOrDefault(g.defaultDuration),
    pingRoleId: snowflake(g.pingRoleId),
    channelId: snowflake(g.channelId)
  };

  const d = src.donutstats || {};
  settings.donutstats = {
    enabled: bool(d.enabled, true),
    channelId: snowflake(d.channelId)
  };

  const v = src.vouches || {};
  settings.vouches = {
    enabled: bool(v.enabled, true),
    channelId: snowflake(v.channelId),
    panelChannelId: snowflake(v.panelChannelId),
    color: color(v.color),
    title: oneLine(v.title, 100, 'Vouches'),
    description: str(v.description, 2000, defaults.vouches.description),
    buttonLabel: oneLine(v.buttonLabel, 80, 'Leave a vouch'),
    requireRating: bool(v.requireRating, true)
  };

  const s = src.suggestions || {};
  settings.suggestions = {
    enabled: bool(s.enabled, true),
    channelId: snowflake(s.channelId),
    panelChannelId: snowflake(s.panelChannelId),
    color: color(s.color),
    staffRoleId: snowflake(s.staffRoleId),
    createThread: bool(s.createThread, true),
    panelTitle: oneLine(s.panelTitle, 100, 'Suggestions'),
    panelDescription: str(s.panelDescription, 2000, defaults.suggestions.panelDescription),
    buttonLabel: oneLine(s.buttonLabel, 80, 'Submit a suggestion'),
    upEmoji: emojiName(s.upEmoji, 'functs_check'),
    downEmoji: emojiName(s.downEmoji, 'functs_cross')
  };

  const stickies = Array.isArray(src.stickies) ? src.stickies.slice(0, 10) : [];
  const seenChannels = new Set();
  settings.stickies = [];
  for (const raw of stickies) {
    const channelId = snowflake(raw?.channelId);
    const content = str(raw?.content, 2000, '').trim();
    if (!channelId || !content || seenChannels.has(channelId)) continue;
    seenChannels.add(channelId);
    settings.stickies.push({ channelId, content });
  }

  const h = src.honeypot || {};
  settings.honeypot = {
    enabled: bool(h.enabled, false),
    channelId: snowflake(h.channelId),
    action: TICKET_ACTIONS.includes(h.action) ? h.action : 'timeout',
    timeoutMinutes: num(h.timeoutMinutes, 1, 40320, 1440),
    logChannelId: snowflake(h.logChannelId)
  };

  const n = src.notifier || {};
  const roles = Array.isArray(n.roles) ? n.roles.slice(0, 5) : [];
  const usedRoles = new Set();
  settings.notifier = {
    enabled: bool(n.enabled, true),
    channelId: snowflake(n.channelId),
    color: color(n.color),
    title: oneLine(n.title, 100, 'Notification Roles'),
    description: str(n.description, 2000, defaults.notifier.description),
    roles: roles
      .map((r) => ({
        roleId: snowflake(r?.roleId),
        label: oneLine(r?.label, 80, ''),
        emoji: emojiName(r?.emoji, 'functs_bell')
      }))
      .filter((r) => r.roleId && !usedRoles.has(r.roleId) && usedRoles.add(r.roleId))
  };

  const wh = src.webhooks || {};
  settings.webhooks = { lastChannelId: snowflake(wh.lastChannelId) };

  const lv = src.levels || {};
  settings.levels = {
    enabled: bool(lv.enabled, true),
    xpMessageMin: num(lv.xpMessageMin, 1, 100, 15),
    xpMessageMax: num(lv.xpMessageMax, 1, 200, 25),
    xpVoiceMinute: num(lv.xpVoiceMinute, 0, 100, 8),
    xpCommand: num(lv.xpCommand, 0, 200, 25),
    announce: bool(lv.announce, true),
    announceChannelId: snowflake(lv.announceChannelId),
    channelId: snowflake(lv.channelId)
  };
  if (settings.levels.xpMessageMax < settings.levels.xpMessageMin) {
    settings.levels.xpMessageMax = settings.levels.xpMessageMin;
  }

  const pm = src.polarmc || {};
  settings.polarmc = {
    enabled: bool(pm.enabled, true),
    presence: bool(pm.presence, true),
    voiceChannel: bool(pm.voiceChannel, false),
    voiceChannelId: snowflake(pm.voiceChannelId)
  };

  const pt = src.points || {};
  settings.points = {
    enabled: bool(pt.enabled, true),
    accessRoleIds: idList(pt.accessRoleIds, 25),
    builderRoleIds: idList(pt.builderRoleIds, 25),
    messagesPerPoint: num(pt.messagesPerPoint, 1, 100000, 500),
    giveawayMinutes: num(pt.giveawayMinutes, 1, 10080, 10),
    giveawayPoints: flt(pt.giveawayPoints, 0, 100, 0.5),
    ticketsPerPoint: num(pt.ticketsPerPoint, 1, 1000, 5),
    builderWorkPerPoint: num(pt.builderWorkPerPoint, 1, 1000000000000, 200000000),
    promoteRoleId: snowflake(pt.promoteRoleId),
    promoteChannelId: snowflake(pt.promoteChannelId),
    promoteCategoryId: snowflake(pt.promoteCategoryId),
    ownerRoleId: snowflake(pt.ownerRoleId),
    pointsChannelId: snowflake(pt.pointsChannelId),
    weeklyDay: num(pt.weeklyDay, 0, 6, 6),
    weeklyHour: num(pt.weeklyHour, 0, 23, 20)
  };

  const ai = src.ai || {};
  settings.ai = {
    enabled: bool(ai.enabled, true),
    channelIds: idList(ai.channelIds, 25)
  };

  return settings;
}

export function hexToInt(hex, fallback = 0xc4c8ce) {
  const match = String(hex || '').match(/^#?([0-9a-fA-F]{6})$/);
  return match ? parseInt(match[1], 16) : fallback;
}

export function isDuration(value) {
  return DURATION.test(String(value || ''));
}

export function durationToMs(value) {
  const match = String(value || '').match(DURATION);
  if (!match) return 0;
  return Number(match[1]) * (DURATION_UNITS[match[2].toLowerCase()] || 0);
}

function durationOrDefault(raw) {
  const value = String(raw || '').toLowerCase();
  if (!DURATION.test(value)) return '4d';
  const ms = durationToMs(value);
  return ms >= MIN_GIVEAWAY_MS && ms <= MAX_GIVEAWAY_MS ? value : '4d';
}

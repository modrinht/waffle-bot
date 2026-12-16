'use strict';

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);
const SUPPORT_FALLBACK = 'https://discord.gg/6zgHXYbKYh';

const EMOJI_CHOICES = [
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

const FONTS = [
  ['segoe', 'Segoe UI', 'Segoe UI'],
  ['arial', 'Arial', 'Arial'],
  ['impact', 'Impact', 'Impact'],
  ['verdana', 'Verdana', 'Verdana'],
  ['tahoma', 'Tahoma', 'Tahoma'],
  ['trebuchet', 'Trebuchet MS', 'Trebuchet MS'],
  ['georgia', 'Georgia', 'Georgia'],
  ['times', 'Times New Roman', 'Times New Roman'],
  ['courier', 'Courier New', 'Courier New'],
  ['consolas', 'Consolas', 'Consolas'],
  ['comic', 'Comic Sans MS', 'Comic Sans MS'],
  ['bahnschrift', 'Bahnschrift', 'Bahnschrift'],
  ['candara', 'Candara', 'Candara'],
  ['franklin', 'Franklin Gothic', 'Franklin Gothic Medium'],
  ['palatino', 'Palatino Linotype', 'Palatino Linotype']
];

const GENERATOR_PLAN = {
  categories: [
    {
      name: '📁︱General',
      channels: [
        ['📢︱announcements', 'read'], ['📢︱sub-announcements', 'read'], ['📋︱rules', 'read'],
        ['👋︱welcome', 'read'], ['💎︱boosts', 'read'], ['📋︱role-info', 'read'],
        ['📋︱applications', 'read'], ['🎫︱tickets', 'read'], ['🎉︱giveaways', 'read'],
        ['🎉︱daily-giveaways', 'read'], ['🏅︱proof', 'read'], ['🧸︱uploads', 'media'],
        ['🔴︱streams', 'read'], ['🟢︱video-suggestions', 'chat']
      ]
    },
    {
      name: '🗂️︱Channel',
      channels: [
        ['💬︱chat', 'chat'], ['🛠️︱commands', 'read'], ['🎬︱stream-memes', 'media'],
        ['👋︱self-promo', 'chat'], ['🚀︱level', 'read'], ['🏅︱event', 'read'],
        ['❌︱temp-chat', 'chat'], ['💵︱spawner-prices', 'read'], ['🗂️︱packs', 'read'],
        ['🏪︱market', 'media'], ['🟩︱staff-market', 'staff'], ['✅︱are-we-legit', 'read'],
        ['✅︱vouches', 'read'], ['🏅︱staff-vouches', 'staff']
      ]
    },
    {
      name: '🛠️︱Staff',
      channels: [
        ['💬︱staff-chat', 'staff'], ['📢︱staff-announcements', 'staff'],
        ['🖼️︱staff-media', 'staff'], ['📋︱staff-logs', 'staff'],
        ['🏆︱staff-promote', 'staff']
      ]
    },
    {
      name: '🎫︱Tickets',
      channels: []
    }
  ],
  roles: [
    '👑 Owner', '🏆 Executive Manager', '🔵 Head Administrator', '🔵 Administrator', '🔧 Senior Moderator',
    '🟡 Moderator', '🔵 Senior Helper', '🟢 Helper', '🟢 Trial Staff',
    '🔨 Trial Builder', '🔨 T1 Builder', '🔨 T2 Builder', '🔨 T3 Builder', '⚪ Staff Team',
    '🎉 Giveaway Manager', '⚪ Exclusive Sponsor', '⚪ Diamond Sponsor', '⚪ Gold Sponsor', '⚪ Silver Sponsor',
    '⚪ Bronze Sponsor', '🏅 Giveaway Winner', '🎨 Content Creator', '🔵 Member', '🔔 Giveaway Pings',
    '📢 Announcement Pings', '🎉 Event Pings', '🏆 Big Giveaway Pings', '🎬 Stream Pings',
    '🌟 Community Updates', '🔵 Sponsor Pings', '🎉 Giveaway Perms', '📋 Shop Updates', '🏪 Market Trader',
    '💎 VIP', '🏆 Promote Opportunity',
    '🌱 Level 1 | Rookie', '🍯 Level 5 | Beginner', '🍦 Level 10 | Grinder', '⚔️ Level 15 | Warrior',
    '🔥 Level 20 | Rising Star', '💰 Level 25 | Money Maker', '💎 Level 30 | Elite', '⚡ Level 35 | Veteran',
    '🌞 Level 40 | Legend', '🏆 Level 50 | Champion', '🪃 Level 100 | Immortal', '🪽 Level 125 | Divine',
    '🌐 NA EAST', '🌐 EUROPE'
  ]
};

const TEMPLATE_FALLBACK = [
  { id: 'community', emoji: '🏠', name: 'Community Server', description: 'Announcements, chat, media, staff and ticket channels for a general community.' },
  { id: 'gaming', emoji: '🎮', name: 'Gaming & Events', description: 'Clipped layout for gaming servers with events, streams and giveaways.' },
  { id: 'market', emoji: '🏪', name: 'Market & Trading', description: 'Vouches, proof, market and price channels for trading servers.' },
  { id: 'creators', emoji: '🎬', name: 'Content Creators', description: 'Streams, uploads, self-promo and sponsor channels for creators.' },
  { id: 'minimal', emoji: '🌱', name: 'Minimal Starter', description: 'A small, simple server layout with just the essentials.' }
];

function generatorTemplates() {
  const list = state.data?.templates;
  return Array.isArray(list) && list.length ? list : TEMPLATE_FALLBACK;
}

function currentTemplate() {
  const list = generatorTemplates();
  return list.find((template) => template.id === state.genTemplate) || list[0];
}

const ACCESS_LABELS = {
  read: 'read-only',
  chat: 'chat',
  media: 'chat + files',
  staff: 'staff only'
};

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  ticket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9a2 2 0 0 0 2-2V6h14v1a2 2 0 0 0 2 2v6a2 2 0 0 0-2 2v1H5v-1a2 2 0 0 0-2-2Z"/><path d="M13 6v12"/></svg>',
  smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18"/><path d="M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-9-8.5C1.5 8 3 5 6 5c1.8 0 3 1 4 2 1-1 2.2-2 4-2 3 0 4.5 3 3 6.5C19 15.6 12 20 12 20Z"/></svg>',
  sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8Z"/><path d="M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9Z"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13h4l3 6 5-14h4"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 15-4.5-4.5L7 20"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5a3 3 0 0 1 0 6"/><path d="M18 20a6 6 0 0 0-3-5"/></svg>',
  wand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 4 5 5"/><path d="m13 6 5 5"/><path d="m4 20 9-9"/><path d="m3 21 3-1 1-3"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>'
};

const state = {
  config: null,
  user: null,
  guilds: [],
  guildId: localStorage.getItem('functs.guild') || '',
  data: null,
  settings: null,
  tab: 'overview',
  typeIndex: 0,
  message: blankMessage(),
  assistant: [],
  assistantImages: [],
  aiDraft: '',
  dictating: false,
  picker: false,
  loading: false,
  genTemplate: 'community'
};

function blankMessage() {
  return {
    channelId: '',
    content: '',
    embedEnabled: true,
    title: '',
    description: '',
    color: '#C4C8CE',
    username: '',
    avatarUrl: ''
  };
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function safeColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? value : '#C4C8CE';
}

function safeEmojiName(value) {
  return /^functs_[a-z0-9_]+$/.test(String(value || '')) ? value : null;
}

function emojiMarkup(name, cls = '') {
  const file = safeEmojiName(name);
  if (file) return `<img class="dc-emoji ${cls}" src="/assets/emojis/${file}.png" alt="">`;
  return `<span class="dc-emoji-text">${esc(name || '🧇')}</span>`;
}

function emojiLabel(name) {
  const file = safeEmojiName(name);
  if (!file) return name || 'Custom';
  const words = file.replace(/^functs_/, '').replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function md(text) {
  return esc(text).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
}

function truncateText(text, length) {
  const value = String(text || '');
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

function relative(ms) {
  const diff = Number(ms) - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return 'ended';
  const minutes = Math.max(1, Math.round(diff / 60000));
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

function fullDate(ms) {
  const date = new Date(Number(ms));
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })} ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

function timeAgo(ms) {
  const diff = Date.now() - Number(ms);
  if (!Number.isFinite(diff) || diff < 0) return 'just now';
  if (diff < 60_000) return 'just now';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} d ago`;
}

function durationMs(value) {
  const match = String(value || '').match(/^(\d{1,3})([mhd])$/i);
  if (!match) return 4 * 86_400_000;
  const unit = match[2].toLowerCase();
  return Number(match[1]) * (unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000);
}

function getPath(obj, path) {
  return String(path || '').split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

function setPath(obj, path, value) {
  const parts = String(path || '').split('.');
  const last = parts.pop();
  let target = obj;
  for (const part of parts) {
    if (target == null) return;
    target = target[part];
  }
  if (target != null) target[last] = value;
}

function readValue(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.type === 'number') return el.value === '' ? '' : Number(el.value);
  return el.value;
}

function currentGuild() {
  const entry = state.guilds.find((guild) => guild.id === state.guildId);
  const live = state.data?.guild;
  if (entry) {
    return {
      ...entry,
      memberCount: live?.memberCount ?? entry.memberCount,
      botPresent: live ? Boolean(live.botPresent) : Boolean(entry.botPresent)
    };
  }
  if (live && live.id === state.guildId) return live;
  return null;
}

function guildAvatar(guild, fallbackSize = '') {
  if (guild?.icon) {
    return `<img src="${esc(guild.icon)}" alt="">`;
  }
  const letter = (guild?.name || '?').slice(0, 1).toUpperCase();
  return `<span${fallbackSize ? ` style="font-size:${fallbackSize}"` : ''}>${esc(letter)}</span>`;
}

function userName() {
  return state.user?.global_name || state.user?.username || 'member';
}

function userAvatar() {
  return state.user?.avatar || '/assets/avatar.png';
}

function inviteUrl(guildId) {
  const clientId = state.config?.clientId;
  if (!clientId) return '';
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: '8',
    scope: 'bot applications.commands'
  });
  if (guildId) {
    params.set('guild_id', guildId);
    params.set('disable_guild_select', 'true');
  }
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

function inviteButton(guildId, label = 'Invite Polar Bot') {
  const url = inviteUrl(guildId);
  if (!url) {
    return `<button type="button" class="btn btn-primary" disabled title="Add DISCORD_CLIENT_ID in .env first">${esc(label)}</button>`;
  }
  return `<a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
}

function ghostInvite(guildId, label = 'Invite') {
  const url = inviteUrl(guildId);
  if (!url) {
    return `<button type="button" class="btn btn-ghost" disabled title="Add DISCORD_CLIENT_ID in .env first">${esc(label)}</button>`;
  }
  return `<a class="btn btn-ghost" href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
}

/* ------------------------------------------------------------------ */
/* small form builders                                                 */
/* ------------------------------------------------------------------ */

function metaChannels() {
  return state.data?.meta?.channels || [];
}

function metaRoles() {
  return state.data?.meta?.roles || [];
}

function channelName(id) {
  return metaChannels().find((channel) => channel.id === id)?.name || '';
}

function roleName(id) {
  return metaRoles().find((role) => role.id === id)?.name || '';
}

function channelOptions(selected, { allowNone = true, noneLabel = 'Choose a channel…' } = {}) {
  const categories = new Map(metaChannels().filter((c) => c.type === 4).map((c) => [c.id, c.name]));
  const channels = metaChannels().filter((c) => c.type === 0 || c.type === 5);
  let html = allowNone ? `<option value="">${esc(noneLabel)}</option>` : '';
  if (!channels.length) html += '<option value="" disabled>No text channels found</option>';
  if (selected && !channels.some((c) => c.id === selected)) {
    html += `<option value="${esc(selected)}" selected>Unknown channel</option>`;
  }
  for (const channel of channels) {
    const category = channel.parentId ? categories.get(channel.parentId) : '';
    const label = `#${channel.name}${category ? ` — ${category}` : ''}`;
    html += `<option value="${esc(channel.id)}" ${channel.id === selected ? 'selected' : ''}>${esc(label)}</option>`;
  }
  return html;
}

function channelSelect(path, selected, options = {}) {
  return `<select data-path="${esc(path)}">${channelOptions(selected, options)}</select>`;
}

function giveawayChannelName(id) {
  return metaChannels().find((channel) => channel.id === id)?.name || '';
}

function giveawayChannelDefault() {
  const chosen = state.settings.giveaways.channelId || '';
  const resolved = state.data?.giveawayChannelId || '';
  if (chosen && !/announc/i.test(giveawayChannelName(chosen))) return chosen;
  return resolved || chosen;
}

function fontSelect(path, selected) {
  const options = FONTS.map(
    ([id, label]) => `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`
  ).join('');
  return `<select data-path="${esc(path)}">${options}</select>`;
}

function roleOptions(selected, noneLabel = 'Use default') {
  const roles = metaRoles();
  let html = `<option value="">${esc(noneLabel)}</option>`;
  if (selected && !roles.some((role) => role.id === selected)) {
    html += `<option value="${esc(selected)}" selected>Unknown role</option>`;
  }
  for (const role of roles) {
    html += `<option value="${esc(role.id)}" ${role.id === selected ? 'selected' : ''}>@${esc(role.name)}</option>`;
  }
  return html;
}

function roleSelect(path, selected, noneLabel = 'Use default') {
  return `<select data-path="${esc(path)}">${roleOptions(selected, noneLabel)}</select>`;
}

function emojiOptions(selected) {
  const list = [...EMOJI_CHOICES];
  if (selected && !list.includes(selected)) list.unshift(selected);
  return list
    .map((name) => `<option value="${esc(name)}" ${name === selected ? 'selected' : ''}>${esc(emojiLabel(name))}</option>`)
    .join('');
}

function emojiSelect(path, selected) {
  return `<select data-path="${esc(path)}">${emojiOptions(selected)}</select>`;
}

function colorField(path, label = 'Accent color', help = 'Used for the embed border.') {
  const value = safeColor(getPath(state.settings, path));
  return `<div class="field">
    <label>${esc(label)}</label>
    <div class="color-row">
      <span class="swatch"><input type="color" value="${value}" data-path="${esc(path)}" aria-label="${esc(label)}"></span>
      <input type="text" value="${esc(getPath(state.settings, path) || value)}" data-path="${esc(path)}" maxlength="7" placeholder="#C4C8CE">
    </div>
    ${help ? `<span class="help">${esc(help)}</span>` : ''}
  </div>`;
}

function messageColorField() {
  const value = safeColor(state.message.color);
  return `<div class="field">
    <label>Embed color</label>
    <div class="color-row">
      <span class="swatch"><input type="color" value="${value}" data-message="color" aria-label="Embed color"></span>
      <input type="text" value="${esc(state.message.color || value)}" data-message="color" maxlength="7" placeholder="#C4C8CE">
    </div>
  </div>`;
}

function switchRow(label, help, path) {
  const on = Boolean(getPath(state.settings, path));
  return `<div class="switch-row">
    <div>
      <strong style="font-size:13px">${esc(label)}</strong>
      ${help ? `<div class="small muted" style="margin-top:2px">${esc(help)}</div>` : ''}
    </div>
    <label class="switch"><input type="checkbox" data-path="${esc(path)}" ${on ? 'checked' : ''}><span></span></label>
  </div>`;
}

function inputField(label, path, { placeholder = '', type = 'text', help = '', maxlength = 0 } = {}) {
  const value = getPath(state.settings, path);
  return `<div class="field">
    <label>${esc(label)}</label>
    <input type="${esc(type)}" data-path="${esc(path)}" value="${esc(value ?? '')}" placeholder="${esc(placeholder)}"${maxlength ? ` maxlength="${maxlength}"` : ''}>
    ${help ? `<span class="help">${esc(help)}</span>` : ''}
  </div>`;
}

function textareaField(label, path, { placeholder = '', rows = 4, help = '', maxlength = 0 } = {}) {
  const value = getPath(state.settings, path);
  return `<div class="field">
    <label>${esc(label)}</label>
    <textarea data-path="${esc(path)}" rows="${rows}" placeholder="${esc(placeholder)}"${maxlength ? ` maxlength="${maxlength}"` : ''}>${esc(value ?? '')}</textarea>
    ${help ? `<span class="help">${esc(help)}</span>` : ''}
  </div>`;
}

function checkRow(label, help, path) {
  const on = Boolean(getPath(state.settings, path));
  return `<label class="check">
    <input type="checkbox" data-path="${esc(path)}" ${on ? 'checked' : ''}>
    <span>${esc(label)}${help ? ` <span class="muted small">${esc(help)}</span>` : ''}</span>
  </label>`;
}

function selectField(label, path, options, help = '') {
  const value = getPath(state.settings, path);
  const html = options
    .map(([optionValue, optionLabel]) => `<option value="${esc(optionValue)}" ${String(value) === String(optionValue) ? 'selected' : ''}>${esc(optionLabel)}</option>`)
    .join('');
  return `<div class="field">
    <label>${esc(label)}</label>
    <select data-path="${esc(path)}">${html}</select>
    ${help ? `<span class="help">${esc(help)}</span>` : ''}
  </div>`;
}

function saveButton(section, label = 'Save changes') {
  return `<button type="button" class="btn btn-primary" data-action="save" data-section="${esc(section)}">${esc(label)}</button>`;
}

function head(title, subtitle, actions = '') {
  return `<div class="tab-head">
    <div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div>
    <div class="tab-actions">${actions}</div>
  </div>`;
}

function demoBanner() {
  if (!state.data?.demo) return '';
  return `<div class="security-note" style="margin-bottom:14px">
    <strong>Demo mode.</strong> Settings are saved in a local demo database and live posting is disabled.
    Add your Discord token in <code>.env</code> to go live.
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Discord-style preview helpers                                       */
/* ------------------------------------------------------------------ */

function previewCard(title, body, note = '', { discord = true } = {}) {
  return `<div class="preview-card">
    <div class="preview-head"><span>Live preview</span><strong>${esc(title)}</strong></div>
    <div class="preview-body ${discord ? 'bg-discord' : ''}">${body}</div>
    ${note ? `<div class="preview-note">${esc(note)}</div>` : ''}
  </div>`;
}

function dcMessage(inner, { name = 'Polar Bot', avatar = '/assets/avatar.png', app = true } = {}) {
  const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `<div class="dc-msg">
    <img class="dc-avatar" src="${esc(avatar)}" alt="">
    <div class="dc-content">
      <div class="dc-meta">
        <span class="dc-name">${esc(name)}</span>
        ${app ? '<span class="dc-app">APP</span>' : ''}
        <span class="dc-time">Today at ${esc(time)}</span>
      </div>
      ${inner}
    </div>
  </div>`;
}

function fieldLine(emoji, label, value) {
  return `<div class="dc-field">${emojiMarkup(emoji)}<div><strong>${esc(label)}</strong><br>${value}</div></div>`;
}

function embedOpen(color) {
  return `<div class="dc-embed" style="border-left-color:${safeColor(color)}">`;
}

function spacer() {
  return '<div style="height:14px"></div>';
}

/* ------------------------------------------------------------------ */
/* views                                                               */
/* ------------------------------------------------------------------ */

function overviewView() {
  const guild = currentGuild() || {};
  const stats = state.data.stats || {};
  const setup = state.data.meta?.setup || {};
  const emojiDone = (setup.emojiCount || 0) >= EMOJI_CHOICES.length;

  const checks = [
    {
      done: Boolean(guild.botPresent),
      title: 'Polar Bot is in the server',
      sub: guild.botPresent ? 'Connected and listening for members.' : 'Invite it with the button above.',
      tab: 'setup',
      cta: guild.botPresent ? 'View' : 'Fix'
    },
    {
      done: Boolean(setup.adminRole),
      title: 'Polar Bot admin role',
      sub: setup.adminRole ? 'The role exists with every permission.' : 'Run the one-click repair in Setup.',
      tab: 'setup',
      cta: setup.adminRole ? 'View' : 'Fix'
    },
    {
      done: emojiDone,
      title: 'Polar emojis',
      sub: `${setup.emojiCount || 0} of ${EMOJI_CHOICES.length} uploaded to this server.`,
      tab: 'setup',
      cta: emojiDone ? 'View' : 'Fix'
    },
    {
      done: Boolean(setup.commands),
      title: 'Slash commands registered',
      sub: setup.commands ? '/giveaway and panel commands are ready.' : 'Repair setup to register them.',
      tab: 'setup',
      cta: setup.commands ? 'View' : 'Fix'
    },
    {
      done: Boolean(state.settings.tickets.panelChannelId),
      title: 'Ticket panel channel',
      sub: state.settings.tickets.panelChannelId
        ? `#${channelName(state.settings.tickets.panelChannelId) || 'selected channel'}`
        : 'Pick where members open tickets.',
      tab: 'tickets',
      cta: state.settings.tickets.panelChannelId ? 'Open' : 'Set up'
    },
    {
      done: Boolean(state.settings.welcome.enabled && state.settings.welcome.channelId),
      title: 'Welcome messages',
      sub: state.settings.welcome.enabled ? 'Turned on for new members.' : 'Design and enable your welcome.',
      tab: 'welcome',
      cta: state.settings.welcome.enabled ? 'Open' : 'Set up'
    }
  ];
  const doneCount = checks.filter((item) => item.done).length;
  const activeGiveaways = (state.data.giveaways || []).filter((giveaway) => !giveaway.ended).slice(0, 3);
  const vouches = state.data.recentVouches || [];

  return `${head(
    `Welcome back, ${userName()}`,
    'Everything Polar Bot does is configured right here.',
    `${guild.botPresent ? '' : inviteButton(guild.id)}<button type="button" class="btn btn-ghost" data-action="tab" data-tab="setup">Setup</button>`
  )}
  ${demoBanner()}
  <div class="hero-card">
    <img src="/assets/avatar.png" alt="Polar Bot">
    <div style="flex:1;min-width:0">
      <h3>${guild.botPresent ? `Polar Bot is live in ${esc(guild.name || 'your server')}` : 'Let’s finish setting up Polar Bot'}</h3>
      <p>${guild.botPresent ? 'Tickets, giveaways, welcomes, vouches and moderation are ready. Change any detail here and save — no commands needed.' : 'Invite the bot, then use the repair button to create its admin role, upload the Polar emojis and register every command automatically.'}</p>
    </div>
    <div class="tab-actions">
      <button type="button" class="btn btn-ghost" data-action="tab" data-tab="tickets">Edit tickets</button>
      <button type="button" class="btn btn-ghost" data-action="tab" data-tab="setup">Open setup</button>
    </div>
  </div>

  <div class="stat-grid">
    <div class="stat"><div class="num">${Number(stats.openTickets || 0)}</div><div class="label">Open tickets</div></div>
    <div class="stat"><div class="num">${Number(stats.activeGiveaways || 0)}</div><div class="label">Active giveaways</div></div>
    <div class="stat"><div class="num">${Number(stats.vouches || 0)}</div><div class="label">Vouches</div></div>
    <div class="stat"><div class="num">${Number(stats.suggestions || 0)}</div><div class="label">Suggestions</div></div>
  </div>

  <div class="card">
    <div class="card-head"><h3>Setup checklist</h3><span class="hint">${doneCount} of ${checks.length} done</span></div>
    <div class="checklist">
      ${checks.map((item) => `<div class="check-item">
        <div class="check-dot ${item.done ? 'done' : ''}">${item.done ? '✓' : '!'}</div>
        <div class="grow"><strong>${esc(item.title)}</strong><span>${esc(item.sub)}</span></div>
        <a class="mini-link" href="#" data-action="tab" data-tab="${esc(item.tab)}">${esc(item.cta)}</a>
      </div>`).join('')}
    </div>
  </div>

  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>Active giveaways</h3><a class="mini-link" href="#" data-action="tab" data-tab="giveaways">Manage</a></div>
      ${activeGiveaways.length ? `<div class="row-list">${activeGiveaways.map(giveawayRow).join('')}</div>` : '<div class="empty">No active giveaways. Run <strong>/giveaway</strong> in Discord to start one.</div>'}
    </div>
    <div class="card">
      <div class="card-head"><h3>Recent vouches</h3><a class="mini-link" href="#" data-action="tab" data-tab="vouches">Design</a></div>
      ${vouches.length ? `<div class="row-list">${vouches.map(vouchRow).join('')}</div>` : '<div class="empty">No vouches yet. Post the vouch panel to get started.</div>'}
    </div>
  </div>`;
}

function giveawayRow(giveaway) {
  const ended = Boolean(giveaway.ended);
  const entrants = Array.isArray(giveaway.entrants) ? giveaway.entrants : [];
  const picked = !ended && giveaway.forced_winner
    ? entrants.find((entrant) => entrant.id === giveaway.forced_winner)
    : null;
  const lock = !ended && giveaway.forced_winner
    ? ` · <span title="This member wins when the giveaway ends">🎯 ${esc(picked?.name || 'winner picked')} will win</span>`
    : '';
  const picker = ended
    ? ''
    : `<span class="gw-pick">
        <select data-gw-pick="${esc(giveaway.id)}" aria-label="Pick the winner"${entrants.length ? '' : ' disabled'}>
          <option value="">${entrants.length ? '🎲 Random winner' : 'No entries yet'}</option>
          ${entrants.map((entrant) => `<option value="${esc(entrant.id)}"${entrant.id === giveaway.forced_winner ? ' selected' : ''}>${esc(entrant.name)}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-ghost btn-small" data-action="pick-gw" data-id="${esc(giveaway.id)}"${entrants.length ? '' : ' disabled'}>Save pick</button>
      </span>`;
  return `<div class="list-row">
    <div class="grow">
      <div class="title">${esc(giveaway.title || 'Giveaway')} · ${esc(giveaway.prize || '')}</div>
      <div class="sub">${Number(giveaway.entries || 0)} entries · ${Number(giveaway.winners || 1)} winner${Number(giveaway.winners) === 1 ? '' : 's'} · ${ended ? 'ended' : `ends ${esc(relative(giveaway.ends_at))}`}${lock}</div>
    </div>
    <div class="tab-actions">
      ${picker}
      ${ended
        ? `<button type="button" class="btn btn-ghost btn-small" data-action="reroll-gw" data-id="${esc(giveaway.id)}">Reroll</button>`
        : `<button type="button" class="btn btn-danger btn-small" data-action="end-gw" data-id="${esc(giveaway.id)}">End</button>`}
    </div>
  </div>`;
}

function vouchRow(vouch) {
  const stars = '⭐'.repeat(Math.min(5, Math.max(0, Number(vouch.rating) || 0)));
  return `<div class="list-row">
    <div class="grow">
      <div class="title">${stars || 'No rating'} · ${esc(truncateText(vouch.message || '', 70))}</div>
      <div class="sub">Vouch #${esc(vouch.id)}</div>
    </div>
  </div>`;
}

function setupView() {
  const guild = currentGuild() || {};
  const setup = state.data.meta?.setup || {};
  const emojiCount = setup.emojiCount || 0;

  return `${head(
    'Setup & hosting',
    'The bot creates its own role, uploads the emojis and registers commands when it joins.',
    `<button type="button" class="btn btn-ghost" data-action="refresh-data">Refresh</button><button type="button" class="btn btn-primary" data-action="repair">Repair setup</button>`
  )}
  ${demoBanner()}
  <div class="card">
    <div class="card-head"><h3>Bot status</h3><span class="hint">${guild.botPresent ? 'Connected' : 'Not in this server'}</span></div>
    <div class="status-grid">
      ${statusItem(Boolean(guild.botPresent), 'Bot connected', guild.botPresent ? 'Polar Bot is online.' : 'Invite it to this server.')}
      ${statusItem(Boolean(setup.adminRole), 'Polar Bot role', setup.adminRole ? 'Administrator role is ready.' : 'Created on join or with Repair.')}
      ${statusItem(emojiCount >= EMOJI_CHOICES.length, 'Polar emojis', `${emojiCount} of ${EMOJI_CHOICES.length} uploaded.`)}
      ${statusItem(Boolean(setup.commands), 'Slash commands', setup.commands ? '/giveaway and panels are ready.' : 'Register with Repair setup.')}
    </div>
    <div class="foot-actions" style="margin-top:14px">
      ${guild.botPresent ? '' : inviteButton(guild.id)}
      <button type="button" class="btn btn-ghost" data-action="repair">Repair setup</button>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>Server defaults</h3><span class="hint">Used by tickets and logs</span></div>
    <div class="grid-2">
      <div class="field"><label>Staff role</label>${roleSelect('staffRoleId', state.settings.staffRoleId, 'No default role')}</div>
      <div class="field"><label>Log channel</label>${channelSelect('logChannelId', state.settings.logChannelId, { noneLabel: 'No log channel' })}</div>
    </div>
    <span class="help">Ticket transcripts, closed tickets and Functspot alerts are sent to the log channel.</span>
    <div class="foot-actions" style="margin-top:12px">${saveButton('general')}</div>
  </div>

  <div class="card">
    <div class="card-head"><h3>24/7 hosting</h3><span class="badge badge-accent">Free</span></div>
    <p class="card-sub" style="margin-top:0">Polar Bot has to run on a computer that stays online. Your own PC can stay off once it is on a free host. Oracle Cloud Always Free and similar free VPS plans work — the <code>README.md</code> in the bot folder has a step-by-step guide that takes about 10 minutes.</p>
    <div class="code-block">npm install
npm start</div>
    <p class="card-sub" style="margin-top:12px">Keep the folder and the <code>data/</code> directory — that is where every setting and giveaway entry is stored.</p>
    <div class="tab-actions" style="margin-top:12px">
      <a class="btn btn-ghost" href="${esc(state.config?.supportServer || SUPPORT_FALLBACK)}" target="_blank" rel="noreferrer">Support server</a>
      <a class="btn btn-ghost" href="/" target="_blank" rel="noreferrer">Open website</a>
    </div>
  </div>

  <div class="security-note">
    <strong>How login works.</strong> The dashboard uses Discord OAuth (username + the servers you can manage).
    Polar Bot never asks for your password and never signs into your Discord account.
    The <strong>Polar Bot</strong> role has Administrator so it can manage tickets and moderation — never give that role to a person.
  </div>`;
}

function statusItem(done, title, sub) {
  return `<div class="status ${done ? '' : 'bad'}">
    <div class="ind">${done ? '✓' : '!'}</div>
    <div><strong>${esc(title)}</strong><span>${esc(sub)}</span></div>
  </div>`;
}

function ticketsView() {
  const tickets = state.settings.tickets;
  const types = tickets.types || [];
  if (state.typeIndex >= types.length) state.typeIndex = 0;
  const index = state.typeIndex;
  const type = types[index];

  const typeButtons = types
    .map((entry, i) => `<button type="button" class="type-item ${i === index ? 'active' : ''}" data-action="select-type" data-index="${i}">
      ${emojiMarkup(entry.emoji)}
      <span class="tname">${esc(entry.name || `Ticket type ${i + 1}`)}</span>
      <span class="tcount">${(entry.questions || []).length}q</span>
    </button>`)
    .join('');

  const questions = type?.questions || [];
  const questionRows = questions
    .map((question, qi) => `<div class="q-row">
      <span class="q-num">${qi + 1}</span>
      <input data-path="tickets.types.${index}.questions.${qi}.label" value="${esc(question.label || '')}" placeholder="Question label" maxlength="45">
      <input data-path="tickets.types.${index}.questions.${qi}.placeholder" value="${esc(question.placeholder || '')}" placeholder="Placeholder / hint" maxlength="100">
      <select class="q-style" data-path="tickets.types.${index}.questions.${qi}.style">
        <option value="short" ${question.style !== 'paragraph' ? 'selected' : ''}>Short</option>
        <option value="paragraph" ${question.style === 'paragraph' ? 'selected' : ''}>Paragraph</option>
      </select>
      <label class="q-req"><input type="checkbox" data-path="tickets.types.${index}.questions.${qi}.required" ${question.required ? 'checked' : ''}> Required</label>
      <div class="q-actions">
        <button type="button" class="mini-btn" data-action="move-question" data-dir="-1" data-qi="${qi}" ${qi === 0 ? 'disabled' : ''} title="Move up">↑</button>
        <button type="button" class="mini-btn" data-action="move-question" data-dir="1" data-qi="${qi}" ${qi === questions.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
        <button type="button" class="mini-btn danger" data-action="del-question" data-qi="${qi}" ${questions.length <= 1 ? 'disabled' : ''} title="Remove question">✕</button>
      </div>
    </div>`)
    .join('');

  return `${head(
    'Tickets',
    'Edit the panel, the dropdown types and their question forms. Changes apply to Discord.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="tickets">Post panel</button>${saveButton('tickets')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Panel</h3><span class="hint">Looks like the ticket screenshot</span></div>
        ${switchRow('Enable the ticket system', 'Members can open tickets from the dropdown.', 'tickets.enabled')}
        <div class="grid-2" style="margin-top:12px">
          <div class="field"><label>Panel channel</label>${channelSelect('tickets.panelChannelId', tickets.panelChannelId, { noneLabel: 'Choose a channel…' })}</div>
          <div class="field"><label>Title emoji</label>${emojiSelect('tickets.panel.emoji', tickets.panel.emoji)}</div>
        </div>
        ${inputField('Panel title', 'tickets.panel.title', { placeholder: 'Tickets', maxlength: 100 })}
        ${textareaField('Panel description', 'tickets.panel.description', { rows: 7, maxlength: 3000, help: 'Use a line of ──────── for a divider.' })}
        <div class="grid-2">
          ${inputField('Dropdown placeholder', 'tickets.panel.selectPlaceholder', { placeholder: 'Choose a ticket type', maxlength: 100 })}
          <div>${colorField('tickets.panel.color')}</div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Default category</label><select data-path="tickets.categoryId">${categoryOptions(tickets.categoryId)}</select></div>
          <div class="field"><label>Default staff role</label>${roleSelect('tickets.staffRoleId', tickets.staffRoleId, 'No staff role')}</div>
        </div>
        <div class="foot-actions">${saveButton('tickets')}</div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Ticket types</h3>
          <button type="button" class="btn btn-ghost btn-small" data-action="add-type" ${types.length >= 25 ? 'disabled' : ''}>+ Add type</button>
        </div>
        <div class="card-sub">Each type appears in the dropdown with its own popup form. 1 to 30 questions per type.</div>
        <div class="type-layout">
          <div class="type-list">${typeButtons || '<div class="empty">No types yet. Add one.</div>'}</div>
          <div class="type-editor">
            ${type ? `
              <div class="type-editor-head">
                <strong>Edit “${esc(type.name || 'ticket type')}”</strong>
                <button type="button" class="btn btn-danger btn-small" data-action="del-type" data-index="${index}">Delete type</button>
              </div>
              <div class="grid-2">
                <div class="field"><label>Name</label><input data-path="tickets.types.${index}.name" value="${esc(type.name || '')}" placeholder="General Support" maxlength="80"></div>
                <div class="field"><label>Emoji</label>${emojiSelect(`tickets.types.${index}.emoji`, type.emoji)}</div>
              </div>
              <div class="field"><label>Short description</label><input data-path="tickets.types.${index}.description" value="${esc(type.description || '')}" placeholder="Get help from the Polar team." maxlength="200"></div>
              <div class="grid-2">
                <div class="field"><label>Category</label><select data-path="tickets.types.${index}.categoryId">${categoryOptions(type.categoryId, 'Use default')}</select></div>
                <div class="field"><label>Staff role</label>${roleSelect(`tickets.types.${index}.staffRoleId`, type.staffRoleId, 'Use default')}</div>
              </div>
              <div class="divider"></div>
              <div class="type-editor-head">
                <strong>Questions</strong>
                <div class="tab-actions">
                  <span class="hint">${questions.length} / 30</span>
                  <button type="button" class="btn btn-ghost btn-small" data-action="add-question" ${questions.length >= 30 ? 'disabled' : ''}>+ Add question</button>
                </div>
              </div>
              <div class="questions">${questionRows}</div>
              <div class="help" style="margin-top:8px">Discord shows 5 questions per popup step. The form chains automatically until every question is answered.</div>
            ` : '<div class="empty">Add a ticket type to start.</div>'}
          </div>
        </div>
        <div class="foot-actions">${saveButton('tickets')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function categoryOptions(selected, noneLabel = 'Use default') {
  const categories = metaChannels().filter((channel) => channel.type === 4);
  let html = `<option value="">${esc(noneLabel)}</option>`;
  if (selected && !categories.some((category) => category.id === selected)) {
    html += `<option value="${esc(selected)}" selected>Unknown category</option>`;
  }
  for (const category of categories) {
    html += `<option value="${esc(category.id)}" ${category.id === selected ? 'selected' : ''}>${esc(category.name)}</option>`;
  }
  return html;
}

function welcomeView() {
  return `${head(
    'Welcome',
    'Greet every new member with your own text and colors.',
    `<button type="button" class="btn btn-ghost" data-action="test-welcome">Test welcome</button>${saveButton('welcome')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Welcome message</h3><span class="hint">Sent when someone joins</span></div>
        ${switchRow('Send welcome messages', 'Turn this on when the text below is ready.', 'welcome.enabled')}
        <div class="field" style="margin-top:12px"><label>Welcome channel</label>${channelSelect('welcome.channelId', state.settings.welcome.channelId, { noneLabel: 'Choose a channel…' })}</div>
        ${textareaField('Message', 'welcome.message', {
          rows: 5,
          maxlength: 1500,
          help: 'Templates: {user}, {username}, {mention}, {server}, {count}, {id}.'
        })}
        ${colorField('welcome.color')}
        <div class="grid-2">
          ${checkRow('Show an embed', 'Colored card instead of plain text.', 'welcome.embed')}
          ${checkRow('Show the avatar', 'Adds their profile picture to the embed.', 'welcome.showAvatar')}
        </div>
        ${checkRow('Generate welcome card', 'Sends a functs picture with the avatar, name and member number instead of the embed.', 'welcome.card')}
        <div class="field" style="margin-top:10px"><label>Card font</label>${fontSelect('welcome.font', state.settings.welcome.font || 'segoe')}<span class="help">15 fonts included. The card is drawn as a PNG and posted in the welcome channel.</span></div>
        <div class="foot-actions">${saveButton('welcome')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function giveawaysView() {
  const giveaways = state.data.giveaways || [];
  const active = giveaways.filter((giveaway) => !giveaway.ended);
  const ended = giveaways.filter((giveaway) => giveaway.ended).slice(0, 6);

  return `${head(
    'Giveaways',
    'Start a giveaway here or with /giveaway. Both stay in the channel you start them in.',
    `<button type="button" class="btn btn-ghost" data-action="refresh-data">Refresh</button>${saveButton('giveaways')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Start a giveaway</h3><span class="hint">Enter button included</span></div>
        <div class="card-sub">Posts in the channel below. Add a user ID to pre-choose the winner — the public card still looks random.</div>
        <div class="grid-2">
          <div class="field"><label>Prize</label><input id="gw-prize" placeholder="1x Nitro" maxlength="200" /></div>
          <div class="field"><label>Title</label><input id="gw-title" placeholder="Giveaway" maxlength="80" /></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Winners</label><input id="gw-winners" type="number" min="1" max="20" value="1" /></div>
          <div class="field"><label>Ends in</label><input id="gw-duration" placeholder="4d" value="${esc(state.settings.giveaways.defaultDuration || '4d')}" /><span class="help">s = seconds, m = minutes, h = hours, d = days, mo = months. 10s to 1mo.</span></div>
        </div>
        <div class="field"><label>Channel</label><select id="gw-channel">${channelOptions(giveawayChannelDefault())}</select></div>
        <div class="field"><label>Preset winner user ID (optional)</label><input id="gw-winner" placeholder="Leave empty for a random winner" maxlength="20" /><span class="help">Right-click the member in Discord → Copy User ID.</span></div>
        <div class="foot-actions"><button type="button" class="btn btn-primary" data-action="create-gw">Start giveaway</button></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Giveaway design</h3><span class="badge badge-accent">/giveaway</span></div>
        <div class="card-sub">Design and channel used by the command and by the form above.</div>
        <div class="grid-2">
          <div>${colorField('giveaways.color')}</div>
          <div class="field"><label>Title emoji</label>${emojiSelect('giveaways.emoji', state.settings.giveaways.emoji)}</div>
        </div>
        <div class="grid-2">
          ${inputField('Default duration', 'giveaways.defaultDuration', { placeholder: '4d', help: 's = seconds, m = minutes, h = hours, d = days, mo = months. 10s to 1mo.' })}
          <div class="field"><label>Ping role</label>${roleSelect('giveaways.pingRoleId', state.settings.giveaways.pingRoleId, 'Do not ping')}</div>
        </div>
        <div class="field"><label>Giveaway channel</label>${channelSelect('giveaways.channelId', giveawayChannelDefault(), { noneLabel: 'Auto-create 📢︱announcements' })}<span class="help">/giveaway posts here. The bot skips plain announcements when the server has a giveaway channel.</span></div>
        <div class="foot-actions">${saveButton('giveaways')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Active giveaways</h3><span class="hint">${active.length} running</span></div>
        ${active.length ? `<div class="row-list">${active.map(giveawayRow).join('')}</div>` : '<div class="empty">No active giveaways. Run <strong>/giveaway</strong> in Discord.</div>'}
      </div>

      ${ended.length ? `<div class="card">
        <div class="card-head"><h3>Ended</h3><span class="hint">Reroll picks new winners</span></div>
        <div class="row-list">${ended.map(giveawayRow).join('')}</div>
      </div>` : ''}
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function vouchesView() {
  return `${head(
    'Vouches',
    'Let buyers show off their experience with your shop.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="vouches">Post panel</button>${saveButton('vouches')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Vouch panel</h3><span class="hint">Design and behavior</span></div>
        <div class="card-sub">Members can also use <strong>/vouch</strong>, <strong>/scamvouch</strong>, <strong>/unvouch</strong> and <strong>/check</strong>. Every vouch posts a card with the member's profile picture and a Vouch History button.</div>
        ${switchRow('Enable vouches', 'Members can leave a vouch with the button or commands.', 'vouches.enabled')}
        <div class="grid-2" style="margin-top:12px">
          <div class="field"><label>Vouch messages channel</label>${channelSelect('vouches.channelId', state.settings.vouches.channelId, { noneLabel: 'Choose a channel…' })}</div>
          <div class="field"><label>Panel channel</label>${channelSelect('vouches.panelChannelId', state.settings.vouches.panelChannelId, { noneLabel: 'Choose a channel…' })}</div>
        </div>
        ${inputField('Panel title', 'vouches.title', { placeholder: 'Vouches', maxlength: 100 })}
        ${textareaField('Description', 'vouches.description', { rows: 5, maxlength: 2000, help: 'Shown under the title on the panel.' })}
        ${inputField('Button label', 'vouches.buttonLabel', { placeholder: 'Leave a vouch', maxlength: 80 })}
        ${colorField('vouches.color')}
        ${checkRow('Ask for a star rating', 'The popup asks for 1–5 stars plus a message.', 'vouches.requireRating')}
        <div class="foot-actions">${saveButton('vouches')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function suggestionsView() {
  return `${head(
    'Suggestions',
    'Collect ideas, vote on them and approve or deny as staff.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="suggestions">Post panel</button>${saveButton('suggestions')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Suggestions</h3><span class="hint">Panel and voting</span></div>
        ${switchRow('Enable suggestions', 'Members can submit ideas with the button.', 'suggestions.enabled')}
        ${checkRow('Create a thread for each suggestion', 'Keeps discussion together.', 'suggestions.createThread')}
        <div class="grid-2" style="margin-top:8px">
          <div class="field"><label>Suggestion messages channel</label>${channelSelect('suggestions.channelId', state.settings.suggestions.channelId, { noneLabel: 'Choose a channel…' })}</div>
          <div class="field"><label>Panel channel</label>${channelSelect('suggestions.panelChannelId', state.settings.suggestions.panelChannelId, { noneLabel: 'Choose a channel…' })}</div>
        </div>
        ${inputField('Panel title', 'suggestions.panelTitle', { placeholder: 'Suggestions', maxlength: 100 })}
        ${textareaField('Panel description', 'suggestions.panelDescription', { rows: 4, maxlength: 2000 })}
        <div class="grid-2">
          ${inputField('Button label', 'suggestions.buttonLabel', { placeholder: 'Submit a suggestion', maxlength: 80 })}
          <div class="field"><label>Staff role</label>${roleSelect('suggestions.staffRoleId', state.settings.suggestions.staffRoleId, 'No staff role')}</div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Upvote emoji</label>${emojiSelect('suggestions.upEmoji', state.settings.suggestions.upEmoji)}</div>
          <div class="field"><label>Downvote emoji</label>${emojiSelect('suggestions.downEmoji', state.settings.suggestions.downEmoji)}</div>
        </div>
        ${colorField('suggestions.color')}
        <div class="foot-actions">${saveButton('suggestions')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function stickyView() {
  const stickies = state.settings.stickies || [];
  const cards = stickies
    .map((sticky, i) => `<div class="card" style="background:#14161a">
      <div class="card-head">
        <h3>Sticky ${i + 1}</h3>
        <button type="button" class="mini-btn danger" data-action="del-sticky" data-si="${i}" title="Remove sticky">✕</button>
      </div>
      <div class="field"><label>Channel</label>${channelSelect(`stickies.${i}.channelId`, sticky.channelId, { noneLabel: 'Choose a channel…' })}</div>
      <div class="field">
        <label>Text</label>
        <textarea data-path="stickies.${i}.content" rows="6" maxlength="2000" placeholder="Rules, links, anything that must stay at the bottom of the channel.">${esc(sticky.content || '')}</textarea>
      </div>
    </div>`)
    .join('');

  return `${head(
    'Sticky notes',
    'A message that reposts itself at the bottom of a channel.',
    `<button type="button" class="btn btn-ghost" data-action="post-stickies">Post now</button>${saveButton('stickies')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head">
          <h3>Channels with a sticky</h3>
          <button type="button" class="btn btn-ghost btn-small" data-action="add-sticky" ${stickies.length >= 10 ? 'disabled' : ''}>+ Add sticky</button>
        </div>
        <div class="card-sub">Whenever someone talks in the channel, Polar Bot removes the old note and posts it again. Up to 10 channels.</div>
        ${cards || '<div class="empty">No sticky notes yet. Add one and pick a channel.</div>'}
        <div class="foot-actions">${saveButton('stickies')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function honeypotView() {
  return `${head(
    'Functspot',
    'A trap channel that instantly catches rule breakers.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="functspot">Post panel</button>${saveButton('honeypot')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Functspot channel</h3><span class="hint">Delete + punish</span></div>
        <div class="card-sub">Leave the channel empty and Polar Bot creates <strong>🧇︱functspot</strong> with a warning panel showing the kick counter.</div>
        ${switchRow('Enable the Functspot', 'Any message in this channel is treated as a trap.', 'honeypot.enabled')}
        <div class="grid-2" style="margin-top:12px">
          <div class="field"><label>Functspot channel</label>${channelSelect('honeypot.channelId', state.settings.honeypot.channelId, { noneLabel: 'Auto-create 🧇︱functspot' })}</div>
          <div class="field"><label>Alert log channel</label>${channelSelect('honeypot.logChannelId', state.settings.honeypot.logChannelId, { noneLabel: 'Use server log channel' })}</div>
        </div>
        ${selectField('Action', 'honeypot.action', [
          ['timeout', 'Timeout the member'],
          ['kick', 'Kick the member'],
          ['ban', 'Ban the member'],
          ['none', 'Only delete the message']
        ])}
        ${inputField('Timeout length (minutes)', 'honeypot.timeoutMinutes', { type: 'number', placeholder: '1440', help: '1440 = 24 hours. Used only with the Timeout action.' })}
        <div class="foot-actions">${saveButton('honeypot')}</div>
      </div>
      <div class="security-note">The panel warns "DO NOT SEND MESSAGES IN THIS CHANNEL" and counts every kick. Polar Bot stays quiet in the channel so trolls do not notice the trap.</div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function donutstatsView() {
  return `${head(
    'DonutStats',
    'A read-only channel where members check DonutSMP stats.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="donutstats">Post panel</button>${saveButton('donutstats')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>DonutStats channel</h3><span class="hint">1 minute slowmode</span></div>
        <div class="card-sub">Only <strong>/donutstats player:&lt;name&gt;</strong> works in this channel. Normal messages and images are deleted automatically. Leave the channel empty and Polar Bot creates <strong>📊︱donutstats</strong> with the right permissions.</div>
        ${switchRow('Enable DonutStats', 'Members can search stats in the channel.', 'donutstats.enabled')}
        <div class="field" style="margin-top:12px"><label>DonutStats channel</label>${channelSelect('donutstats.channelId', state.settings.donutstats.channelId, { noneLabel: 'Auto-create 📊︱donutstats' })}</div>
        <div class="foot-actions">${saveButton('donutstats')}</div>
      </div>
      <div class="security-note">Powered by <strong>donutstats.ink</strong>. The card shows balance, playtime, kills and deaths.</div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function prefixView() {
  const px = state.settings.prefix?.value || '!';
  const commands = [
    { key: 'stick', usage: 'stick <text>', desc: 'Sets the sticky note in this channel. Staff only.' },
    { key: 'vouch', usage: 'vouch @user [1-5] [reason]', desc: 'Leaves a vouch. The rating and reason are optional.' },
    { key: 'scamvouch', usage: 'scamvouch @user [reason]', desc: 'Posts a scam vouch.' },
    { key: 'unvouch', usage: 'unvouch @user', desc: 'Removes your vouch for that member.' },
    { key: 'check', usage: 'check [@user]', desc: 'Shows the trust card with vouch and scam counts.' },
    { key: 'giveaway', usage: 'giveaway <title> | [prize] | [winners] | [4d] | [winner id]', desc: 'Starts a giveaway with the Enter button. Time runs from 10s to 1mo. The last part pre-chooses a winner by user ID.' },
    { key: 'stats', usage: 'stats <ign>', desc: 'Shows the DonutSMP card for that username.' },
    { key: 'points', usage: 'points [@user] · points add|remove @user 5', desc: 'Shows levels and staff points, or changes points (Manage Server).' },
    { key: 'mute', usage: 'mute @user [10m] <reason>', desc: 'Times a member out and gives the Muted role. Accepts 67s, 10m, 2h or 1d. Reason required.' },
    { key: 'jail', usage: 'jail <time> @user <reason>', desc: 'Strips roles and gives the Jail role so they only see the jail channel. Time first, like 2h.' },
    { key: 'unjail', usage: 'unjail @user', desc: 'Releases a jailed member and restores their saved roles.' },
    { key: 'strike', usage: 'strike @user <reason>', desc: 'Adds a warning strike with a required reason.' },
    { key: 'ban', usage: 'ban <user|id> [reason]', desc: 'Bans a member or user ID.' },
    { key: 'unban', usage: 'unban <id> [reason]', desc: 'Removes a ban by user ID.' },
    { key: 'role', usage: 'role add|remove @user <role name>', desc: 'Fuzzy-matches the role by name and adds or removes it.' },
    { key: 'purge', usage: 'purge <1-100>', desc: 'Deletes the newest messages in the channel.' },
    { key: 'demo', usage: 'demo @user [reason]', desc: 'Demotes a staff or builder member one rank.' },
    { key: 'promo', usage: 'promo @user [reason]', desc: 'Promotes a staff or builder member one rank.' },
    { key: 'ai', usage: 'ai <message>', desc: 'Asks the staff assistant to act on the server.' },
    { key: 'prefix', usage: 'prefix', desc: 'Replies with the current prefix.' },
    { key: 'functs', usage: 'functs', desc: 'Dashboard and support links.' },
    { key: 'help', usage: 'help', desc: 'Lists every command that is turned on.' }
  ];

  const row = (command) => {
    const on = state.settings.prefix?.commands?.[command.key] !== false;
    return `<div class="switch-row">
      <div style="min-width:0">
        <code style="font-size:12px">${esc(px + command.usage)}</code>
        <div class="small muted" style="margin-top:2px">${esc(command.desc)}</div>
      </div>
      <label class="switch"><input type="checkbox" data-path="prefix.commands.${command.key}" ${on ? 'checked' : ''}><span></span></label>
    </div>`;
  };

  return `${head(
    'Prefix commands',
    'Members can type a short command instead of using slash commands.',
    saveButton('prefix')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Prefix</h3><span class="badge badge-accent">${esc(px)}help</span></div>
        <div class="card-sub">Every message that starts with the prefix is read by the bot. Slash commands keep working at the same time.</div>
        ${switchRow('Enable prefix commands', 'Turn every command below on or off together.', 'prefix.enabled')}
        <div class="grid-2" style="margin-top:12px">
          ${inputField('Prefix', 'prefix.value', { placeholder: '!', maxlength: 3, help: '1–3 symbols only, like ! > . ? or $' })}
          <div class="field"><label>Example</label><input value="${esc(px)}help" readonly></div>
        </div>
        <div class="foot-actions">${saveButton('prefix')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Commands</h3><span class="hint">Toggle any of them</span></div>
        <div class="card-sub">These use the prefix above, so changing it updates every command at once.</div>
        ${commands.map(row).join('')}
        <div class="foot-actions">${saveButton('prefix')}</div>
      </div>

      <div class="security-note">Prefix commands need the <strong>Message Content</strong> intent, which the deploy script already switches on. Giveaways need Manage Server, stickies need Manage Channels or a staff role.</div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function prefixPreview() {
  const px = state.settings.prefix?.value || '!';
  const body = `${dcMessage(
    `<div class="dc-text"><strong>${esc(px)}stick Be nice to each other.</strong></div>`,
    { name: 'Member', app: false }
  )}
    ${dcMessage(
      `<div class="dc-text"><strong>Stickied Message:</strong><br><br>Be nice to each other.</div>`
    )}`;
  return previewCard('Prefix commands', body, `Messages that start with "${px}" become bot commands.`);
}

function moderationView() {
  const m = state.settings.moderation;
  const ladder = `3 → ${m.escalation.step1Minutes} min, 6 → ${m.escalation.step2Minutes} min, 9 → ${m.escalation.step3Minutes} min, 12 → ${m.escalation.step4Minutes} min, ${m.escalation.banAt} → permanent ban`;
  const wordArea = (label, path, list, help) => `<div class="field">
    <label>${esc(label)}</label>
    <textarea data-path="${esc(path)}" rows="6" maxlength="6000" placeholder="One word per line">${esc((Array.isArray(list) ? list : []).join('\n'))}</textarea>
    <span class="help">${esc(help)}</span>
  </div>`;

  return `${head(
    'Moderation',
    'Swear filter, slurs, anti-spam and the automatic warning ladder.',
    saveButton('moderation')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Word filter</h3><span class="hint">Deletes + warns</span></div>
        ${switchRow('Enable moderation', 'Swear filter, slur filter and anti-spam all run automatically.', 'moderation.enabled')}
        <div class="grid-2" style="margin-top:12px">
          ${checkRow('Swear words', 'Block common profanity.', 'moderation.filterSwears')}
          ${checkRow('Slurs and hate words', 'Block slurs. They use the same warning ladder.', 'moderation.filterSlurs')}
        </div>
        <div class="field" style="margin-top:10px"><label>Moderation log channel</label>${channelSelect('moderation.logChannelId', m.logChannelId, { noneLabel: 'Use server log channel' })}</div>
        ${wordArea('Swear words', 'moderation.swearWords', m.swearWords, 'One word or phrase per line. Matching ignores capitals and simple leetspeak like f4ck.')}
        ${wordArea('Slurs and hate words', 'moderation.slurs', m.slurs, 'One word per line. Keep this list accurate so normal words are not blocked.')}
        <div class="foot-actions">${saveButton('moderation')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Warning ladder</h3><span class="hint">Automatic</span></div>
        <div class="card-sub">Warnings 1 and 2 only remove the message. From warning 3 the punishments below apply. The 15th warning is a permanent ban by default.</div>
        <div class="grid-2">
          ${inputField('Warning 3 mute (minutes)', 'moderation.escalation.step1Minutes', { type: 'number' })}
          ${inputField('Warning 6 mute (minutes)', 'moderation.escalation.step2Minutes', { type: 'number' })}
          ${inputField('Warning 9 mute (minutes)', 'moderation.escalation.step3Minutes', { type: 'number' })}
          ${inputField('Warning 12 mute (minutes)', 'moderation.escalation.step4Minutes', { type: 'number' })}
        </div>
        ${inputField('Ban at this many warnings', 'moderation.escalation.banAt', { type: 'number', help: '15 = permanent ban on the 15th warning.' })}
        <div class="security-note">Current ladder: ${esc(ladder)}. All mute values are minutes (1440 = 1 day, 10080 = 1 week).</div>
        <div class="foot-actions">${saveButton('moderation')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Anti-spam</h3><span class="hint">Flood protection</span></div>
        ${switchRow('Enable anti-spam', 'Deletes floods, repeated messages and mass mentions.', 'moderation.antiSpam')}
        <div class="grid-2" style="margin-top:12px">
          ${inputField('Messages in the window', 'moderation.spamMaxMessages', { type: 'number' })}
          ${inputField('Window (seconds)', 'moderation.spamWindowSeconds', { type: 'number' })}
          ${inputField('Spam warnings before mute', 'moderation.spamWarnings', { type: 'number' })}
          ${inputField('Mute length (minutes)', 'moderation.spamMuteMinutes', { type: 'number' })}
        </div>
        <span class="help">The first spam warnings only delete the message. After the set number of spam warnings the member is muted for the fixed length, and every later burst is the same length — it never stacks.</span>
        <div class="foot-actions">${saveButton('moderation')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function moderationPreview() {
  const m = state.settings.moderation;
  const first = `You are muted for <strong>${m.escalation.step1Minutes} minutes</strong>`;
  const body = `<div class="dc-text">⚠️ @member that message contained a blocked word and was removed. Warning <strong>3</strong>. ${first}.</div>
    <div class="dc-footer">Automatic punishment · next: 6 warnings → ${m.escalation.step2Minutes} min</div>`;
  return previewCard(
    'Warning message',
    dcMessage(body),
    `Ladder: 3 → ${m.escalation.step1Minutes}m · 6 → ${m.escalation.step2Minutes}m · 9 → ${m.escalation.step3Minutes}m · 12 → ${m.escalation.step4Minutes}m · ${m.escalation.banAt} → ban`
  );
}

function auditRow(entry) {
  const icons = {
    'member-join': '📥',
    'member-leave': '📤',
    'member-kick': '👢',
    'member-update': '👤',
    'message-delete': '🧹',
    'message-update': '✏️',
    'channel-create': '📁',
    'channel-delete': '🗑️',
    'channel-update': '✏️',
    'role-create': '🎭',
    'role-delete': '🎭',
    'role-update': '🎭',
    'ban-add': '🔨',
    'ban-remove': '♻️',
    'moderation-swear': '🚫',
    'moderation-spam': '⏱️',
    command: '⌨️',
    'server-update': '🛠️'
  };
  return `<div class="audit-row">
    <span class="audit-icon">${icons[entry.kind] || '•'}</span>
    <div class="audit-main">
      <div class="audit-summary">${esc(entry.summary)}</div>
      <div class="audit-meta">${esc(entry.kind)} · ${esc(timeAgo(entry.created_at))}</div>
    </div>
  </div>`;
}

function logsView() {
  const l = state.settings.logging;
  const audit = state.data.audit || [];
  return `${head(
    'Logs',
    'Every server change is recorded here and posted to your log channel.',
    `<button type="button" class="btn btn-ghost" data-action="refresh-logs">Refresh</button>${saveButton('logging')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Logging</h3><span class="hint">Deleted messages are logged with their text</span></div>
        ${switchRow('Enable logging', 'Record server events in the log channel and here.', 'logging.enabled')}
        <div class="field" style="margin-top:12px"><label>Log channel</label>${channelSelect('logging.channelId', l.channelId, { noneLabel: 'Use server log channel' })}</div>
        <div class="grid-2">
          ${checkRow('Channels', 'Created, deleted, renamed, slowmode and category changes.', 'logging.channels')}
          ${checkRow('Members', 'Joins, leaves, kicks, nicknames, usernames, profile pictures, roles and timeouts.', 'logging.members')}
          ${checkRow('Messages', 'Deleted messages show their text and attachments; edits show the channel and author.', 'logging.messages')}
          ${checkRow('Roles', 'Created, deleted and updated roles.', 'logging.roles')}
          ${checkRow('Moderation', 'Bans, mutes, warnings and filter actions.', 'logging.moderation')}
          ${checkRow('Commands', 'Every slash command used.', 'logging.commands')}
          ${checkRow('Server', 'Server name and icon changes.', 'logging.server')}
        </div>
        <div class="foot-actions">${saveButton('logging')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Recent activity</h3><span class="hint">${audit.length} entries</span></div>
        ${audit.length ? `<div class="audit-list">${audit.map(auditRow).join('')}</div>` : '<div class="empty">No activity yet. Events appear here as they happen.</div>'}
      </div>
    </div>
  </div>`;
}

function staffView() {
  const s = state.settings.staff;
  const roleFields = [0, 1, 2]
    .map(
      (index) => `<div class="field"><label>Staff role ${index + 1}</label><select data-path="staff.roleIds.${index}">${roleOptions(s.roleIds[index] || '', 'No role')}</select></div>`
    )
    .join('');
  return `${head('Staff', 'Staff-only channels, roles and the staff ticket pipeline.', saveButton('staff'))}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Staff channels</h3><span class="hint">Only staff can see them</span></div>
        <div class="card-sub">Staff chat, announcements and media are hidden from normal members. The server generator creates them with the right permissions in one click.</div>
        <div class="grid-2">
          <div class="field"><label>Staff chat</label>${channelSelect('staff.chatChannelId', s.chatChannelId, { noneLabel: 'Not set' })}</div>
          <div class="field"><label>Staff announcements</label>${channelSelect('staff.announcementsChannelId', s.announcementsChannelId, { noneLabel: 'Not set' })}</div>
          <div class="field"><label>Staff media</label>${channelSelect('staff.mediaChannelId', s.mediaChannelId, { noneLabel: 'Not set' })}</div>
          <div class="field"><label>Staff movements log</label>${channelSelect('staff.logsChannelId', s.logsChannelId, { noneLabel: 'Not set' })}</div>
        </div>
        <div class="foot-actions">${saveButton('staff')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Staff roles</h3><span class="hint">Grants staff access</span></div>
        <div class="grid-2">${roleFields}</div>
        <span class="help">Members with these roles can see staff channels and check other members' warnings. Staff with Manage Messages are never filtered.</span>
        <div class="foot-actions">${saveButton('staff')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Staff tickets</h3><span class="hint">🟢 open · 🟠 claimed · 🔴 closed</span></div>
        <div class="field"><label>Ticket category</label><select data-path="staff.ticketCategoryId">${categoryOptions(s.ticketCategoryId, 'Use the default category')}</select></div>
        <span class="help">Ticket channels are renamed automatically: 🟢︱open-ticket-#, 🟠︱claimed-ticket-# and 🔴︱closed-ticket-#.</span>
        <div class="foot-actions">${saveButton('staff')}</div>
      </div>
    </div>
  </div>`;
}

function generatorView() {
  const channelCount = GENERATOR_PLAN.categories.reduce((sum, category) => sum + category.channels.length, 0);
  const categories = GENERATOR_PLAN.categories
    .map(
      (category) => `<div class="gen-cat">
        <strong>${esc(category.name)}</strong>
        <div class="gen-channels">${
          category.channels.length
            ? category.channels
                .map(
                  ([channel, access]) =>
                    `<span class="gen-chip gen-${access}" title="${esc(ACCESS_LABELS[access] || access)}">${esc(channel)}</span>`
                )
                .join('')
            : '<span class="gen-chip">Ticket channels created per ticket</span>'
        }</div>
      </div>`
    )
    .join('');
  const roles = GENERATOR_PLAN.roles.map((role) => `<span class="gen-role">${esc(role)}</span>`).join('');
  const gen = state.data?.generator || {};
  const templates = generatorTemplates();
  const selectedTemplate = currentTemplate();
  const templateCards = templates
    .map(
      (template) => `<button type="button" class="template-card${template.id === selectedTemplate.id ? ' active' : ''}" data-action="pick-template" data-template="${esc(template.id)}">
        <span class="template-emoji">${esc(template.emoji || '📁')}</span>
        <strong>${esc(template.name)}</strong>
        <span class="small muted">${esc(template.description || '')}</span>
      </button>`
    )
    .join('');
  const history = `<div class="gen-history">
    <button type="button" class="btn" data-action="generator-undo"${gen.canUndo ? '' : ' disabled'}>Undo last run</button>
    <button type="button" class="btn" data-action="generator-redo"${gen.canRedo ? '' : ' disabled'}>Redo</button>
    <span class="hint">${
      gen.canUndo
        ? `Snapshot from ${esc(fullDate(gen.undoAt))}. Undo removes what the last run created and puts the previous layout back.`
        : gen.destructive
          ? 'The last run deleted items, so it cannot be redone from the dashboard.'
          : 'Run the generator once to enable undo.'
    }</span>
  </div>`;

  return `${head('Server generator', 'Pick a template, then rebuild channels and roles. All templates have the same options.', '')}
  ${demoBanner()}
  <div class="card">
    <div class="card-head"><h3>1. Pick a template</h3><span class="badge badge-blue">${templates.length} templates</span></div>
    <div class="card-sub">Every template uses the same options below. More templates and channel lists are on the way.</div>
    <div class="template-grid">${templateCards}</div>
    <span class="help">Selected: <strong>${esc(selectedTemplate.emoji || '')} ${esc(selectedTemplate.name)}</strong> — ${esc(selectedTemplate.description || '')}</span>
  </div>
  <div class="card">
    <div class="card-head"><h3>2. What to rebuild</h3><span class="badge badge-blue">Safe by default</span></div>
    <div class="card-sub">Choose channels, roles or both. <strong>Keep</strong> matches existing items by name and only creates what is missing — nothing is deleted.</div>
    <div class="grid-2">
      <div class="field"><label>Rebuild</label><select id="gen-scope">
        <option value="all">Channels and roles</option>
        <option value="channels">Channels only</option>
        <option value="roles">Roles only</option>
      </select></div>
      <div class="field"><label>Keep existing</label>
        <label class="check"><input type="checkbox" id="gen-keep-channels" checked><span>Keep existing channels</span></label>
        <label class="check"><input type="checkbox" id="gen-keep-roles" checked><span>Keep existing roles</span></label>
      </div>
    </div>
    <div class="security-note" style="margin-top:12px">With both keep boxes checked nothing is deleted. Uncheck one to delete those items first — that needs the DELETE-ALL confirmation below. If you don't like the result, use <strong>Undo last run</strong> to restore the previous layout.</div>
    <div class="legend-row">
      <span class="gen-chip gen-read">read-only</span>
      <span class="gen-chip gen-chat">chat</span>
      <span class="gen-chip gen-media">chat + files</span>
      <span class="gen-chip gen-staff">staff only</span>
    </div>
    <div class="field"><label>Type <code>DELETE-ALL</code> to confirm deletions</label><input id="gen-confirm" autocomplete="off" placeholder="Only needed when deleting" maxlength="20"></div>
    <div class="foot-actions"><button type="button" class="btn btn-primary" data-action="generate-server">Run generator with ${esc(selectedTemplate.name)}</button></div>
    ${history}
  </div>
  <div class="card">
    <div class="card-head"><h3>Unprivate channels</h3><span class="badge badge-blue">One click</span></div>
    <div class="card-sub">Opens <strong>View Channel</strong> for <code>@everyone</code> on every channel and category. Read-only and chat channels keep their current permissions — only visibility changes. Staff channels, tickets, claims, jail and bot backup channels stay private.</div>
    <div class="foot-actions"><button type="button" class="btn" data-action="unprivate-channels">Unprivate channels</button></div>
  </div>
  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>Channels (${channelCount})</h3><span class="hint">${GENERATOR_PLAN.categories.length} categories</span></div>
      <div class="gen-list">${categories}</div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Roles (${GENERATOR_PLAN.roles.length})</h3><span class="hint">Presets applied</span></div>
      <div class="gen-roles">${roles}</div>
      <span class="help">Owner and the admin roles get Administrator, moderators get message management, ping roles are mentionable, and everyone who joins automatically gets the Member role.</span>
    </div>
  </div>`;
}

const LEVEL_TIERS_UI = [
  ['🌱', 1, 'Rookie'],
  ['🍯', 5, 'Beginner'],
  ['🍦', 10, 'Grinder'],
  ['⚔️', 15, 'Warrior'],
  ['🔥', 20, 'Rising Star'],
  ['💰', 25, 'Money Maker'],
  ['💎', 30, 'Elite'],
  ['⚡', 35, 'Veteran'],
  ['🌞', 40, 'Legend'],
  ['🏆', 50, 'Champion'],
  ['🪃', 100, 'Immortal'],
  ['🪽', 125, 'Divine'],
  ['🌊', 150, 'Mythic'],
  ['🌌', 200, 'Celestial'],
  ['👑', 300, 'Overlord'],
  ['☄️', 400, 'Cosmic'],
  ['🌠', 500, 'Starborn'],
  ['🔱', 750, 'Ascended'],
  ['🧇', 1000, 'Polar God']
];

function leaderRows(rows, score, emptyText) {
  if (!rows.length) return `<div class="empty">${esc(emptyText)}</div>`;
  return rows
    .slice(0, 10)
    .map(
      (row, index) => `<div class="lb-row">
        <span class="lb-rank">#${index + 1}</span>
        <span class="lb-user"><code>${esc(row.user_id || row.userId)}</code></span>
        <span class="lb-score">${score(row)}</span>
      </div>`
    )
    .join('');
}

function rolesView() {
  const saved = state.settings.memberRoleId || '';
  const role = metaRoles().find((entry) => entry.id === saved);
  const totalRoles = metaRoles().length;
  return `${head(
    'Roles',
    'Give every member a default role automatically, or hand one member every role in the server.',
    saveButton('roles', 'Save & apply')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Default member role</h3><span class="hint">On join + everyone already here</span></div>
        <div class="field">
          <label>Role to give</label>
          <select data-path="memberRoleId">${roleOptions(saved, 'No default role')}</select>
          <span class="help">New members get this role the moment they join. Saving also gives it to everyone already in the server.</span>
        </div>
        ${switchRow('Also give it to bots', 'Bots that join the server get the default role too.', 'roles.includeBots')}
        <div class="foot-actions">
          ${saveButton('roles', 'Save & apply to everyone')}
          <button type="button" class="btn btn-ghost" data-action="role-backfill">Give it to everyone now</button>
        </div>
        <span class="help">${role ? `Current default: <code>@${esc(role.name)}</code>.` : 'No default role picked yet.'} The role is also re-applied whenever someone joins.</span>
      </div>

      <div class="card">
        <div class="card-head"><h3>Give every role</h3><span class="hint">One member</span></div>
        <div class="card-sub">Paste a Discord user ID to grant every assignable role in this server at once.</div>
        <div class="field">
          <label>User ID</label>
          <input type="text" id="give-all-user" inputmode="numeric" maxlength="22" placeholder="e.g. 276060004353605632" autocomplete="off">
          <span class="help">Roles above Polar Bot's own role, bot-managed roles and @everyone are skipped. This grants a lot of access — double-check the ID.</span>
        </div>
        <div class="foot-actions">
          <button type="button" class="btn btn-primary" data-action="role-give-all">Give every role</button>
        </div>
      </div>
    </div>
    <div>
      <div class="card">
        <div class="card-head"><h3>How it works</h3><span class="hint">${totalRoles} role${totalRoles === 1 ? '' : 's'} in this server</span></div>
        <div class="card-sub">Default member role</div>
        <span class="help">1. Pick the role above and hit Save.<br>2. Everyone already in the server receives it.<br>3. Everyone who joins later receives it automatically.</span>
        <div class="card-sub" style="margin-top:14px">Bots</div>
        <span class="help">Bots are skipped by default. Turn on "Also give it to bots" if you want them included too.</span>
        <div class="card-sub" style="margin-top:14px">Give every role</div>
        <span class="help">Grants all roles the bot is allowed to assign. The action is written to the audit log with the user ID.</span>
      </div>
    </div>
  </div>`;
}

function levelsView() {
  const l = state.settings.levels;
  const rows = state.data?.levels || [];
  const tiers = LEVEL_TIERS_UI.map(
    ([emoji, level, name]) =>
      `<span class="tier-chip"><span>${emoji}</span> Level ${level} <span class="muted">· ${esc(name)}</span></span>`
  ).join('');
  return `${head(
    'Levels',
    'Messages, voice time and commands give XP. Members climb one level at a time up to level 1000 and earn a role for every level automatically.',
    saveButton('levels')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Levels channel</h3><span class="hint">All levels in one place</span></div>
        <div class="card-sub">Pick a channel where the bot posts a pinned list of every level and how much XP it takes to reach it. Everyone can read it; nobody except the bot can chat there.</div>
        <div class="field"><label>Levels channel</label>${channelSelect('levels.channelId', l.channelId, { noneLabel: 'No levels channel' })}</div>
        <span class="help">Use the button below to make a new <code>🚀︱levels</code> read-only channel automatically, or pick an existing channel and save. Changing the channel or saving updates the pinned list.</span>
        <div class="foot-actions">
          <button type="button" class="btn btn-primary" data-action="levels-channel">Create levels channel</button>
          ${saveButton('levels', 'Save levels channel')}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Earning</h3><span class="hint">XP per action</span></div>
        ${switchRow('Enable levels', 'Members earn XP and level roles automatically.', 'levels.enabled')}
        <div class="grid-2" style="margin-top:12px">
          ${inputField('XP per message (min)', 'levels.xpMessageMin', { type: 'number' })}
          ${inputField('XP per message (max)', 'levels.xpMessageMax', { type: 'number' })}
          ${inputField('XP per voice minute', 'levels.xpVoiceMinute', { type: 'number' })}
          ${inputField('XP per command', 'levels.xpCommand', { type: 'number' })}
        </div>
        ${switchRow('Announce level ups', 'Posts every rank up (Level 5 → 6 → 7) in the channel below.', 'levels.announce')}
        <div class="field" style="margin-top:12px"><label>Rank-up channel</label>${channelSelect('levels.announceChannelId', l.announceChannelId, { noneLabel: 'Find a #level channel' })}</div>
        <span class="help">Rank ups never post in the chat channel where the member is talking. If nothing is picked, the bot uses the channel named like <code>#level</code>.</span>
        <div class="foot-actions">${saveButton('levels')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Level roles</h3><span class="hint">One role per level</span></div>
        <div class="tier-grid">${tiers}</div>
        <span class="help">Every level gets its own role — <code>Level 1</code>, <code>Level 2</code>, <code>Level 3</code> and so on — colored to match the tier shown above. A role is created the first time someone reaches that level (Discord caps servers at 250 roles), and each member only keeps the role for their current level. If a <code>functs-level-backup</code> channel already exists, XP is backed up there and restored after a restart. The bot never creates backup channels by itself.</span>
      </div>
    </div>
    <div>
      <div class="card">
        <div class="card-head"><h3>Top members</h3><span class="hint">${rows.length} tracked</span></div>
        <div class="lb">${leaderRows(rows, (row) => `Lv ${row.level} · ${esc(row.tierLabel || row.tier)}`, 'No XP yet. Send a few messages.')}</div>
      </div>
    </div>
  </div>`;
}

function polarmcView() {
  const pm = state.settings.polarmc || {};
  const live = state.data?.polarmc || {};
  const label = live.label || `Players Online: ${Math.max(0, Number(live.players) || 0)}`;
  const statusText = live.online === false
    ? 'PolarMC looks offline right now — showing 0 players.'
    : `PolarMC is online — ${live.players ?? 0}${live.max ? ` / ${live.max}` : ''} players right now.`;
  return `${head(
    'PolarMC player count',
    'Show how many people are playing on PolarMC — as the bot\'s status and on a locked voice channel everyone can see.',
    saveButton('polarmc')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Live count</h3><span class="badge ${live.online === false ? 'badge-red' : 'badge-green'}">${esc(label)}</span></div>
        <div class="card-sub">${esc(statusText)} Updates every minute.</div>
        <div class="foot-actions">
          <button type="button" class="btn" data-action="polarmc-refresh">Refresh count now</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Bot status</h3><span class="hint">Watching</span></div>
        ${switchRow('Show the player count on the bot', 'The bot\'s status reads “Watching Players Online: 123”.', 'polarmc.presence')}
        <div class="card-sub" style="margin-top:12px">If no server has this turned on, the bot uses its normal status again.</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Voice channel</h3><span class="hint">Visible to everyone, locked</span></div>
        <div class="card-sub">A voice channel named like <code>Players Online: 123</code>. Everyone can see it, but nobody can join, talk or send messages.</div>
        ${switchRow('Create the locked voice channel', 'The bot creates it and keeps the name in sync with the live count.', 'polarmc.voiceChannel')}
        <span class="help">${pm.voiceChannelId ? `Current channel: <code>${esc(channelName(pm.voiceChannelId) || pm.voiceChannelId)}</code>.` : 'No channel yet — turn this on and save to create it.'} Discord only allows a channel to be renamed twice every 10 minutes, so the number in the name updates at most every 5 minutes.</span>
        <div class="foot-actions">${saveButton('polarmc', 'Save & apply')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>What members see</h3></div>
        <div class="preview-list">
          <div class="preview-line"><span class="muted">Bot status</span><strong>Watching ${esc(label)}</strong></div>
          <div class="preview-line"><span class="muted">Voice channel</span><strong>🔊 ${esc(label)} <span class="badge badge-blue">visible · locked</span></strong></div>
        </div>
        <span class="help">The count comes from <code>n-cal-6.folium.host:25568</code> using the public Minecraft server list. Nobody needs to be in the voice channel to see the number.</span>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function polarmcPreview() {
  const live = state.data?.polarmc || {};
  const label = live.label || `Players Online: ${Math.max(0, Number(live.players) || 0)}`;
  const pm = state.settings.polarmc || {};
  const status = pm.presence
    ? `<div class="dc-msg"><img class="dc-avatar" src="/assets/avatar.png" alt=""><div class="dc-content"><div class="dc-meta"><span class="dc-name">Polar Bot</span><span class="dc-app">BOT</span></div><div class="dc-text">Watching <strong>${esc(label)}</strong></div></div></div>`
    : '<div class="dc-text muted">Bot status count is off.</div>';
  const vc = pm.voiceChannel
    ? `<div class="dc-voice"><span>🔊</span><div><strong>${esc(label)}</strong><div class="small muted">Everyone can see · nobody can join</div></div></div>`
    : '<div class="small muted">Voice channel is off.</div>';
  return previewCard('PolarMC count', `${status}<div style="height:10px"></div>${vc}`, 'Count updates from n-cal-6.folium.host:25568 every minute.');
}

function pointsView() {
  const p = state.settings.points;
  const total = state.data?.points || [];
  const week = state.data?.pointsWeek || [];
  const roleSlots = (path, current, noneLabel) =>
    [0, 1, 2]
      .map(
        (index) =>
          `<div class="field"><label>Role ${index + 1}</label><select data-path="${esc(path)}.${index}">${roleOptions(current?.[index] || '', noneLabel)}</select></div>`
      )
      .join('');

  return `${head(
    'Staff points',
    'Trial staff and builders earn points. The weekly winner gets a promotion code by DM.',
    saveButton('points')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Rates</h3><span class="hint">How points are earned</span></div>
        ${switchRow('Enable staff points', 'Counts messages, giveaways, tickets and builder work.', 'points.enabled')}
        <div class="grid-2" style="margin-top:12px">
          ${inputField('Messages per point', 'points.messagesPerPoint', { type: 'number' })}
          ${inputField('Tickets per point', 'points.ticketsPerPoint', { type: 'number' })}
          ${inputField('Giveaway minutes', 'points.giveawayMinutes', { type: 'number', help: 'Minimum length of a sponsored giveaway.' })}
          ${inputField('Points per giveaway', 'points.giveawayPoints', { type: 'number', help: '0.5 by default.' })}
          ${inputField('Builder work per point', 'points.builderWorkPerPoint', { type: 'number', help: '200000000 = 200 million.' })}
        </div>
        <div class="foot-actions">${saveButton('points')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Who earns points</h3><span class="hint">Trial staff &amp; builders</span></div>
        <div class="card-sub">Members need one of these roles to earn staff points. Leave empty to only allow Manage Server.</div>
        <div class="grid-3">${roleSlots('points.accessRoleIds', p.accessRoleIds, 'No role')}</div>
        <div class="grid-3">${roleSlots('points.builderRoleIds', p.builderRoleIds, 'No builder role')}</div>
        <div class="foot-actions">${saveButton('points')}</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Weekly promotion</h3><span class="hint">Saturday 20:00 UTC by default</span></div>
        <div class="grid-2">
          <div class="field"><label>Promote Opportunity role</label>${roleSelect('points.promoteRoleId', p.promoteRoleId, 'No role')}</div>
          <div class="field"><label>Owner role (gets pinged)</label>${roleSelect('points.ownerRoleId', p.ownerRoleId, 'No role')}</div>
          <div class="field"><label>Staff promote channel</label>${channelSelect('points.promoteChannelId', p.promoteChannelId, { noneLabel: 'Staff chat' })}</div>
          <div class="field"><label>Ticket category</label><select data-path="points.promoteCategoryId">${categoryOptions(p.promoteCategoryId, 'Staff category')}</select></div>
          <div class="field"><label>Points leaderboard channel</label>${channelSelect('points.pointsChannelId', p.pointsChannelId, { noneLabel: 'Staff logs' })}</div>
          ${selectField('Promotion day', 'points.weeklyDay', [['6', 'Saturday'], ['0', 'Sunday'], ['5', 'Friday'], ['1', 'Monday']], 'The week resets at this point.')}
          ${inputField('Hour (UTC)', 'points.weeklyHour', { type: 'number', help: '0–23. 20 = 8 PM UTC.' })}
        </div>
        <div class="foot-actions">
          <button type="button" class="btn btn-primary" data-action="post-panel" data-kind="promotion">Post promotion panel</button>
          ${saveButton('points')}
        </div>
        <span class="help">Each week the bot DMs the top member a single-use code (WF-…, 128 random bits). They open a ticket with the code and their Discord ID; the owner role is pinged in the private channel.</span>
      </div>
    </div>

    <div>
      <div class="card">
        <div class="card-head"><h3>Season leaderboard</h3><span class="hint">All points</span></div>
        <div class="lb">${leaderRows(total, (row) => `${Number(row.points || 0).toFixed(2)} pts`, 'No points yet.')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>This week</h3><span class="hint">Resets weekly</span></div>
        <div class="lb">${leaderRows(week, (row) => `${Number(row.week_points || 0).toFixed(2)} pts`, 'No points this week yet.')}</div>
      </div>
    </div>
  </div>`;
}

function actionsList(actions = []) {
  if (!actions.length) return '';
  const done = actions.filter((action) => !action.result?.error).map((action) => action.tool);
  const failed = actions.filter((action) => action.result?.error).map((action) => action.tool);
  const parts = [];
  if (done.length) parts.push(`did: ${done.join(', ')}`);
  if (failed.length) parts.push(`failed: ${failed.join(', ')}`);
  return parts.length ? `\n\n_${parts.join(' · ')}_` : '';
}

function assistantView() {
  const a = state.settings.ai;
  const ready = Boolean(state.config?.aiReady);
  const providers = state.config?.aiProviders || [];
  const providerBadge = ready ? providers.join(' + ') || 'Key set' : 'Key missing';
  const panels = state.data?.reactionRoles || [];
  const panelRows = panels
    .map(
      (panel) => `<div class="list-row">
    <div class="grow">
      <div class="title">${panel.roles.length} role${panel.roles.length === 1 ? '' : 's'} · <a href="${esc(panel.url)}" target="_blank" rel="noopener">open message</a></div>
      <div class="sub">${esc(panel.roles.join(' · '))}</div>
    </div>
    <div class="tab-actions">
      <button type="button" class="btn btn-danger btn-small" data-action="reactionrole-delete" data-message="${esc(panel.messageId)}">Delete</button>
    </div>
  </div>`
    )
    .join('');
  const chat =
    state.assistant
      .map((item) => {
        const shots = (item.images || [])
          .map((src) => `<img class="chat-shot" src="${esc(src)}" alt="screenshot">`)
          .join('');
        const shotsBlock = shots ? `<div class="chat-shots">${shots}</div>` : '';
        const body = item.text ? md(item.text) : '';
        return `<div class="chat-msg ${item.role === 'user' ? 'mine' : 'bot'}"><div class="chat-bubble">${body}${shotsBlock}</div></div>`;
      })
      .join('') ||
    '<div class="chat-empty">Ask me to create a channel or role, mute, jail, kick or ban someone, purge messages, post a reaction-role panel with buttons, send an announcement or delete a channel. You can also paste a screenshot or press the mic and talk.</div>';
  const attached = state.assistantImages
    .map(
      (src, index) =>
        `<div class="ai-thumb"><img src="${esc(src)}" alt="attached screenshot"><button type="button" class="ai-thumb-x" data-action="assistant-detach" data-index="${index}" title="Remove">${ICONS.x}</button></div>`
    )
    .join('');
  return `${head(
    'Assistant',
    'A staff chatbot on Discord and here on the web. It can moderate, build channels and roles, and post interactive reaction-role panels with buttons.',
    saveButton('ai')
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Discord channels</h3><span class="badge ${ready ? 'badge-green' : 'badge-red'}">${esc(providerBadge)}</span></div>
        <div class="card-sub">In these channels every staff message goes to the assistant. Anywhere else, mention it, reply to it, or start a message with <b>Polar</b>. Staff get every action; members can chat and look things up only.</div>
        <div class="grid-3">
          ${[0, 1, 2].map((index) => `<div class="field"><label>Channel ${index + 1}</label>${channelSelect(`ai.channelIds.${index}`, a.channelIds?.[index] || '', { noneLabel: 'Not set' })}</div>`).join('')}
        </div>
        ${switchRow('Enable the Discord chatbot', 'Turns the channel listener off without removing the key.', 'ai.enabled')}
        <div class="foot-actions">${saveButton('ai')}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Reaction roles</h3><span class="hint">${panels.length} panel${panels.length === 1 ? '' : 's'}</span></div>
        <div class="card-sub">Ask the assistant to make one: “Polar post a reaction-role panel with buttons for 🎮 Gamer and 🎨 Artist”. Members click to add or remove their role.</div>
        ${panels.length ? `<div class="row-list">${panelRows}</div>` : '<div class="empty">No panels yet. Ask the assistant in Discord or in the web chat below.</div>'}
      </div>
      <div class="card">
        <div class="card-head"><h3>Web chat</h3><button type="button" class="btn btn-ghost btn-small" data-action="assistant-reset">New chat</button></div>
        <div class="card-sub">The assistant remembers this conversation. <b>New chat</b> clears it and starts fresh. Paste or attach a screenshot and it reads it, just like in Discord.</div>
        <div class="ai-chat" id="ai-chat">${chat}</div>
        <div class="ai-attach"${state.assistantImages.length ? '' : ' hidden'}>${attached}</div>
        <div class="ai-input">
          <button type="button" class="btn btn-ghost ai-icon" data-action="assistant-attach" title="Attach a screenshot">${ICONS.image}</button>
          <button type="button" class="btn btn-ghost ai-icon${state.dictating ? ' listening' : ''}" data-action="assistant-mic" title="Talk to the assistant">${ICONS.mic}</button>
          <textarea id="ai-prompt" rows="2" placeholder="Type, paste a screenshot, or press the mic and talk">${esc(state.aiDraft)}</textarea>
          <button type="button" class="btn btn-primary" data-action="assistant-send">Send</button>
        </div>
        <input type="file" id="ai-file" accept="image/png,image/jpeg,image/webp" multiple hidden>
      </div>
    </div>
    <aside>
      <div class="card">
        <div class="card-head"><h3>Setup</h3><span class="hint">Two keys = best</span></div>
        <div class="card-sub">The assistant uses OpenAI-compatible API keys. Add them where the bot runs, never in chat:</div>
        <ul class="check-list">
          <li><code>AI_API_KEY</code> — main key (Gemini): tools, screenshots</li>
          <li><code>GROQ_API_KEY</code> — backup key (free at <code>console.groq.com/keys</code>): answers instantly when the main AI is busy</li>
          <li><code>AI_MODEL</code> / <code>GROQ_MODEL</code> — optional model overrides</li>
        </ul>
        <span class="help">On Render: service → Environment → add both keys, then Manual Deploy. Locally: add them to <code>.env</code> and restart.</span>
      </div>
      <div class="security-note">The assistant can create, edit and delete channels and roles, give or remove roles, mute, jail, kick, ban and unban members, change nicknames, send messages, purge up to 100 messages, create invites, post reaction-role panels with buttons or emoji, add reactions and run polls. It refuses the server owner, Polar Bot itself and members ranked at or above the bot (or above you).</div>
    </aside>
  </div>`;
}

let dictation = null;

function stopDictation() {
  try {
    dictation?.stop();
  } catch {
    /* already stopped */
  }
}

function toggleDictation() {
  if (dictation) {
    stopDictation();
    return;
  }
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const box = $('ai-prompt');
  if (!Recognition) return toast('Voice input needs Chrome or Edge.', 'error');
  if (!box) return;
  const base = box.value.trim();
  const recognition = new Recognition();
  recognition.lang = navigator.language || 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.onresult = (event) => {
    let heard = '';
    for (const result of event.results) heard += result[0].transcript;
    box.value = `${base}${base ? ' ' : ''}${heard.trim()}`;
    state.aiDraft = box.value;
  };
  recognition.onerror = (event) => {
    const hints = {
      'not-allowed': 'Microphone is blocked. Allow the mic for this site and try again.',
      'service-not-allowed': 'Microphone is blocked. Allow the mic for this site and try again.',
      'no-speech': 'I did not hear anything.',
      network: 'Voice input needs an internet connection.'
    };
    if (event.error !== 'aborted') toast(hints[event.error] || `Mic error: ${event.error}`, 'error');
  };
  recognition.onend = () => {
    dictation = null;
    state.dictating = false;
    document.querySelector('[data-action="assistant-mic"]')?.classList.remove('listening');
    box.focus();
  };
  dictation = recognition;
  state.dictating = true;
  document.querySelector('[data-action="assistant-mic"]')?.classList.add('listening');
  recognition.start();
}

function readImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

async function addAssistantImages(files) {
  let total = state.assistantImages.reduce((sum, src) => sum + Math.floor((src.length * 3) / 4), 0);
  let added = 0;
  for (const file of [...(files || [])]) {
    if (state.assistantImages.length >= 4) {
      toast('Up to 4 screenshots at a time.', 'error');
      break;
    }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast('Use a PNG, JPG or WebP screenshot.', 'error');
      continue;
    }
    if (file.size > 7 * 1024 * 1024) {
      toast('That screenshot is over 7 MB.', 'error');
      continue;
    }
    if (total + file.size > 10 * 1024 * 1024) {
      toast('Those screenshots are over 10 MB together.', 'error');
      break;
    }
    const src = await readImageFile(file);
    if (!src) continue;
    state.assistantImages.push(src);
    total += file.size;
    added += 1;
  }
  if (added) renderContent();
}

async function sendAssistant() {
  if (dictation) stopDictation();
  const box = $('ai-prompt');
  const prompt = (box?.value ?? state.aiDraft).trim();
  const images = state.assistantImages.slice();
  if (!prompt && !images.length) return;
  state.aiDraft = '';
  state.assistantImages = [];
  state.assistant.push({ role: 'user', text: prompt, images });
  renderContent();
  try {
    const result = await api(`/api/guilds/${state.guildId}/assistant`, {
      method: 'POST',
      body: JSON.stringify({ prompt, images })
    });
    const providers = state.config?.aiProviders || [];
    const backupUsed = providers.length > 1 && result.provider && result.provider !== providers[0];
    state.assistant.push({
      role: 'bot',
      text: `${result.reply}${actionsList(result.actions)}${backupUsed ? `\n\n_${result.provider} answered while the main AI was busy._` : ''}`
    });
    window.FunctsSound?.play('success');
  } catch (error) {
    state.assistantImages = images;
    state.aiDraft = prompt;
    state.assistant.push({ role: 'bot', text: `⚠️ ${error.message}` });
    window.FunctsSound?.play('error');
  }
  renderContent();
  const chat = $('ai-chat');
  if (chat) chat.scrollTop = chat.scrollHeight;
  $('ai-prompt')?.focus();
}

async function resetAssistant() {
  try {
    await api(`/api/guilds/${state.guildId}/assistant/reset`, { method: 'POST' });
    state.assistant = [];
    state.assistantImages = [];
    state.aiDraft = '';
    toast('Started a new conversation.');
    renderContent();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function notifierView() {
  const notifier = state.settings.notifier;
  const roles = notifier.roles || [];
  const rows = roles
    .map((entry, i) => `<div class="role-editor">
      <input data-path="notifier.roles.${i}.label" value="${esc(entry.label || '')}" placeholder="Button label" maxlength="80">
      <select data-path="notifier.roles.${i}.roleId">${roleOptions(entry.roleId, 'Choose role')}</select>
      <select data-path="notifier.roles.${i}.emoji">${emojiOptions(entry.emoji)}</select>
      <button type="button" class="mini-btn danger" data-action="del-role" data-ri="${i}" title="Remove role">✕</button>
    </div>`)
    .join('');

  return `${head(
    'Notifier',
    'Let members opt into ping roles with one click.',
    `<button type="button" class="btn btn-ghost" data-action="post-panel" data-kind="notifier">Post panel</button>${saveButton('notifier')}`
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>Notification roles</h3><span class="hint">Up to 5 buttons</span></div>
        ${switchRow('Enable the notifier', 'Members can add and remove roles with buttons.', 'notifier.enabled')}
        <div class="grid-2" style="margin-top:12px">
          <div class="field"><label>Panel channel</label>${channelSelect('notifier.channelId', notifier.channelId, { noneLabel: 'Choose a channel…' })}</div>
          <div>${colorField('notifier.color')}</div>
        </div>
        ${inputField('Panel title', 'notifier.title', { placeholder: 'Notification Roles', maxlength: 100 })}
        ${textareaField('Description', 'notifier.description', { rows: 4, maxlength: 2000 })}
        <div class="type-editor-head" style="margin-top:6px">
          <strong>Buttons</strong>
          <button type="button" class="btn btn-ghost btn-small" data-action="add-role" ${roles.length >= 5 ? 'disabled' : ''}>+ Add role</button>
        </div>
        <div class="row-list">${rows || '<div class="empty">Add a role to create the first button.</div>'}</div>
        <div class="foot-actions" style="margin-top:12px">${saveButton('notifier')}</div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

function messagesView() {
  const message = state.message;
  return `${head(
    'Messages',
    'Send announcements as Polar Bot or with a custom webhook name and avatar.',
    '<span class="badge badge-blue">Webhook</span>'
  )}
  ${demoBanner()}
  <div class="cols">
    <div>
      <div class="card">
        <div class="card-head"><h3>New message</h3><span class="hint">Goes straight to Discord</span></div>
        <div class="field"><label>Channel</label><select data-message="channelId">${channelOptions(message.channelId, { noneLabel: 'Choose a channel…' })}</select></div>
        <div class="field">
          <label>Message</label>
          <textarea data-message="content" rows="4" maxlength="2000" placeholder="Hey @everyone, the new drop is live!">${esc(message.content)}</textarea>
        </div>
        <div class="switch-row">
          <div><strong style="font-size:13px">Attach an embed</strong><div class="small muted" style="margin-top:2px">A colored card under your message.</div></div>
          <label class="switch"><input type="checkbox" data-message="embedEnabled" ${message.embedEnabled ? 'checked' : ''}><span></span></label>
        </div>
        ${message.embedEnabled ? `
          <div class="field" style="margin-top:12px"><label>Embed title</label><input type="text" data-message="title" value="${esc(message.title)}" maxlength="256" placeholder="Big news"></div>
          <div class="field"><label>Embed description</label><textarea data-message="description" rows="4" maxlength="4000" placeholder="Everything you want to say.">${esc(message.description)}</textarea></div>
          ${messageColorField()}
        ` : ''}
        <div class="grid-2">
          <div class="field"><label>Webhook name</label><input type="text" data-message="username" value="${esc(message.username)}" maxlength="80" placeholder="Polar Bot"></div>
          <div class="field"><label>Webhook avatar URL</label><input type="text" data-message="avatarUrl" value="${esc(message.avatarUrl)}" maxlength="400" placeholder="https://..."></div>
        </div>
        <span class="help" style="display:block;font-size:11.5px;color:var(--muted-2);line-height:1.45">Leave the name and avatar empty to send as Polar Bot. A custom identity uses a Discord webhook and needs Manage Webhooks.</span>
        <div class="foot-actions" style="margin-top:12px">
          <button type="button" class="btn btn-primary" data-action="send-message">Send message</button>
        </div>
      </div>
    </div>
    <aside class="preview" id="preview"></aside>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* previews                                                            */
/* ------------------------------------------------------------------ */

function ticketsPreview() {
  const tickets = state.settings.tickets;
  const panel = tickets.panel;
  const types = (tickets.types || []).slice(0, 25);
  const shown = types.slice(0, 6);
  const selected = tickets.types[state.typeIndex] || tickets.types[0];

  const options = shown
    .map((type) => `<div class="dc-option">
      ${emojiMarkup(type.emoji)}
      <div>
        <div class="oname">${esc(type.name || 'Ticket type')}</div>
        ${type.description ? `<div class="odesc">${esc(type.description)}</div>` : ''}
      </div>
    </div>`)
    .join('');

  const panelBody = `${embedOpen(panel.color)}
    <div class="dc-embed-title">${emojiMarkup(panel.emoji, 'big')} ${esc(panel.title || 'Tickets')}</div>
    <div class="dc-embed-desc">${md(panel.description)}</div>
    <div class="dc-select"><span>${esc(panel.selectPlaceholder || 'Choose a ticket type')}</span><span class="arrow">▼</span></div>
    <div class="dc-options">${options}${types.length > shown.length ? `<div class="dc-option"><span class="odesc">+ ${types.length - shown.length} more…</span></div>` : ''}</div>
  </div>`;

  const modal = ticketModalPreview(selected);

  return `${previewCard('Ticket panel', dcMessage(panelBody), 'Post the panel when you are happy. The dropdown opens each type’s form.')}
  ${spacer()}
  ${previewCard(selected ? `Form — ${selected.name}` : 'Ticket form', modal, 'After submitting, the member sees: Ticket created: #<type> and lands in the new channel.')}`;
}

function ticketModalPreview(type) {
  if (!type) return '<div class="empty">Add a ticket type to preview its form.</div>';
  const questions = type.questions || [];
  const pages = Math.max(1, Math.ceil(questions.length / 5));
  const progress = Array.from({ length: Math.min(pages, 6) }, (_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('');
  const fields = questions
    .slice(0, 5)
    .map((question) => `<div class="dc-modal-label">${esc(question.label || 'Question')}${question.required ? ' <span class="req">*</span>' : ''}</div>
      <div class="dc-modal-input ${question.style === 'paragraph' ? 'area' : ''}">${esc(question.placeholder || '')}</div>`)
    .join('');

  return `<div class="dc-modal">
    <div class="dc-modal-head">
      <strong>${emojiMarkup(type.emoji, 'big')} ${esc(type.name || 'Ticket')}</strong>
      <span style="color:#949ba4">✕</span>
    </div>
    <div class="dc-progress">${progress}</div>
    ${fields || '<div class="dc-modal-input area">Tell us what you need</div>'}
    <div class="dc-modal-actions"><span class="dc-btn">Cancel</span><span class="dc-btn blurple">Create Ticket</span></div>
    <div class="dc-reply-note">${questions.length > 5 ? `Page 1 of ${pages} · 5 questions per step` : `${questions.length} question${questions.length === 1 ? '' : 's'}`}</div>
  </div>`;
}

function welcomePreview() {
  const config = state.settings.welcome;
  const guild = currentGuild();
  const server = guild?.name || 'your server';
  const count = guild?.memberCount ?? 0;
  const name = userName();
  const id = state.user?.id || '0';
  const replace = (text) => String(text || '')
    .replace(/\{user\}/g, `**${name}**`)
    .replace(/\{username\}/g, name)
    .replace(/\{mention\}/g, `@${name}`)
    .replace(/\{server\}/g, server)
    .replace(/\{count\}/g, String(count))
    .replace(/\{id\}/g, id)
    .replace(/<#(\d+)>/g, (_, channelId) => `#${channelName(channelId) || channelId}`)
    .replace(/<@&(\d+)>/g, (_, roleId) => `@${roleName(roleId) || 'role'}`)
    .replace(/<@(\d+)>/g, `@${name}`);

  if (config.card) {
    const family = (FONTS.find(([id]) => id === config.font) || FONTS[0])[2];
    const card = `<div class="dc-welcome-card" style="font-family:'${esc(family)}',sans-serif">
      <img src="/assets/avatar.png" alt="">
      <div class="wc-welcome">Welcome</div>
      <div class="wc-name">${esc(name)}</div>
      <div class="wc-count">member #${esc(count)}</div>
    </div>`;
    return previewCard(
      'Welcome card',
      dcMessage(`<div class="dc-text">@${esc(name)}</div>${card}`),
      `Generated PNG with the functs background (${(FONTS.find(([id]) => id === config.font) || FONTS[0])[1]} font).`
    );
  }

  if (!config.embed) {
    return previewCard('Welcome message', dcMessage(`<div class="dc-text">${md(replace(config.message))}</div>`), 'Plain message mode.');
  }

  const avatar = config.showAvatar
    ? '<img src="/assets/avatar.png" alt="" style="width:52px;height:52px;border-radius:50%;float:right;margin-left:10px">'
    : '';

  return previewCard(
    'Welcome message',
    dcMessage(`<div class="dc-text">@${esc(name)}</div>
      ${embedOpen(config.color)}
        ${avatar}
        <div class="dc-embed-desc">${md(replace(config.message))}</div>
        <div class="dc-footer">${esc(server)}</div>
      </div>`),
    'The member is mentioned so they get a notification.'
  );
}

function giveawayPreview() {
  const config = state.settings.giveaways;
  const list = state.data?.giveaways || [];
  const active = list.find((giveaway) => !giveaway.ended);
  const sample = {
    prize: active?.prize || '250M | 50M Each',
    winners: active?.winners || 1,
    entries: active?.entries || 474,
    duration: config.defaultDuration || '12h'
  };

  const endedBody = `${embedOpen(config.color)}
      <div class="dc-embed-title">${esc(sample.prize)}</div>
      <div class="dc-embed-desc"><strong>Giveaway ended</strong></div>
    ${fieldLine('functs_users', 'Winners', `<strong>@${esc(userName())}</strong>`)}
    ${fieldLine('functs_clock', 'Duration', `${esc(sample.duration)} 👀`)}
    ${fieldLine('functs_pin', 'Entries', `<strong>${Number(sample.entries)}</strong>`)}
    <div class="dc-footer">Ended 11 hours ago • ${Number(sample.entries)} entries<br>Hosted by ${esc(userName())}</div>
  </div>
  <div class="dc-buttons"><span class="dc-btn green">Enter</span></div>`;

  const winnersBody = `<div class="dc-text">✨ Congratulations @${esc(userName())} ! You won <strong>${esc(sample.prize)}</strong>.<br>Press 🎁 <strong>Claim Prize</strong> below to open your claim ticket — only the winner can use it.</div>
    <div class="dc-buttons"><span class="dc-btn green">${emojiMarkup('functs_gift')} Claim Prize</span></div>`;

  return `${previewCard('Giveaway ended', dcMessage(endedBody), 'Bold "Giveaway ended", the prize as the title, winners, duration and entries.')}
  ${spacer()}
  ${previewCard('Winner announcement', dcMessage(winnersBody), 'The winner gets a Claim Prize button that opens a private ticket.')}`;
}

function vouchesPreview() {
  const config = state.settings.vouches;
  const panelBody = `${embedOpen(config.color)}
      <div class="dc-embed-title">${emojiMarkup('functs_heart', 'big')} ${esc(config.title || 'Vouches')}</div>
      <div class="dc-embed-desc">${md(config.description)}</div>
      <div class="dc-buttons"><span class="dc-btn blurple">${emojiMarkup('functs_heart')} ${esc(config.buttonLabel || 'Leave a vouch')}</span></div>
    </div>`;

  const target = 'RealYoxR1P';
  const vouchBody = `<div class="dc-embed" style="border-left-color:#57f287">
      <img src="/assets/avatar.png" alt="" style="width:54px;height:54px;border-radius:50%;float:right;margin-left:10px">
      <div class="dc-embed-title">✅ Vouch Submitted</div>
      <div class="dc-embed-desc"><strong>Vouched for ${esc(target)}</strong> — they now have <strong>12</strong> vouches.<br><br>&gt; Fast delivery, super friendly. Would buy again.</div>
      <div class="dc-footer">Vouch #12 • ${esc(currentGuild()?.name || 'server')}</div>
    </div>
    <div class="dc-buttons">
      <span class="dc-btn blurple">Vote on Top.gg</span>
      <span class="dc-btn">Vouch History</span>
    </div>`;

  const trustBody = `<div class="dc-welcome-card">
      <img src="/assets/avatar.png" alt="">
      <div class="wc-welcome" style="font-size:20px;letter-spacing:2px">TRUST</div>
      <div class="wc-welcome">100%</div>
      <div class="wc-name">Trusted</div>
      <div class="wc-count">${esc(target)} • 12 vouches • 0 scam vouches</div>
      <div class="wc-bar"><span style="width:100%"></span></div>
    </div>`;

  return `${previewCard('Vouch panel', dcMessage(panelBody), 'Post this in your vouches channel.')}
  ${spacer()}
  ${previewCard('Vouch card', dcMessage(vouchBody), 'The member you vouched appears on the right with Vote and Vouch History buttons.')}
  ${spacer()}
  ${previewCard('Trust card (/check)', dcMessage(trustBody), '100% when there are no scam vouches. The bar drops with every scam vouch.')}`;
}

function suggestionsPreview() {
  const config = state.settings.suggestions;
  const panelBody = `${embedOpen(config.color)}
      <div class="dc-embed-title">${emojiMarkup('functs_sparkles', 'big')} ${esc(config.panelTitle || 'Suggestions')}</div>
      <div class="dc-embed-desc">${md(config.panelDescription)}</div>
      <div class="dc-buttons"><span class="dc-btn blurple">${emojiMarkup('functs_sparkles')} ${esc(config.buttonLabel || 'Submit a suggestion')}</span></div>
    </div>`;

  const sampleBody = `${embedOpen(config.color)}
      <div class="dc-embed-title">Suggestion #1</div>
      <div class="dc-embed-desc">Add a late-night giveaway every Friday.</div>
      ${fieldLine('functs_check', 'Status', 'Pending review')}
      ${fieldLine(config.upEmoji, 'Votes', `${emojiMarkup(config.upEmoji)} 12 • ${emojiMarkup(config.downEmoji)} 2`)}
      <div class="dc-buttons">
        <span class="dc-btn green">${emojiMarkup(config.upEmoji)} Upvote (12)</span>
        <span class="dc-btn red">${emojiMarkup(config.downEmoji)} Downvote (2)</span>
        <span class="dc-btn">Approve</span>
        <span class="dc-btn">Deny</span>
      </div>
    </div>`;

  return `${previewCard('Suggestion panel', dcMessage(panelBody), 'Members submit ideas with the button.')}
  ${spacer()}
  ${previewCard('Example suggestion', dcMessage(sampleBody), 'Votes and staff actions are buttons under the card.')}`;
}

function notifierPreview() {
  const config = state.settings.notifier;
  const roles = config.roles || [];
  const buttons = roles.length
    ? `<div class="dc-buttons">${roles.map((entry) => `<span class="dc-btn">${emojiMarkup(entry.emoji)} ${esc(entry.label || roleName(entry.roleId) || 'Notify me')}</span>`).join('')}</div>`
    : '<div class="dc-reply-note">Add at least one role to see the buttons.</div>';

  const body = `${embedOpen(config.color)}
      <div class="dc-embed-title">${emojiMarkup('functs_bell', 'big')} ${esc(config.title || 'Notification Roles')}</div>
      <div class="dc-embed-desc">${md(config.description)}</div>
    </div>
    ${buttons}`;

  return previewCard('Notifier panel', dcMessage(body), 'Clicking a button toggles that role for the member.');
}

function stickyPreview() {
  const stickies = state.settings.stickies || [];
  const sticky = stickies[0];
  if (!sticky) {
    return previewCard('Sticky note', '<div class="empty">Add a sticky note to see it here.</div>', '');
  }
  const channel = channelName(sticky.channelId) || 'channel';
  const content = String(sticky.content || '').startsWith('**Stickied Message:**')
    ? sticky.content
    : `**Stickied Message:**\n\n${sticky.content || ''}`;
  return previewCard(
    'Sticky note',
    `<div class="dc-channel-head"><span class="hash">#</span>${esc(channel)}</div>
    <div class="dc-sticky">${md(content)}</div>`,
    'Polar Bot keeps this note at the bottom of the channel with a "Stickied Message:" heading.'
  );
}

function honeypotPreview() {
  const config = state.settings.honeypot;
  const body = `<div class="dc-embed" style="border-left-color:#c4c8ce">
      <img src="/assets/emojis/functs_logo.png" alt="" style="width:58px;height:58px;float:right;margin-left:10px">
      <div class="dc-embed-title">DO NOT SEND MESSAGES IN THIS CHANNEL</div>
      <div class="dc-embed-desc">This channel is a functspot. Any message you send here is deleted and you will be softbanned from the server. Staff use this channel. Turn back now.</div>
    </div>
    <div class="dc-buttons"><span class="dc-btn" style="opacity:0.7">Kicks: 3</span></div>`;

  return previewCard('Functspot panel', dcMessage(body), `Posted in #${channelName(config.channelId) || 'functspot'} with a live kick counter.`);
}

function donutStatsPreview() {
  const config = state.settings.donutstats;
  const body = `${embedOpen('#C4C8CE')}
      <img src="/assets/avatar.png" alt="" style="width:52px;height:52px;border-radius:6px;float:right;margin-left:10px">
      <div class="dc-embed-title">iSparkzMC</div>
      <div class="dc-embed-desc"><strong>iSparkzMC</strong> on DonutSMP</div>
      ${fieldLine('functs_star', 'Balance', '<strong>$119M</strong>')}
      ${fieldLine('functs_clock', 'Playtime', '<strong>1d 2h</strong>')}
      ${fieldLine('functs_check', 'Kills', '<strong>879</strong>')}
      ${fieldLine('functs_cross', 'Deaths', '<strong>138</strong>')}
      <div class="dc-footer">Powered by donutstats.ink • donutstats.ink/player</div>
    </div>`;
  return previewCard(
    'DonutStats card',
    dcMessage(`<div class="dc-text"><strong>/donutstats player:iSparkzMC</strong></div>${body}`),
    `Only /donutstats works in #${channelName(config.channelId) || 'donutstats'} — messages and images are deleted.`
  );
}

function messagesPreview() {
  const message = state.message;
  const customIdentity = Boolean(message.username.trim() || message.avatarUrl.trim());
  const name = message.username.trim() || 'Polar Bot';
  const avatar = /^https:\/\/(cdn\.discordapp\.com|media\.discordapp\.net)\//i.test(message.avatarUrl.trim())
    ? message.avatarUrl.trim()
    : '/assets/avatar.png';

  const parts = [];
  if (message.content.trim()) parts.push(`<div class="dc-text">${md(message.content)}</div>`);
  if (message.embedEnabled && (message.title.trim() || message.description.trim())) {
    parts.push(`${embedOpen(message.color)}
      ${message.title.trim() ? `<div class="dc-embed-title">${esc(message.title)}</div>` : ''}
      ${message.description.trim() ? `<div class="dc-embed-desc">${md(message.description)}</div>` : ''}
      <div class="dc-footer">Polar Bot</div>
    </div>`);
  }
  if (!parts.length) parts.push('<div class="dc-text muted">Your message preview appears here.</div>');

  return previewCard(
    'Message preview',
    dcMessage(parts.join(''), { name, avatar, app: !customIdentity }),
    customIdentity ? 'Custom identity uses a Discord webhook (needs Manage Webhooks).' : 'Sent as Polar Bot.'
  );
}

/* ------------------------------------------------------------------ */
/* tabs                                                               */
/* ------------------------------------------------------------------ */

const TABS = {
  overview: { label: 'Overview', icon: 'home', group: 'General', view: overviewView },
  tickets: { label: 'Tickets', icon: 'ticket', section: 'tickets', view: ticketsView, preview: ticketsPreview },
  roles: { label: 'Roles', icon: 'users', section: 'roles', view: rolesView },
  welcome: { label: 'Welcome', icon: 'smile', section: 'welcome', view: welcomeView, preview: welcomePreview },
  giveaways: { label: 'Giveaways', icon: 'gift', section: 'giveaways', view: giveawaysView, preview: giveawayPreview },
  vouches: { label: 'Vouches', icon: 'heart', section: 'vouches', view: vouchesView, preview: vouchesPreview },
  suggestions: { label: 'Suggestions', icon: 'sparkles', section: 'suggestions', view: suggestionsView, preview: suggestionsPreview },
  notifier: { label: 'Notifier', icon: 'bell', section: 'notifier', view: notifierView, preview: notifierPreview },
  donutstats: { label: 'DonutStats', icon: 'check', section: 'donutstats', view: donutstatsView, preview: donutStatsPreview },
  levels: { label: 'Levels', icon: 'sparkles', section: 'levels', view: levelsView },
  polarmc: { label: 'PolarMC players', icon: 'check', section: 'polarmc', view: polarmcView, preview: polarmcPreview },
  prefix: { label: 'Prefix commands', icon: 'send', section: 'prefix', view: prefixView, preview: prefixPreview },
  sticky: { label: 'Sticky note', icon: 'pin', section: 'stickies', view: stickyView, preview: stickyPreview },
  honeypot: { label: 'Functspot', icon: 'shield', section: 'honeypot', view: honeypotView, preview: honeypotPreview },
  moderation: { label: 'Moderation', icon: 'shield', section: 'moderation', view: moderationView, preview: moderationPreview },
  logs: { label: 'Audit log', icon: 'list', view: logsView },
  staff: { label: 'Staff', icon: 'users', section: 'staff', view: staffView },
  points: { label: 'Staff points', icon: 'heart', section: 'points', view: pointsView },
  assistant: { label: 'Assistant', icon: 'wand', section: 'ai', view: assistantView },
  messages: { label: 'Messages', icon: 'send', view: messagesView, preview: messagesPreview },
  generator: { label: 'Server generator', icon: 'wand', view: generatorView },
  setup: { label: 'Setup & hosting', icon: 'settings', view: setupView }
};

const NAV_GROUPS = [
  { label: 'General', tabs: ['overview'] },
  { label: 'Engagement', tabs: ['tickets', 'roles', 'prefix', 'levels', 'polarmc', 'welcome', 'giveaways', 'vouches', 'suggestions', 'notifier', 'donutstats', 'sticky'] },
  { label: 'Moderation', tabs: ['moderation', 'logs', 'honeypot'] },
  { label: 'Staff', tabs: ['staff', 'points', 'assistant'] },
  { label: 'Messaging', tabs: ['messages'] },
  { label: 'Setup', tabs: ['generator', 'setup'] }
];

/* ------------------------------------------------------------------ */
/* shell                                                               */
/* ------------------------------------------------------------------ */

function renderSidebar() {
  const guild = currentGuild();
  const groups = NAV_GROUPS.map((group) => {
    const links = group.tabs
      .map((key) => {
        const tab = TABS[key];
        const active = state.tab === key && !state.picker;
        return `<a href="#${key}" class="${active ? 'active' : ''}" data-action="tab" data-tab="${key}">${ICONS[tab.icon]}<span>${esc(tab.label)}</span></a>`;
      })
      .join('');
    return `<div class="nav-label">${esc(group.label)}</div>${links}`;
  }).join('');

  $('sidebar').innerHTML = `
    <a class="brand" href="/"><img src="/assets/avatar.png" alt=""><span>Polar Bot</span></a>
    <button type="button" class="server-switch" data-action="pick-guild">
      <span class="avatar">${guildAvatar(guild)}</span>
      <span class="name">${esc(guild?.name || 'Choose a server')}</span>
      <span class="chev">▾</span>
    </button>
    <nav class="nav">${groups}</nav>
    <div class="sidebar-footer">
      <div class="user-chip">
        ${state.user?.avatar
          ? `<img src="${esc(state.user.avatar)}" alt="">`
          : `<span class="fallback" style="display:flex;align-items:center;justify-content:center;font-weight:800;color:#c4c8ce">${esc((state.user?.username || '?').slice(0, 1).toUpperCase())}</span>`}
        <div class="meta">
          <strong>${esc(state.user?.global_name || state.user?.username || 'Member')}</strong>
          <span>${state.data?.demo ? 'Demo mode' : 'Manage servers'}</span>
        </div>
        <button type="button" class="icon-btn" data-action="logout" title="Sign out" aria-label="Sign out">${ICONS.logout}</button>
      </div>
    </div>`;
}

function renderTopbar() {
  const guild = currentGuild();
  if (!guild || state.picker) {
    $('topbar').innerHTML = `<div class="guild"><h1>Choose a server</h1></div><div class="topbar-spacer"></div><span class="badge badge-accent">Polar Bot</span>`;
    return;
  }
  const section = TABS[state.tab]?.section;
  const connected = Boolean(guild.botPresent);
  const save = section
    ? `<button type="button" class="btn btn-primary btn-small" data-action="save" data-section="${esc(section)}">Save changes</button>`
    : '';
  const invite = connected ? '' : ghostInvite(guild.id, 'Invite bot').replace('btn-ghost', 'btn-ghost btn-small');

  $('topbar').innerHTML = `
    <div class="guild">
      <span class="avatar">${guildAvatar(guild)}</span>
      <div>
        <h1>${esc(guild.name)}</h1>
        <div class="sub">${Number(guild.memberCount || 0)} members${state.data?.demo ? ' · demo data' : ''}</div>
      </div>
    </div>
    <div class="topbar-spacer"></div>
    <span class="live-pill ${connected ? '' : 'off'}"><span class="dot" style="${connected ? '' : 'background:#f23f43;box-shadow:0 0 0 4px rgba(242,63,67,.12)'}"></span>${connected ? 'Bot online' : 'Bot not added'}</span>
    ${invite}
    ${save}`;
}

function renderContent() {
  const tab = TABS[state.tab] || TABS.overview;
  const content = $('content');
  content.innerHTML = tab.view();
  content.classList.remove('tab-in');
  void content.offsetWidth;
  content.classList.add('tab-in');
  renderPreview();
}

function renderPreview() {
  const tab = TABS[state.tab];
  const target = $('preview');
  if (!tab?.preview || !target) return;
  try {
    target.innerHTML = tab.preview();
  } catch (error) {
    target.innerHTML = `<div class="empty">Preview error: ${esc(error.message)}</div>`;
  }
}

function render() {
  if (!state.user) return renderLogin();
  renderSidebar();
  renderTopbar();

  if (!state.data || state.picker || !state.guildId || !currentGuild()) {
    renderPicker();
    return;
  }
  renderContent();
}

function renderPicker() {
  const guilds = state.guilds;
  const cards = guilds
    .map((guild) => {
      const connected = Boolean(guild.botPresent);
      return `<div class="guild-card">
        <div class="top">
          <div class="gicon">${guildAvatar(guild)}</div>
          <div style="min-width:0;flex:1">
            <h3>${esc(guild.name)}</h3>
            <div class="small muted" style="margin-top:3px">${connected ? 'Polar Bot is in this server' : 'Polar Bot has not joined yet'}</div>
          </div>
        </div>
        <div class="tab-actions">
          <span class="badge ${guild.owner ? 'badge-accent' : 'badge-blue'}">${guild.owner ? 'Owner' : 'Manage'}</span>
          <span class="badge ${connected ? 'badge-green' : 'badge-red'}">${connected ? 'Bot connected' : 'No bot'}</span>
        </div>
        <div class="actions">
          ${connected
            ? `<button type="button" class="btn btn-primary" data-action="open-guild" data-id="${esc(guild.id)}">Open dashboard</button>`
            : inviteButton(guild.id, 'Invite bot')}
          ${connected
            ? ghostInvite(guild.id, 'Invite')
            : '<button type="button" class="btn btn-ghost" data-action="refresh-guilds">I invited it</button>'}
        </div>
      </div>`;
    })
    .join('');

  const addCard = `<div class="invite-card">
    <div>Want Polar Bot in another server?</div>
    ${inviteUrl('') ? `<a class="btn btn-ghost" href="${esc(inviteUrl(''))}" target="_blank" rel="noreferrer">Add to a new server</a>` : '<span class="small">Add DISCORD_CLIENT_ID in .env first.</span>'}
  </div>`;

  $('content').innerHTML = `<div class="picker">
    <div class="picker-head">
      <h2>${guilds.length ? 'Choose a server' : 'Add Polar Bot to a server'}</h2>
      <p>${guilds.length
        ? 'You only see servers where you have Manage Server. Pick one to open its dashboard.'
        : 'You do not manage any servers yet. Invite Polar Bot to a new server to get started.'}</p>
      <div class="tab-actions" style="justify-content:center;margin-top:14px">
        <button type="button" class="btn btn-ghost btn-small" data-action="refresh-guilds">Refresh list</button>
        <a class="btn btn-ghost btn-small" href="${esc(state.config?.supportServer || SUPPORT_FALLBACK)}" target="_blank" rel="noreferrer">Support server</a>
      </div>
    </div>
    <div class="guild-grid">
      ${cards}
      ${addCard}
    </div>
    ${state.config?.demo ? `<div class="security-note" style="max-width:720px;margin:20px auto 0">Demo mode is on. Use <strong>Open dashboard</strong> to explore every setting with sample data.</div>` : ''}
  </div>`;
  renderTopbar();
}

function renderLogin(message) {
  const support = state.config?.supportServer || SUPPORT_FALLBACK;
  $('sidebar').innerHTML = `
    <a class="brand" href="/"><img src="/assets/avatar.png" alt=""><span>Polar Bot</span></a>
    <div style="padding:12px"><a class="btn btn-ghost btn-small" href="/">Back to website</a></div>`;
  $('topbar').innerHTML = '<div class="guild"><h1>Sign in</h1></div>';
  $('content').innerHTML = `<div class="picker">
    <div class="picker-head">
      <h2>Sign in to Polar Bot</h2>
      <p>${esc(message || 'Log in with Discord to choose a server and configure everything.')}</p>
    </div>
    <div class="card" style="max-width:440px;margin:0 auto;text-align:center">
      <img src="/assets/avatar.png" alt="" style="width:76px;height:76px;border-radius:50%;box-shadow:0 0 0 3px rgba(245,166,35,.3);margin-bottom:14px">
      <p class="muted small" style="margin-bottom:16px">Polar Bot only sees your username and the servers you can manage. It never asks for your password.</p>
      <a class="btn btn-primary" href="/auth/login">Sign in with Discord</a>
      <p class="small muted" style="margin-top:16px">Need help? <a class="mini-link" href="${esc(support)}" target="_blank" rel="noreferrer">Join the support server</a></p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* data                                                                */
/* ------------------------------------------------------------------ */

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (response.status === 401) {
    renderLogin('Your session expired. Sign in with Discord again.');
    throw new Error('login_required');
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    throw new Error(body?.error || `Request failed (${response.status}).`);
  }
  return body;
}

async function openGuild(id) {
  state.guildId = id;
  state.picker = false;
  localStorage.setItem('functs.guild', id);
  state.loading = true;
  $('content').innerHTML = '<div class="empty">Loading server…</div>';
  try {
    const data = await api(`/api/guilds/${id}`);
    state.data = data;
    state.settings = JSON.parse(JSON.stringify(data.settings));
    state.typeIndex = 0;
    state.message = blankMessage();
    state.assistant = [];
    state.assistantImages = [];
    state.aiDraft = '';
    stopDictation();
    try {
      const history = await api(`/api/guilds/${id}/assistant/history`);
      state.assistant = (history.messages || []).slice(-30);
    } catch {
      /* the assistant is optional */
    }
    if (!TABS[state.tab] || state.tab === 'overview') state.tab = state.tab || 'overview';
    history.replaceState(null, '', `#${state.tab}`);
    render();
  } catch (error) {
    state.guildId = '';
    state.data = null;
    state.settings = null;
    state.picker = true;
    localStorage.removeItem('functs.guild');
    render();
    toast(error.message, 'error');
  } finally {
    state.loading = false;
  }
}

async function refreshGuilds(force = false) {
  const session = await api(`/api/session${force ? '?refresh=1' : ''}`);
  state.user = session.user;
  state.guilds = session.guilds || [];
  if (state.guildId) {
    const fresh = state.guilds.find((guild) => guild.id === state.guildId);
    if (fresh && state.data) state.data.guild = { ...state.data.guild, ...fresh };
    if (!fresh) {
      state.guildId = '';
      state.data = null;
      state.settings = null;
      state.picker = true;
      localStorage.removeItem('functs.guild');
    }
  }
  render();
}

async function refreshLight() {
  const data = await api(`/api/guilds/${state.guildId}`);
  state.data = {
    ...state.data,
    guild: data.guild,
    meta: data.meta,
    stats: data.stats,
    levels: data.levels || state.data.levels,
    points: data.points || state.data.points,
    pointsWeek: data.pointsWeek || state.data.pointsWeek,
    giveaways: data.giveaways,
    recentVouches: data.recentVouches,
    reactionRoles: data.reactionRoles || state.data.reactionRoles,
    audit: data.audit || state.data.audit,
    generator: data.generator || state.data.generator,
    templates: data.templates || state.data.templates,
    polarmc: data.polarmc || state.data.polarmc
  };
}

async function saveSection(section, { silent = false } = {}) {
  const value = section === 'general'
    ? { staffRoleId: state.settings.staffRoleId, logChannelId: state.settings.logChannelId }
    : section === 'roles'
      ? { defaultRoleId: state.settings.memberRoleId, includeBots: Boolean(state.settings.roles?.includeBots) }
      : section === 'stickies'
        ? state.settings.stickies
        : state.settings[section];

  const result = await api(`/api/guilds/${state.guildId}/settings`, {
    method: 'PATCH',
    body: JSON.stringify({ section, value })
  });
  state.settings = JSON.parse(JSON.stringify(result.settings));
  state.data.settings = result.settings;
  if (!silent) {
    render();
    const bf = result.backfilled;
    if (section === 'roles' && bf?.error) {
      toast(`Saved — but the role was not applied: ${bf.error}`, 'error');
    } else if (section === 'roles' && bf?.started) {
      toast(`Saved — giving @${bf.role} to everyone in the background.`);
    } else if (section === 'roles' && bf) {
      toast(`${bf.demo ? 'Saved (demo)' : 'Saved'} — @${bf.role} given to ${bf.added} member${bf.added === 1 ? '' : 's'}.`);
    } else if (section === 'roles' && !state.settings.memberRoleId) {
      toast('Saved — default role cleared.');
    } else if (section === 'polarmc' && result.polarmc?.error) {
      toast(`Saved — but the voice channel could not update: ${result.polarmc.error}`, 'error');
    } else if (section === 'polarmc' && result.polarmc?.created) {
      toast(`Saved — locked voice channel created: ${result.polarmc.name}.`);
    } else if (section === 'polarmc' && result.polarmc?.renamed) {
      toast(`Saved — voice channel renamed to ${result.polarmc.name}.`);
    } else if (section === 'polarmc' && result.polarmc?.removed) {
      toast('Saved — voice channel removed.');
    } else if (section === 'levels' && result.synced) {
      toast('Saved — levels panel updated.');
    } else {
      toast(section === 'stickies' && result.synced ? 'Saved — sticky posted.' : 'Settings saved.');
    }
  }
  return result;
}

async function postPanel(kind) {
  const section =
    kind === 'tickets'
      ? 'tickets'
      : kind === 'vouches'
        ? 'vouches'
        : kind === 'suggestions'
          ? 'suggestions'
          : kind === 'functspot'
            ? 'honeypot'
            : kind === 'donutstats'
              ? 'donutstats'
              : kind === 'promotion'
                ? 'points'
                : 'notifier';
  await saveSection(section, { silent: true });
  const path = {
    tickets: 'tickets.panelChannelId',
    vouches: 'vouches.panelChannelId',
    suggestions: 'suggestions.panelChannelId',
    notifier: 'notifier.channelId',
    functspot: 'honeypot.channelId',
    donutstats: 'donutstats.channelId',
    promotion: 'points.promoteChannelId'
  }[kind];
  const channelId = getPath(state.settings, path);
  if (!channelId) throw new Error('Pick a panel channel first.');
  const result = await api(`/api/guilds/${state.guildId}/panels/${kind}`, {
    method: 'POST',
    body: JSON.stringify({ channelId })
  });
  toast('Panel posted to Discord.', 'success', result.url);
}

async function postStickies() {
  await saveSection('stickies', { silent: true });
  await api(`/api/guilds/${state.guildId}/stickies/post`, { method: 'POST' });
  toast('Sticky notes posted.');
}

async function testWelcome() {
  await saveSection('welcome', { silent: true });
  const result = await api(`/api/guilds/${state.guildId}/test/welcome`, { method: 'POST' });
  toast('Test welcome sent.', 'success', result.url);
}

async function repairSetup() {
  const result = await api(`/api/guilds/${state.guildId}/setup/repair`, { method: 'POST' });
  if (state.data?.meta) state.data.meta.setup = result.setup;
  render();
  const channels = result.channelsCreated?.length
    ? `, ${result.channelsCreated.length} channel${result.channelsCreated.length === 1 ? '' : 's'} created`
    : '';
  toast(`Setup repaired — role ${result.roleCreated ? 'created' : 'ok'}, ${result.emojiUploaded} emojis uploaded${channels}.`);
}

async function runRoleBackfill() {
  if (!state.settings.memberRoleId) throw new Error('Pick a default role and save it first.');
  const result = await api(`/api/guilds/${state.guildId}/roles/backfill`, { method: 'POST' });
  toast(
    `${result.demo ? 'Demo' : 'Done'} — @${result.role} given to ${result.added} member${result.added === 1 ? '' : 's'}${result.checked ? ` (${result.checked} checked)` : ''}.`
  );
}

async function giveAllRolesToUser() {
  const input = $('give-all-user');
  const userId = (input?.value || '').trim();
  if (!/^\d{16,22}$/.test(userId)) throw new Error('Enter a valid Discord user ID (17–20 digits).');
  if (!window.confirm(`Give every assignable role in this server to user ID ${userId}?`)) return;
  const result = await api(`/api/guilds/${state.guildId}/roles/give-all`, {
    method: 'POST',
    body: JSON.stringify({ userId })
  });
  if (input) input.value = '';
  toast(`${result.demo ? 'Demo' : 'Done'} — ${result.added} role${result.added === 1 ? '' : 's'} given to ${result.user || userId}.`);
}

async function createLevelsChannel() {
  const result = await api(`/api/guilds/${state.guildId}/levels/channel`, { method: 'POST', body: '{}' });
  await refreshLight();
  render();
  toast(
    result.demo
      ? 'Demo — levels channel ready with every level pinned.'
      : `${result.created ? 'Created' : 'Updated'} #${result.channelName || 'levels'} — every level is pinned.`
  );
}

async function refreshPolarMcCount() {
  const result = await api(`/api/guilds/${state.guildId}/polarmc/refresh`, { method: 'POST', body: '{}' });
  if (state.data) state.data.polarmc = { ...(state.data.polarmc || {}), ...result };
  render();
  toast(`${result.demo ? 'Demo' : 'Updated'} — ${result.label || 'Players Online: 0'}${result.max ? ` (max ${result.max})` : ''}.`);
}

async function deleteReactionPanel(messageId) {
  if (!window.confirm('Delete this reaction-role panel and its Discord message?')) return;
  await api(`/api/guilds/${state.guildId}/reactionroles/${messageId}`, { method: 'DELETE' });
  state.data.reactionRoles = (state.data.reactionRoles || []).filter((panel) => panel.messageId !== messageId);
  render();
  toast('Reaction-role panel deleted.');
}

async function endGiveaway(id) {  if (!window.confirm('End this giveaway now and pick the winners?')) return;
  const result = await api(`/api/guilds/${state.guildId}/giveaways/${id}/end`, { method: 'POST' });
  await refreshLight();
  render();
  toast(`Giveaway ended — ${result.winners.length} winner${result.winners.length === 1 ? '' : 's'} picked.`);
}

async function rerollGiveaway(id) {
  if (!window.confirm('Reroll this giveaway and pick new winners?')) return;
  const result = await api(`/api/guilds/${state.guildId}/giveaways/${id}/reroll`, { method: 'POST' });
  await refreshLight();
  render();
  toast(`Rerolled — ${result.winners.length} new winner${result.winners.length === 1 ? '' : 's'}.`);
}

async function pickGiveawayWinner(id) {
  const select = document.querySelector(`select[data-gw-pick="${id}"]`);
  const userId = select?.value || '';
  const result = userId
    ? await api(`/api/guilds/${state.guildId}/giveaways/${id}/winner`, { method: 'POST', body: JSON.stringify({ userId }) })
    : await api(`/api/guilds/${state.guildId}/giveaways/${id}/winner`, { method: 'DELETE', body: '{}' });
  await refreshLight();
  render();
  toast(
    userId
      ? `${result.name || 'That member'} will win when this giveaway ends. Everyone can still enter.`
      : 'Pick cleared — a random entrant will win when this giveaway ends.'
  );
}

async function createDashboardGiveaway() {
  const prize = document.getElementById('gw-prize')?.value.trim() || '';
  const title = document.getElementById('gw-title')?.value.trim() || '';
  const winners = Number(document.getElementById('gw-winners')?.value || 1);
  const duration = document.getElementById('gw-duration')?.value.trim() || '4d';
  const channelId = document.getElementById('gw-channel')?.value || '';
  const winnerId = document.getElementById('gw-winner')?.value.trim() || '';
  if (!prize) throw new Error('Enter a prize for the giveaway.');
  if (!channelId) throw new Error('Pick the channel for the giveaway.');
  const result = await api(`/api/guilds/${state.guildId}/giveaways`, {
    method: 'POST',
    body: JSON.stringify({ prize, title, winners, duration, channelId, winnerId })
  });
  await refreshLight();
  render();
  toast(result.forced ? 'Giveaway started with your preset winner.' : 'Giveaway started.');
}

async function sendMessage() {
  const message = state.message;
  if (!message.channelId) throw new Error('Pick a channel first.');
  const hasEmbed = message.embedEnabled && (message.title.trim() || message.description.trim());
  if (!message.content.trim() && !hasEmbed) throw new Error('Write a message or fill the embed.');

  const result = await api(`/api/guilds/${state.guildId}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      channelId: message.channelId,
      content: message.content,
      username: message.username,
      avatarUrl: message.avatarUrl,
      embed: {
        enabled: hasEmbed,
        title: message.title,
        description: message.description,
        color: message.color
      }
    })
  });
  toast(result.viaWebhook ? 'Sent with your custom identity.' : 'Message sent.', 'success', result.url);
}

/* ------------------------------------------------------------------ */
/* ticket type mutations                                               */
/* ------------------------------------------------------------------ */

function newQuestion() {
  return {
    id: `q${Math.random().toString(36).slice(2, 8)}`,
    label: '',
    placeholder: '',
    style: 'short',
    required: true,
    minLength: 0
  };
}

function addType() {
  const types = state.settings.tickets.types;
  if (types.length >= 25) {
    toast('Discord allows up to 25 ticket types.', 'error');
    return;
  }
  types.push({
    id: '',
    name: 'New ticket type',
    description: '',
    emoji: 'functs_ticket',
    categoryId: state.settings.tickets.categoryId || '',
    staffRoleId: state.settings.tickets.staffRoleId || '',
    questions: [newQuestion()]
  });
  state.typeIndex = types.length - 1;
  render();
}

function deleteType(index) {
  const types = state.settings.tickets.types;
  if (types.length <= 1) {
    toast('Keep at least one ticket type.', 'error');
    return;
  }
  if (!window.confirm(`Delete “${types[index]?.name || 'this type'}”?`)) return;
  types.splice(index, 1);
  state.typeIndex = Math.max(0, Math.min(state.typeIndex, types.length - 1));
  render();
}

function addQuestion() {
  const type = state.settings.tickets.types[state.typeIndex];
  if (!type) return;
  type.questions = type.questions || [];
  if (type.questions.length >= 30) {
    toast('A form can have at most 30 questions.', 'error');
    return;
  }
  type.questions.push(newQuestion());
  render();
}

function deleteQuestion(index) {
  const type = state.settings.tickets.types[state.typeIndex];
  if (!type || !type.questions) return;
  if (type.questions.length <= 1) {
    toast('Keep at least one question.', 'error');
    return;
  }
  type.questions.splice(index, 1);
  render();
}

function moveQuestion(index, direction) {
  const type = state.settings.tickets.types[state.typeIndex];
  if (!type?.questions) return;
  const target = index + direction;
  if (target < 0 || target >= type.questions.length) return;
  const [question] = type.questions.splice(index, 1);
  type.questions.splice(target, 0, question);
  render();
}

function addRole() {
  const notifier = state.settings.notifier;
  notifier.roles = notifier.roles || [];
  if (notifier.roles.length >= 5) {
    toast('Discord allows up to 5 buttons here.', 'error');
    return;
  }
  notifier.roles.push({ roleId: '', label: '', emoji: 'functs_bell' });
  render();
}

function addSticky() {
  const stickies = state.settings.stickies;
  if (stickies.length >= 10) {
    toast('Up to 10 sticky channels.', 'error');
    return;
  }
  stickies.push({ channelId: '', content: '' });
  render();
}

/* ------------------------------------------------------------------ */
/* events                                                              */
/* ------------------------------------------------------------------ */

function syncTwins(attribute, key, el) {
  if (el.type !== 'color' && !/^#[0-9a-fA-F]{6}$/.test(el.value)) return;
  document.querySelectorAll(`[${attribute}]`).forEach((twin) => {
    if (twin === el) return;
    const twinKey = attribute === 'data-path' ? twin.dataset.path : twin.dataset.message;
    if (twinKey !== key) return;
    if (twin.type === 'color' || el.type === 'color') twin.value = el.value;
  });
}

function onFieldInput(event) {
  const el = event.target;
  if (!(el instanceof HTMLElement)) return;
  if (el.id === 'ai-prompt') {
    state.aiDraft = el.value;
    return;
  }
  if (el.dataset?.path) {
    setPath(state.settings, el.dataset.path, readValue(el));
    syncTwins('data-path', el.dataset.path, el);
    renderPreview();
  } else if (el.dataset?.message) {
    state.message[el.dataset.message] = readValue(el);
    syncTwins('data-message', el.dataset.message, el);
    renderPreview();
  }
}

document.addEventListener('input', onFieldInput);
document.addEventListener('change', onFieldInput);

document.addEventListener('change', (event) => {
  if (event.target?.id !== 'ai-file') return;
  const files = [...(event.target.files || [])];
  event.target.value = '';
  addAssistantImages(files);
});

document.addEventListener('paste', (event) => {
  if (event.target?.id !== 'ai-prompt') return;
  const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith('image/'));
  if (!files.length) return;
  event.preventDefault();
  addAssistantImages(files);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey) return;
  if (event.target?.id === 'ai-prompt') {
    event.preventDefault();
    sendAssistant();
  }
});

document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (target.tagName === 'A') event.preventDefault();

  const button = target.tagName === 'BUTTON' ? target : null;
  if (button) button.disabled = true;

  try {
    switch (action) {
      case 'tab':
        go(target.dataset.tab);
        break;
      case 'pick-guild':
        state.picker = true;
        render();
        break;
      case 'open-guild':
        await openGuild(target.dataset.id);
        break;
      case 'refresh-guilds':
        await refreshGuilds(true);
        toast('Server list refreshed.');
        break;
      case 'save':
        await saveSection(target.dataset.section);
        break;
      case 'post-panel':
        await postPanel(target.dataset.kind);
        break;
      case 'post-stickies':
        await postStickies();
        break;
      case 'test-welcome':
        await testWelcome();
        break;
      case 'repair':
        await repairSetup();
        break;
      case 'role-backfill':
        await runRoleBackfill();
        break;
      case 'role-give-all':
        await giveAllRolesToUser();
        break;
      case 'pick-template':
        state.genTemplate = target.dataset.template || 'community';
        render();
        break;
      case 'levels-channel':
        await createLevelsChannel();
        break;
      case 'polarmc-refresh':
        await refreshPolarMcCount();
        break;
      case 'refresh-data':
        await refreshLight();
        render();
        toast('Refreshed.');
        break;
      case 'refresh-logs': {
        const data = await api(`/api/guilds/${state.guildId}/audit?limit=100`);
        state.data.audit = data.audit || [];
        render();
        toast('Audit log refreshed.');
        break;
      }
      case 'generate-server': {
        const scope = $('gen-scope')?.value || 'all';
        const keepChannels = Boolean($('gen-keep-channels')?.checked);
        const keepRoles = Boolean($('gen-keep-roles')?.checked);
        const destructive = (scope !== 'roles' && !keepChannels) || (scope !== 'channels' && !keepRoles);
        const confirm = ($('gen-confirm')?.value || '').trim();
        if (destructive) {
          if (confirm !== 'DELETE-ALL') throw new Error('Type DELETE-ALL in the confirmation box first.');
          if (!window.confirm('Delete the selected channels and/or roles and rebuild from the plan? You can restore the previous layout afterwards with Undo last run.')) break;
        }
        const result = await api(`/api/guilds/${state.guildId}/generate`, {
          method: 'POST',
          body: JSON.stringify({ confirm, scope, keepChannels, keepRoles, template: currentTemplate().id })
        });
        await openGuild(state.guildId);
        const seconds = result.elapsedMs ? ` in ${(result.elapsedMs / 1000).toFixed(1)}s` : '';
        const parts = [];
        if (result.deletedChannels) parts.push(`deleted ${result.deletedChannels} channels`);
        if (result.deletedRoles) parts.push(`deleted ${result.deletedRoles} roles`);
        if (result.keptChannels) parts.push(`kept ${result.keptChannels} channels`);
        if (result.keptRoles) parts.push(`kept ${result.keptRoles} roles`);
        if (result.createdChannels) parts.push(`created ${result.createdChannels} channels`);
        if (result.createdRoles) parts.push(`created ${result.createdRoles} roles`);
        toast(
          `Generator finished${seconds} — ${parts.join(', ')}${result.errorCount ? ` · ${result.errorCount} skipped` : ''}.`
        );
        break;
      }
      case 'unprivate-channels': {
        if (
          !window.confirm(
            'Make every channel visible to @everyone except staff channels?\n\nOnly View Channel is opened — read-only and chat permissions stay the same. Staff channels, tickets, claims, jail and bot backup channels stay private.'
          )
        ) {
          break;
        }
        const result = await api(`/api/guilds/${state.guildId}/channels/unprivate`, {
          method: 'POST',
          body: JSON.stringify({})
        });
        const opened = result.changed || 0;
        const kept = result.keptPrivate || 0;
        const failed = result.failed ? ` · ${result.failed} failed` : '';
        toast(
          result.demo
            ? `Demo — ${opened} channels unprivated, ${kept} staff/private channels kept hidden.`
            : `Unprivated ${opened} channel${opened === 1 ? '' : 's'}${failed}${kept ? ` · ${kept} staff/private kept hidden` : ''}.`
        );
        break;
      }
      case 'generator-undo': {
        if (
          !window.confirm(
            'Undo the last generator run?\n\nThis removes the channels and roles that run created, rebuilds your previous channels and roles, and restores the settings from before the run.\n\nMessages in generated channels and role assignments cannot be recovered. Continue?'
          )
        ) {
          break;
        }
        const result = await api(`/api/guilds/${state.guildId}/generator/undo`, {
          method: 'POST',
          body: JSON.stringify({})
        });
        await openGuild(state.guildId);
        toast(
          `Undone — removed ${result.removedChannels} channels and ${result.removedRoles} roles, restored ${result.createdChannels} channels and ${result.createdRoles} roles${result.errorCount ? ` · ${result.errorCount} skipped` : ''}.`
        );
        break;
      }
      case 'generator-redo': {
        const result = await api(`/api/guilds/${state.guildId}/generator/redo`, {
          method: 'POST',
          body: JSON.stringify({})
        });
        await openGuild(state.guildId);
        toast(
          `Generator re-ran — created ${result.createdChannels} channels and ${result.createdRoles} roles${result.errorCount ? ` · ${result.errorCount} skipped` : ''}.`
        );
        break;
      }
      case 'create-gw':
        await createDashboardGiveaway();
        break;
      case 'end-gw':
        await endGiveaway(target.dataset.id);
        break;
      case 'reactionrole-delete':
        await deleteReactionPanel(target.dataset.message);
        break;
      case 'reroll-gw':
        await rerollGiveaway(target.dataset.id);
        break;
      case 'pick-gw':
        await pickGiveawayWinner(target.dataset.id);
        break;
      case 'send-message':
        await sendMessage();
        break;
      case 'assistant-send':
        await sendAssistant();
        break;
      case 'assistant-mic':
        toggleDictation();
        break;
      case 'assistant-attach':
        $('ai-file')?.click();
        break;
      case 'assistant-detach':
        state.assistantImages.splice(Number(target.dataset.index) || 0, 1);
        renderContent();
        break;
      case 'assistant-reset':
        await resetAssistant();
        break;
      case 'add-type':
        addType();
        break;
      case 'select-type':
        state.typeIndex = Number(target.dataset.index) || 0;
        render();
        break;
      case 'del-type':
        deleteType(Number(target.dataset.index) || 0);
        break;
      case 'add-question':
        addQuestion();
        break;
      case 'del-question':
        deleteQuestion(Number(target.dataset.qi));
        break;
      case 'move-question':
        moveQuestion(Number(target.dataset.qi), Number(target.dataset.dir));
        break;
      case 'add-role':
        addRole();
        break;
      case 'del-role':
        state.settings.notifier.roles.splice(Number(target.dataset.ri), 1);
        render();
        break;
      case 'add-sticky':
        addSticky();
        break;
      case 'del-sticky':
        state.settings.stickies.splice(Number(target.dataset.si), 1);
        render();
        break;
      case 'logout': {
        await fetch('/auth/logout', { method: 'POST' });
        window.location.href = '/';
        break;
      }
      default:
        break;
    }
  } catch (error) {
    toast(error.message || 'Something went wrong.', 'error');
  } finally {
    if (button) button.disabled = false;
  }
});

function go(tab) {
  if (!TABS[tab]) return;
  state.tab = tab;
  state.picker = false;
  history.replaceState(null, '', `#${tab}`);
  if (state.data) {
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    render();
  }
}

window.addEventListener('hashchange', () => {
  const tab = window.location.hash.slice(1);
  if (TABS[tab] && state.data) {
    state.tab = tab;
    state.picker = false;
    render();
  }
});

/* ------------------------------------------------------------------ */
/* toasts                                                              */
/* ------------------------------------------------------------------ */

function toast(message, type = 'success', url = '') {
  const wrap = $('toasts');
  if (!wrap) return;
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : type === 'info' ? 'info' : ''}`;
  item.textContent = message;
  if (url) {
    const link = document.createElement('a');
    link.className = 'mini-link';
    link.href = url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = ' Open in Discord';
    link.style.marginLeft = '4px';
    item.appendChild(link);
  }
  wrap.appendChild(item);
  window.FunctsSound?.play(type === 'error' ? 'error' : 'success');
  window.setTimeout(() => item.remove(), 7000);
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */

async function boot() {
  const hash = window.location.hash.slice(1);
  if (TABS[hash]) state.tab = hash;

  try {
    const [config, session] = await Promise.all([
      fetch('/api/config').then((response) => response.json()),
      fetch('/api/session').then((response) => response.json())
    ]);
    state.config = config;

    if (!session.user) {
      renderLogin();
      return;
    }

    state.user = session.user;
    state.guilds = session.guilds || [];

    const stored = localStorage.getItem('functs.guild');
    const storedGuild = stored && state.guilds.find((guild) => guild.id === stored);
    const target = storedGuild?.id || (config.demo && state.guilds[0] ? state.guilds[0].id : '');

    if (target) {
      await openGuild(target);
    } else {
      state.picker = true;
      render();
    }
  } catch (error) {
    renderLogin('Could not reach the Polar Bot server. Check that it is running and refresh.');
  }
}

boot();

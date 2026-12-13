import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder
} from 'discord.js';
import {
  addReactionRoleOption,
  deleteReactionRoleOption,
  listReactionRoleOptionsByMessage,
  listReactionRolePanels,
  setReactionRoleMessage
} from '../core/db.js';

export const prefixes = ['rr:'];

const MAX_BUTTONS = 20;
const MAX_SELECT = 25;
const MAX_REACTIONS = 20;

function normEmoji(text) {
  return String(text || '').replace(/\uFE0F/g, '');
}

export function emojiKey(emoji) {
  if (!emoji) return '';
  if (emoji.id) return `${emoji.name}:${emoji.id}`;
  return normEmoji(emoji.name);
}

export function resolveEmoji(guild, value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const custom = raw.match(/^<a?:(\w+):(\d+)>$/) || raw.match(/^(\w+):(\d+)$/);
  if (custom) {
    const found = guild.emojis?.cache?.get(custom[2]);
    return { key: `${custom[1]}:${custom[2]}`, emoji: found || custom[2] };
  }
  if (/^[\w-]+$/.test(raw)) {
    const named = guild.emojis?.cache?.find((emoji) => emoji.name.toLowerCase() === raw.toLowerCase());
    if (!named) return null;
    return { key: `${named.name}:${named.id}`, emoji: named };
  }
  return { key: normEmoji(raw), emoji: raw };
}

function resolveRole(guild, query) {
  const raw = String(query || '')
    .replace(/[<@&>]/g, '')
    .trim()
    .toLowerCase();
  if (!raw) return null;
  return (
    guild.roles.cache.get(raw) ||
    guild.roles.cache.find((role) => role.name.toLowerCase() === raw) ||
    guild.roles.cache.find((role) => role.name.toLowerCase().includes(raw)) ||
    null
  );
}

function roleProblem(guild, role) {
  const me = guild.members.me;
  if (!me?.permissions?.has(PermissionFlagsBits.ManageRoles)) return 'bot_missing_manage_roles';
  if (!role) return 'role_not_found';
  if (role.id === guild.id) return 'cannot_assign_everyone';
  if (role.managed) return 'cannot_assign_a_managed_role';
  if (role.position >= me.roles.highest.position) return 'role_above_bot';
  return '';
}

export function problemText(code) {
  switch (code) {
    case 'bot_missing_manage_roles':
      return 'Polar Bot needs the Manage Roles permission.';
    case 'role_not_found':
      return 'That role was deleted.';
    case 'cannot_assign_everyone':
      return 'That role cannot be handed out.';
    case 'cannot_assign_a_managed_role':
      return 'That role belongs to a bot or integration and cannot be handed out.';
    case 'role_above_bot':
      return 'That role is above my highest role, so I cannot hand it out. Move my role higher.';
    default:
      return 'That role could not be updated.';
  }
}

async function setRoleState(guild, member, roleId, siblingRoleIds, unique, want) {
  const role = guild.roles.cache.get(roleId) || (await guild.roles.fetch(roleId).catch(() => null));
  const problem = roleProblem(guild, role);
  if (problem) return { error: problem };
  const has = member.roles.cache.has(role.id);
  if (want === has) return { role, changed: false };
  if (want) {
    await member.roles.add(role, 'Polar Bot reaction roles');
    if (unique) {
      for (const siblingId of siblingRoleIds) {
        if (siblingId === role.id || !member.roles.cache.has(siblingId)) continue;
        const sibling = guild.roles.cache.get(siblingId);
        if (sibling) await member.roles.remove(sibling, 'Polar Bot reaction roles (one at a time)').catch(() => null);
      }
    }
  } else {
    await member.roles.remove(role, 'Polar Bot reaction roles');
  }
  return { role, changed: true };
}

export function panelRoleIds(message) {
  const ids = new Set();
  for (const row of message?.components || []) {
    for (const component of row.components || []) {
      if (String(component.customId || '').startsWith('rr:t:')) ids.add(component.customId.split(':').at(-1));
      for (const option of component.options || []) ids.add(String(option.value));
    }
  }
  return [...ids];
}

export async function createRolePanel(guild, { channel, title, description = '', mode = 'buttons', unique = false, options = [] }) {
  if (!channel?.isTextBased?.()) return { error: 'channel_not_found' };
  const kind = ['buttons', 'select', 'emoji'].includes(mode) ? mode : 'buttons';
  const list = Array.isArray(options) ? options.filter((item) => item && item.role) : [];
  if (!list.length) return { error: 'no_roles' };
  if (kind === 'buttons' && list.length > MAX_BUTTONS) return { error: `too_many_roles:${MAX_BUTTONS}` };
  if (kind === 'select' && list.length > MAX_SELECT) return { error: `too_many_roles:${MAX_SELECT}` };
  if (kind === 'emoji' && list.length > MAX_REACTIONS) return { error: `too_many_roles:${MAX_REACTIONS}` };

  const prepared = [];
  const seen = new Set();
  for (const entry of list) {
    const role = resolveRole(guild, entry.role);
    const problem = roleProblem(guild, role);
    if (problem) return { error: problem, role: String(entry.role) };
    if (seen.has(role.id)) continue;
    seen.add(role.id);
    let emoji = null;
    if (entry.emoji) {
      emoji = resolveEmoji(guild, entry.emoji);
      if (!emoji) return { error: 'emoji_not_found', emoji: String(entry.emoji) };
    }
    if (kind === 'emoji' && !emoji) return { error: 'emoji_required_for_reactions', role: role.name };
    prepared.push({
      role,
      label: String(entry.label || role.name).slice(0, 80),
      emoji
    });
  }
  if (!prepared.length) return { error: 'no_roles' };

  const inserted = prepared.map((entry) =>
    addReactionRoleOption({
      guildId: guild.id,
      channelId: channel.id,
      roleId: entry.role.id,
      label: entry.label,
      emoji: entry.emoji?.key || '',
      unique: Boolean(unique),
      mode: kind
    })
  );

  const embed = new EmbedBuilder()
    .setColor(0xc4c8ce)
    .setTitle(String(title || 'Choose your roles').slice(0, 250))
    .setFooter({
      text:
        kind === 'emoji'
          ? 'React to add or remove a role.'
          : kind === 'select'
            ? 'Pick your roles from the menu.'
            : 'Click a button to add or remove a role.'
    });

  const rows = [];
  if (kind === 'buttons') {
    for (let index = 0; index < prepared.length; index += 5) {
      const row = new ActionRowBuilder();
      for (let slot = index; slot < Math.min(index + 5, prepared.length); slot += 1) {
        const entry = prepared[slot];
        const button = new ButtonBuilder()
          .setCustomId(`rr:t:${unique ? 'u:' : ''}${entry.role.id}`)
          .setLabel(entry.label)
          .setStyle(ButtonStyle.Primary);
        if (entry.emoji) button.setEmoji(entry.emoji.emoji);
        row.addComponents(button);
      }
      rows.push(row);
    }
  } else if (kind === 'select') {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`rr:s${unique ? ':u' : ''}`)
      .setPlaceholder('Choose your roles')
      .setMinValues(0)
      .setMaxValues(unique ? 1 : Math.min(prepared.length, MAX_SELECT));
    prepared.forEach((entry) => {
      const choice = { label: entry.label, value: entry.role.id };
      if (entry.emoji?.emoji) choice.emoji = entry.emoji.emoji;
      menu.addOptions(choice);
    });
    rows.push(new ActionRowBuilder().addComponents(menu));
  }

  let message;
  try {
    message = await channel.send({
      embeds: [embed],
      components: rows,
      allowedMentions: { parse: [] }
    });
  } catch (error) {
    for (const id of inserted) deleteReactionRoleOption(id);
    return { error: error.message };
  }

  for (const id of inserted) setReactionRoleMessage(id, message.id);

  if (kind === 'emoji') {
    for (const entry of prepared) {
      await message.react(entry.emoji?.emoji).catch(() => null);
    }
  }

  return {
    message,
    mode: kind,
    options: listReactionRolePanels(guild.id).find((panel) => panel.messageId === message.id)?.options || []
  };
}

export async function handleButton(interaction) {
  if (!interaction.guild || !interaction.customId.startsWith('rr:t:')) return;
  const parts = interaction.customId.split(':');
  const unique = parts[2] === 'u';
  const roleId = parts.at(-1);
  if (!interaction.guild.roles.cache.get(roleId)) {
    return interaction.reply({ content: 'That role was deleted.', flags: MessageFlags.Ephemeral });
  }
  const siblingIds = panelRoleIds(interaction.message);
  const has = interaction.member.roles.cache.has(roleId);
  const result = await setRoleState(interaction.guild, interaction.member, roleId, siblingIds, unique, !has);
  if (result.error) {
    return interaction.reply({ content: problemText(result.error), flags: MessageFlags.Ephemeral });
  }
  const content = has
    ? `Removed the **${result.role.name}** role.`
    : `Added the **${result.role.name}** role.`;
  return interaction.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
}

export async function handleSelect(interaction) {
  if (!interaction.guild || !interaction.customId.startsWith('rr:s')) return;
  const unique = interaction.customId === 'rr:s:u';
  const selected = new Set(interaction.values);
  const roleIds = panelRoleIds(interaction.message);
  if (!roleIds.length) roleIds.push(...selected);
  const added = [];
  const removed = [];
  let problem = '';
  for (const roleId of roleIds) {
    const result = await setRoleState(interaction.guild, interaction.member, roleId, roleIds, unique, selected.has(roleId));
    if (result.error) {
      problem = result.error;
      continue;
    }
    if (result.changed) (selected.has(roleId) ? added : removed).push(result.role.name);
  }
  if (problem && !added.length && !removed.length) {
    return interaction.reply({ content: problemText(problem), flags: MessageFlags.Ephemeral });
  }
  const lines = [
    ...added.map((name) => `Added **${name}**.`),
    ...removed.map((name) => `Removed **${name}**.`)
  ];
  return interaction.reply({
    content: lines.length ? lines.join('\n') : 'No changes.',
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] }
  });
}

export async function handleReaction(reaction, user, added) {
  if (user?.bot) return;
  if (reaction.partial) await reaction.fetch().catch(() => null);
  let message = reaction.message;
  if (message?.partial) message = await message.fetch().catch(() => null);
  const guild = message?.guild;
  if (!guild) return;
  const rows = listReactionRoleOptionsByMessage(guild.id, message.id).filter((row) => row.mode === 'emoji');
  if (!rows.length) return;
  const key = emojiKey(reaction.emoji);
  const option = rows.find((row) => normEmoji(row.emoji) === key);
  if (!option) return;
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) return;
  await setRoleState(
    guild,
    member,
    option.role_id,
    rows.map((row) => row.role_id),
    Boolean(option.unique_group),
    added
  ).catch(() => null);
}

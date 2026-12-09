import path from 'node:path';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder
} from 'discord.js';
import { emojiComponent, renderEmoji } from './assets.js';
import { env } from './env.js';
import { hexToInt } from './settings.js';
import { renderTemplate, truncate } from './templates.js';

const row = (...components) => new ActionRowBuilder().addComponents(...components);

export function ticketPanelPayload(guild, settings) {
  const panel = settings.tickets.panel;
  const types = settings.tickets.types.slice(0, 25);
  const embed = new EmbedBuilder()
    .setColor(hexToInt(panel.color))
    .setTitle(truncate(`${renderEmoji(guild, panel.emoji)} ${panel.title}`.trim(), 256))
    .setDescription(truncate(panel.description, 4000) || 'Select a ticket type below.');

  const select = new StringSelectMenuBuilder()
    .setCustomId('ticket:select')
    .setPlaceholder(panel.selectPlaceholder || 'Choose a ticket type')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      types.map((type) => {
        const option = {
          label: truncate(type.name, 100),
          value: type.id
        };
        if (type.description) option.description = truncate(type.description, 100);
        const emoji = emojiComponent(guild, type.emoji);
        if (emoji) option.emoji = emoji;
        return option;
      })
    );

  return { embeds: [embed], components: [row(select)] };
}

export function ticketIntroPayload(guild, settings, type, member, answers) {
  const color = hexToInt(settings.tickets.panel.color);
  const fields = type.questions
    .map((question) => ({
      name: truncate(question.label, 256),
      value: truncate(answers[question.id] || '—', 1024),
      inline: false
    }))
    .slice(0, 50);

  const embeds = [];
  for (let i = 0; i < Math.max(1, Math.ceil(fields.length / 25)); i += 1) {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setFooter({ text: `Opened by ${member.user.tag}`.slice(0, 2048) })
      .setTimestamp();
    if (i === 0) {
      embed.setTitle(truncate(`${renderEmoji(guild, type.emoji)} ${type.name}`.trim(), 256));
      if (type.description) embed.setDescription(truncate(type.description, 4000));
    }
    const slice = fields.slice(i * 25, i * 25 + 25);
    if (slice.length) embed.addFields(slice);
    embeds.push(embed);
  }

  const claimButton = new ButtonBuilder()
    .setCustomId('ticket:claim')
    .setLabel('Claim')
    .setStyle(ButtonStyle.Primary)
    .setEmoji(emojiComponent(guild, 'functs_check') || '✅');
  const closeButton = new ButtonBuilder()
    .setCustomId('ticket:close')
    .setLabel('Close')
    .setStyle(ButtonStyle.Danger)
    .setEmoji(emojiComponent(guild, 'functs_cross') || '✖️');

  return {
    content: `<@${member.id}>${type.staffRoleId || settings.tickets.staffRoleId ? ` <@&${type.staffRoleId || settings.tickets.staffRoleId}>` : ''}`,
    embeds,
    components: [row(claimButton, closeButton)],
    allowedMentions: { users: [member.id], roles: [type.staffRoleId || settings.tickets.staffRoleId].filter(Boolean) }
  };
}

export function vouchPanelPayload(guild, settings) {
  const config = settings.vouches;
  const embed = new EmbedBuilder()
    .setColor(hexToInt(config.color))
    .setTitle(truncate(`${renderEmoji(guild, 'functs_heart')} ${config.title}`.trim(), 256))
    .setDescription(truncate(config.description, 4000) || 'Share your experience with us.');

  const button = new ButtonBuilder()
    .setCustomId('vouch:open')
    .setLabel(truncate(config.buttonLabel, 80))
    .setStyle(ButtonStyle.Primary)
    .setEmoji(emojiComponent(guild, 'functs_heart') || '💖');

  return { embeds: [embed], components: [row(button)] };
}

export function vouchMessagePayload(guild, settings, vouch, targetUser, counts = {}) {
  const scam = vouch.kind === 'scam';
  const name = targetUser?.username || targetUser?.displayName || 'this member';
  const total = scam ? Number(counts.scams || 0) : Number(counts.vouches || 0);
  const stars = vouch.rating > 0 && !scam ? `\n${'⭐'.repeat(Math.min(5, vouch.rating))}` : '';
  const embed = new EmbedBuilder()
    .setColor(scam ? 0xed4245 : 0x57f287)
    .setTitle(scam ? '⚠️ Scam Vouch Submitted' : '✅ Vouch Submitted')
    .setDescription(
      truncate(
        `${scam ? '⚠️ **Scammed' : '✅ **Vouched for'} ${name}** — they now have **${total}** ${scam ? 'scam vouch' : 'vouch'}${total === 1 ? '' : 'es'}.${stars}\n\n> ${vouch.message}`,
        4000
      )
    )
    .setFooter({ text: `Vouch #${vouch.id} • ${guild.name}`.slice(0, 2048) })
    .setTimestamp(Number(vouch.created_at) || Date.now());
  if (targetUser?.id) {
    embed.setThumbnail(targetUser.displayAvatarURL({ size: 128 }));
  }

  const buttons = [];
  if (env.clientId) {
    buttons.push(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel('Vote on Top.gg')
        .setEmoji('⬆️')
        .setURL(`https://top.gg/bot/${env.clientId}/vote`)
    );
  }
  if (targetUser?.id) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`vouch:hist:${targetUser.id}`)
        .setLabel('Vouch History')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('📋')
    );
  }

  return { embeds: [embed], components: buttons.length ? [row(...buttons)] : [] };
}

export function suggestionPanelPayload(guild, settings) {
  const config = settings.suggestions;
  const embed = new EmbedBuilder()
    .setColor(hexToInt(config.color))
    .setTitle(truncate(`${renderEmoji(guild, 'functs_sparkles')} ${config.panelTitle}`.trim(), 256))
    .setDescription(truncate(config.panelDescription, 4000) || 'Share your ideas with us.');

  const button = new ButtonBuilder()
    .setCustomId('suggest:open')
    .setLabel(truncate(config.buttonLabel, 80))
    .setStyle(ButtonStyle.Primary)
    .setEmoji(emojiComponent(guild, 'functs_sparkles') || '✨');

  return { embeds: [embed], components: [row(button)] };
}

const STATUS_META = {
  pending: { label: 'Pending review', color: null },
  approved: { label: 'Approved', color: 0x57f287 },
  denied: { label: 'Denied', color: 0xed4245 }
};

export function suggestionMessagePayload(guild, settings, suggestion, votes) {
  const config = settings.suggestions;
  const meta = STATUS_META[suggestion.status] || STATUS_META.pending;
  const color = meta.color ?? hexToInt(config.color);
  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({
      name: truncate(`Suggestion #${suggestion.id}`, 256)
    })
    .setDescription(truncate(suggestion.text, 4000))
    .addFields(
      { name: 'Status', value: meta.label, inline: true },
      { name: 'Votes', value: `${renderEmoji(guild, config.upEmoji) || '👍'} ${votes.up} • ${renderEmoji(guild, config.downEmoji) || '👎'} ${votes.down}`, inline: true },
      { name: 'Author', value: `<@${suggestion.user_id}>`, inline: true }
    )
    .setFooter({ text: 'Functs Bot • Suggestions' })
    .setTimestamp(Number(suggestion.created_at) || Date.now());

  const up = new ButtonBuilder()
    .setCustomId(`sugg:vote:${suggestion.id}:1`)
    .setLabel(`Upvote (${votes.up})`)
    .setStyle(ButtonStyle.Success)
    .setEmoji(emojiComponent(guild, config.upEmoji) || '👍');
  const down = new ButtonBuilder()
    .setCustomId(`sugg:vote:${suggestion.id}:-1`)
    .setLabel(`Downvote (${votes.down})`)
    .setStyle(ButtonStyle.Danger)
    .setEmoji(emojiComponent(guild, config.downEmoji) || '👎');
  const approve = new ButtonBuilder()
    .setCustomId(`sugg:status:${suggestion.id}:approved`)
    .setLabel('Approve')
    .setStyle(ButtonStyle.Secondary);
  const deny = new ButtonBuilder()
    .setCustomId(`sugg:status:${suggestion.id}:denied`)
    .setLabel('Deny')
    .setStyle(ButtonStyle.Secondary);

  return { embeds: [embed], components: [row(up, down, approve, deny)] };
}

export function notifierPanelPayload(guild, settings) {
  const config = settings.notifier;
  const embed = new EmbedBuilder()
    .setColor(hexToInt(config.color))
    .setTitle(truncate(`${renderEmoji(guild, 'functs_bell')} ${config.title}`.trim(), 256))
    .setDescription(truncate(config.description, 4000) || 'Choose your notification roles.');

  const buttons = config.roles.slice(0, 5).map((entry) => {
    const button = new ButtonBuilder()
      .setCustomId(`notify:role:${entry.roleId}`)
      .setLabel(truncate(entry.label || 'Notify me', 80))
      .setStyle(ButtonStyle.Secondary);
    const emoji = emojiComponent(guild, entry.emoji);
    if (emoji) button.setEmoji(emoji);
    return button;
  });

  return { embeds: [embed], components: buttons.length ? [row(...buttons)] : [] };
}

export function welcomePayload(member, settings) {
  const config = settings.welcome;
  const ctx = {
    mention: `<@${member.id}>`,
    username: member.user.username,
    server: member.guild.name,
    count: member.guild.memberCount,
    id: member.id
  };
  const content = renderTemplate(config.message, ctx);
  if (!config.embed) {
    return { content: truncate(content, 2000), allowedMentions: { users: [member.id] } };
  }
  const embedContent = renderTemplate(config.message, { ...ctx, mention: `**${member.user.username}**` });
  const embed = new EmbedBuilder()
    .setColor(hexToInt(config.color))
    .setDescription(truncate(embedContent, 4000))
    .setFooter({ text: member.guild.name.slice(0, 2048) })
    .setTimestamp();
  if (config.showAvatar) embed.setThumbnail(member.user.displayAvatarURL({ size: 128 }));
  return {
    content: `<@${member.id}>`,
    embeds: [embed],
    allowedMentions: { users: [member.id] }
  };
}

function durationLabel(ms) {
  if (ms < 60_000) return `${Math.max(1, Math.round(ms / 1000))}s`;
  const minutes = Math.round(ms / 60_000);
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

export function giveawayEmbed(guild, settings, giveaway, { count = 0, hostName = 'Functs Bot', ended = false, winners = [] } = {}) {
  const config = settings.giveaways;
  const ends = Math.floor(Number(giveaway.ends_at) / 1000);
  if (ended) {
    const duration = durationLabel(Number(giveaway.ends_at) - Number(giveaway.created_at));
    const embed = new EmbedBuilder()
      .setColor(hexToInt(config.color))
      .setDescription('**Giveaway ended**')
      .setTitle(truncate(giveaway.prize, 256));
    if (winners.length) {
      embed.addFields(
        { name: 'Winners', value: winners.map((id) => `<@${id}>`).join(', '), inline: false },
        { name: 'Duration', value: `${duration} 👀`, inline: true },
        { name: 'Entries', value: `**${count}**`, inline: true }
      );
    } else {
      embed.addFields(
        { name: 'Winners', value: '*No entries*', inline: false },
        { name: 'Entries', value: `**${count}**`, inline: true }
      );
    }
    embed
      .setFooter({
        text: `Ended <t:${ends}:R> • ${count} ${count === 1 ? 'entry' : 'entries'}\nHosted by ${hostName}`.slice(0, 2048)
      })
      .setTimestamp();
    return embed;
  }
  const embed = new EmbedBuilder()
    .setColor(hexToInt(config.color))
    .setTitle(truncate(`${renderEmoji(guild, config.emoji)} ${giveaway.title}`.trim(), 256))
    .setDescription(`${renderEmoji(guild, 'functs_bell')} Click **Enter** to join`)
    .addFields(
      { name: `${renderEmoji(guild, 'functs_star')} Prize`, value: `**${truncate(giveaway.prize, 1024)}**`, inline: false },
      { name: `${renderEmoji(guild, 'functs_users')} Winners`, value: `**${giveaway.winners}**`, inline: false },
      { name: `${renderEmoji(guild, 'functs_pin')} Entries`, value: `**${count}**`, inline: false },
      {
        name: `${renderEmoji(guild, 'functs_clock')} Ends`,
        value: `<t:${ends}:R> (<t:${ends}:f>)`,
        inline: false
      }
    )
    .setFooter({ text: `Hosted by ${hostName}`.slice(0, 2048) });

  return embed;
}

export function giveawayComponents(guild, giveaway, { ended = false, showReroll = false } = {}) {
  const enter = new ButtonBuilder()
    .setCustomId(`gw:enter:${giveaway.id}`)
    .setLabel('Enter')
    .setStyle(ButtonStyle.Success)
    .setEmoji(emojiComponent(guild, 'functs_heart') || '💚');
  const buttons = [enter];
  if (showReroll) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`gw:reroll:${giveaway.id}`)
        .setLabel('Reroll')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiComponent(guild, 'functs_sparkles') || '✨')
    );
  }
  return [row(...buttons)];
}

export function giveawayWinnersPayload(guild, giveaway, winners) {
  const gift = renderEmoji(guild, 'functs_gift') || '🎁';
  const sparkles = renderEmoji(guild, 'functs_sparkles') || '✨';
  const claim = new ButtonBuilder()
    .setCustomId(`gw:claim:${giveaway.id}`)
    .setLabel('Claim Prize')
    .setStyle(ButtonStyle.Success)
    .setEmoji(emojiComponent(guild, 'functs_gift') || '🎁');
  return {
    content: `${sparkles} Congratulations ${winners.map((id) => `<@${id}>`).join(', ')}! You won **${truncate(giveaway.prize, 200)}**.\nPress ${gift} **Claim Prize** below to open your claim ticket — only the winner can use it.`,
    components: [row(claim)],
    allowedMentions: { users: winners }
  };
}

export function functspotPanelPayload(guild, settings, kicks) {
  const embed = new EmbedBuilder()
    .setColor(0xc4c8ce)
    .setTitle('DO NOT SEND MESSAGES IN THIS CHANNEL')
    .setDescription(
      'This channel is used to catch spam bots. Any messages sent here will result in a **softban**.'
    )
    .setThumbnail('attachment://functs.png');
  const counter = new ButtonBuilder()
    .setCustomId('functspot:count')
    .setLabel(`Kicks: ${kicks}`)
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(emojiComponent(guild, 'functs_logo') || 'ƒ')
    .setDisabled(true);
  return {
    embeds: [embed],
    components: [row(counter)],
    files: [{ attachment: path.join(env.emojiDir, 'functs_logo.png'), name: 'functs.png' }]
  };
}

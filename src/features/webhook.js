import { EmbedBuilder } from 'discord.js';
import { logWebhook } from '../core/db.js';
import { hexToInt } from '../core/settings.js';
import { renderEmoji } from '../core/assets.js';
import { truncate } from '../core/templates.js';

function buildEmbeds(guild, embed) {
  if (!embed || !embed.enabled) return [];
  const title = truncate(embed.title || '', 256).trim();
  const description = truncate(embed.description || '', 4000).trim();
  if (!title && !description) return [];
  const builder = new EmbedBuilder().setColor(hexToInt(embed.color));
  if (title) builder.setTitle(title);
  if (description) builder.setDescription(description);
  builder.setFooter({ text: 'Waffle Bot' }).setTimestamp();
  return [builder];
}

export async function sendBroadcast(client, guild, payload = {}) {
  const channelId = payload.channelId;
  const content = String(payload.content || '').trim();
  const username = String(payload.username || '').trim();
  const avatarUrl = String(payload.avatarUrl || '').trim();
  const embeds = buildEmbeds(guild, payload.embed);

  if (!content && embeds.length === 0) throw new Error('Write a message or enable an embed first.');

  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new Error('Pick a valid text channel.');

  const me = guild.members.me;
  const permissions = channel.permissionsFor(me);
  if (!permissions?.has('SendMessages')) throw new Error('Waffle Bot cannot send messages in that channel.');
  if (embeds.length && !permissions.has('EmbedLinks')) throw new Error('Waffle Bot cannot embed links in that channel.');

  const wantsIdentity = Boolean(username) || /^https?:\/\//i.test(avatarUrl);
  let message = null;
  let viaWebhook = false;

  if (wantsIdentity && permissions.has('ManageWebhooks')) {
    try {
      const hooks = await channel.fetchWebhooks();
      let hook =
        hooks.find((item) => item.owner?.id === client.user.id) ||
        hooks.find((item) => item.name === 'Waffle Bot');
      if (!hook) hook = await channel.createWebhook({ name: 'Waffle Bot', reason: 'Waffle Bot messages' });
      message = await hook.send({
        content: content ? truncate(content, 2000) : undefined,
        username: username ? truncate(username, 80) : 'Waffle Bot',
        avatarURL: /^https?:\/\//i.test(avatarUrl) ? avatarUrl : undefined,
        embeds,
        allowedMentions: { parse: ['users', 'roles'] }
      });
      viaWebhook = true;
    } catch (error) {
      console.warn('[webhook] identity send failed, falling back:', error.message);
    }
  }

  if (!message) {
    message = await channel.send({
      content: content ? truncate(content, 2000) : undefined,
      embeds,
      allowedMentions: { parse: ['users', 'roles'] }
    });
  }

  logWebhook({
    guildId: guild.id,
    channelId: channel.id,
    userId: payload.userId || 'dashboard',
    content: content || embeds[0]?.data?.title || 'embed'
  });

  return { message, viaWebhook, channel };
}

export function previewEmoji(guild) {
  return renderEmoji(guild, 'waffle_logo');
}

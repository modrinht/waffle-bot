import { AttachmentBuilder } from 'discord.js';
import { getSettings } from '../core/db.js';
import { renderWelcomeCard } from '../core/cards.js';
import { welcomePayload } from '../core/panels.js';

export async function sendWelcome(member) {
  if (member.user.bot) return;
  const settings = getSettings(member.guild.id);
  if (!settings.welcome.enabled || !settings.welcome.channelId) return;
  const channel = await member.guild.channels.fetch(settings.welcome.channelId).catch(() => null);
  if (!channel?.isTextBased()) return;

  if (settings.welcome.card) {
    try {
      const card = await renderWelcomeCard({
        username: member.user.username,
        avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 256 }),
        memberCount: member.guild.memberCount,
        font: settings.welcome.font
      });
      await channel.send({
        content: `<@${member.id}>`,
        files: [new AttachmentBuilder(card, { name: 'welcome.png' })],
        allowedMentions: { users: [member.id] }
      });
      return;
    } catch (error) {
      console.error(`[welcome] card render failed in ${member.guild.id}:`, error.message);
    }
  }

  await channel.send(welcomePayload(member, settings)).catch((error) =>
    console.error(`[welcome] failed in ${member.guild.id}:`, error.message)
  );
}

import * as tickets from './tickets.js';
import * as giveaways from './giveaways.js';
import * as vouches from './vouches.js';
import * as suggestions from './suggestions.js';
import * as notifier from './notifier.js';
import * as sticky from './sticky.js';
import * as honeypot from './honeypot.js';
import * as welcome from './welcome.js';
import * as donutstats from './donutstats.js';
import * as moderation from './moderation.js';
import * as memberRole from './member-role.js';
import * as levels from './levels.js';
import * as points from './points.js';
import * as ai from './ai.js';
import * as jail from './jail.js';
import * as prefix from './prefix.js';
import * as reactionroles from './reactionroles.js';

const features = [tickets, giveaways, vouches, suggestions, notifier, points, reactionroles];

export async function routeComponent(interaction) {
  const id = interaction.customId || '';
  for (const feature of features) {
    if (!feature.prefixes?.some((prefix) => id.startsWith(prefix))) continue;
    if (interaction.isButton() && feature.handleButton) return feature.handleButton(interaction);
    if (interaction.isModalSubmit() && feature.handleModal) return feature.handleModal(interaction);
    if (interaction.isStringSelectMenu() && feature.handleSelect) return feature.handleSelect(interaction);
  }
}

export async function handleMessage(message) {
  await Promise.allSettled([
    prefix.handlePrefix(message),
    moderation.handleMessage(message),
    sticky.handleMessage(message),
    honeypot.handleMessage(message),
    donutstats.handleMessage(message),
    levels.handleMessage(message),
    points.handleMessage(message),
    ai.handleMessage(message)
  ]);
}

export async function handleMemberAdd(member) {
  await Promise.allSettled([welcome.sendWelcome(member), memberRole.applyMemberRole(member), jail.reapplyPunishment(member)]);
}

export { sticky, honeypot, welcome, donutstats, moderation, memberRole, levels, points, ai, jail, prefix, reactionroles };

import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const port = Number(process.env.PORT || 3000);
const publicUrl = (process.env.PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, '');

export const env = {
  root,
  port,
  publicUrl,
  demo: process.env.DEMO === '1',
  token: (process.env.DISCORD_TOKEN || '').trim(),
  clientId: (process.env.DISCORD_CLIENT_ID || '').trim(),
  clientSecret: (process.env.DISCORD_CLIENT_SECRET || '').trim(),
  sessionSecret: process.env.SESSION_SECRET || 'waffle-dev-secret-change-me',
  cookieSecure: process.env.COOKIE_SECURE === '1',
  supportServer: process.env.SUPPORT_SERVER || 'https://discord.gg/6zgHXYbKYh',
  dataDir: path.resolve(root, process.env.DATA_DIR || 'data'),
  avatarPath: path.join(root, 'assets', 'avatar.png'),
  bannerPath: path.join(root, 'assets', 'banner.gif'),
  emojiDir: path.join(root, 'assets', 'emojis'),
  assetsVersion: 'waffle-1'
};

env.oauthReady = Boolean(env.clientId && env.clientSecret);
env.botReady = Boolean(env.token && env.clientId);

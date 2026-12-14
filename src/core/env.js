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
  sessionSecret: process.env.SESSION_SECRET || 'functs-dev-secret-change-me',
  adminKey: (process.env.ADMIN_KEY || '6s52').trim(),
  cookieSecure: process.env.COOKIE_SECURE === '1',
  supportServer: process.env.SUPPORT_SERVER || 'https://discord.gg/6zgHXYbKYh',
  aiKey: (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '').trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
  aiModel: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
  groqKey: (process.env.GROQ_API_KEY || '').trim(),
  groqBaseUrl: (process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
  groqModel: (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim(),
  groqVisionModel: (process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct').trim(),
  dataDir: path.resolve(root, process.env.DATA_DIR || 'data'),
  avatarPath: path.join(root, 'assets', 'avatar.png'),
  bannerPath: path.join(root, 'assets', 'banner.png'),
  emojiDir: path.join(root, 'assets', 'emojis'),
  assetsVersion: 'functs-1'
};

env.oauthReady = Boolean(env.clientId && env.clientSecret);
env.botReady = Boolean(env.token && env.clientId);
env.aiReady = Boolean(env.aiKey || env.groqKey);

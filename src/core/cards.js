import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { env } from './env.js';
import { fontFamily } from './settings.js';

const WIDTH = 1024;
const HEIGHT = 500;
const BG_PATH = path.join(env.root, 'assets', 'waffle-bg.png');

let bgPromise = null;
function background() {
  if (!bgPromise) bgPromise = loadImage(BG_PATH).catch(() => null);
  return bgPromise;
}

async function avatarImage(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`avatar ${response.status}`);
    return await loadImage(Buffer.from(await response.arrayBuffer()));
  } catch {
    return null;
  }
}

function drawCover(ctx, image, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

function drawAvatar(ctx, image, cx, cy, radius) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (image) {
    const scale = Math.max((radius * 2) / image.width, (radius * 2) / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  } else {
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#f5a623';
    ctx.font = `bold ${Math.round(radius * 0.9)}px "Segoe UI"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧇', cx, cy + 4);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.stroke();
}

function text(ctx, value, x, y, { size, weight = 'bold', color = '#ffffff', family, align = 'center', shadow = true }) {
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
  } else {
    ctx.shadowColor = 'transparent';
  }
  ctx.font = `${weight} ${size}px "${family}"`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
  ctx.shadowColor = 'transparent';
}

function base(ctx, bg) {
  if (bg) drawCover(ctx, bg, WIDTH, HEIGHT);
  else {
    ctx.fillStyle = '#2a1a08';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, 'rgba(18,10,2,0.34)');
  gradient.addColorStop(0.55, 'rgba(18,10,2,0.5)');
  gradient.addColorStop(1, 'rgba(18,10,2,0.72)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export async function renderWelcomeCard({ username, avatarUrl, memberCount, font = 'segoe' }) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  const family = fontFamily(font);
  base(ctx, await background());

  const avatar = await avatarImage(avatarUrl);
  drawAvatar(ctx, avatar, WIDTH / 2, 176, 92);

  text(ctx, 'Welcome', WIDTH / 2, 348, { size: 68, family });
  text(ctx, username, WIDTH / 2, 410, { size: 42, color: '#ffe9c2', family });
  if (memberCount) {
    text(ctx, `member #${memberCount}`, WIDTH / 2, 452, {
      size: 24,
      weight: '500',
      color: 'rgba(255,255,255,0.85)',
      family
    });
  }
  return canvas.toBuffer('image/png');
}

export function trustScore(vouches, scams) {
  if (scams <= 0) return vouches > 0 || scams === 0 ? 100 : 0;
  const total = vouches + scams;
  return Math.max(0, Math.min(100, Math.round((vouches / total) * 100)));
}

export function trustLabel(trust, scams) {
  if (scams === 0 && trust === 100) return 'Trusted';
  if (trust >= 75) return 'Mostly trusted';
  if (trust >= 40) return 'Use caution';
  return 'High risk';
}

export async function renderTrustCard({ username, avatarUrl, vouches = 0, scams = 0, font = 'segoe' }) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  const family = fontFamily(font);
  base(ctx, await background());

  const trust = trustScore(vouches, scams);
  const label = trustLabel(trust, scams);
  const barColor = trust >= 75 ? '#57f287' : trust >= 40 ? '#f5a623' : '#ed4245';

  const avatar = await avatarImage(avatarUrl);
  drawAvatar(ctx, avatar, WIDTH / 2, 150, 78);

  text(ctx, 'TRUST', WIDTH / 2, 268, { size: 30, weight: '600', color: '#ffe9c2', family });
  text(ctx, `${trust}%`, WIDTH / 2, 350, { size: 92, family });
  text(ctx, label, WIDTH / 2, 392, { size: 30, color: barColor, family });
  text(ctx, `${username} • ${vouches} vouches • ${scams} scam ${scams === 1 ? 'vouch' : 'vouches'}`, WIDTH / 2, 426, {
    size: 21,
    weight: '500',
    color: 'rgba(255,255,255,0.9)',
    family
  });

  const trackX = 182;
  const trackY = 446;
  const trackW = WIDTH - trackX * 2;
  const trackH = 22;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, trackW, trackH, trackH / 2);
  ctx.fill();
  const fillW = Math.max(trackH, (trackW * trust) / 100);
  ctx.fillStyle = barColor;
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, fillW, trackH, trackH / 2);
  ctx.fill();

  return canvas.toBuffer('image/png');
}

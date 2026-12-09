import crypto from 'node:crypto';

export const REMEMBER_COOKIE = 'functs.remember';
export const REMEMBER_MAX_AGE = 90 * 86_400_000;

function key(secret) {
  return crypto.createHash('sha256').update(`${secret}:remember`).digest();
}

export function seal(payload, secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64url')).join('.');
}

export function unseal(value, secret) {
  try {
    const parts = String(value || '').split('.');
    if (parts.length !== 3) return null;
    const [iv, tag, body] = parts.map((part) => Buffer.from(part, 'base64url'));
    if (!iv.length || !tag.length || !body.length) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(secret), iv);
    decipher.setAuthTag(tag);
    const raw = Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
    const data = JSON.parse(raw);
    if (!data || typeof data.r !== 'string' || !data.r) return null;
    if (!Number.isFinite(data.e) || data.e <= Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function readRemember(header, secret) {
  const prefix = `${REMEMBER_COOKIE}=`;
  const raw = String(header || '')
    .split(/;\s*/)
    .find((part) => part.startsWith(prefix));
  if (!raw) return null;
  let value = raw.slice(prefix.length);
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  return unseal(value, secret);
}

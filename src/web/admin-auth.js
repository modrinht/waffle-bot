import crypto from 'node:crypto';

export const ADMIN_COOKIE = 'polar.admin';
export const ADMIN_MAX_AGE = 12 * 60 * 60 * 1000;

function sign(exp, secret) {
  return crypto.createHmac('sha256', `${secret}:admin`).update(String(exp)).digest('base64url');
}

export function sealAdmin(secret, { now = Date.now(), ttl = ADMIN_MAX_AGE } = {}) {
  const exp = now + ttl;
  return `${exp}.${sign(exp, secret)}`;
}

export function unsealAdmin(value, secret, now = Date.now()) {
  const parts = String(value || '').split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || exp <= now) return false;
  const supplied = Buffer.from(parts[1]);
  const expected = Buffer.from(sign(parts[0], secret));
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

export function adminKeyMatches(supplied, expected) {
  if (typeof supplied !== 'string' || typeof expected !== 'string' || !expected) return false;
  const a = crypto.createHash('sha256').update(supplied).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function readAdmin(header, secret, now = Date.now()) {
  const prefix = `${ADMIN_COOKIE}=`;
  const raw = String(header || '')
    .split(/;\s*/)
    .find((part) => part.startsWith(prefix));
  if (!raw) return false;
  let value = raw.slice(prefix.length);
  try {
    value = decodeURIComponent(value);
  } catch {
    return false;
  }
  return unsealAdmin(value, secret, now);
}

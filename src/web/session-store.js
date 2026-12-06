import session from 'express-session';
import {
  deleteSession,
  getSession,
  pruneSessions,
  saveSession,
  touchSession
} from '../core/db.js';

const DEFAULT_TTL = 90 * 86_400_000;

function expiresAt(sess) {
  const expires = sess?.cookie?.expires;
  const time = expires ? new Date(expires).getTime() : NaN;
  return Number.isFinite(time) ? time : Date.now() + DEFAULT_TTL;
}

export class SqliteSessionStore extends session.Store {
  constructor({ pruneEveryMs = 3_600_000 } = {}) {
    super();
    pruneSessions();
    this.timer = setInterval(() => pruneSessions(), pruneEveryMs);
    this.timer.unref?.();
  }

  get(sid, callback) {
    try {
      const row = getSession(sid);
      if (!row) return callback(null, null);
      if (row.expires_at <= Date.now()) {
        deleteSession(sid);
        return callback(null, null);
      }
      callback(null, JSON.parse(row.data));
    } catch (error) {
      callback(error);
    }
  }

  set(sid, data, callback) {
    try {
      saveSession(sid, JSON.stringify(data), expiresAt(data));
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  touch(sid, data, callback) {
    try {
      touchSession(sid, expiresAt(data));
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  destroy(sid, callback) {
    try {
      deleteSession(sid);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }
}

import { createSeed } from './seed';

/**
 * Demo "database": one JSON document persisted in localStorage.
 * Mutations call save(). Bump DB_VERSION when the seed shape changes.
 */
const DB_KEY = 'studyhub.demo.db';
const SESSION_KEY = 'studyhub.demo.session';
const DB_VERSION = 1;

let db = null;

function storageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false; // private mode / quota: keep working in memory
  }
}
function storageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

export function getDb() {
  if (db) return db;
  const raw = storageGet(DB_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.version === DB_VERSION) {
        db = parsed;
        return db;
      }
    } catch {
      /* corrupted — reseed */
    }
  }
  db = createSeed();
  save();
  return db;
}

export function save() {
  if (db) storageSet(DB_KEY, JSON.stringify(db));
}

export function resetDb() {
  storageRemove(DB_KEY);
  storageRemove(SESSION_KEY);
  db = null;
  return getDb();
}

/* Session stands in for the httpOnly accessToken/refreshToken cookies. */
export const session = {
  get: () => storageGet(SESSION_KEY),
  set: (userId) => storageSet(SESSION_KEY, userId),
  clear: () => storageRemove(SESSION_KEY),
};

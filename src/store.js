// Local storage, export and import. Never throws to the UI.

export const STORAGE_KEY = 'le30-v2';
export const SCHEMA_VERSION = 1;

export const emptyDB = () => ({ schemaVersion: SCHEMA_VERSION, profiles: [], games: [], current: null, settings: { lang: null } });

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createStore(storage = defaultStorage()) {
  let available = false;
  try {
    if (storage) { storage.getItem(STORAGE_KEY); available = true; }
  } catch { available = false; }

  return {
    get available() { return available; },
    load() {
      if (!available) return emptyDB();
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return emptyDB();
        const db = JSON.parse(raw);
        if (!isDB(db)) return emptyDB();
        return normalize(db);
      } catch {
        return emptyDB();
      }
    },
    save(db) {
      if (!available) return { ok: false, error: 'store.unavailable' };
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(db));
        return { ok: true };
      } catch (e) {
        const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
        return { ok: false, error: quota ? 'store.quota' : 'store.unavailable' };
      }
    },
  };
}

const normalize = (db) => ({ ...db, current: db.current ?? null, settings: { lang: null, ...(db.settings ?? {}) } });

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isGame = (g) => isObj(g) && typeof g.id === 'string' && Array.isArray(g.playerIds) && Array.isArray(g.turns);
const isProfile = (p) => isObj(p) && typeof p.id === 'string' && typeof p.name === 'string';

function isDB(db) {
  return isObj(db) && typeof db.schemaVersion === 'number'
    && Array.isArray(db.profiles) && db.profiles.every(isProfile)
    && Array.isArray(db.games) && db.games.every(isGame)
    && (db.current == null || isGame(db.current));
}

export const sizeBytes = (db) => new TextEncoder().encode(JSON.stringify(db)).length;

export const exportJSON = (db) => JSON.stringify(db, null, 1);

export function parseImport(text) {
  if (!String(text ?? '').trim()) return { ok: false, error: 'import.empty' };
  let data;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'import.notJson' }; }
  if (isObj(data) && typeof data.schemaVersion === 'number' && data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'import.version' };
  }
  if (!isDB(data)) return { ok: false, error: 'import.notLe30' };
  const db = normalize(data);
  return { ok: true, db, summary: { profiles: db.profiles.length, games: db.games.length } };
}

/** Union by id; base wins on clashes. The game in progress and settings stay those of base. */
export function mergeDB(base, incoming) {
  const pIds = new Set(base.profiles.map((p) => p.id));
  const gIds = new Set(base.games.map((g) => g.id));
  return {
    ...base,
    profiles: [...base.profiles, ...incoming.profiles.filter((p) => !pIds.has(p.id))],
    games: [...base.games, ...incoming.games.filter((g) => !gIds.has(g.id))],
  };
}

export function newId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

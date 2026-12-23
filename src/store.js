// Local storage, export and import. Never throws to the UI.
import { punishStep } from './engine/rules.js';
import { normalizeProfile, personKey } from './people.js';

export const STORAGE_KEY = 'le30-v2';
export const SCHEMA_VERSION = 1;

export const emptyDB = () => ({ schemaVersion: SCHEMA_VERSION, profiles: [], games: [], current: null, settings: { lang: null } });

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createStore(storage = defaultStorage()) {
  let available = false;
  let loadError = null;
  try {
    if (storage) { storage.getItem(STORAGE_KEY); available = true; }
  } catch { available = false; }

  return {
    get available() { return available; },
    get loadError() { return loadError; },
    load() {
      loadError = null;
      if (!available) return emptyDB();
      let raw = null;
      try {
        raw = storage.getItem(STORAGE_KEY);
        if (!raw) return emptyDB();
        const db = JSON.parse(raw);
        if (isDB(db) && db.schemaVersion === SCHEMA_VERSION) return normalize(db);
      } catch { /* falls through to the backup below */ }
      // Unreadable data: keep a copy before anything can overwrite it, and tell the UI.
      loadError = 'store.corrupt';
      try { storage.setItem(`${STORAGE_KEY}.corrupt-${Date.now()}`, raw ?? ''); } catch { /* nothing more we can do */ }
      return emptyDB();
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

const normalize = (db) => ({
  ...db, profiles: db.profiles.map(normalizeProfile), current: db.current ?? null, settings: { lang: null, ...(db.settings ?? {}) },
});

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isStr = (x) => typeof x === 'string' && x.length > 0;
const isInt = (x) => Number.isInteger(x);
const isDate = (x) => isStr(x) && !Number.isNaN(Date.parse(x));
const OUTCOMES = ['under', 'exact', 'over'];
const isHit = (h) => isObj(h) && isStr(h.playerId) && isInt(h.dmg) && h.dmg >= 0 && typeof h.killed === 'boolean';
/** null, or rolls that can really happen: integers within the dice in hand, a zero only last. */
function isPunishRolls(r) {
  if (r == null) return true;
  if (!Array.isArray(r) || !r.length) return false;
  let inHand = 6;
  for (let i = 0; i < r.length; i++) {
    if (!Number.isInteger(r[i]) || r[i] < 0 || r[i] > inHand) return false;
    const step = punishStep(inHand, r[i]);
    if (step.ended && i !== r.length - 1) return false;
    inHand = step.inHand;
  }
  return true;
}
const isTurn = (e) => isObj(e) && isStr(e.playerId) && (e.mode === 'dice' || e.mode === 'quick')
  && isInt(e.total) && e.total >= 6 && e.total <= 36 && OUTCOMES.includes(e.outcome)
  && isInt(e.selfDelta) && isInt(e.fCount) && isInt(e.damage)
  && Array.isArray(e.hits) && e.hits.every(isHit) && isPunishRolls(e.punishRolls)
  && (e.rolls == null || (Array.isArray(e.rolls) && e.rolls.every((r) => Array.isArray(r) && r.every((f) => isInt(f) && f >= 1 && f <= 6))));
const isGame = (g) => isObj(g) && isStr(g.id) && isDate(g.startedAt) && (g.endedAt == null || isDate(g.endedAt))
  && (g.mode === 'dice' || g.mode === 'quick')
  && Array.isArray(g.playerIds) && g.playerIds.every(isStr)
  && Array.isArray(g.turns) && g.turns.every(isTurn);
const optStr = (x) => x === undefined || typeof x === 'string';
const isProfile = (p) => isObj(p) && isStr(p.id) && isStr(p.name) && optStr(p.firstName) && optStr(p.lastName) && optStr(p.nickname);

/** Shape check shared by load and import: anything that passes can be rendered without crashing. */
function isDB(db) {
  return isObj(db) && isInt(db.schemaVersion)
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
  if (!isDB(data) || data.schemaVersion !== SCHEMA_VERSION) return { ok: false, error: 'import.notLe30' };
  const db = normalize(data);
  return { ok: true, db, summary: { profiles: db.profiles.length, games: db.games.length } };
}


/** Union by id; base wins on clashes. A new profile with the same first and last names as an
 *  existing one (any case) is the same person: its games are remapped to the existing id.
 *  The game in progress and settings stay those of base. */
export function mergeDB(base, incoming) {
  const pIds = new Set(base.profiles.map((p) => p.id));
  const byName = new Map(base.profiles.map((p) => [personKey(p), p.id]));
  const map = new Map();
  const added = [];
  for (const p of incoming.profiles) {
    if (pIds.has(p.id)) continue;
    const same = byName.get(personKey(p));
    if (same) { map.set(p.id, same); continue; }
    added.push(normalizeProfile(p));
    byName.set(personKey(p), p.id);
  }
  const id = (x) => map.get(x) ?? x;
  const remap = (g) => ({
    ...g,
    playerIds: g.playerIds.map(id),
    winnerId: g.winnerId ? id(g.winnerId) : g.winnerId,
    turns: g.turns.map((e) => ({ ...e, playerId: id(e.playerId), hits: e.hits.map((x) => ({ ...x, playerId: id(x.playerId) })) })),
  });
  const gIds = new Set(base.games.map((g) => g.id));
  return {
    ...base,
    profiles: [...base.profiles, ...added],
    games: [...base.games, ...incoming.games.filter((g) => !gIds.has(g.id)).map(remap)],
  };
}

export function newId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

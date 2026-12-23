import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY, emptyDB, createStore, sizeBytes, exportJSON, parseImport, mergeDB, newId,
} from '../src/store.js';
import { fixtureDB } from './fixtures.js';
import { normalizeProfile } from '../src/people.js';

// Loading fills in the name fields of older profiles (v2.1).
const loaded = (db) => ({ ...db, profiles: db.profiles.map(normalizeProfile) });

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

test('emptyDB shape', () => {
  assert.deepEqual(emptyDB(), { schemaVersion: 1, profiles: [], games: [], current: null, settings: { lang: null } });
});

test('round trip through storage', () => {
  const s = memoryStorage();
  const store = createStore(s);
  const db = fixtureDB();
  assert.deepEqual(store.save(db), { ok: true });
  assert.ok(s.m.has(STORAGE_KEY));
  assert.deepEqual(createStore(s).load(), loaded(db));
});

test('load: missing or invalid data gives an empty DB', () => {
  const s = memoryStorage();
  assert.deepEqual(createStore(s).load(), emptyDB());
  s.setItem(STORAGE_KEY, '{oops');
  assert.deepEqual(createStore(s).load(), emptyDB());
});

test('load: fills in missing settings', () => {
  const s = memoryStorage();
  const db = fixtureDB();
  delete db.settings;
  s.setItem(STORAGE_KEY, JSON.stringify(db));
  assert.deepEqual(createStore(s).load().settings, { lang: null });
});

test('storage whose getItem throws: empty DB and unavailable', () => {
  const store = createStore({ getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } });
  assert.deepEqual(store.load(), emptyDB());
  assert.equal(store.available, false);
  assert.deepEqual(store.save(fixtureDB()), { ok: false, error: 'store.unavailable' });
});

test('no storage at all: unavailable, never throws', () => {
  const store = createStore(null);
  assert.equal(store.available, false);
  assert.deepEqual(store.load(), emptyDB());
});

test('quota exceeded on save', () => {
  const s = memoryStorage();
  s.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  const store = createStore(s);
  assert.equal(store.available, true);
  assert.deepEqual(store.save(fixtureDB()), { ok: false, error: 'store.quota' });
});

test('sizeBytes counts UTF-8 bytes of the stored JSON', () => {
  const db = fixtureDB();
  assert.equal(sizeBytes(db), new TextEncoder().encode(JSON.stringify(db)).length);
});

test('parseImport rejects bad input with a specific key', () => {
  assert.deepEqual(parseImport(''), { ok: false, error: 'import.empty' });
  assert.deepEqual(parseImport('   '), { ok: false, error: 'import.empty' });
  assert.deepEqual(parseImport('hello'), { ok: false, error: 'import.notJson' });
  assert.deepEqual(parseImport('{}'), { ok: false, error: 'import.notLe30' });
  assert.deepEqual(parseImport('[1,2]'), { ok: false, error: 'import.notLe30' });
  assert.deepEqual(parseImport('{"x":1}'), { ok: false, error: 'import.notLe30' });
  assert.deepEqual(parseImport(JSON.stringify({ ...fixtureDB(), schemaVersion: 99 })), { ok: false, error: 'import.version' });
  const broken = fixtureDB();
  broken.games[0].turns = 'nope';
  assert.deepEqual(parseImport(JSON.stringify(broken)), { ok: false, error: 'import.notLe30' });
});

test('export then import gives the same data and a summary', () => {
  const db = fixtureDB();
  const r = parseImport(exportJSON(db));
  assert.equal(r.ok, true);
  assert.deepEqual(r.db, loaded(db));
  assert.deepEqual(r.summary, { profiles: 3, games: 2 });
});

test('mergeDB keeps base on id clash and adds new items', () => {
  const base = fixtureDB();
  const incoming = fixtureDB();
  incoming.profiles[0].name = 'Autre nom';
  incoming.profiles.push({ id: 'p4', name: 'Nina', color: 'red', archived: false, createdAt: '2026-10-02T00:00:00.000Z' });
  incoming.games.push({ ...incoming.games[1], id: 'g9' });
  const before = JSON.stringify(base);
  const m = mergeDB(base, incoming);
  assert.equal(JSON.stringify(base), before, 'base not mutated');
  assert.equal(m.profiles.find((p) => p.id === 'p1').name, 'David');
  assert.ok(m.profiles.some((p) => p.id === 'p4'));
  assert.deepEqual(m.games.map((g) => g.id), ['g1', 'g2', 'g9']);
  assert.equal(m.current, base.current);
  assert.deepEqual(m.settings, base.settings);
});

test('newId gives distinct strings', () => {
  const ids = new Set(Array.from({ length: 100 }, newId));
  assert.equal(ids.size, 100);
});

test('final #3: unreadable stored data is backed up and reported, not silently dropped', () => {
  const s = memoryStorage();
  const broken = JSON.stringify({ ...fixtureDB(), games: [{ id: 'g1', playerIds: ['a'], turns: 'nope' }] });
  s.setItem(STORAGE_KEY, broken);
  const store = createStore(s);
  assert.deepEqual(store.load(), emptyDB());
  assert.equal(store.loadError, 'store.corrupt');
  const backupKeys = [...s.m.keys()].filter((k) => k.startsWith(`${STORAGE_KEY}.corrupt-`));
  assert.equal(backupKeys.length, 1);
  assert.equal(s.getItem(backupKeys[0]), broken);
});

test('final #3: a clean load reports no error', () => {
  const s = memoryStorage();
  const store = createStore(s);
  store.save(fixtureDB());
  const again = createStore(s);
  again.load();
  assert.equal(again.loadError, null);
});

test('final #4: import rejects structurally plausible but malformed backups', () => {
  const variants = [
    (db) => { db.games[0].turns = [{}]; },
    (db) => { db.games[0].turns[0].hits = [{ playerId: 'p2', dmg: 'x' }]; },
    (db) => { db.current = { id: 'c', playerIds: ['p1'], turns: [{ playerId: 'p1' }] }; },
    (db) => { delete db.games[0].startedAt; },
    (db) => { db.games[0].startedAt = 'not a date'; },
    (db) => { db.schemaVersion = 0; },
    (db) => { db.games[0].playerIds = [1, 2]; },
    (db) => { db.profiles[0].id = 5; },
  ];
  for (const mutate of variants) {
    const db = fixtureDB();
    mutate(db);
    assert.deepEqual(parseImport(JSON.stringify(db)), { ok: false, error: 'import.notLe30' }, mutate.toString());
  }
});

test('final #4: an abandoned game round-trips through import', () => {
  const db = fixtureDB();
  db.games[1].winnerId = null;
  db.games[1].abandoned = true;
  assert.equal(parseImport(exportJSON(db)).ok, true);
});

test('minor #13: merge matches profiles by name and remaps their games', () => {
  const base = fixtureDB();
  const incoming = fixtureDB();
  // Same people created on another phone: different ids, same names (any case).
  const remap = { p1: 'x1', p2: 'x2', p3: 'x3' };
  incoming.profiles = incoming.profiles.map((p) => ({ ...p, id: remap[p.id], name: p.name.toUpperCase() }));
  const g = JSON.parse(JSON.stringify(incoming.games[0]));
  g.id = 'g-other';
  g.playerIds = g.playerIds.map((id) => remap[id]);
  g.winnerId = remap[g.winnerId];
  g.turns.forEach((e) => { e.playerId = remap[e.playerId]; e.hits.forEach((h) => { h.playerId = remap[h.playerId]; }); });
  incoming.games = [g];
  const m = mergeDB(base, incoming);
  assert.equal(m.profiles.length, 3, 'no duplicate players');
  const merged = m.games.find((x) => x.id === 'g-other');
  assert.deepEqual(merged.playerIds, ['p1', 'p2', 'p3']);
  assert.equal(merged.winnerId, 'p1');
  assert.equal(merged.turns[0].playerId, 'p1');
  assert.equal(merged.turns[0].hits[0].playerId, 'p2');
});

test('final: import rejects punishment rolls that cannot happen', () => {
  for (const bad of [[7], ['x'], [2, 0, 1], 'nope']) {
    const db = fixtureDB();
    db.games[0].turns[0].punishRolls = bad;
    assert.deepEqual(parseImport(JSON.stringify(db)), { ok: false, error: 'import.notLe30' }, JSON.stringify(bad));
  }
  const ok = fixtureDB();
  ok.games[0].turns[0].punishRolls = [6, 4]; // cut short by a knockout: still a valid shape
  assert.equal(parseImport(JSON.stringify(ok)).ok, true);
});

test('names: an old saved profile loads with a first name', () => {
  const s = memoryStorage();
  s.setItem(STORAGE_KEY, JSON.stringify(fixtureDB()));
  const p = createStore(s).load().profiles[0];
  assert.equal(p.firstName, 'David');
  assert.equal(p.lastName, '');
  assert.equal(p.nickname, '');
  assert.equal(p.name, 'David');
});

test('names: merge combines players by first and last name, not by nickname', () => {
  const base = fixtureDB();
  base.profiles[0] = { ...base.profiles[0], firstName: 'David', lastName: 'Roy', nickname: 'Le Requin', name: 'Le Requin' };
  const incoming = fixtureDB();
  incoming.profiles = [
    { id: 'z1', name: 'Dave', firstName: 'david', lastName: 'ROY', nickname: 'Dave', color: 'red', archived: false, createdAt: '2026-10-01T00:00:00.000Z' },
    { id: 'z2', name: 'Doc', firstName: 'David', lastName: 'Côté', nickname: 'Doc', color: 'red', archived: false, createdAt: '2026-10-01T00:00:00.000Z' },
  ];
  incoming.games = [];
  const m = mergeDB(base, incoming);
  assert.equal(m.profiles.some((p) => p.id === 'z1'), false, 'same person as p1');
  assert.equal(m.profiles.some((p) => p.id === 'z2'), true, 'another David');
});

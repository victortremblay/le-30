import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY, emptyDB, createStore, sizeBytes, exportJSON, parseImport, mergeDB, newId,
} from '../src/store.js';
import { fixtureDB } from './fixtures.js';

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
  assert.deepEqual(createStore(s).load(), db);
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
  assert.deepEqual(r.db, db);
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statesOf, situationRecord, isTense } from '../src/engine/situations.js';
import { fixtureDB } from './fixtures.js';

const diceTurn = (playerId, rolls) => {
  const total = rolls.flat().reduce((a, b) => a + b, 0);
  return { playerId, mode: 'dice', rolls, total, outcome: total < 30 ? 'under' : total === 30 ? 'exact' : 'over',
    selfDelta: total < 30 ? total - 30 : total - 30, gainF: total > 30 ? total - 30 : null,
    punishRolls: total > 30 ? [0] : null, fCount: 0, damage: 0, hits: [], selfKilled: false, at: '2026-12-01T20:00:00.000Z' };
};

test('statesOf lists the states before each roll', () => {
  assert.deepEqual(statesOf(diceTurn('a', [[6, 6], [5], [6, 4], [3]])), [
    { remaining: 6, total: 0 }, { remaining: 4, total: 12 }, { remaining: 3, total: 17 }, { remaining: 1, total: 27 },
  ]);
});

test('statesOf is empty for a quick turn', () => {
  assert.deepEqual(statesOf({ mode: 'quick', rolls: null, total: 24 }), []);
});

test('situationRecord for one player and for everyone', () => {
  const db = fixtureDB();
  // p1 (dice): 34 from [[6,6],[6,6],[5,5]] visits (2,24); p2 (dice): 30 from [[6,6,6],[5,4],[3]] visits (1,27)
  assert.deepEqual(situationRecord(db, 'p1', 2, 24), { n: 1, reached: 1 });
  assert.deepEqual(situationRecord(db, 'p2', 2, 24), { n: 0, reached: 0 });
  assert.deepEqual(situationRecord(db, null, 6, 0), { n: 2, reached: 2 });
});

test('situationRecord counts failures and the game in progress', () => {
  const db = fixtureDB();
  db.current = { id: 'c', startedAt: '2026-12-01T20:00:00.000Z', endedAt: null, mode: 'dice', playerIds: ['p1', 'p3'], winnerId: null,
    turns: [diceTurn('p1', [[6, 6], [6, 6], [4], [1]]), diceTurn('p1', [[6, 6], [6, 6], [4], [6]])] };
  // both visit (1,28): one ends at 29, one at 34
  assert.deepEqual(situationRecord(db, 'p1', 1, 28), { n: 2, reached: 1 });
});

test('a state visited twice in one turn counts once', () => {
  const db = fixtureDB();
  db.games = [];
  db.current = { id: 'c', startedAt: '2026-12-01T20:00:00.000Z', endedAt: null, mode: 'dice', playerIds: ['p1'], winnerId: null,
    turns: [diceTurn('p1', [[6], [6], [6], [6], [6], [6]])] };
  assert.deepEqual(situationRecord(db, 'p1', 6, 0), { n: 1, reached: 1 });
});

test('isTense: two dice or fewer, or less than 25 % to reach 30', () => {
  assert.equal(isTense(1, 28), true);
  assert.equal(isTense(2, 24), true);
  assert.equal(isTense(6, 0), false);
  assert.equal(isTense(3, 8), true, 'far from 30 with 3 dice');
  assert.equal(isTense(0, 30), false, 'no dice left');
});

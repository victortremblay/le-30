import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerStats, gameSummaries, nameOf } from '../src/engine/stats.js';
import { fixtureDB, T } from './fixtures.js';

test('playerStats: thrower with dice and quick turns (p1)', () => {
  const s = playerStats(fixtureDB(), 'p1');
  assert.equal(s.gamesPlayed, 1);
  assert.equal(s.wins, 1);
  assert.equal(s.winRate, 1);
  assert.equal(s.turns, 3);
  assert.deepEqual(s.totals, { 33: 1, 34: 1, 36: 1 });
  assert.ok(Math.abs(s.avgTotal - 103 / 3) < 1e-9);
  assert.equal(s.bestTotal, 36);
  assert.equal(s.exact30, 0);
  assert.equal(s.over30, 3);
  assert.equal(s.damageDealt, 54); // points actually removed: 12 + 18 + 24
  assert.equal(s.biggestHit, 42); // nominal f x count of the best punishment
  assert.equal(s.eliminationsCaused, 2);
  assert.equal(s.damageTaken, 0);
  assert.equal(s.punishAttempts, 3);
  assert.equal(s.punishSuccesses, 2);
  assert.equal(s.lastExact30At, null);
});

test('playerStats: faceCounts and diceTurns ignore quick turns', () => {
  const s = playerStats(fixtureDB(), 'p1');
  assert.equal(s.diceTurns, 1);
  assert.deepEqual(s.faceCounts, [0, 0, 0, 0, 0, 2, 4]);
});

test('playerStats: archived profile keeps its stats (p2)', () => {
  const s = playerStats(fixtureDB(), 'p2');
  assert.equal(s.gamesPlayed, 2);
  assert.equal(s.wins, 0);
  assert.equal(s.winRate, 0);
  assert.equal(s.turns, 3);
  assert.equal(s.exact30, 1);
  assert.equal(s.lastExact30At, T.t2);
  assert.equal(s.damageTaken, 30);
  assert.equal(s.diceTurns, 1);
  assert.deepEqual(s.faceCounts, [0, 0, 0, 1, 1, 1, 3]);
});

test('playerStats: win rate over finished games (p3)', () => {
  const s = playerStats(fixtureDB(), 'p3');
  assert.equal(s.gamesPlayed, 2);
  assert.equal(s.wins, 1);
  assert.equal(s.winRate, 0.5);
  assert.equal(s.damageTaken, 24);
  assert.equal(s.lastExact30At, T.t7);
  assert.deepEqual(s.faceCounts, [0, 0, 0, 0, 0, 0, 0]);
});

test('playerStats: brand-new player has zeros and nulls, no NaN', () => {
  const db = fixtureDB();
  db.profiles.push({ id: 'p9', name: 'Nouveau', color: 'red', archived: false, createdAt: T.t1 });
  const s = playerStats(db, 'p9');
  assert.equal(s.turns, 0);
  assert.equal(s.avgTotal, 0);
  assert.equal(s.winRate, 0);
  assert.equal(s.bestTotal, null);
});

test('playerStats: counts the game in progress', () => {
  const db = fixtureDB();
  db.current = { id: 'g3', startedAt: T.t8, endedAt: null, mode: 'quick', playerIds: ['p1', 'p3'], winnerId: null,
    turns: [{ playerId: 'p1', mode: 'quick', rolls: null, total: 30, outcome: 'exact', selfDelta: 0, gainF: null,
      punishRolls: null, fCount: 0, damage: 0, hits: [], selfKilled: false, at: T.t8 }] };
  const s = playerStats(db, 'p1');
  assert.equal(s.gamesPlayed, 2);
  assert.equal(s.winRate, 1);
  assert.equal(s.gamesFinished, 1);
  assert.equal(s.exact30, 1);
});

test('gameSummaries: newest first, current names', () => {
  const list = gameSummaries(fixtureDB());
  assert.deepEqual(list.map((g) => g.id), ['g2', 'g1']);
  assert.deepEqual(list[1].playerNames, ['David', 'Marie', 'Luc']);
  assert.equal(list[1].winnerName, 'David');
  assert.equal(list[1].turnCount, 5);
  assert.equal(list[1].mode, 'dice');
});

test('gameSummaries: renamed profile shows its new name', () => {
  const db = fixtureDB();
  db.profiles[0].name = 'Dave';
  assert.equal(gameSummaries(db)[1].winnerName, 'Dave');
});

test('nameOf: archived name, missing -> null', () => {
  const db = fixtureDB();
  assert.equal(nameOf(db, 'p2'), 'Marie');
  assert.equal(nameOf(db, 'ghost'), null);
});

test('final #1: abandoned games count as played, not finished, and never as a win or loss', () => {
  const db = fixtureDB();
  db.games[1].winnerId = null;
  db.games[1].abandoned = true;
  const s = playerStats(db, 'p3');
  assert.equal(s.gamesPlayed, 2);
  assert.equal(s.gamesFinished, 1, 'only g1 (lost) is finished');
  assert.equal(s.wins, 0);
  assert.equal(s.winRate, 0);
  assert.equal(s.exact30, 1, 'turns still count');
  assert.equal(gameSummaries(db)[0].abandoned, true);
});

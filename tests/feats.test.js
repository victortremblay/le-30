import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerFeats } from '../src/engine/feats.js';
import { resolveTurn, replay } from '../src/engine/rules.js';

const AT = '2026-12-01T20:00:00.000Z';
/** Plays inputs for the current player in turn and returns a finished game record. */
function game(id, playerIds, inputs) {
  const turns = [];
  for (const input of inputs) {
    const s = replay(playerIds, turns);
    turns.push(resolveTurn(s, { playerId: s.playerIds[s.currentIdx], at: AT, ...input }));
  }
  const end = replay(playerIds, turns);
  return { id, startedAt: AT, endedAt: end.winnerId ? AT : null, mode: 'dice', playerIds, winnerId: end.winnerId, turns };
}
const dice = (rolls, punishRolls) => ({ mode: 'dice', rolls, punishRolls });
const quick = (total, fCount = 0) => ({ mode: 'quick', total, fCount });

function db() {
  const g1 = game('g1', ['a', 'b', 'c'], [
    dice([[6, 5, 5], [6], [2], [6]]), // a: 30, the miracle 6 made
    dice([[5, 5, 4, 4], [6], [6]]), // b: 30 from (2,18) at 7 %, a comeback, and a miracle 6
    dice([[6, 6, 6], [6], [1], [1]]), // c: 26 after (3,18) at 83 %: a collapse
    dice([[6, 5, 5], [6], [2], [2]]), // a: 26, the miracle 6 missed
    dice([[6, 6, 6, 6, 6, 6]], [6, 0]), // b: 36 all at once, punishment with a reprise: 36 on c (26, out) then a (10)
    quick(6), // a: 16 - 24, out by himself
  ]);
  const g2 = game('g2', ['a', 'b'], [
    quick(36, 0), // a: 36
    quick(32, 17), // b: 34 on a, who survives at 2
  ]);
  return { schemaVersion: 1, settings: { lang: null }, current: null, games: [g1, g2],
    profiles: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase(), color: 'red', archived: false, createdAt: AT })) };
}

test('fixture sanity', () => {
  const d = db();
  assert.equal(d.games[0].winnerId, 'b');
  assert.equal(replay(['a', 'b'], d.games[1].turns).points.a, 2);
});

test('player a: miracle, grand slam, kamikaze, close call, nemesis, careful style', () => {
  const f = playerFeats(db(), 'a');
  assert.deepEqual(f.miracle6, { tries: 2, made: 1 });
  assert.equal(f.comeback, 0);
  assert.equal(f.collapse, 0);
  assert.equal(f.grandSlam, 1);
  assert.equal(f.allAtOnce, 0);
  assert.equal(f.longestPunish, 0);
  assert.equal(f.reprises, 0);
  assert.equal(f.kamikaze, 1);
  assert.equal(f.closeCalls, 1);
  assert.deepEqual(f.nemesis, { id: 'b', dmg: 44 });
  assert.equal(f.avgRolls, 4);
  assert.equal(f.style, null, 'only 2 dice turns: too few to label');
});

test('player b: comeback, all at once, longest punishment and reprise, daredevil', () => {
  const f = playerFeats(db(), 'b');
  assert.deepEqual(f.miracle6, { tries: 1, made: 1 });
  assert.equal(f.comeback, 1);
  assert.equal(f.grandSlam, 1);
  assert.equal(f.allAtOnce, 1);
  assert.equal(f.longestPunish, 2);
  assert.equal(f.reprises, 1);
  assert.equal(f.nemesis, null);
  assert.equal(f.avgRolls, 2);
  assert.equal(f.style, null);
});

test('player c: the collapse and his nemesis', () => {
  const f = playerFeats(db(), 'c');
  assert.equal(f.collapse, 1);
  assert.deepEqual(f.nemesis, { id: 'b', dmg: 26 });
  assert.equal(f.closeCalls, 0);
});

test('a player with no history: zeros and nulls, never NaN', () => {
  const f = playerFeats(db(), 'd');
  assert.deepEqual(f, {
    miracle6: { tries: 0, made: 0 }, comeback: 0, collapse: 0, grandSlam: 0, allAtOnce: 0,
    longestPunish: 0, reprises: 0, kamikaze: 0, closeCalls: 0, nemesis: null, avgRolls: null, style: null,
  });
});

test('style labels from 5 dice turns: daredevil, middle, careful', () => {
  const run = (rollsPerTurn) => {
    const d = db();
    const shapes = { 1: [[6, 6, 6, 6, 6, 6]], 2: [[6, 6, 6], [6, 6, 6]], 3: [[6, 6], [6, 6], [6, 6]], 4: [[6, 6], [6, 6], [6], [6]] };
    const inputs = [];
    for (const n of rollsPerTurn) inputs.push(dice(shapes[n], [0]), quick(30));
    d.games = [game('g', ['a', 'b'], inputs)];
    return playerFeats(d, 'a');
  };
  assert.equal(run([1, 2, 2, 2, 2]).style, 'daredevil');
  assert.equal(run([2, 3, 3, 2, 3]).style, 'middle');
  assert.equal(run([4, 4, 4, 3, 4]).style, 'careful');
  assert.equal(run([1, 1, 1, 1]).style, null, '4 dice turns: no label yet');
});

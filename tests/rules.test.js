import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  START_POINTS, classifyTotal, checkKeptRolls, punishStep, cascade, resolveTurn, replay,
} from '../src/engine/rules.js';

const AT = '2026-12-03T20:00:00.000Z';
const state = (points, currentIdx = 0) => {
  const playerIds = Object.keys(points);
  return {
    playerIds, points: { ...points }, currentIdx,
    aliveIds: playerIds.filter((id) => points[id] > 0), winnerId: null, turnNumber: 1,
  };
};
/** Play a list of quick turns from the start, each for the current player. */
const playQuick = (ids, list) => {
  const turns = [];
  for (const [total, fCount = 0] of list) {
    const s = replay(ids, turns);
    turns.push(resolveTurn(s, { playerId: s.playerIds[s.currentIdx], mode: 'quick', total, fCount, at: AT }));
  }
  return turns;
};

test('START_POINTS is 30', () => assert.equal(START_POINTS, 30));

test('classifyTotal: under 30 loses the difference', () => {
  assert.deepEqual(classifyTotal(24), { outcome: 'under', selfDelta: -6, face: null });
});
test('classifyTotal: exactly 30 changes nothing', () => {
  assert.deepEqual(classifyTotal(30), { outcome: 'exact', selfDelta: 0, face: null });
});
test('classifyTotal: over 30 gains the face', () => {
  assert.deepEqual(classifyTotal(34), { outcome: 'over', selfDelta: 4, face: 4 });
  assert.equal(classifyTotal(31).face, 1);
});

test('checkKeptRolls: complete set of six dice', () => {
  assert.deepEqual(checkKeptRolls([[6, 6], [5], [6, 4], [3]]), { total: 30, kept: 6, remaining: 0, complete: true });
});
test('checkKeptRolls: partial set', () => {
  assert.deepEqual(checkKeptRolls([[6, 6]]), { total: 12, kept: 2, remaining: 4, complete: false });
});
test('checkKeptRolls: rejects empty roll, bad face, too many dice', () => {
  assert.throws(() => checkKeptRolls([[]]), RangeError);
  assert.throws(() => checkKeptRolls([[7]]), RangeError);
  assert.throws(() => checkKeptRolls([[1, 1, 1], [1, 1, 1], [1]]), RangeError);
});

test('punishStep: f dice are set aside', () => {
  assert.deepEqual(punishStep(6, 2), { inHand: 4, ended: false, reprise: false });
});
test('punishStep: zero f ends the punishment', () => {
  assert.deepEqual(punishStep(4, 0), { inHand: 4, ended: true, reprise: false });
});
test('punishStep: all dice in hand are f -> take the six back', () => {
  assert.deepEqual(punishStep(2, 2), { inHand: 6, ended: false, reprise: true });
});
test('punishStep: more f than dice in hand throws', () => {
  assert.throws(() => punishStep(3, 4), RangeError);
  assert.throws(() => punishStep(3, -1), RangeError);
});

test('cascade: overflow passes to the following player', () => {
  const r = cascade(state({ a: 30, b: 5, c: 30 }), 'a', 12);
  assert.deepEqual(r.hits, [{ playerId: 'b', dmg: 5, killed: true }, { playerId: 'c', dmg: 7, killed: false }]);
  assert.equal(r.leftover, 0);
});
test('cascade: never comes back to the thrower', () => {
  const r = cascade(state({ a: 3, b: 4, c: 2 }), 'a', 40);
  assert.deepEqual(r.hits, [{ playerId: 'b', dmg: 4, killed: true }, { playerId: 'c', dmg: 2, killed: true }]);
  assert.equal(r.leftover, 34);
});
test('cascade: skips eliminated players', () => {
  const r = cascade(state({ a: 30, b: 0, c: 10 }), 'a', 4);
  assert.deepEqual(r.hits, [{ playerId: 'c', dmg: 4, killed: false }]);
});

test('resolveTurn: dice mode derives total and punishment', () => {
  const ev = resolveTurn(state({ a: 30, b: 30 }), {
    playerId: 'a', mode: 'dice', rolls: [[6, 6], [6, 6], [5, 5]], punishRolls: [2, 1, 0], at: AT,
  });
  assert.equal(ev.total, 34);
  assert.equal(ev.outcome, 'over');
  assert.equal(ev.fCount, 3);
  assert.equal(ev.damage, 12);
  assert.equal(ev.gainF, 4);
  assert.equal(ev.selfDelta, 4);
  assert.deepEqual(ev.hits, [{ playerId: 'b', dmg: 12, killed: false }]);
  assert.equal(ev.at, AT);
});

test('replay: under-30 loss is clamped at 0 and eliminates', () => {
  const ids = ['a', 'b', 'c'];
  // a: 6 -> 6 pts ; b 30 ; c 30 ; a scores 20 at 6 pts -> clamped to 0
  const turns = playQuick(ids, [[6], [30], [30], [20]]);
  const s = replay(ids, turns);
  assert.equal(s.points.a, 0);
  assert.ok(!s.aliveIds.includes('a'));
  assert.equal(turns[3].selfKilled, true);
});

test('replay: turn order skips eliminated players', () => {
  const ids = ['a', 'b', 'c'];
  // a hits b for 30 (quick: 36, five 6s) -> b eliminated; next player must be c
  const turns = playQuick(ids, [[36, 5]]);
  const s = replay(ids, turns);
  assert.equal(s.points.b, 0);
  assert.equal(s.currentIdx, 2);
  assert.equal(s.turnNumber, 2);
});

test('replay: punishment bigger than everyone left -> thrower wins, nothing negative', () => {
  const ids = ['a', 'b', 'c'];
  const turns = playQuick(ids, [[6], [6], [6], [27], [28], [26], [36, 7]]);
  const before = replay(ids, turns.slice(0, -1));
  assert.deepEqual(before.points, { a: 3, b: 4, c: 2 });
  const s = replay(ids, turns);
  assert.equal(s.winnerId, 'a');
  assert.deepEqual(s.points, { a: 9, b: 0, c: 0 });
});

test('replay: undo after a win restores the eliminated players', () => {
  const ids = ['a', 'b', 'c'];
  const turns = playQuick(ids, [[6], [6], [6], [27], [28], [26], [36, 7]]);
  const s = replay(ids, turns.slice(0, -1));
  assert.equal(s.winnerId, null);
  assert.equal(s.points.b, 4);
  assert.equal(s.points.c, 2);
  assert.equal(s.currentIdx, 0);
});

test('v2.1: a punishment may stop without a zero roll once every opponent is out', () => {
  const ev = resolveTurn(state({ a: 30, b: 30 }), {
    playerId: 'a', mode: 'dice', rolls: [[6, 6, 6, 6, 6, 6]], punishRolls: [5], at: AT,
  });
  assert.equal(ev.damage, 30);
  assert.deepEqual(ev.hits, [{ playerId: 'b', dmg: 30, killed: true }]);
});

test('v2.1: an unfinished punishment is still refused while an opponent stands', () => {
  assert.throws(() => resolveTurn(state({ a: 30, b: 30, c: 30 }), {
    playerId: 'a', mode: 'dice', rolls: [[6, 6, 6, 6, 6, 6]], punishRolls: [5], at: AT,
  }), RangeError);
});

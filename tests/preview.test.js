import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turnPreview } from '../src/engine/preview.js';

const state = (points, currentIdx = 0) => {
  const playerIds = Object.keys(points);
  return { playerIds, points: { ...points }, currentIdx, aliveIds: playerIds.filter((id) => points[id] > 0), winnerId: null, turnNumber: 1 };
};
const kinds = (r) => r.rows.map((x) => `${x.kind}:${x.playerId}`);

test('incomplete turn: only the thrower, no impact', () => {
  const r = turnPreview(state({ a: 30, b: 30 }), { playerId: 'a', total: null, punishSum: 0, inHand: null, punishing: false });
  assert.deepEqual(r.rows, [{ playerId: 'a', kind: 'thrower', from: 30, to: 30, tone: 'none', killed: false, threatBy: null }]);
  assert.equal(r.allOut, false);
});

test('under 30: loss, clamped at 0, killed', () => {
  const r = turnPreview(state({ a: 4, b: 30 }), { playerId: 'a', total: 20, punishSum: 0, inHand: null, punishing: false });
  assert.deepEqual(r.rows, [{ playerId: 'a', kind: 'thrower', from: 4, to: 0, tone: 'loss', killed: true, threatBy: null }]);
});

test('exactly 30: neutral', () => {
  const r = turnPreview(state({ a: 30, b: 30 }), { playerId: 'a', total: 30, punishSum: 0, inHand: null, punishing: false });
  assert.equal(r.rows[0].tone, 'same');
  assert.equal(r.rows[0].to, 30);
});

test('over 30 with no damage yet: thrower gains, first opponent shown without impact', () => {
  const r = turnPreview(state({ a: 30, b: 21, c: 26 }), { playerId: 'a', total: 32, punishSum: 0, inHand: 6, punishing: true });
  assert.deepEqual(r.rows[0], { playerId: 'a', kind: 'thrower', from: 30, to: 32, tone: 'gain', killed: false, threatBy: null });
  assert.deepEqual(r.rows[1], { playerId: 'b', kind: 'target', from: 21, to: 21, tone: 'none', killed: false, threatBy: null });
  assert.equal(r.rows.length, 2, '21 > 2 x 6: no threat');
});

test('cascade with a kill, then the next player is shown as next', () => {
  // face 5, three 5s = 15: b (9) dies, c takes 6
  const r = turnPreview(state({ a: 30, b: 9, c: 21, d: 26 }), { playerId: 'a', total: 35, punishSum: 3, inHand: 3, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b', 'target:c', 'threat:d']);
  assert.equal(r.rows[1].killed, true);
  assert.equal(r.rows[1].to, 0);
  assert.equal(r.rows[2].to, 15);
  assert.equal(r.rows[3].threatBy, 'c', '15 <= 5 x 3');
});

test('threat when the target can fall on the next roll', () => {
  const r = turnPreview(state({ a: 30, b: 9, c: 21 }), { playerId: 'a', total: 35, punishSum: 1, inHand: 5, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b', 'threat:c']);
  assert.equal(r.rows[2].tone, 'none');
  assert.equal(r.rows[2].threatBy, 'b');
});

test('no threat when the target is out of reach', () => {
  const r = turnPreview(state({ a: 30, b: 21, c: 21 }), { playerId: 'a', total: 32, punishSum: 2, inHand: 4, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b']);
});

test('next row after a kill that used the damage exactly', () => {
  const r = turnPreview(state({ a: 30, b: 5, c: 21 }), { playerId: 'a', total: 35, punishSum: 1, inHand: 5, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b', 'next:c']);
});

test('all opponents knocked out: allOut, no next or threat row', () => {
  const r = turnPreview(state({ a: 30, b: 3, c: 4, d: 2 }), { playerId: 'a', total: 36, punishSum: 2, inHand: 4, punishing: true });
  assert.equal(r.allOut, true);
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b', 'target:c', 'target:d']);
});

test('two players: the thrower is never threatened or next', () => {
  const r = turnPreview(state({ a: 30, b: 30 }), { playerId: 'a', total: 36, punishSum: 1, inHand: 5, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b']);
  const k = turnPreview(state({ a: 30, b: 6 }), { playerId: 'a', total: 36, punishSum: 1, inHand: 5, punishing: true });
  assert.deepEqual(kinds(k), ['thrower:a', 'target:b']);
  assert.equal(k.allOut, true);
});

test('eliminated players are skipped, the order follows the table', () => {
  const r = turnPreview(state({ a: 0, b: 30, c: 0, d: 10 }, 1), { playerId: 'b', total: 33, punishSum: 1, inHand: 5, punishing: true });
  assert.deepEqual(kinds(r), ['thrower:b', 'target:d']);
  assert.equal(r.rows[1].to, 7);
});

test('not punishing (review or quick entry): no threat row', () => {
  const r = turnPreview(state({ a: 30, b: 9, c: 21 }), { playerId: 'a', total: 35, punishSum: 1, inHand: null, punishing: false });
  assert.deepEqual(kinds(r), ['thrower:a', 'target:b']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pReach30, pExact30Best, pAtLeastOneFace, chanceKind } from '../src/engine/proba.js';

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('pReach30: no dice left', () => {
  assert.equal(pReach30(0, 30), 1);
  assert.equal(pReach30(0, 29), 0);
});
test('pReach30: one die left', () => {
  close(pReach30(1, 24), 1 / 6);
  assert.equal(pReach30(1, 23), 0);
  assert.equal(pReach30(1, 29), 1);
});
test('pExact30Best: one die left', () => {
  close(pExact30Best(1, 25), 1 / 6);
  assert.equal(pExact30Best(1, 30), 0);
});
test('pAtLeastOneFace(6) is about 0.6651', () => {
  assert.equal(Number(pAtLeastOneFace(6).toFixed(4)), 0.6651);
});
test('chanceKind thresholds', () => {
  assert.equal(chanceKind(0.999), 'sure');
  assert.equal(chanceKind(0), 'impossible');
  assert.equal(chanceKind(0.4213), 'pct');
});

// Independent brute force: ordered rolls (6^n) and bitmask subsets.
function bruteSolver(success) {
  const memo = new Map();
  const V = (n, t) => {
    if (n === 0) return success(t) ? 1 : 0;
    const key = `${n},${t}`;
    if (memo.has(key)) return memo.get(key);
    let sum = 0;
    const count = 6 ** n;
    for (let code = 0; code < count; code++) {
      const roll = [];
      let c = code;
      for (let i = 0; i < n; i++) { roll.push((c % 6) + 1); c = Math.floor(c / 6); }
      let best = 0;
      for (let mask = 1; mask < 1 << n; mask++) {
        let s = 0; let k = 0;
        for (let i = 0; i < n; i++) if (mask & (1 << i)) { s += roll[i]; k++; }
        best = Math.max(best, V(n - k, t + s));
      }
      sum += best;
    }
    const v = sum / count;
    memo.set(key, v);
    return v;
  };
  return V;
}

test('brute-force cross-check for 1 to 4 dice left', () => {
  const reach = bruteSolver((t) => t >= 30);
  const exact = bruteSolver((t) => t === 30);
  for (let n = 1; n <= 4; n++) {
    for (let t = 0; t <= 36 - n; t++) {
      close(pReach30(n, t), reach(n, t));
      close(pExact30Best(n, t), exact(n, t));
    }
  }
});

test('pReach30 from the start is strictly between 0 and 1', () => {
  const p = pReach30(6, 0);
  console.log(`pReach30(6,0) = ${p}  pExact30Best(6,0) = ${pExact30Best(6, 0)}`);
  assert.ok(p > 0 && p < 1);
});

test('final #9: tiny but possible chances are not shown as 0', () => {
  assert.equal(chanceKind(1 / 216), 'tiny');
  assert.equal(chanceKind(0.005), 'pct');
});

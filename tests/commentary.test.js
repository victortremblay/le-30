import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOMENTS, COMMENTS, pickComment, helpersFor } from '../src/engine/commentary.js';
import { LANGS, setLang, fmtPercent } from '../src/i18n/index.js';

const zero = () => ({
  gamesPlayed: 0, wins: 0, winRate: 0, turns: 0, avgTotal: 0, bestTotal: null, totals: {},
  exact30: 0, over30: 0, damageDealt: 0, biggestHit: 0, eliminationsCaused: 0, damageTaken: 0,
  punishAttempts: 0, punishSuccesses: 0, diceTurns: 0, faceCounts: [0, 0, 0, 0, 0, 0, 0], lastExact30At: null,
});
const ctxWith = (stats, extra = {}) => ({
  thrower: { name: 'Dave', stats: { ...zero(), ...stats } },
  victim: { name: 'Marie', stats: zero() },
  face: 4, inHand: 6, total: 34, remaining: 0, pReach: null, damage: null, ...extra,
});
/** Deterministic rng (mulberry32). */
const seeded = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};

test('every moment has at least 3 templates in each language', () => {
  for (const lang of LANGS) {
    for (const m of MOMENTS) {
      const n = COMMENTS[lang].filter((c) => c.moment === m).length;
      assert.ok(n >= 3, `${lang}/${m} has ${n}`);
    }
  }
});

test('template ids are unique per language', () => {
  for (const lang of LANGS) {
    const ids = COMMENTS[lang].map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, lang);
  }
});

test('under 5 punishment attempts, no punishStart text shows a percentage', () => {
  const ctx = ctxWith({ punishAttempts: 4, punishSuccesses: 1 });
  for (const lang of LANGS) {
    const h = helpersFor(lang);
    for (const c of COMMENTS[lang].filter((x) => x.moment === 'punishStart' && x.when(ctx))) {
      assert.ok(!c.text(ctx, h).includes('%'), `${lang}/${c.id}: ${c.text(ctx, h)}`);
    }
  }
});

test('French success-rate line matches the spec example', () => {
  setLang('fr');
  const ctx = ctxWith({ punishAttempts: 10, punishSuccesses: 3 });
  const texts = COMMENTS.fr.filter((c) => c.moment === 'punishStart' && c.when(ctx)).map((c) => c.text(ctx, helpersFor('fr')));
  assert.ok(texts.includes(`${fmtPercent(0.3)} du temps, Dave a réussi à faire perdre des points !`), texts.join('\n'));
});

test('pickComment avoids repeating the last comment', () => {
  const ctx = ctxWith({ punishAttempts: 10, punishSuccesses: 3 });
  for (const lang of LANGS) {
    const rng = seeded(42);
    let last = null;
    for (let i = 0; i < 50; i++) {
      const c = pickComment(lang, 'punishStart', ctx, rng, last);
      assert.ok(c, 'a comment applies');
      assert.notEqual(c.id, last);
      last = c.id;
    }
  }
});

test('pickComment returns null for an unknown moment', () => {
  assert.equal(pickComment('fr', 'nope', ctxWith({})), null);
});

test('no template throws for a brand-new player with no victim', () => {
  const contexts = [
    ctxWith({}, { victim: null }),
    ctxWith({}, { victim: null, pReach: 0, total: 8, remaining: 1 }),
    ctxWith({}, { victim: null, pReach: 0.5, total: 20, remaining: 3, damage: 0 }),
    ctxWith({}, { victim: null, pReach: 1, total: 30, remaining: 0, damage: 20, face: 6 }),
  ];
  for (const lang of LANGS) {
    const h = helpersFor(lang);
    for (const ctx of contexts) {
      for (const c of COMMENTS[lang]) {
        if (c.when(ctx)) {
          const s = c.text(ctx, h);
          assert.equal(typeof s, 'string');
          assert.ok(!/undefined|NaN|null|\{\w+\}/.test(s), `${lang}/${c.id}: ${s}`);
        }
      }
    }
  }
});

test('final #9: badShape never shows a rounded "0 %" for a possible outcome', () => {
  const ctx = ctxWith({}, { pReach: 1 / 216, total: 12, remaining: 3 });
  for (const lang of LANGS) {
    const h = helpersFor(lang);
    for (const c of COMMENTS[lang].filter((x) => x.moment === 'badShape' && x.when(ctx))) {
      assert.doesNotMatch(c.text(ctx, h), /(^|\D)0[   ]?%/, `${lang}/${c.id}`);
    }
  }
});

test('final #7: elimination stats include the current turn, so the count is exact', () => {
  // At the elimination moment, eliminationsCaused already counts this knockout.
  const ctx = ctxWith({ eliminationsCaused: 3 }, { victim: { name: 'Marie', stats: zero() } });
  const h = helpersFor('fr');
  const killer = COMMENTS.fr.find((c) => c.id === 'el.killer');
  assert.ok(killer.when(ctx));
  assert.match(killer.text(ctx, h), /sorti 3 joueurs/);
  assert.equal(killer.when(ctxWith({ eliminationsCaused: 2 }, { victim: { name: 'Marie', stats: zero() } })), false);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGS, detectLang, setLang, getLang, t, tn, plural, fmtPercent, fmtChance, fmtDate,
} from '../src/i18n/index.js';
import fr from '../src/i18n/fr.js';
import en from '../src/i18n/en.js';
import es from '../src/i18n/es.js';

test('LANGS', () => assert.deepEqual(LANGS, ['fr', 'en', 'es']));

test('detectLang: prefix match with French fallback', () => {
  assert.equal(detectLang('es-MX'), 'es');
  assert.equal(detectLang('en-CA'), 'en');
  assert.equal(detectLang('fr-CA'), 'fr');
  assert.equal(detectLang('de'), 'fr');
  assert.equal(detectLang(undefined), 'fr');
});

test('French formatting', () => {
  setLang('fr');
  assert.equal(getLang(), 'fr');
  assert.match(fmtPercent(0.3), /^30[  ]%$/);
  assert.equal(fmtChance(0.999), 'Assuré');
  assert.equal(fmtChance(0), 'Impossible');
  assert.match(fmtChance(0.42), /^42[  ]%$/);
});

test('English formatting', () => {
  setLang('en');
  assert.equal(fmtPercent(0.3), '30%');
  assert.equal(t('chance.sure'), 'Sure thing');
  assert.equal(fmtDate('2026-11-01T20:00:00.000Z'), 'Nov 1, 2026');
  setLang('fr');
});

test('t: placeholders and unknown keys', () => {
  setLang('fr');
  assert.equal(t('x.unknown'), 'x.unknown');
  assert.equal(t('setup.up', { name: 'Dave' }), 'Monter Dave');
});

test('t: falls back to French when a key is missing in the current language', () => {
  setLang('en');
  en['tmp.onlyfr'] = undefined;
  fr['tmp.onlyfr'] = 'Seulement en français';
  assert.equal(t('tmp.onlyfr'), 'Seulement en français');
  delete fr['tmp.onlyfr'];
  delete en['tmp.onlyfr'];
  setLang('fr');
});

test('plural picks the right form', () => {
  for (const lang of LANGS) {
    setLang(lang);
    assert.equal(plural(1, { one: 'one', other: 'other' }), 'one');
    assert.equal(plural(2, { one: 'one', other: 'other' }), 'other');
  }
  setLang('fr');
});

const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('parity: en and es have exactly the keys and placeholders of fr', () => {
  for (const [name, dict] of [['en', en], ['es', es]]) {
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(fr).sort(), `${name} keys differ from fr`);
    for (const k of Object.keys(fr)) {
      assert.equal(placeholders(dict[k]), placeholders(fr[k]), `${name}:${k} placeholders differ`);
      assert.ok(String(dict[k]).trim().length > 0, `${name}:${k} is empty`);
    }
  }
});

test('final #9: fmtChance shows "< 1 %" for tiny chances', () => {
  setLang('fr');
  assert.match(fmtChance(1 / 216), /^< 1[  ]%$/);
  setLang('en');
  assert.equal(fmtChance(1 / 216), '< 1%');
  setLang('fr');
});

test('minor #11: tn picks the singular or plural key', () => {
  setLang('fr');
  assert.match(tn('game.prev.under', 1, { name: 'Anne', total: 29 }), /perd 1 point\./);
  assert.match(tn('game.prev.under', 2, { name: 'Anne', total: 28 }), /perd 2 points\./);
  setLang('en');
  assert.match(tn('game.prev.under', 1, { name: 'Anne', total: 29 }), /loses 1 point\./);
  setLang('fr');
});

test('minor #16: test-only and unused keys are gone', () => {
  for (const k of ['test.hello', 'common.soon', 'game.title']) assert.equal(k in fr, false, k);
});

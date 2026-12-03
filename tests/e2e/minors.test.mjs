// Regression tests for the "null" on the Players screen and the deferred minor findings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

const quickTurn = async (page, total, f) => {
  await page.click(tid('quick-switch'));
  await page.fill(tid('quick-total'), String(total));
  if (f !== undefined) await page.fill(tid('quick-f'), String(f));
  await page.click(tid('turn-validate'));
};
const start = async (page, names, mode) => {
  for (const n of names) await addProfile(page, n);
  if (mode) await page.click(tid(`mode-${mode}`));
  await page.click(tid('setup-start'));
};
const screenText = (page) => page.textContent('#screen');

test('no screen shows a stray "null" or "undefined"', async () => {
  const { browser, page, errors } = await openApp();
  try {
    const check = async (where) => assert.doesNotMatch(await screenText(page), /\bnull\b|\bundefined\b|NaN/, where);
    await check('setup empty');
    await page.click(tid('nav-profiles'));
    await check('players empty');
    await addProfile(page, 'Anne');
    await addProfile(page, 'Ben');
    await check('players with profiles, none archived');
    await page.click(tid('nav-stats'));
    await check('stats empty');
    await page.click(tid('nav-settings'));
    await check('settings');
    await page.click(tid('nav-game'));
    await page.locator(tid('setup-pick'), { hasText: 'Anne' }).click();
    await page.locator(tid('setup-pick'), { hasText: 'Ben' }).click();
    await check('setup');
    await page.click(tid('setup-start'));
    await check('game');
    await quickTurn(page, 24);
    await page.click(tid('nav-stats'));
    await check('stats');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('minor #8: undoing a turn asks first', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await quickTurn(page, 24);
    await page.click(tid('undo-turn'));
    await page.click(tid('confirm-no'));
    assert.equal(await page.locator('.log li').count(), 1);
    await page.click(tid('undo-turn'));
    await page.click(tid('confirm-yes'));
    assert.equal(await page.locator('.log li').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('minor #10: the ± buttons work on an empty quick field', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('quick-switch'));
    await page.fill(tid('quick-total'), '');
    await page.click(`${tid('quick-total')} ~ button`);
    assert.equal(await page.inputValue(tid('quick-total')), '7');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('minor #11 and #12: singular loss, and self-elimination shows the real loss', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('quick-switch'));
    await page.fill(tid('quick-total'), '29');
    assert.match(await page.textContent(tid('turn-preview')), /perd 1 point\./);
    await page.fill(tid('quick-total'), '6');
    await page.click(tid('turn-validate')); // Anne: 30 -> 6
    await quickTurn(page, 30); // Ben
    await page.click(tid('quick-switch'));
    await page.fill(tid('quick-total'), '20'); // would lose 10, has 6
    const preview = await page.textContent(tid('turn-preview'));
    assert.match(preview, /perd 6 points/);
    assert.match(preview, /élimin/i);
    await page.click(tid('turn-validate'));
    assert.match(await page.textContent('.log li'), /−6/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('minor #15: quick-mode games get punishment comments', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben'], 'quick');
    await page.fill(tid('quick-total'), '34');
    assert.equal(await page.getAttribute(tid('comment'), 'data-moment'), 'punishStart');
    await page.fill(tid('quick-f'), '1');
    await page.click(tid('turn-validate'));
    assert.equal(await page.getAttribute(tid('comment'), 'data-moment'), 'punishEnd');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('minor #13 and #16: merge asks first, repeated Replace taps show one confirmation', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('nav-settings'));
    const json = await page.inputValue(tid('export-text'));
    await page.fill(tid('import-text'), json);
    await page.click(tid('import-analyze'));
    await page.click(tid('import-merge'));
    assert.ok(await page.isVisible(tid('confirm-yes')), 'merge asks for confirmation');
    await page.click(tid('confirm-no'));
    await page.click(tid('import-replace'));
    await page.click(tid('import-replace'), { force: true }).catch(() => {});
    assert.equal(await page.locator(tid('confirm-yes')).count(), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

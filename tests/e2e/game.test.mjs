import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

const pts = async (page, name) => Number(await page.locator(tid('score-row'), { hasText: name }).locator(tid('score-pts')).textContent());
const keep = async (page, faces) => {
  for (const f of faces) await page.click(tid(`face-${f}`));
  await page.click(tid('roll-confirm'));
};
const quickTurn = async (page, total, f) => {
  await page.click(tid('quick-switch'));
  await page.fill(tid('quick-total'), String(total));
  if (f !== undefined) await page.fill(tid('quick-f'), String(f));
  await page.click(tid('turn-validate'));
};

test('dice-by-dice turns, punishment, quick fallback, win and undo', async () => {
  const { browser, page, errors } = await openApp();
  try {
    for (const n of ['Anne', 'Ben', 'Cleo']) await addProfile(page, n);
    await page.click(tid('setup-start'));
    await page.waitForSelector(tid('game'));
    assert.match(await page.textContent(tid('current-player')), /Anne/);
    assert.ok((await page.textContent(tid('comment'))).length > 0, 'a turnStart comment is shown');

    // Anne: 6,6 then 5 then 6,4 then 3 = 30
    await keep(page, [6, 6]);
    assert.equal((await page.textContent(tid('tray-total'))).trim(), '12');
    assert.ok(await page.isVisible(tid('chance-line')));
    await keep(page, [5]);
    // Faces are limited by dice left: 3 dice left, so after three taps the buttons lock.
    await page.click(tid('face-6')); await page.click(tid('face-4'));
    await page.click(tid('roll-undo'));
    assert.equal(await page.locator(`${tid('open-roll')} .die`).count(), 1);
    await page.click(tid('face-4'));
    await page.click(tid('roll-confirm'));
    await keep(page, [3]);
    assert.equal((await page.textContent(tid('tray-total'))).trim(), '30');
    await page.click(tid('turn-validate'));
    assert.equal(await pts(page, 'Anne'), 30);
    assert.match(await page.textContent(tid('current-player')), /Ben/);

    // Ben: 34, punishment 2 -> 1 -> 0 on Cleo
    await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [5, 5]);
    assert.equal((await page.textContent(tid('in-hand'))).trim(), '6');
    await page.click(tid('punish-plus')); await page.click(tid('punish-plus'));
    await page.click(tid('punish-confirm'));
    assert.equal((await page.textContent(tid('in-hand'))).trim(), '4');
    await page.click(tid('punish-plus'));
    await page.click(tid('punish-confirm'));
    await page.click(tid('punish-confirm')); // zero ends it
    assert.match(await page.textContent(tid('turn-preview')), /12/);
    await page.click(tid('turn-validate'));
    assert.equal(await pts(page, 'Cleo'), 18);
    assert.equal(await pts(page, 'Ben'), 34);

    // Cleo: quick entry for this turn only, 36 with five 6s = 30 on Anne -> eliminated
    await quickTurn(page, 36, 5);
    assert.equal(await pts(page, 'Anne'), 0);
    assert.equal(await pts(page, 'Cleo'), 24);
    // Next turn is Ben (Anne skipped) and is back in dice mode
    assert.match(await page.textContent(tid('current-player')), /Ben/);
    assert.ok(await page.isVisible(tid('face-1')));

    // Ben finishes Cleo: 36 with four 6s = 24
    await quickTurn(page, 36, 4);
    await page.waitForSelector(tid('winner'));
    assert.match(await page.textContent(tid('winner')), /Ben/);

    await page.click(tid('undo-turn'));
    await page.click(tid('confirm-yes'));
    assert.equal(await page.isVisible(tid('winner')), false);
    assert.equal(await pts(page, 'Cleo'), 24);
    assert.match(await page.textContent(tid('current-player')), /Ben/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('punishment reprise: all dice in hand are f', async () => {
  const { browser, page, errors } = await openApp();
  try {
    // Three players, so 36 points knock out Ben but not everyone (v2.1 stops a punishment once all are out).
    for (const n of ['Anne', 'Ben', 'Cleo']) await addProfile(page, n);
    await page.click(tid('setup-start'));
    await keep(page, [6, 6, 6, 6, 6, 6]); // 36 -> target 6
    for (let i = 0; i < 6; i++) await page.click(tid('punish-plus'));
    assert.equal(await page.isDisabled(tid('punish-plus')), true, 'cannot exceed dice in hand');
    await page.click(tid('punish-confirm'));
    assert.equal((await page.textContent(tid('in-hand'))).trim(), '6');
    assert.ok(await page.isVisible(tid('reprise')));
    await page.click(tid('punish-confirm')); // zero
    await page.click(tid('turn-validate')); // 36: Ben (30) out, Cleo takes 6
    assert.equal(Number(await page.locator(tid('score-row'), { hasText: 'Ben' }).locator(tid('score-pts')).textContent()), 0);
    assert.equal(Number(await page.locator(tid('score-row'), { hasText: 'Cleo' }).locator(tid('score-pts')).textContent()), 24);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// v2.1: score panel, automatic end of punishment, "same situation" line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

const keep = async (page, faces) => {
  for (const f of faces) await page.click(tid(`face-${f}`));
  await page.click(tid('roll-confirm'));
};
const rows = (page) => page.locator(`${tid('panel-row')}:visible`);
const kinds = async (page) => rows(page).evaluateAll((els) => els.map((e) => e.dataset.kind));
const start = async (page, names) => {
  for (const n of names) await addProfile(page, n);
  await page.click(tid('setup-start'));
};

test('panel: thrower, impact on the last die, targets and threat during punishment, open view', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben', 'Cleo']);
    assert.deepEqual(await kinds(page), ['thrower']);
    assert.match(await rows(page).first().textContent(), /Anne.*30/s);

    await keep(page, [6, 5]); await keep(page, [4, 4]); await keep(page, [3]);
    assert.doesNotMatch(await rows(page).first().textContent(), /−/, 'no impact before the last die');
    await keep(page, [2]);
    assert.match(await rows(page).first().textContent(), /24.*−6/s);
    await page.click(tid('turn-validate'));

    // Ben: 34, hunting 4s on Cleo
    await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [5, 5]);
    assert.deepEqual(await kinds(page), ['thrower', 'target']);
    assert.match(await rows(page).nth(0).textContent(), /Ben.*34.*\+4/s);
    await page.click(tid('punish-plus')); await page.click(tid('punish-plus'));
    await page.click(tid('punish-confirm'));
    assert.match(await rows(page).nth(1).textContent(), /Cleo.*22.*−8/s);
    assert.deepEqual(await kinds(page), ['thrower', 'target'], '22 > 4 x 4: nobody threatened yet');
    for (let i = 0; i < 4; i++) await page.click(tid('punish-plus'));
    await page.click(tid('punish-confirm')); // all 4 in hand: back to 6 dice, Cleo at 6
    assert.deepEqual(await kinds(page), ['thrower', 'target', 'threat']);
    assert.match(await rows(page).nth(2).textContent(), /Anne/);

    // Open: only the full scoreboard
    await page.click(tid('panel-toggle'));
    assert.equal(await page.getAttribute(tid('panel-toggle'), 'aria-expanded'), 'true');
    assert.equal(await rows(page).count(), 0);
    assert.equal(await page.locator(`${tid('score-row')}:visible`).count(), 3);
    assert.match(await page.locator(tid('score-row'), { hasText: 'Cleo' }).textContent(), /30.*→ 6/s);
    await page.click(tid('panel-toggle'));
    assert.equal(await page.locator(`${tid('score-row')}:visible`).count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('punishment stops by itself once the last opponent is out', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await keep(page, [6, 6, 6, 6, 6, 6]); // 36, hunting 6s
    for (let i = 0; i < 5; i++) await page.click(tid('punish-plus'));
    await page.click(tid('punish-confirm')); // 30 on Ben: out
    assert.equal(await page.locator(tid('punish-confirm')).count(), 0, 'no more punishment rolls');
    assert.ok(await page.isVisible(tid('all-out')));
    await page.click(tid('turn-validate'));
    await page.waitForSelector(tid('winner'));
    assert.match(await page.textContent(tid('winner')), /Anne/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('same situation: no line the first time, the record the second time', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [4]); // (1,28)
    assert.equal(await page.locator(tid('situation-line')).count(), 0, 'first time at 28 with one die');
    await keep(page, [1]); // 29: missed
    await page.click(tid('turn-validate'));
    await page.click(tid('quick-switch')); await page.fill(tid('quick-total'), '30'); await page.click(tid('turn-validate'));
    await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [4]);
    assert.match(await page.textContent(tid('situation-line')), /Anne.*coup manqué 1 fois sur 1/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('final: the panel follows a total typed in quick entry', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('quick-switch'));
    await page.fill(tid('quick-total'), '24');
    assert.match(await rows(page).first().textContent(), /24.*−6/s);
    await page.fill(tid('quick-total'), '34');
    await page.fill(tid('quick-f'), '3');
    assert.deepEqual(await kinds(page), ['thrower', 'target']);
    assert.match(await rows(page).nth(1).textContent(), /Ben.*18.*−12/s);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

const keep = async (page, faces) => {
  for (const f of faces) await page.click(tid(`face-${f}`));
  await page.click(tid('roll-confirm'));
};

async function playShortGame(page) {
  for (const n of ['Anne', 'Ben']) await addProfile(page, n);
  await page.click(tid('setup-start'));
  await page.click(tid('quick-switch'));
  await page.fill(tid('quick-total'), '30');
  await page.click(tid('turn-validate'));
  await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [5, 5]);
  await page.click(tid('punish-plus')); await page.click(tid('punish-plus')); await page.click(tid('punish-confirm'));
  await page.click(tid('punish-plus')); await page.click(tid('punish-confirm'));
  await page.click(tid('punish-confirm'));
  await page.click(tid('turn-validate'));
}

test('stats, export/import, language', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await page.click(tid('nav-stats'));
    await page.waitForSelector(tid('stats-empty'));

    await page.click(tid('nav-game'));
    await playShortGame(page);

    await page.click(tid('nav-stats'));
    await page.locator(tid('stats-pick'), { hasText: 'Ben' }).click();
    assert.match(await page.textContent(tid('stat-punish')), /1\s*\/\s*1/);
    assert.match(await page.textContent(tid('stat-biggest')), /12/);
    assert.ok(await page.isVisible(tid('histogram')));
    assert.match(await page.textContent(tid('faces-caption')), /1/);
    assert.equal(await page.locator(tid('history-row')).count(), 1);

    // Export, then import the same data with merge: counts unchanged.
    await page.click(tid('nav-settings'));
    const summaryBefore = await page.textContent(tid('data-summary'));
    const json = await page.inputValue(tid('export-text'));
    await page.fill(tid('import-text'), json);
    await page.click(tid('import-analyze'));
    assert.ok(await page.isVisible(tid('import-merge')));
    await page.click(tid('import-merge'));
    await page.click(tid('confirm-yes'));
    assert.equal(await page.textContent(tid('data-summary')), summaryBefore);

    // Bad JSON: clear error, nothing changes.
    await page.fill(tid('import-text'), '{"x":1}');
    await page.click(tid('import-analyze'));
    assert.match(await page.textContent(tid('import-error')), /ne vient pas de l'app/);
    assert.equal(await page.isVisible(tid('import-merge')), false);

    // Replace asks for confirmation; cancelling keeps the data.
    await page.fill(tid('import-text'), JSON.stringify({ schemaVersion: 1, profiles: [], games: [], current: null }));
    await page.click(tid('import-analyze'));
    await page.click(tid('import-replace'));
    assert.ok(await page.isVisible(tid('confirm-yes')));
    await page.click(tid('confirm-no'));
    assert.equal(await page.textContent(tid('data-summary')), summaryBefore);

    // Language: English sticks after reload, Auto follows the phone.
    await page.click(tid('lang-en'));
    assert.match(await page.textContent(tid('nav-game')), /Game/);
    assert.match(await page.textContent(tid('nav-settings')), /Settings/);
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.match(await page.textContent(tid('nav-profiles')), /Players/);
    await page.click(tid('nav-settings'));
    await page.click(tid('lang-auto'));
    assert.match(await page.textContent(tid('nav-game')), /Partie/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Auto language with a Spanish phone shows Spanish', async () => {
  const { browser, page, errors } = await openApp({ locale: 'es-MX' });
  try {
    assert.match(await page.textContent(tid('nav-game')), /Partida/);
    assert.match(await page.textContent(tid('nav-settings')), /Ajustes/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

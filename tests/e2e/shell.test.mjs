import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

test('profiles, archived player hidden at setup, game resumes after reload', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await page.waitForSelector(tid('setup-empty'));
    await page.click(tid('nav-profiles'));
    for (const n of ['Dave', 'Marie', 'Luc']) await addProfile(page, n);
    assert.equal(await page.locator(tid('profile-row')).count(), 3);

    // Duplicate names are refused (case-insensitive)
    await addProfile(page, 'dave');
    assert.match(await page.textContent(tid('profile-error')), /Dave/);
    assert.equal(await page.locator(tid('profile-row')).count(), 3);

    await page.locator(tid('profile-row'), { hasText: 'Luc' }).locator(tid('profile-archive')).click();
    await page.click(tid('nav-game'));
    const available = await page.textContent(tid('setup-available'));
    assert.match(available, /Dave/);
    assert.match(available, /Marie/);
    assert.doesNotMatch(available, /Luc/);

    await page.locator(tid('setup-pick'), { hasText: 'Dave' }).click();
    assert.equal(await page.isDisabled(tid('setup-start')), true, 'needs two players');
    await page.locator(tid('setup-pick'), { hasText: 'Marie' }).click();
    await page.click(tid('setup-start'));
    await page.waitForSelector(tid('game'));

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector(tid('game'));
    assert.match(await page.textContent(tid('game')), /Dave/);
    assert.equal(await page.isVisible(tid('storage-banner')), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('storage blocked: warning banner, the game still starts', async () => {
  const { browser, page, errors } = await openApp({
    init: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }),
  });
  try {
    await page.waitForSelector(tid('storage-banner'));
    assert.match(await page.textContent(tid('storage-banner')), /ne seront pas conservées/);
    // Players added from the setup screen join the game directly.
    await addProfile(page, 'Dave');
    await addProfile(page, 'Marie');
    const selected = await page.textContent(tid('setup-selected'));
    assert.match(selected, /Dave/);
    assert.match(selected, /Marie/);
    await page.click(tid('setup-start'));
    await page.waitForSelector(tid('game'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

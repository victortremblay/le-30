// Regression tests for the final review findings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

const quickTurn = async (page, total, f) => {
  await page.click(tid('quick-switch'));
  await page.fill(tid('quick-total'), String(total));
  if (f !== undefined) await page.fill(tid('quick-f'), String(f));
  await page.click(tid('turn-validate'));
};
const start = async (page, names) => {
  for (const n of names) await addProfile(page, n);
  await page.click(tid('setup-start'));
};

test('final #1: an unfinished game can be abandoned', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await quickTurn(page, 24);
    await page.click(tid('abandon'));
    assert.ok(await page.isVisible(tid('confirm-yes')));
    await page.click(tid('confirm-yes'));
    await page.waitForSelector(tid('setup-start'));
    await page.click(tid('nav-stats'));
    assert.match(await page.textContent(tid('history-row')), /abandonnée/i);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('final #2: typing a total key by key keeps the right number', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('quick-switch'));
    const field = page.locator(tid('quick-total'));
    await field.click();
    await field.press('Control+A');
    await field.pressSequentially('35');
    assert.equal(await field.inputValue(), '35');
    assert.ok(await page.isVisible(tid('quick-f')));
    await field.press('Control+A');
    await field.pressSequentially('23');
    assert.equal(await field.inputValue(), '23');
    assert.match(await page.textContent(tid('turn-preview')), /23/);
    assert.equal(await page.isVisible(tid('quick-f')), false);
    await field.press('Control+A');
    await field.pressSequentially('31');
    await field.press('Backspace');
    await field.pressSequentially('4');
    assert.equal(await field.inputValue(), '34');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('final #3: unreadable saved data shows a warning and keeps a copy', async () => {
  const { browser, page, errors } = await openApp({
    init: () => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('le30-v2', '{"schemaVersion":1,"profiles":[],"games":[{"id":"x"}]}');
        sessionStorage.setItem('seeded', '1');
      }
    },
  });
  try {
    await page.waitForSelector(tid('storage-banner'));
    assert.match(await page.textContent(tid('storage-banner')), /illisibles/);
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('le30-v2.corrupt-')));
    assert.equal(keys.length, 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('final #5: a history line about the player shows during the turn', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    assert.equal(await page.isVisible(tid('history-line')), false, 'no history yet');
    await quickTurn(page, 33, 0);
    await quickTurn(page, 30);
    // Anne again: she has one turn on record (33)
    await page.click(tid('face-6'));
    await page.click(tid('roll-confirm'));
    assert.match(await page.textContent(tid('history-line')), /33/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('final #6: rematch needs two active players', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await start(page, ['Anne', 'Ben']);
    await page.click(tid('nav-profiles'));
    await page.locator(tid('profile-row'), { hasText: 'Ben' }).locator(tid('profile-archive')).click();
    await page.click(tid('nav-game'));
    await quickTurn(page, 36, 5); // Anne wins
    await page.waitForSelector(tid('winner'));
    assert.equal(await page.isDisabled(tid('rematch')), true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

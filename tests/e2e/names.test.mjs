// v2.1: first name, last name and nickname. The nickname is what the game shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid } from './helpers.mjs';

async function addPerson(page, first, last = '', nick = '') {
  await page.fill(tid('profile-name'), first);
  await page.fill(tid('profile-last'), last);
  await page.fill(tid('profile-nick'), nick);
  await page.click(tid('profile-add'));
}

test('names: full name on Players, nickname in the game and the stats picker', async () => {
  const { browser, page, errors } = await openApp();
  try {
    await page.click(tid('nav-profiles'));
    await addPerson(page, 'Dave', 'Tremblay', 'Le Requin');
    await addPerson(page, 'Marie', 'Roy');
    const dave = page.locator(tid('profile-row'), { hasText: 'Dave Tremblay' });
    assert.match(await dave.textContent(), /Dave Tremblay.*Le Requin/s);

    // The displayed name must stay unique, any case.
    await addPerson(page, 'Marc', '', 'le requin');
    assert.match(await page.textContent(tid('profile-error')), /Le Requin/);
    assert.equal(await page.locator(tid('profile-row')).count(), 2);

    // Edit: give Marie a nickname.
    await page.locator(tid('profile-row'), { hasText: 'Marie Roy' }).locator(tid('profile-edit')).click();
    await page.fill(tid('edit-nick'), 'Mimi');
    await page.click(tid('edit-save'));
    assert.match(await page.locator(tid('profile-row'), { hasText: 'Marie Roy' }).textContent(), /Mimi/);

    await page.click(tid('nav-game'));
    await page.locator(tid('setup-pick'), { hasText: 'Le Requin' }).click();
    await page.locator(tid('setup-pick'), { hasText: 'Mimi' }).click();
    await page.click(tid('setup-start'));
    assert.match(await page.textContent(tid('current-player')), /Le Requin/);
    assert.match(await page.locator(tid('panel-row')).first().textContent(), /Le Requin/);
    assert.doesNotMatch(await page.textContent('#screen'), /Tremblay/, 'the game shows nicknames only');

    await page.click(tid('quick-switch')); await page.fill(tid('quick-total'), '30'); await page.click(tid('turn-validate'));
    await page.click(tid('nav-stats'));
    assert.ok(await page.locator(tid('stats-pick'), { hasText: 'Le Requin' }).count());
    assert.match(await page.textContent(tid('stats-fullname')), /Dave Tremblay · Le Requin/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

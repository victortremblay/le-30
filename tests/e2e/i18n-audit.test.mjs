// v2.1: no French left on screen in Spanish or English, and the live comment follows a language switch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, tid, addProfile } from './helpers.mjs';

// Words that only French uses (none of them is a Spanish or English word).
const FRENCH = /\b(joueurs?|partie|dés|lancers?|pointage|Réglages|Valider|Annuler|punition|perd|gagne|fois|reçoit|menacée?|manqué|pogné|aucun|ça|déjà|Retirer|Confirmer|Touche|toute?|atteindre|gagné|c['’]est)\b/i;

const keep = async (page, faces) => {
  for (const f of faces) await page.click(tid(`face-${f}`));
  await page.click(tid('roll-confirm'));
};
const screenText = (page) => page.evaluate(() => [document.body.innerText,
  ...[...document.querySelectorAll('[aria-label],[placeholder]')].map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('placeholder') ?? ''}`)].join('\n'));

async function frenchOn(page, where, found) {
  for (const line of (await screenText(page)).split('\n')) {
    if (FRENCH.test(line)) found.push(`${where}: ${line.trim()}`);
  }
}

for (const locale of ['es-MX', 'en-CA']) {
  test(`no French on screen in ${locale}`, async () => {
    const { browser, page, errors } = await openApp({ locale });
    const found = [];
    try {
      await frenchOn(page, 'setup-empty', found);
      for (const n of ['Ana', 'Beto', 'Caro']) await addProfile(page, n);
      await frenchOn(page, 'setup', found);
      await page.click(tid('setup-start'));
      await frenchOn(page, 'turn start', found);
      await keep(page, [6, 6]); await keep(page, [6, 6]); await keep(page, [5]);
      await frenchOn(page, 'tense', found);
      await keep(page, [6]); // 35: punishment
      await frenchOn(page, 'punish', found);
      await page.click(tid('panel-toggle'));
      await frenchOn(page, 'panel open', found);
      await page.click(tid('panel-toggle'));
      await page.click(tid('punish-plus')); await page.click(tid('punish-confirm')); await page.click(tid('punish-confirm'));
      await frenchOn(page, 'review', found);
      await page.click(tid('turn-validate'));
      await page.click(tid('quick-switch')); await page.fill(tid('quick-total'), '20');
      await frenchOn(page, 'quick', found);
      await page.click(tid('turn-validate'));
      for (const tab of ['stats', 'profiles', 'settings']) {
        await page.click(tid(`nav-${tab}`));
        await frenchOn(page, tab, found);
      }
      assert.deepEqual(found, []);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

test('switching language mid-turn translates the live comment', async () => {
  const { browser, page, errors } = await openApp({ locale: 'fr-CA' });
  try {
    for (const n of ['Ana', 'Beto']) await addProfile(page, n);
    await page.click(tid('setup-start'));
    await keep(page, [6, 6]);
    const moment = await page.getAttribute(tid('comment'), 'data-moment');
    await page.click(tid('nav-settings'));
    await page.click(tid('lang-es'));
    await page.click(tid('nav-game'));
    const text = await page.textContent(tid('comment'));
    assert.doesNotMatch(text, FRENCH, text);
    assert.equal(await page.getAttribute(tid('comment'), 'data-moment'), moment, 'same moment, new language');
    assert.equal(await page.getAttribute(tid('comment'), 'data-lang'), 'es', 'the comment was picked again in Spanish');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// Réglages: language, storage use, export and import.
import { t, fmtNumber, plural } from '../i18n/index.js';
import { exportJSON, parseImport, mergeDB, sizeBytes } from '../store.js';
import { h, confirmInline } from './dom.js';

const LANG_OPTIONS = [['auto', null], ['fr', 'fr'], ['en', 'en'], ['es', 'es']];
const LANG_NAMES = { fr: 'Français', en: 'English', es: 'Español' };

function dataSummary(db) {
  const kb = sizeBytes(db) / 1024;
  const players = db.profiles.length;
  const games = db.games.length + (db.current ? 1 : 0);
  return t('settings.summary', {
    kb: fmtNumber(kb, kb < 10 ? 1 : 0),
    players: t(plural(players, { one: 'settings.player1', other: 'settings.playerN' }), { n: players }),
    games: t(plural(games, { one: 'settings.game1', other: 'settings.gameN' }), { n: games }),
  });
}

export function render(app, root) {
  const rerender = () => app.render();

  const langSeg = h('div', { class: 'seg seg4', role: 'group', 'aria-label': t('settings.lang') },
    LANG_OPTIONS.map(([id, value]) => h('button', {
      type: 'button', dataset: { testid: `lang-${id}` }, 'aria-pressed': String((app.db.settings.lang ?? null) === value),
      lang: value ?? null,
      onclick: () => { app.db.settings.lang = value; app.save(); rerender(); },
    }, value ? LANG_NAMES[value] : t('settings.langAuto'))));

  // Export
  const exportText = h('textarea', { id: 'export-text', readonly: true, rows: '4', dataset: { testid: 'export-text' }, 'aria-label': t('settings.export') });
  exportText.value = exportJSON(app.db);
  const copyStatus = h('span', { class: 'muted small', 'aria-live': 'polite' });
  const copy = () => {
    const fallback = () => { exportText.focus(); exportText.select(); copyStatus.textContent = t('settings.selected'); };
    try {
      navigator.clipboard.writeText(exportText.value).then(() => { copyStatus.textContent = t('settings.copied'); }, fallback);
    } catch { fallback(); }
  };

  // Import
  const importText = h('textarea', { id: 'import-text', rows: '4', dataset: { testid: 'import-text' }, placeholder: t('settings.importPlaceholder'), 'aria-label': t('settings.import') });
  const result = h('div', { class: 'import-result', 'aria-live': 'polite' });
  const analyze = () => {
    const r = parseImport(importText.value);
    if (!r.ok) {
      result.replaceChildren(h('p', { class: 'error', dataset: { testid: 'import-error' } }, t(r.error)));
      return;
    }
    const doMerge = () => {
      app.db = mergeDB(app.db, r.db);
      app.save();
      rerender();
    };
    const doReplace = async () => {
      const ok = await confirmInline(result, t('settings.replaceConfirm'), t('settings.replace'));
      if (!ok) return;
      app.db = { ...r.db, settings: app.db.settings };
      app.save();
      rerender();
    };
    result.replaceChildren(
      h('p', null, t('settings.found', { players: r.summary.profiles, games: r.summary.games })),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn-primary grow', dataset: { testid: 'import-merge' }, onclick: doMerge }, t('settings.merge')),
        h('button', { type: 'button', class: 'grow', dataset: { testid: 'import-replace' }, onclick: doReplace }, t('settings.replace'))),
      h('p', { class: 'muted small' }, t('settings.mergeHelp')));
  };

  root.append(
    h('h1', null, t('settings.title')),
    h('section', { class: 'panel' }, h('h2', null, t('settings.lang')), langSeg,
      h('p', { class: 'muted small' }, t('settings.langHelp'))),
    h('section', { class: 'panel' }, h('h2', null, t('settings.data')),
      h('p', { dataset: { testid: 'data-summary' } }, dataSummary(app.db)),
      h('p', { class: 'muted small' }, t('settings.dataHelp'))),
    h('section', { class: 'panel' }, h('h2', null, t('settings.export')),
      h('p', { class: 'muted small' }, t('settings.exportHelp')),
      exportText,
      h('div', { class: 'row' }, h('button', { type: 'button', dataset: { testid: 'export-copy' }, onclick: copy }, t('settings.copy')), copyStatus)),
    h('section', { class: 'panel' }, h('h2', null, t('settings.import')),
      importText,
      h('button', { type: 'button', dataset: { testid: 'import-analyze' }, onclick: analyze }, t('settings.analyze')),
      result),
  );
}

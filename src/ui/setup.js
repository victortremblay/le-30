// Nouvelle partie: pick and order players, choose the input mode, start.
import { t } from '../i18n/index.js';
import { newId } from '../store.js';
import { h, die, dot } from './dom.js';
import { profileForm } from './profiles.js';

// Selection survives re-renders of this screen during the session.
let selected = null;
let mode = 'dice';

function defaultSelection(app) {
  const last = [...app.db.games].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
  const ok = (id) => app.db.profiles.some((p) => p.id === id && !p.archived);
  return last ? last.playerIds.filter(ok) : [];
}

export function startGame(app, playerIds, gameMode) {
  app.db.current = {
    id: newId(), startedAt: new Date().toISOString(), endedAt: null, mode: gameMode,
    playerIds: [...playerIds], winnerId: null, turns: [],
  };
  app.save();
  app.go('game');
}

export function render(app, root) {
  const byId = (id) => app.db.profiles.find((p) => p.id === id);
  if (selected === null) selected = defaultSelection(app);
  selected = selected.filter((id) => byId(id) && !byId(id).archived);
  const rerender = () => render(app, root);
  root.replaceChildren();

  const active = app.db.profiles.filter((p) => !p.archived);
  const head = h('div', { class: 'head' }, die(5, 'red'), h('h1', null, t('setup.title')));
  const form = profileForm(app, (p) => { selected.push(p.id); rerender(); });

  if (!active.length) {
    root.append(head,
      h('section', { class: 'panel empty', dataset: { testid: 'setup-empty' } },
        die(6, 'red big-die'),
        h('h2', null, t('setup.empty.title')),
        h('p', { class: 'muted' }, t('setup.empty.body'))),
      form);
    return;
  }

  const move = (i, d) => { const j = i + d; [selected[i], selected[j]] = [selected[j], selected[i]]; rerender(); };
  const selectedList = h('div', { class: 'list', dataset: { testid: 'setup-selected' } },
    selected.length ? selected.map((id, i) => {
      const p = byId(id);
      return h('div', { class: 'item' },
        h('span', { class: 'order' }, i + 1), dot(p.color), h('span', { class: 'name' }, p.name),
        h('button', { type: 'button', class: 'btn-ghost btn-icon', 'aria-label': t('setup.up', { name: p.name }), disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
        h('button', { type: 'button', class: 'btn-ghost btn-icon', 'aria-label': t('setup.down', { name: p.name }), disabled: i === selected.length - 1, onclick: () => move(i, 1) }, '↓'),
        h('button', { type: 'button', class: 'btn-ghost btn-icon', 'aria-label': t('setup.remove', { name: p.name }), onclick: () => { selected.splice(i, 1); rerender(); } }, '✕'));
    }) : h('p', { class: 'muted' }, t('setup.pickHint')));

  const avail = active.filter((p) => !selected.includes(p.id));
  const availList = h('div', { class: 'chips', dataset: { testid: 'setup-available' } },
    avail.length ? avail.map((p) => h('button', {
      type: 'button', class: 'chip', dataset: { testid: 'setup-pick' }, onclick: () => { selected.push(p.id); rerender(); },
    }, dot(p.color), p.name)) : h('p', { class: 'muted small' }, t('setup.allPicked')));

  const modeBtn = (m) => h('button', { type: 'button', 'aria-pressed': String(mode === m), dataset: { testid: `mode-${m}` }, onclick: () => { mode = m; rerender(); } }, t(`setup.mode.${m}`));
  const canStart = selected.length >= 2;

  root.append(head,
    h('section', { class: 'panel' }, h('h2', null, t('setup.order')), selectedList),
    h('section', { class: 'panel' }, h('h2', null, t('setup.available')), availList),
    form,
    h('section', { class: 'panel' }, h('h2', null, t('setup.mode')),
      h('div', { class: 'seg', role: 'group', 'aria-label': t('setup.mode') }, modeBtn('dice'), modeBtn('quick')),
      h('p', { class: 'muted small' }, t(`setup.mode.${mode}.help`))),
    h('button', { type: 'button', class: 'btn-primary', dataset: { testid: 'setup-start' }, disabled: !canStart,
      onclick: () => { const ids = [...selected]; selected = null; startGame(app, ids, mode); } },
    canStart ? t('setup.start') : t('setup.needTwo')),
  );
}

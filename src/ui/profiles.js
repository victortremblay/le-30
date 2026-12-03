// Joueurs screen, plus the add-player form shared with the setup screen.
import { t } from '../i18n/index.js';
import { newId } from '../store.js';
import { h, dot, PLAYER_COLORS, colorVar } from './dom.js';

const sameName = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Validates and creates a profile. Returns {profile} or {error}. */
export function createProfile(app, name, color) {
  const clean = name.trim();
  if (!clean) return { error: t('players.err.empty') };
  const clash = app.db.profiles.find((p) => sameName(p.name, clean));
  if (clash) return { error: t('players.err.dup', { name: clash.name }) };
  const profile = { id: newId(), name: clean, color, archived: false, createdAt: new Date().toISOString() };
  app.db.profiles.push(profile);
  app.save();
  return { profile };
}

function nextColor(app) {
  const used = new Set(app.db.profiles.filter((p) => !p.archived).map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[app.db.profiles.length % PLAYER_COLORS.length];
}

/** Name + color form. onAdded(profile) runs after a successful add. */
export function profileForm(app, onAdded) {
  let color = nextColor(app);
  const input = h('input', { type: 'text', id: 'profile-name', maxlength: '24', autocomplete: 'off',
    placeholder: t('players.namePlaceholder'), dataset: { testid: 'profile-name' }, 'aria-label': t('players.namePlaceholder') });
  const err = h('p', { class: 'error', dataset: { testid: 'profile-error' }, role: 'alert', hidden: true });
  const swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': t('players.color') });
  const paint = () => swatches.replaceChildren(...PLAYER_COLORS.map((c) => h('button', {
    type: 'button', class: 'swatch', style: { '--c': colorVar(c) }, 'aria-label': t(`color.${c}`),
    'aria-pressed': String(c === color), onclick: () => { color = c; paint(); },
  })));
  paint();
  const submit = () => {
    const r = createProfile(app, input.value, color);
    if (r.error) { err.textContent = r.error; err.hidden = false; input.focus(); return; }
    err.hidden = true;
    input.value = '';
    onAdded(r.profile);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  return h('div', { class: 'panel' },
    h('h2', null, t('players.add')),
    h('div', { class: 'row' }, h('div', { class: 'grow' }, input),
      h('button', { type: 'button', class: 'btn-primary btn-small', dataset: { testid: 'profile-add' }, onclick: submit }, t('players.addBtn'))),
    swatches, err);
}

function row(app, p, root) {
  const nameEl = h('span', { class: 'name' }, p.name);
  const actions = h('div', { class: 'row' });
  const showActions = () => actions.replaceChildren(
    h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'profile-rename' }, onclick: startRename }, t('players.rename')),
    h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'profile-archive' }, onclick: toggle },
      p.archived ? t('players.restore') : t('players.archive')));
  function toggle() { p.archived = !p.archived; app.save(); render(app, root); }
  function startRename() {
    const input = h('input', { type: 'text', id: `rename-${p.id}`, value: p.name, maxlength: '24', 'aria-label': t('players.rename') });
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const ok = () => {
      const v = input.value.trim();
      const clash = app.db.profiles.find((o) => o.id !== p.id && sameName(o.name, v));
      if (!v) { err.textContent = t('players.err.empty'); err.hidden = false; return; }
      if (clash) { err.textContent = t('players.err.dup', { name: clash.name }); err.hidden = false; return; }
      p.name = v; app.save(); render(app, root);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') render(app, root); });
    nameEl.replaceChildren(input, err);
    actions.replaceChildren(
      h('button', { type: 'button', class: 'btn-small', onclick: ok }, t('common.save')),
      h('button', { type: 'button', class: 'btn-ghost btn-small', onclick: () => render(app, root) }, t('common.cancel')));
    input.focus();
  }
  showActions();
  return h('div', { class: `item${p.archived ? ' archived' : ''}`, dataset: { testid: 'profile-row' } }, dot(p.color), nameEl, actions);
}

export function render(app, root) {
  root.replaceChildren();
  const active = app.db.profiles.filter((p) => !p.archived);
  const archived = app.db.profiles.filter((p) => p.archived);
  // append() would print null as the text "null": drop the empty optional section.
  root.append(...[
    h('h1', null, t('players.title')),
    profileForm(app, () => render(app, root)),
    h('section', { class: 'panel' }, h('h2', null, t('players.active')),
      active.length ? h('div', { class: 'list' }, active.map((p) => row(app, p, root))) : h('p', { class: 'muted' }, t('players.none'))),
    archived.length ? h('section', { class: 'panel' }, h('h2', null, t('players.archived')),
      h('p', { class: 'muted small' }, t('players.archivedHelp')),
      h('div', { class: 'list' }, archived.map((p) => row(app, p, root)))) : null,
  ].filter(Boolean));
}

// Joueurs screen, plus the add-player form shared with the setup screen.
import { t } from '../i18n/index.js';
import { newId } from '../store.js';
import { h, dot, PLAYER_COLORS, colorVar } from './dom.js';
import { normalizeProfile, fullName, profileError } from '../people.js';

/** Validates and creates a profile from {firstName, lastName, nickname}. Returns {profile} or {error}. */
export function createProfile(app, fields, color) {
  const bad = profileError(app.db.profiles, fields);
  if (bad) return { error: t(bad.key, bad.vars) };
  const profile = normalizeProfile({ id: newId(), ...fields, color, archived: false, createdAt: new Date().toISOString() });
  app.db.profiles.push(profile);
  app.save();
  return { profile };
}

function nextColor(app) {
  const used = new Set(app.db.profiles.filter((p) => !p.archived).map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[app.db.profiles.length % PLAYER_COLORS.length];
}

/** First name, last name and nickname inputs. ids: {first, last, nick}; values: current fields. */
function nameFields(ids, values, onEnter) {
  const input = (id, testid, value, placeholder, maxlength) => {
    const el = h('input', { type: 'text', id, maxlength, autocomplete: 'off', value: value ?? '', placeholder,
      dataset: { testid }, 'aria-label': placeholder });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } });
    return el;
  };
  const first = input(ids.first, ids.firstTest, values.firstName, t('players.firstPlaceholder'), '24');
  const last = input(ids.last, ids.lastTest, values.lastName, t('players.lastPlaceholder'), '32');
  const nick = input(ids.nick, ids.nickTest, values.nickname, t('players.nickPlaceholder'), '20');
  const read = () => ({ firstName: first.value, lastName: last.value, nickname: nick.value });
  const el = h('div', { class: 'namegrid' }, first, last, nick);
  return { el, read, first, clear: () => { first.value = ''; last.value = ''; nick.value = ''; } };
}

/** Add-player form (Players and setup screens). onAdded(profile) runs after a successful add. */
export function profileForm(app, onAdded) {
  let color = nextColor(app);
  const err = h('p', { class: 'error', dataset: { testid: 'profile-error' }, role: 'alert', hidden: true });
  const swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': t('players.color') });
  const paint = () => swatches.replaceChildren(...PLAYER_COLORS.map((c) => h('button', {
    type: 'button', class: 'swatch', style: { '--c': colorVar(c) }, 'aria-label': t(`color.${c}`),
    'aria-pressed': String(c === color), onclick: () => { color = c; paint(); },
  })));
  paint();
  const submit = () => {
    const r = createProfile(app, fields.read(), color);
    if (r.error) { err.textContent = r.error; err.hidden = false; fields.first.focus(); return; }
    err.hidden = true;
    fields.clear();
    onAdded(r.profile);
  };
  const fields = nameFields({ first: 'profile-name', firstTest: 'profile-name', last: 'profile-last', lastTest: 'profile-last', nick: 'profile-nick', nickTest: 'profile-nick' }, {}, submit);
  return h('div', { class: 'panel' },
    h('h2', null, t('players.add')),
    fields.el,
    h('p', { class: 'muted small' }, t('players.nickHelp')),
    h('div', { class: 'row' }, swatches,
      h('button', { type: 'button', class: 'btn-primary btn-small', dataset: { testid: 'profile-add' }, onclick: submit }, t('players.addBtn'))),
    err);
}

function row(app, p, root) {
  const nameEl = h('span', { class: 'name' }, h('span', null, fullName(p)),
    p.nickname ? h('span', { class: 'nick' }, p.nickname) : null);
  const actions = h('div', { class: 'row' });
  const showActions = () => actions.replaceChildren(
    h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'profile-edit' }, onclick: startEdit }, t('players.edit')),
    h('button', { type: 'button', class: 'btn-ghost btn-small', dataset: { testid: 'profile-archive' }, onclick: toggle },
      p.archived ? t('players.restore') : t('players.archive')));
  function toggle() { p.archived = !p.archived; app.save(); render(app, root); }
  function startEdit() {
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    const ok = () => {
      const values = fields.read();
      const bad = profileError(app.db.profiles, values, p.id);
      if (bad) { err.textContent = t(bad.key, bad.vars); err.hidden = false; return; }
      Object.assign(p, normalizeProfile({ ...p, ...values }));
      app.save();
      render(app, root);
    };
    const fields = nameFields({ first: `edit-first-${p.id}`, firstTest: 'edit-first', last: `edit-last-${p.id}`, lastTest: 'edit-last', nick: `edit-nick-${p.id}`, nickTest: 'edit-nick' }, p, ok);
    nameEl.replaceChildren(fields.el, err);
    actions.replaceChildren(
      h('button', { type: 'button', class: 'btn-small', dataset: { testid: 'edit-save' }, onclick: ok }, t('common.save')),
      h('button', { type: 'button', class: 'btn-ghost btn-small', onclick: () => render(app, root) }, t('common.cancel')));
    fields.first.focus();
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

// Tiny DOM helpers.
import { t } from '../i18n/index.js';

/** h('button', {class:'x', onclick, dataset:{testid:'y'}, 'aria-label': '…'}, 'text', child, [more]) */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Die face drawn with pips. */
export function die(face, cls = '') {
  return h('span', { class: `die ${cls}`, 'data-f': String(face), role: 'img', 'aria-label': String(face) },
    ...Array.from({ length: 9 }, () => h('i')));
}

/** In-page confirmation (confirm() does not work in the artifact viewer). */
export function confirmInline(container, message, confirmLabel) {
  return new Promise((resolve) => {
    const done = (v) => { box.remove(); resolve(v); };
    const yes = h('button', { class: 'btn-primary btn-small', dataset: { testid: 'confirm-yes' }, onclick: () => done(true) }, confirmLabel);
    const box = h('div', { class: 'confirm', role: 'alertdialog' },
      h('p', null, message),
      yes,
      h('button', { class: 'btn-ghost btn-small', dataset: { testid: 'confirm-no' }, onclick: () => done(false) }, t('common.cancel')));
    container.append(box);
    yes.focus();
  });
}

export const PLAYER_COLORS = ['red', 'orange', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'];
export const colorVar = (c) => `var(--pc-${PLAYER_COLORS.includes(c) ? c : 'red'})`;
export const dot = (color) => h('span', { class: 'dot', style: { '--c': colorVar(color) }, 'aria-hidden': 'true' });

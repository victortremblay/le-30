// Réglages screen — placeholder until Task 9.
import { t } from '../i18n/index.js';
import { h } from './dom.js';

export function render(app, root) {
  root.append(h('h1', null, t('nav.settings')), h('p', { class: 'muted' }, t('common.soon')));
}

// Game screen — placeholder until Task 8.
import { t } from '../i18n/index.js';
import { h } from './dom.js';
import { nameOf } from '../engine/stats.js';

export function render(app, root) {
  const g = app.db.current;
  root.append(h('section', { class: 'panel', dataset: { testid: 'game' } },
    h('h1', null, t('game.title')),
    h('p', null, g.playerIds.map((id) => nameOf(app.db, id) ?? t('player.deleted')).join(', '))));
}

// Score panel: sticky at the top of the game screen. Closed, it shows the players the turn
// affects (from turnPreview); open, only the full scoreboard. Never both at once.
import { START_POINTS } from '../engine/rules.js';
import { nameOf } from '../engine/stats.js';
import { t } from '../i18n/index.js';
import { h, dot } from './dom.js';

const ARROW = 'M3 8h9M9 4.5 12.5 8 9 11.5';
const CHEVRON = 'M3 5.5 7 9.5 11 5.5';

function svgPath(d, size, cls) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d);
  svg.append(p);
  return svg;
}

const delta = (r) => (r.tone === 'same' ? '±0' : `${r.to > r.from ? '+' : '−'}${Math.abs(r.to - r.from)}`);

/** Role line under the name, from the preview row and the turn's total. */
function roleOf(r, ctx, name) {
  if (ctx.winnerId) return t('panel.winner');
  if (r.kind === 'thrower') {
    if (ctx.total === null) return t('panel.rolling', { n: ctx.rollNumber });
    if (ctx.total < 30) return r.killed ? `${t('panel.total', { total: ctx.total })} · ${t('game.out')}` : t('panel.total', { total: ctx.total });
    if (ctx.total === 30) return t('panel.exact');
    return t('panel.aim', { total: ctx.total, f: ctx.total - 30 });
  }
  if (r.kind === 'target') return r.killed ? t('game.out') : t('panel.target');
  if (r.kind === 'next') return t('panel.next');
  return t('panel.threat', { name });
}

/**
 * @param app
 * @param state  GameState (replay)
 * @param preview  turnPreview result, or null when the game is won
 * @param ctx {total:number|null, rollNumber:number, open:boolean, onToggle:()=>void}
 */
export function renderPanel(app, state, preview, ctx) {
  const profile = (id) => app.db.profiles.find((p) => p.id === id);
  const nameFor = (id) => nameOf(app.db, id) ?? t('player.deleted');
  const winnerId = state.winnerId;
  const rows = winnerId
    ? [{ playerId: winnerId, kind: 'thrower', from: state.points[winnerId], to: state.points[winnerId], tone: 'none', killed: false, threatBy: null }]
    : preview.rows;
  const rc = { ...ctx, winnerId };

  const rowEls = rows.map((r) => {
    const impact = r.tone !== 'none';
    return h('span', { class: `prow ${r.kind}`, dataset: { testid: 'panel-row', kind: r.kind } },
      dot(profile(r.playerId)?.color),
      h('span', { class: 'pname' },
        h('span', { class: 'pn' }, nameFor(r.playerId)),
        h('span', { class: 'prole' }, roleOf(r, rc, r.threatBy ? nameFor(r.threatBy) : ''))),
      impact ? h('span', { class: 'pfrom' }, String(r.from)) : null,
      impact ? svgPath(ARROW, 16, 'parrow') : null,
      h('span', { class: `pto ${r.tone}` }, String(r.to)),
      impact ? h('span', { class: `pchip ${r.tone}` }, delta(r)) : null);
  });

  // Projected points next to each player in the full list.
  const proj = {};
  for (const r of rows) if (r.tone !== 'none' && r.to !== r.from) proj[r.playerId] = r.to;
  const full = h('div', { class: 'pfull', hidden: !ctx.open },
    h('h2', null, t('panel.full')),
    state.playerIds.map((id, i) => {
      const p = state.points[id];
      const out = p <= 0;
      const cur = !winnerId && i === state.currentIdx;
      const pct = Math.max(0, Math.min(100, (p / START_POINTS) * 100));
      const level = pct <= 20 ? 'crit' : pct <= 50 ? 'low' : '';
      return h('div', { class: `p${cur ? ' cur' : ''}${out ? ' out' : ''}`, dataset: { testid: 'score-row' } },
        h('div', { class: 'nm' }, dot(profile(id)?.color), h('span', null, nameFor(id)),
          cur ? h('span', { class: 'tag' }, t('game.playing')) : null,
          out ? h('span', { class: 'tag o' }, t('game.out')) : null,
          winnerId === id ? h('span', { class: 'tag w' }, t('game.winnerTag')) : null),
        h('div', { class: 'pts' }, h('span', { dataset: { testid: 'score-pts' } }, String(p)),
          proj[id] !== undefined ? h('span', { class: 'proj' }, ` → ${proj[id]}`) : null),
        h('div', { class: 'bar' }, h('span', { class: level, style: { width: `${pct}%` } })));
    }));

  const label = ctx.open ? t('panel.close') : t('panel.open');
  const toggle = h('button', {
    type: 'button', class: 'ptoggle', dataset: { testid: 'panel-toggle' }, 'aria-expanded': String(ctx.open), onclick: ctx.onToggle,
  },
  ctx.open ? null : h('span', { class: 'prows' }, rowEls),
  h('span', { class: 'phandle' }, h('span', null, label), svgPath(CHEVRON, 14, ctx.open ? 'pchev up' : 'pchev')));

  return h('section', { class: 'scorepanel', dataset: { testid: 'game' } }, toggle, full);
}

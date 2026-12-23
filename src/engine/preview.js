// What the score panel shows during a turn: the thrower, the players the punishment reaches,
// and who could be reached on the next roll. Pure: derived from the game state and the turn so far.
import { cascade, classifyTotal } from './rules.js';

const row = (playerId, kind, from, to, tone, extra = {}) => ({ playerId, kind, from, to, tone, killed: false, threatBy: null, ...extra });

/** Next player still in the game after `fromId`, stopping before the thrower (damage never comes back to him). */
function nextAlive(state, fromId, throwerId) {
  const ids = state.playerIds;
  const start = ids.indexOf(fromId);
  for (let k = 1; k < ids.length; k++) {
    const id = ids[(start + k) % ids.length];
    if (id === throwerId) return null;
    if (state.points[id] > 0) return id;
  }
  return null;
}

/**
 * @param {import('./rules.js').GameState} state
 * @param {{playerId:string,total:number|null,punishSum:number,inHand:number|null,punishing:boolean}} t
 */
export function turnPreview(state, t) {
  const me = t.playerId;
  const pts = state.points[me];
  if (t.total === null || t.total === undefined) return { rows: [row(me, 'thrower', pts, pts, 'none')], allOut: false };
  const { outcome, face } = classifyTotal(t.total);
  if (outcome === 'under') {
    const to = Math.max(0, pts - (30 - t.total));
    return { rows: [row(me, 'thrower', pts, to, 'loss', { killed: to === 0 })], allOut: false };
  }
  if (outcome === 'exact') return { rows: [row(me, 'thrower', pts, pts, 'same')], allOut: false };

  const rows = [row(me, 'thrower', pts, pts + face, 'gain')];
  const { hits } = cascade(state, me, face * t.punishSum);
  for (const h of hits) {
    const from = state.points[h.playerId];
    rows.push(row(h.playerId, 'target', from, from - h.dmg, 'loss', { killed: h.killed }));
  }
  const first = nextAlive(state, me, me);
  if (!hits.length && first) rows.push(row(first, 'target', state.points[first], state.points[first], 'none'));

  const opponents = state.playerIds.filter((id) => id !== me && state.points[id] > 0).length;
  const allOut = opponents > 0 && hits.filter((h) => h.killed).length >= opponents;

  if (t.punishing && !allOut && first) {
    const last = hits.length ? hits[hits.length - 1] : { playerId: first, dmg: 0, killed: false };
    const nxt = nextAlive(state, last.playerId, me);
    if (nxt) {
      const left = state.points[last.playerId] - last.dmg;
      if (last.killed) rows.push(row(nxt, 'next', state.points[nxt], state.points[nxt], 'none'));
      else if (left <= face * (t.inHand ?? 0)) {
        rows.push(row(nxt, 'threat', state.points[nxt], state.points[nxt], 'none', { threatBy: last.playerId }));
      }
    }
  }
  return { rows, allOut };
}

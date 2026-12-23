// Fun facts ("faits cocasses") derived from a player's turn history. Pure.
import { replay, punishStep } from './rules.js';
import { pReach30 } from './proba.js';
import { statesOf } from './situations.js';
import { MIN_SAMPLE } from './comments/common.js';

const allGames = (db) => (db.current ? [...db.games, db.current] : [...db.games]);

export const COMEBACK_BELOW = 0.1; // chance under this at some state, then 30 or more
export const COLLAPSE_ABOVE = 0.8; // chance at least this after a roll, then under 30 (above 0.9 cannot happen)

function reprisesOf(punishRolls) {
  let inHand = 6;
  let n = 0;
  for (const c of punishRolls) {
    const step = punishStep(inHand, c);
    if (step.reprise) n += 1;
    inHand = step.inHand;
  }
  return n;
}

export function playerFeats(db, playerId) {
  const f = {
    miracle6: { tries: 0, made: 0 }, comeback: 0, collapse: 0, grandSlam: 0, allAtOnce: 0,
    longestPunish: 0, reprises: 0, kamikaze: 0, closeCalls: 0, nemesis: null, avgRolls: null, style: null,
  };
  const dmgBy = {};
  let diceTurns = 0;
  let rolls = 0;
  for (const g of allGames(db)) {
    g.turns.forEach((ev, i) => {
      // Damage taken: who hit this player, and close calls (survived at 1 or 2 points).
      const mine = ev.hits.find((h) => h.playerId === playerId);
      if (mine) {
        dmgBy[ev.playerId] = (dmgBy[ev.playerId] ?? 0) + mine.dmg;
        const before = replay(g.playerIds, g.turns.slice(0, i)).points[playerId];
        const left = before - mine.dmg;
        if (left >= 1 && left <= 2) f.closeCalls += 1;
      }
      if (ev.playerId !== playerId) return;
      if (ev.total === 36) f.grandSlam += 1;
      if (ev.selfKilled) f.kamikaze += 1;
      if (ev.mode !== 'dice' || !ev.rolls) return;
      diceTurns += 1;
      rolls += ev.rolls.length;
      if (ev.rolls.length === 1) f.allAtOnce += 1;
      const states = statesOf(ev);
      const reached = ev.total >= 30;
      if (states.some((s) => s.remaining === 1 && s.total === 24)) {
        f.miracle6.tries += 1;
        if (reached) f.miracle6.made += 1;
      }
      const chances = states.map((s) => pReach30(s.remaining, s.total));
      if (reached && chances.some((p) => p < COMEBACK_BELOW)) f.comeback += 1;
      if (!reached && chances.slice(1).some((p) => p >= COLLAPSE_ABOVE)) f.collapse += 1;
      if (ev.punishRolls) {
        f.longestPunish = Math.max(f.longestPunish, ev.punishRolls.length);
        f.reprises += reprisesOf(ev.punishRolls);
      }
    });
  }
  const worst = Object.entries(dmgBy).sort((x, y) => y[1] - x[1])[0];
  if (worst) f.nemesis = { id: worst[0], dmg: worst[1] };
  if (diceTurns) f.avgRolls = rolls / diceTurns;
  // A label needs a real sample, like every other historical figure.
  if (diceTurns >= MIN_SAMPLE) f.style = f.avgRolls < 2.5 ? 'daredevil' : f.avgRolls > 3.5 ? 'careful' : 'middle';
  return f;
}

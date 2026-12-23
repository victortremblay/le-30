// "In the same situation": the states a player went through during dice-by-dice turns.
import { pReach30 } from './proba.js';

const allGames = (db) => (db.current ? [...db.games, db.current] : [...db.games]);

/** States before each roll of a dice turn: (6,0) then one after each confirmed roll but the last. */
export function statesOf(ev) {
  if (ev.mode !== 'dice' || !Array.isArray(ev.rolls)) return [];
  const out = [];
  let remaining = 6;
  let total = 0;
  for (const roll of ev.rolls) {
    out.push({ remaining, total });
    remaining -= roll.length;
    total += roll.reduce((a, b) => a + b, 0);
  }
  return out;
}

/** How many dice turns visited (remaining, total), and how many of those reached 30 or more. playerId null = everyone. */
export function situationRecord(db, playerId, remaining, total) {
  let n = 0;
  let reached = 0;
  for (const g of allGames(db)) {
    for (const ev of g.turns) {
      if (playerId !== null && ev.playerId !== playerId) continue;
      if (!statesOf(ev).some((s) => s.remaining === remaining && s.total === total)) continue;
      n += 1;
      if (ev.total >= 30) reached += 1;
    }
  }
  return { n, reached };
}

/** Tense moments, the only ones worth a "same situation" line. */
export function isTense(remaining, total) {
  if (remaining < 1) return false;
  return remaining <= 2 || pReach30(remaining, total) < 0.25;
}

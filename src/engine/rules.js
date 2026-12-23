// Rules of "le 30". Pure functions: no DOM, no storage, no clock.

/** @typedef {{id:string,name:string,color:string,archived:boolean,createdAt:string}} Profile */
/** @typedef {{playerId:string,mode:'dice'|'quick',rolls:number[][]|null,total:number,
 *   outcome:'under'|'exact'|'over',selfDelta:number,gainF:number|null,
 *   punishRolls:number[]|null,fCount:number,damage:number,
 *   hits:{playerId:string,dmg:number,killed:boolean}[],selfKilled:boolean,at:string}} TurnEvent */
/** @typedef {{id:string,startedAt:string,endedAt:string|null,mode:'dice'|'quick',
 *   playerIds:string[],winnerId:string|null,turns:TurnEvent[]}} GameRecord */
/** @typedef {{schemaVersion:1,profiles:Profile[],games:GameRecord[],current:GameRecord|null,
 *   settings:{lang:'fr'|'en'|'es'|null}}} DB */
/** @typedef {{playerIds:string[],points:Record<string,number>,currentIdx:number,
 *   aliveIds:string[],winnerId:string|null,turnNumber:number}} GameState */

export const START_POINTS = 30;
export const DICE = 6;

export function classifyTotal(total) {
  if (total < 30) return { outcome: 'under', selfDelta: total - 30, face: null };
  if (total === 30) return { outcome: 'exact', selfDelta: 0, face: null };
  const face = total - 30;
  return { outcome: 'over', selfDelta: face, face };
}

export function checkKeptRolls(rolls) {
  let total = 0;
  let kept = 0;
  for (const roll of rolls) {
    if (!Array.isArray(roll) || roll.length === 0) throw new RangeError('Each roll must keep at least one die');
    for (const f of roll) {
      if (!Number.isInteger(f) || f < 1 || f > 6) throw new RangeError(`Invalid face: ${f}`);
      total += f;
      kept += 1;
    }
  }
  if (kept > DICE) throw new RangeError('More than six dice kept');
  return { total, kept, remaining: DICE - kept, complete: kept === DICE };
}

export function punishStep(inHand, count) {
  if (!Number.isInteger(count) || count < 0 || count > inHand) {
    throw new RangeError(`Count ${count} not in 0..${inHand}`);
  }
  if (count === 0) return { inHand, ended: true, reprise: false };
  const left = inHand - count;
  if (left === 0) return { inHand: DICE, ended: false, reprise: true };
  return { inHand: left, ended: false, reprise: false };
}

/** Sum of f obtained over a punishment; throws if the sequence is not valid.
 *  A zero roll ends it, and only the last roll may be zero. The caller checks a sequence that
 *  stops without a zero (allowed only once every opponent is out): `ended` says which it is. */
function checkPunishRolls(punishRolls) {
  if (!Array.isArray(punishRolls) || punishRolls.length === 0) throw new RangeError('Punishment rolls missing');
  let inHand = DICE;
  let sum = 0;
  let ended = false;
  punishRolls.forEach((c, i) => {
    const step = punishStep(inHand, c);
    if (step.ended && i !== punishRolls.length - 1) throw new RangeError('Only the last punishment roll may be zero');
    ended = step.ended;
    sum += c;
    inHand = step.inHand;
  });
  return { sum, ended };
}

export function cascade(state, throwerId, damage) {
  const ids = state.playerIds;
  const from = ids.indexOf(throwerId);
  const hits = [];
  let left = damage;
  for (let k = 1; k < ids.length && left > 0; k++) {
    const id = ids[(from + k) % ids.length];
    const pts = state.points[id];
    if (pts <= 0) continue;
    const dmg = Math.min(left, pts);
    hits.push({ playerId: id, dmg, killed: dmg === pts });
    left -= dmg;
  }
  return { hits, leftover: left };
}

export function resolveTurn(state, input) {
  const { playerId, mode, at } = input;
  let total;
  let fCount = 0;
  if (mode === 'dice') {
    const k = checkKeptRolls(input.rolls);
    if (!k.complete) throw new RangeError('All six dice must be kept');
    total = k.total;
  } else if (mode === 'quick') {
    total = input.total;
    if (!Number.isInteger(total) || total < 6 || total > 36) throw new RangeError(`Invalid total ${total}`);
  } else {
    throw new RangeError(`Unknown mode ${mode}`);
  }
  const { outcome, selfDelta, face } = classifyTotal(total);
  let hits = [];
  let damage = 0;
  let punishRolls = null;
  if (outcome === 'over') {
    if (mode === 'dice') {
      punishRolls = [...input.punishRolls];
      const p = checkPunishRolls(punishRolls);
      fCount = p.sum;
      if (!p.ended) {
        // Cut short: valid only when the damage so far knocks out every opponent still standing.
        const standing = state.playerIds.filter((id) => id !== playerId && state.points[id] > 0).length;
        const killed = cascade(state, playerId, face * fCount).hits.filter((x) => x.killed).length;
        if (!standing || killed < standing) throw new RangeError('Punishment must end with a roll of zero');
      }
    } else {
      fCount = input.fCount ?? 0;
      if (!Number.isInteger(fCount) || fCount < 0) throw new RangeError(`Invalid f count ${fCount}`);
    }
    damage = face * fCount;
    hits = cascade(state, playerId, damage).hits;
  }
  const before = state.points[playerId];
  const selfKilled = outcome === 'under' && before + selfDelta <= 0;
  return {
    playerId, mode, rolls: mode === 'dice' ? input.rolls.map((r) => [...r]) : null,
    total, outcome, selfDelta, gainF: face, punishRolls, fCount: outcome === 'over' ? fCount : 0,
    damage, hits, selfKilled, at,
  };
}

export function replay(playerIds, turns) {
  const points = Object.fromEntries(playerIds.map((id) => [id, START_POINTS]));
  let currentIdx = 0;
  let winnerId = null;
  for (const ev of turns) {
    points[ev.playerId] = Math.max(0, points[ev.playerId] + ev.selfDelta);
    for (const h of ev.hits) points[h.playerId] = Math.max(0, points[h.playerId] - h.dmg);
    const alive = playerIds.filter((id) => points[id] > 0);
    if (alive.length <= 1) {
      winnerId = alive[0] ?? null;
      currentIdx = winnerId ? playerIds.indexOf(winnerId) : currentIdx;
      continue;
    }
    const from = playerIds.indexOf(ev.playerId);
    for (let k = 1; k <= playerIds.length; k++) {
      const j = (from + k) % playerIds.length;
      if (points[playerIds[j]] > 0) { currentIdx = j; break; }
    }
  }
  return {
    playerIds: [...playerIds], points, currentIdx,
    aliveIds: playerIds.filter((id) => points[id] > 0), winnerId, turnNumber: turns.length + 1,
  };
}

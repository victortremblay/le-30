// Statistics derived from the turn history (pure).

/** All games, finished first then the one in progress. */
const allGames = (db) => (db.current ? [...db.games, db.current] : [...db.games]);

export function nameOf(db, profileId) {
  return db.profiles.find((p) => p.id === profileId)?.name ?? null;
}

export function playerStats(db, profileId) {
  const s = {
    gamesPlayed: 0, gamesFinished: 0, wins: 0, winRate: 0, turns: 0, avgTotal: 0, bestTotal: null, totals: {},
    exact30: 0, over30: 0, damageDealt: 0, biggestHit: 0, eliminationsCaused: 0, damageTaken: 0,
    punishAttempts: 0, punishSuccesses: 0, diceTurns: 0, faceCounts: [0, 0, 0, 0, 0, 0, 0], lastExact30At: null,
  };
  let finished = 0;
  let sum = 0;
  for (const g of allGames(db)) {
    if (!g.playerIds.includes(profileId)) continue;
    s.gamesPlayed += 1;
    if (g.endedAt && !g.abandoned) {
      finished += 1;
      if (g.winnerId === profileId) s.wins += 1;
    }
    for (const ev of g.turns) {
      for (const h of ev.hits) if (h.playerId === profileId) s.damageTaken += h.dmg;
      if (ev.playerId !== profileId) continue;
      s.turns += 1;
      sum += ev.total;
      s.totals[ev.total] = (s.totals[ev.total] ?? 0) + 1;
      if (s.bestTotal === null || ev.total > s.bestTotal) s.bestTotal = ev.total;
      if (ev.outcome === 'exact') {
        s.exact30 += 1;
        if (!s.lastExact30At || ev.at > s.lastExact30At) s.lastExact30At = ev.at;
      }
      if (ev.outcome === 'over') {
        s.over30 += 1;
        s.punishAttempts += 1;
        if (ev.damage > 0) s.punishSuccesses += 1;
        if (ev.damage > s.biggestHit) s.biggestHit = ev.damage;
        for (const h of ev.hits) {
          s.damageDealt += h.dmg;
          if (h.killed) s.eliminationsCaused += 1;
        }
      }
      if (ev.mode === 'dice' && ev.rolls) {
        s.diceTurns += 1;
        for (const roll of ev.rolls) for (const f of roll) s.faceCounts[f] += 1;
      }
    }
  }
  s.gamesFinished = finished;
  s.winRate = finished ? s.wins / finished : 0;
  s.avgTotal = s.turns ? sum / s.turns : 0;
  return s;
}

export function gameSummaries(db) {
  return allGames(db)
    .map((g) => ({
      id: g.id, startedAt: g.startedAt, endedAt: g.endedAt, mode: g.mode,
      playerNames: g.playerIds.map((id) => nameOf(db, id)),
      winnerName: g.winnerId ? nameOf(db, g.winnerId) : null,
      abandoned: !!g.abandoned,
      turnCount: g.turns.length,
    }))
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}

// Hand-built history used by stats and comment tests. Numbers in tests are worked out from this.
const ev = (o) => ({
  mode: 'quick', rolls: null, gainF: null, punishRolls: null, fCount: 0, damage: 0, hits: [], selfKilled: false, ...o,
});

export const T = {
  t1: '2026-11-01T20:01:00.000Z', t2: '2026-11-01T20:02:00.000Z', t3: '2026-11-01T20:03:00.000Z',
  t4: '2026-11-01T20:04:00.000Z', t5: '2026-11-01T20:05:00.000Z',
  t6: '2026-11-15T20:01:00.000Z', t7: '2026-11-15T20:02:00.000Z', t8: '2026-11-15T20:03:00.000Z',
};

export function fixtureDB() {
  return {
    schemaVersion: 1,
    settings: { lang: null },
    profiles: [
      { id: 'p1', name: 'David', color: 'red', archived: false, createdAt: '2026-10-01T00:00:00.000Z' },
      { id: 'p2', name: 'Marie', color: 'blue', archived: true, createdAt: '2026-10-01T00:00:00.000Z' },
      { id: 'p3', name: 'Luc', color: 'green', archived: false, createdAt: '2026-10-01T00:00:00.000Z' },
    ],
    games: [
      {
        id: 'g1', startedAt: '2026-11-01T20:00:00.000Z', endedAt: T.t5, mode: 'dice',
        playerIds: ['p1', 'p2', 'p3'], winnerId: 'p1',
        turns: [
          ev({ playerId: 'p1', mode: 'dice', rolls: [[6, 6], [6, 6], [5, 5]], total: 34, outcome: 'over', selfDelta: 4,
            gainF: 4, punishRolls: [2, 1, 0], fCount: 3, damage: 12, hits: [{ playerId: 'p2', dmg: 12, killed: false }], at: T.t1 }),
          ev({ playerId: 'p2', mode: 'dice', rolls: [[6, 6, 6], [5, 4], [3]], total: 30, outcome: 'exact', selfDelta: 0, at: T.t2 }),
          ev({ playerId: 'p3', total: 24, outcome: 'under', selfDelta: -6, at: T.t3 }),
          ev({ playerId: 'p1', total: 33, outcome: 'over', selfDelta: 3, gainF: 3, fCount: 0, damage: 0, at: T.t4 }),
          ev({ playerId: 'p1', total: 36, outcome: 'over', selfDelta: 6, gainF: 6, fCount: 7, damage: 42,
            hits: [{ playerId: 'p2', dmg: 18, killed: true }, { playerId: 'p3', dmg: 24, killed: true }], at: T.t5 }),
        ],
      },
      {
        id: 'g2', startedAt: '2026-11-15T20:00:00.000Z', endedAt: T.t8, mode: 'quick',
        playerIds: ['p2', 'p3'], winnerId: 'p3',
        turns: [
          ev({ playerId: 'p2', total: 6, outcome: 'under', selfDelta: -24, at: T.t6 }),
          ev({ playerId: 'p3', total: 30, outcome: 'exact', selfDelta: 0, at: T.t7 }),
          ev({ playerId: 'p2', total: 20, outcome: 'under', selfDelta: -10, selfKilled: true, at: T.t8 }),
        ],
      },
    ],
    current: null,
  };
}

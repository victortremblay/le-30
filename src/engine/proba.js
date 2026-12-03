// Exact probabilities for a turn of "le 30" (pure).
// V(n,t): chance of success with n dice left and t already kept, playing the best choice
// (at least one die kept per roll).

const FACT = [1, 1, 2, 6, 24, 120, 720];

/** All outcomes of rolling n dice, as face counts [c1..c6] with their number of orderings. */
function outcomes(n) {
  const out = [];
  const counts = [0, 0, 0, 0, 0, 0];
  const rec = (face, left) => {
    if (face === 5) {
      counts[5] = left;
      const denom = counts.reduce((d, c) => d * FACT[c], 1);
      out.push({ counts: [...counts], ways: FACT[n] / denom });
      return;
    }
    for (let c = 0; c <= left; c++) { counts[face] = c; rec(face + 1, left - c); }
  };
  rec(0, n);
  return out;
}
const OUTCOMES = [0, 1, 2, 3, 4, 5, 6].map(outcomes);

/** Distinct non-empty sub-multisets of a roll, as {k: dice kept, s: their sum}. */
function keeps(counts) {
  const res = [];
  const rec = (face, k, s) => {
    if (face === 6) { if (k > 0) res.push({ k, s }); return; }
    for (let c = 0; c <= counts[face]; c++) rec(face + 1, k + c, s + c * (face + 1));
  };
  rec(0, 0, 0);
  return res;
}

function makeSolver(success) {
  const memo = new Map();
  const V = (n, t) => {
    if (n === 0) return success(t) ? 1 : 0;
    const key = n * 100 + t;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let v = 0;
    for (const { counts, ways } of OUTCOMES[n]) {
      let best = 0;
      for (const { k, s } of keeps(counts)) {
        const x = V(n - k, t + s);
        if (x > best) best = x;
        if (best === 1) break;
      }
      v += ways * best;
    }
    v /= 6 ** n; // divide once so certain outcomes sum to exactly 1
    memo.set(key, v);
    return v;
  };
  return V;
}

const reach = makeSolver((t) => t >= 30);
const exact = makeSolver((t) => t === 30);

export const pReach30 = (remaining, total) => reach(remaining, total);
export const pExact30Best = (remaining, total) => exact(remaining, total);
export const pAtLeastOneFace = (n) => 1 - (5 / 6) ** n;

/** 'sure' | 'impossible' | 'tiny' (possible but under 0.5 %) | 'pct' */
export function chanceKind(p) {
  if (p > 0.995) return 'sure';
  if (p === 0) return 'impossible';
  if (p < 0.005) return 'tiny'; // would round to "0 %" although it can happen
  return 'pct';
}

// Shared conditions for the comment banks.
import { pAtLeastOneFace, pExact30Best } from '../proba.js';

export const MIN_SAMPLE = 5;
export const enoughPunish = (s) => s.punishAttempts >= MIN_SAMPLE;
export const punishRate = (s) => (s.punishAttempts ? s.punishSuccesses / s.punishAttempts : 0);
export const enoughTurns = (s) => s.turns >= MIN_SAMPLE;
export const exactRate = (s) => (s.turns ? s.exact30 / s.turns : 0);
export const overRate = (s) => (s.turns ? s.over30 / s.turns : 0);
export const theoryHit = () => pAtLeastOneFace(6);
export const theoryExact = () => pExact30Best(6, 0);
export const hasP = (c) => typeof c.pReach === 'number';
export const selfOut = (c) => c.victim && c.victim.name === c.thrower.name;

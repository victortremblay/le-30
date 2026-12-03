// Live comments: picks a teasing line for a moment of the turn.
// Stats in the context describe the history BEFORE the current turn.
// Exception: for 'elimination', stats already include the turn that caused it, and ctx.victim is the eliminated player.
import { localeOf } from '../i18n/index.js';
import fr from './comments/fr.js';
import en from './comments/en.js';
import es from './comments/es.js';

export const MOMENTS = ['turnStart', 'rolling', 'badShape', 'exact30', 'punishStart', 'punishReprise', 'punishEnd', 'elimination'];
export const COMMENTS = { fr, en, es };

/** Minimum number of occurrences before a historical percentage is shown. */
export const MIN_SAMPLE = 5;

/** Formatting helpers bound to one language, passed to every template's text(). */
export function helpersFor(lang) {
  const locale = localeOf(lang);
  const pr = new Intl.PluralRules(locale);
  return {
    pct: (p) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(p),
    num: (n, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n),
    plural: (n, one, other) => (pr.select(n) === 'one' ? one : other),
  };
}

export function pickComment(lang, moment, ctx, rng = Math.random, lastId = null) {
  const bank = COMMENTS[lang] ?? COMMENTS.fr;
  const ok = bank.filter((c) => c.moment === moment && c.when(ctx));
  if (!ok.length) return null;
  const pool = ok.length > 1 ? ok.filter((c) => c.id !== lastId) : ok;
  const c = pool[Math.floor(rng() * pool.length) % pool.length];
  return { id: c.id, text: c.text(ctx, helpersFor(lang)) };
}

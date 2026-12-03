// Languages: dictionaries, detection and locale-aware formatting.
import { chanceKind } from '../engine/proba.js';
import { localeOf } from '../engine/locales.js';
import fr from './fr.js';
import en from './en.js';
import es from './es.js';

export const LANGS = ['fr', 'en', 'es'];
const DICTS = { fr, en, es };
let current = 'fr';

export function detectLang(navLang) {
  const prefix = String(navLang ?? '').slice(0, 2).toLowerCase();
  return LANGS.includes(prefix) ? prefix : 'fr';
}

export function setLang(lang) { current = LANGS.includes(lang) ? lang : 'fr'; }
export function getLang() { return current; }
export { localeOf };
export const getLocale = () => localeOf(current);

export function t(key, vars) {
  const raw = DICTS[current][key] ?? fr[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/** t() on `${key}.one` or `${key}.other`, with {n} filled in. */
export function tn(key, n, vars = {}) {
  return t(`${key}.${new Intl.PluralRules(getLocale()).select(n) === 'one' ? 'one' : 'other'}`, { n, ...vars });
}

export function plural(n, forms) {
  return new Intl.PluralRules(getLocale()).select(n) === 'one' ? forms.one : forms.other;
}

export function fmtPercent(p) {
  return new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(p);
}

export function fmtNumber(n, digits = 0) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits }).format(n);
}

export function fmtChance(p) {
  const kind = chanceKind(p);
  if (kind === 'sure') return t('chance.sure');
  if (kind === 'impossible') return t('chance.impossible');
  if (kind === 'tiny') return t('chance.tiny', { pct: fmtPercent(0.01) });
  return fmtPercent(p);
}

export function fmtDate(iso) {
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(iso));
}

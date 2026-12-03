// Locale used for number formatting in each language (engine-side, no UI dependency).
export const LOCALES = { fr: 'fr-CA', en: 'en', es: 'es' };
export const localeOf = (lang) => LOCALES[lang] ?? LOCALES.fr;

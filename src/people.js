// Player names: first name (required), last name and nickname (optional).
// `name` keeps the displayed name (nickname, else first name) so every screen can keep using it.

const clean = (s) => String(s ?? '').trim();

export const displayName = (p) => clean(p.nickname) || clean(p.firstName);
export const fullName = (p) => [clean(p.firstName), clean(p.lastName)].filter(Boolean).join(' ');
/** Same person when first and last names match, any case. Older profiles have only `name`. */
export const personKey = (p) => fullName({ firstName: p.firstName ?? p.name, lastName: p.lastName ?? '' }).toLocaleLowerCase();

/** Fills in the name fields of a profile saved before they existed, and refreshes `name`. */
export function normalizeProfile(p) {
  const out = { ...p, firstName: clean(p.firstName ?? p.name), lastName: clean(p.lastName), nickname: clean(p.nickname) };
  out.name = displayName(out);
  return out;
}

/** null when the fields are valid, else {key, vars?} for t(). selfId: the profile being edited. */
export function profileError(profiles, fields, selfId = null) {
  if (!clean(fields.firstName)) return { key: 'players.err.empty' };
  const shown = displayName(fields).toLocaleLowerCase();
  const clash = profiles.find((p) => p.id !== selfId && displayName(normalizeProfile(p)).toLocaleLowerCase() === shown);
  return clash ? { key: 'players.err.dup', vars: { name: displayName(normalizeProfile(clash)) } } : null;
}

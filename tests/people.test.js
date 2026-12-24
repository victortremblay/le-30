import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProfile, displayName, fullName, profileError, personKey } from '../src/people.js';

const P = (o) => ({ id: 'x', color: 'red', archived: false, createdAt: '2026-12-01T00:00:00.000Z', ...o });

test('an old profile (name only) becomes a first name, no last name, no nickname', () => {
  assert.deepEqual(normalizeProfile(P({ name: 'Dave' })), P({ name: 'Dave', firstName: 'Dave', lastName: '', nickname: '' }));
});

test('displayed name: the nickname if any, otherwise the first name', () => {
  assert.equal(displayName({ firstName: 'Dave', nickname: 'Le Requin' }), 'Le Requin');
  assert.equal(displayName({ firstName: 'Dave', nickname: '  ' }), 'Dave');
  assert.equal(normalizeProfile(P({ name: 'old', firstName: 'Dave', lastName: 'Tremblay', nickname: 'Le Requin' })).name, 'Le Requin');
});

test('full name joins first and last names', () => {
  assert.equal(fullName({ firstName: 'Dave', lastName: 'Tremblay' }), 'Dave Tremblay');
  assert.equal(fullName({ firstName: 'Dave', lastName: '' }), 'Dave');
});

test('profileError: first name required, displayed name unique (any case), own profile ignored', () => {
  const others = [P({ id: 'a', name: 'Dave', firstName: 'Dave', lastName: '', nickname: '' }), P({ id: 'b', name: 'Le Requin', firstName: 'Marc', lastName: '', nickname: 'Le Requin' })];
  assert.deepEqual(profileError(others, { firstName: ' ', lastName: '', nickname: 'X' }), { key: 'players.err.empty' });
  assert.deepEqual(profileError(others, { firstName: 'dave', lastName: 'Roy', nickname: '' }), { key: 'players.err.dup', vars: { name: 'Dave' } });
  assert.deepEqual(profileError(others, { firstName: 'Julie', lastName: '', nickname: 'le requin' }), { key: 'players.err.dup', vars: { name: 'Le Requin' } });
  assert.equal(profileError(others, { firstName: 'Dave', lastName: 'Roy', nickname: 'DR' }), null);
  assert.equal(profileError(others, { firstName: 'Dave', lastName: '', nickname: '' }, 'a'), null, 'editing yourself');
});

test('personKey matches first and last names, any case', () => {
  assert.equal(personKey({ firstName: 'Dave ', lastName: 'TREMBLAY' }), personKey({ firstName: 'dave', lastName: 'Tremblay' }));
  assert.notEqual(personKey({ firstName: 'Dave', lastName: 'Roy' }), personKey({ firstName: 'Dave', lastName: 'Tremblay' }));
});

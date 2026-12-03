import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});

test('minor #14: the engine only imports from the engine', () => {
  for (const f of files('src/engine')) {
    const imports = [...readFileSync(f, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const spec of imports) {
      const target = path.resolve(path.dirname(f), spec);
      assert.ok(target.startsWith(path.resolve('src/engine')), `${f} imports ${spec}`);
    }
  }
});

// Guards against two quiet mistakes: a module that no longer parses, and a // comment that hides the rest of a shader line.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('js') ? [`${d}/${e.name}`] : []);
test('every module parses', () => { for (const f of [...walk('src'), ...walk('tools')]) execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); });
test('no shader comment hides code', () => {
  for (const [, body] of readFileSync('src/gfx/shaders.js', 'utf8').matchAll(/`([^`]*)`/g)) for (const line of body.split('\n')) {
    const k = line.indexOf('//'); if (k > 0) assert.ok(!/[;{}]\s*\S/.test(line.slice(k + 2)) && !/;\s*$/.test(line.slice(k + 2)), 'code after a comment: ' + line.slice(k, k + 90));
  }
});

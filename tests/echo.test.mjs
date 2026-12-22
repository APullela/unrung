// Echo levels are generated from melodies, so check that every world's kit yields levels that can be finished.
import test from 'node:test'; import assert from 'node:assert';
import { echoLevel } from '../src/levels/echo.js'; import { solve } from '../src/sim/solver.js'; import { rng } from '../src/core/math.js';
const kit = { 1: ['hum', 'climb', 'double'], 2: ['hum', 'climb', 'double', 'dash'], 3: ['hum', 'climb', 'double', 'dash', 'grapple'] }; kit[4] = kit[5] = kit[3];
for (const w of [1, 2, 3, 4, 5]) test(`echo of world ${w} can be proven`, () => {
  const R = rng(w * 17); let b = 0; const notes = Array.from({ length: 20 }, () => [b += .5 + Math.floor(R() * 4) * .5, Math.floor(R() * 12)]); let ok = false;
  for (let seed = 1; seed < 6 && !ok; seed++) { const l = echoLevel(w + '-1', 'x', notes, seed, kit[w]); assert.equal(l.ents.filter(e => e.type === 'mote').length, 3); assert.equal(l.noteTotal, 20); ok = solve(l, { time: 3 }).ok; } assert.ok(ok);
});

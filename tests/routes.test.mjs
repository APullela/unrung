import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { getLevel, ORDER } from '../src/levels/index.js';
test('every level is well formed and finishes when its recorded route is replayed', () => {
  for (const id of ORDER) { const l = getLevel(id); assert.ok(l.goalAt, id); assert.equal(l.moteN, l.isBoss ? 0 : 3, `${id} motes`);
    const f = new URL(`./routes/${id}.json`, import.meta.url); assert.ok(existsSync(f), `no route for ${id}`); const s = new Sim(l, { quiet: true });
    for (const [x, y, n, j, a] of JSON.parse(readFileSync(f))) { for (let i = 0; i < n && !s.done; i++) s.step({ x, y, jump: !!j, jumpP: j && i === 0, dashP: a === 'dash' && i === 2, humP: (a === 'hum' || a === 'pound') && i === 3, grapP: a === 'grapple' && i === 1, flipP: a === 'flip' && i === 1, slow: a === 'slow', rew: a === 'rew' }); if (s.rewinding) s.step({ x: 0, y: 0 }); }
    assert.ok(s.done, `${id} route no longer finishes`); }
});

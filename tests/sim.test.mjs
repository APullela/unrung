import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import { Level } from '../src/levels/dsl.js'; import { getLevel, ORDER } from '../src/levels/index.js'; import { Terrain, Flow, BRITTLE } from '../src/sim/terrain.js';
const flat = (f, o = {}) => { const l = new Level({ id: 't', name: 't', world: 1, abilities: [], ...o }).start(10).ground(6); f?.(l); return l.ground(20).goal().done(); };
const run = (s, n, i = {}) => { for (let k = 0; k < n; k++) s.step(typeof i === 'function' ? i(k) : i); };

test('a held jump rises about two and a half units and a tap is shorter', () => {
  const peak = hold => { const s = new Sim(flat()); run(s, 30); const y0 = s.p.y; let top = 0; run(s, 60, k => { top = Math.max(top, s.p.y - y0); return { jumpP: k === 0, jump: k < hold }; }); return top; };
  assert.ok(peak(60) > 2.4 && peak(60) < 3.2, `held ${peak(60)}`); assert.ok(peak(3) < peak(60) - .6);
});
test('running reaches top speed and stops', () => { const s = new Sim(flat()); run(s, 30); run(s, 40, { x: 1 }); assert.ok(Math.abs(s.p.vx - 7.6) < .2); run(s, 20); assert.equal(s.p.vx, 0); });
test('snapshots replay exactly', () => { const s = new Sim(getLevel('1-3')); run(s, 60, { x: 1 }); const a = s.save(); const f = k => ({ x: 1, jump: k % 50 < 25, jumpP: k % 50 === 0 }); run(s, 200, f); const e = [s.p.x, s.p.y, s.p.hp]; s.load(a); run(s, 200, f); assert.deepEqual([s.p.x, s.p.y, s.p.hp], e); });
test('a ground pound craters weak stone', () => { const s = new Sim(flat(l => l.rect(-14, -3, 14, 3, 'brittle'), { abilities: ['pound', 'hum'] })); run(s, 30, { x: 1 }); run(s, 30); const n = s.terrain.g.filter(v => v === BRITTLE).length; run(s, 60, k => ({ jumpP: k === 0, jump: k < 20, y: k > 20 ? -1 : 0, humP: k === 24 })); assert.ok(s.terrain.g.filter(v => v === BRITTLE).length < n - 6); });
test('fluid conserves mass and settles low', () => { const t = new Terrain(10, 10); t.fill(0, 0, 10, 1, 1); t.fill(0, 0, 1, 10, 1); t.fill(9, 0, 10, 10, 1); const f = new Flow(t, 0, 0, 10, 10); f.fill(1, 4, 4, 8); const m0 = f.m.reduce((a, b) => a + b); for (let i = 0; i < 1500; i++) f.step(); const m1 = f.m.reduce((a, b) => a + b); assert.ok(Math.abs(m1 - m0) / m0 < .02, `${m0} ${m1}`); assert.ok(f.massAt(8, 1.2) > .5 && f.massAt(2, 6) < .1); });
test('gravity flip lands on the ceiling', () => { const s = new Sim(flat(l => l.roof(6).ground(20), { abilities: ['flip'] })); run(s, 160, { x: 1 }); run(s, 90, k => ({ flipP: k === 0 })); assert.equal(s.p.g, -1); assert.ok(s.p.ground && s.p.y > 15); });
test('rewind leaves an Echo that holds a plate', () => {
  const s = new Sim(flat(l => l.ground(4).plate(0, 'p').ground(14), { abilities: ['rewind'] })); run(s, 30); let k = 0; while (s.p.x < 26 && k++ < 300) s.step({ x: 1 }); run(s, 100); assert.ok(s.ch.p); run(s, 95, { rew: true }); s.step({}); assert.ok(s.p.x < 24 && s.of('ghost').length === 1); let held = 0; run(s, 200, () => { if (s.ch.p && Math.abs(s.p.x - 26) > 2) held++; return {}; }); assert.ok(held > 40, `held ${held}`);
});

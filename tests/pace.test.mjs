import test from 'node:test'; import assert from 'node:assert/strict';
import { Pace } from '../src/core/pace.js';
const run = (p, gap, work, frames) => { let cuts = 0, t = 0; for (let i = 0; i < frames; i++) { const g = gap(i, cuts), s = p.frame(g); t += g; if (s === 'time') p.timed(work(i, cuts)); else if (s) { cuts += s; run.at = t; } } return cuts; };
test('a smooth machine is left alone', () => assert.equal(run(new Pace(), () => 16.7, () => 9, 3000), 0));
test('a phone capped at thirty frames keeps its picture', () => assert.equal(run(new Pace(), () => 33.3, () => 9, 3000), 0));
test('a slow machine is relieved until it keeps up, and then left alone', () => { const work = (_, c) => 34 * .76 ** c, gap = (i, c) => work(i, c) > 16.7 ? 33.3 : 16.7, n = run(new Pace(), gap, work, 6000); assert.ok(work(0, n) < 16.7 && n < 6, String(n)); });
test('a capped phone with too much to do is relieved too', () => { const n = run(new Pace(), () => 33.3, (_, c) => 24 * .76 ** c, 6000); assert.equal(n, 2); });
test('a machine far too slow is helped within seconds, in big steps', () => { const work = (_, c) => 900 * .7 ** c; const n = run(new Pace(), work, work, 60); assert.ok(n >= 6, String(n)); assert.ok(run.at < 30000, String(run.at)); });
test('a hitch or a hidden tab changes nothing', () => assert.equal(run(new Pace(), i => i % 200 === 0 ? 900 : i % 40 === 0 ? 40 : 16.7, () => 30, 4000), 0));

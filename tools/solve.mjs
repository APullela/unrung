// Usage: node tools/solve.mjs [level ids...] [--time=60] [--save]
import { solve } from '../src/sim/solver.js';
import { getLevel, ORDER } from '../src/levels/index.js';
import { writeFileSync, mkdirSync } from 'node:fs';
if (process.argv[1]?.endsWith('solve.mjs')) {
  const a = process.argv.slice(2), ids = a.filter(x => !x.startsWith('--')), time = +(a.find(x => x.startsWith('--time='))?.slice(7) || 60); let bad = 0;
  for (const id of ids.length ? ids : ORDER) { const r = solve(getLevel(id), { time }); if (!r.ok) bad++; const { trail, ...q } = r; console.log(r.ok ? 'PASS' : 'FAIL', JSON.stringify(q)); if (r.ok && a.includes('--save')) { mkdirSync('tests/routes', { recursive: true }); writeFileSync(`tests/routes/${id}.json`, JSON.stringify(trail.map(m => [m.x, m.y, m.n, m.jump ? 1 : 0, m.act]))); } }
  process.exit(bad ? 1 : 0);
}

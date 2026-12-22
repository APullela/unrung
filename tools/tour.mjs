// Replays each level's recorded route in the real app and photographs it along the way.
// node tools/tour.mjs out-dir shots-per-level ids...
import { open } from './shoot.mjs'; import { readFileSync } from 'node:fs';
const [dir, per, ...ids] = process.argv.slice(2), b = await open({ w: 1280, h: 720 });
for (const id of ids) { const R = JSON.parse(readFileSync(`tests/routes/${id}.json`)), N = R.reduce((a, m) => a + m[2], 0); await b.ev(`UNRUNG.it=null;UNRUNG.err='';UNRUNG.R=${JSON.stringify(R)};UNRUNG.go('play','${id}');return 1`); for (let k = 1; k <= +per; k++) { try { console.log(JSON.stringify(await b.ev(`return UNRUNG.replay(UNRUNG.R,${Math.floor(N / (+per + .4))})`))); } catch (e) { console.log(id, 'ERR', e.message.split('\n').slice(0, 2).join(' ')); } await b.shot(`${dir}/${id}_${k}.jpg`); } }
console.log([...new Set(b.logs)].slice(0, 8).join('\n').slice(0, 1500)); b.close(); setTimeout(() => process.exit(0), 900);

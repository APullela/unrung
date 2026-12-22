// Landscapes behind and around the play plane, generated from a level's path.
import { M, rng, fbm, noise2, clamp, smooth, TAU, lerp } from '../core/math.js';
import { Geo, MT } from '../gfx/geometry.js';
import { mesh } from './models.js';
import { surfaces } from './terrainMesh.js';

export function pathHeight(path, w) { // smoothed ground height along x
  const n = Math.ceil(w) + 1, a = new Float32Array(n); let k = 0; for (let x = 0; x < n; x++) { while (k < path.length - 1 && path[k + 1][0] <= x) k++; a[x] = path[k][1]; }
  const s = new Float32Array(n); for (let x = 0; x < n; x++) { let t = 0, c = 0; for (let i = -16; i <= 16; i += 2) { t += a[clamp(x + i, 0, n - 1)]; c++; } s[x] = t / c; } return x => { const q = clamp(x, 0, n - 1.001), i = Math.floor(q); return lerp(s[i], s[Math.min(n - 1, i + 1)], q - i); };
}
function landscape(world, H, x0, x1) {
  const zs = [-5, -6, -7.2, -8.4, -9.5, -12.5, -16, -20, -25, -31, -38, -46, -56, -68, -84, -104, -130], nx = Math.ceil((x1 - x0) / 1.6), g = new Geo().color('#ffffff').material(MT.TERRAIN, .92), amp = { 1: 1, 2: .55, 3: .8, 5: .95 }[world] || 1;
  const Y = (x, z) => { const d = -z, valley = smooth(4, 16, d), far = smooth(34, 110, d); return H(x) - 3.4 - valley * 2.2 + (fbm(x * .07 + 3, z * .09, 4) - .5) * (5 + valley * 5) * amp - 26 * smooth(8.5, 5, d) + far * (fbm(x * .022 + 9, z * .02, 5) - .22) * 62 * amp; };
  return { geo: g.grid(nx, zs.length - 1, Object.assign((u, v) => { const f = v * (zs.length - 1), i = clamp(Math.floor(f), 0, zs.length - 2), z = lerp(zs[i], zs[i + 1], f - i), x = lerp(x0, x1, u); return [x, Y(x, z), z]; }, {})).build(), Y };
}
// The ends of a cave wall curl away into the distance, so a cave opens like a mouth instead of a cut edge.
function caveWall(x0, x1, y0, y1, seed) { const g = new Geo().color('#cfcfcf').material(MT.TERRAIN, .95), w = x1 - x0, h = y1 - y0; g.grid(Math.ceil(w / 1.2), Math.ceil(h / 1.2), (u, v) => { const y = y0 + v * h, e = Math.max(0, 1 - Math.min(u, 1 - u) * w / 4.5), x = x0 + u * w + (u < .5 ? 1 : -1) * e * (fbm(y * .3 + seed, u * 3, 3) - .2) * 4.5; return [x, y, -6.2 + (fbm(x * .22 + seed, y * .25, 4) - .5) * 3.4 - e * e * 13]; }); return g.build(); }

export function buildScenery(r, world, o) {
  const { path, w, caves = [], terrain, seed = 1 } = o, R = rng(seed * 97 + world), H = pathHeight(path, w), out = [], bags = {}, own = []; const x0 = -70, x1 = w + 70;
  const put = (n, m, tint, extra) => (bags[n] ||= []).push({ m, tint, extra }); const raw = (geo, tint, cast = true) => { const me = r.mesh(geo); own.push(me); const s = r.statics(me, [{ m: M.id(), tint }], cast); s.x0 = -1e9; s.x1 = 1e9; out.push(s); };
  let Y = (x, z) => H(x) - 9; if (world !== 4) { const L = landscape(world, H, x0, x1); Y = L.Y; raw(L.geo, null, false); }
  // caves get a back wall
  const runs = []; for (const c of caves) { const l = runs[runs.length - 1]; if (l && Math.abs(l[1] - c[0]) < .1 && Math.abs(l[2] - c[2]) < 5) { l[1] = c[1]; l[2] = Math.min(l[2], c[2]); l[3] = Math.max(l[3], c[3]); } else runs.push([...c]); } for (const c of runs) raw(caveWall(c[0] - 3, c[1] + 3, c[2] - 12, c[3] + 5, seed), null, false);
  const inCave = x => runs.some(c => x > c[0] - 2 && x < c[1] + 2);
  const scatter = (n, z0, z1, f) => { for (let i = 0; i < n; i++) { const z = -(z0 + (z1 - z0) * R() ** .8), x = x0 + 30 + R() * (x1 - x0 - 60); if (!o.clear?.(x, z)) f(x, Y(x, z), z, i); } }; const L = w / 100;
  const T = (x, y, z, s = 1, rz = 0, rx = 0, ry = R() * TAU) => M.trs(x, y, z, rx, ry, rz, s);
  if (world === 1) {
    scatter(34 * L, 9, 24, (x, y, z) => put('tree', T(x, y - .4, z, .8 + R() * .6, (R() - .5) * .12), [.8 + R() * .3, .85 + R() * .25, .8])); scatter(46 * L, 26, 60, (x, y, z) => put('tree', T(x, y - .6, z, 1.1 + R()), [.7, .85, .8])); scatter(26 * L, 6.5, 14, (x, y, z) => put('bellflower', T(x, y - .2, z, .6 + R() * .7, 0, 0, R() * .8 - .4))); scatter(60 * L, 5.5, 12, (x, y, z) => put('fern', T(x, y, z, 1 + R() * 1.4))); scatter(5 * L, 13, 24, (x, y, z) => put('hut', T(x, y - .2, z, 1.2, 0, 0, R() - .5))); scatter(4 * L, 34, 55, (x, y, z) => put('ringBig', T(x, y + 6, z, 1.6, 0, .2, R() - .5), [.6, .75, .6], [0, 1, .9]));
  } else if (world === 2) {
    scatter(20 * L, 8, 22, (x, y, z) => put('gothic', T(x, y - .5, z, .9 + R() * .5, (R() - .5) * .16, 0, (R() - .5) * .7))); scatter(22 * L, 28, 62, (x, y, z) => put('gothic', T(x, y - 1, z, 1.7 + R() * 1.4, (R() - .5) * .08, 0, (R() - .5) * .5))); scatter(26 * L, 7, 26, (x, y, z) => put('column', T(x, y - 1 - R() * 3, z, .8 + R() * .5, (R() - .5) * .3))); scatter(70 * L, 5.5, 16, (x, y, z) => put('kelp', T(x, y, z, .8 + R() * 1.2))); scatter(40 * L, 5.5, 13, (x, y, z) => put('coral', T(x, y, z, .7 + R()), [.7 + R() * .6, .6 + R() * .5, .6 + R() * .7]));
  } else if (world === 3) {
    scatter(16 * L, 11, 28, (x, y, z) => put('stack', T(x, y - 1, z, .7 + R() * .5))); scatter(26 * L, 32, 72, (x, y, z) => put('stack', T(x, y - 2, z, 1.4 + R() * 1.2))); scatter(24 * L, 7, 24, (x, y, z) => put('gear', T(x, y + R() * 9, z, .6 + R() * 1.1, R() * 3, 0, (R() - .5) * .5))); scatter(20 * L, 7, 18, (x, y, z) => put('pipe', T(x, y - .5, z, .8 + R() * .6))); scatter(40 * L, 5.5, 14, (x, y, z) => put('stoneRock', T(x, y, z, .8 + R() * 1.8)));
  } else if (world === 4) {
    for (let i = 0; i < 44 * L; i++) { const z = -(9 + R() ** .7 * 60), x = x0 + 30 + R() * (x1 - x0 - 60), y = H(x) - 14 + R() * 30, s = .7 + R() * 1.6 - z * .02; put('island', T(x, y, z, s)); if (R() < .7) put('shard', T(x, y + s * .3, z, s * (.7 + R()))); if (R() < .5) put('glowShard', T(x + s * .8, y + s * .28, z + .3, s)); if (R() < .16) put('gothic', T(x, y + s * .25, z, s * .36)); }
    for (let i = 0; i < 9 * L; i++) { const x = x0 + 30 + R() * (x1 - x0 - 60), z = -(16 + R() * 46), s = .8 + R() * 1.6; put('ringBig', T(x, H(x) + R() * 14 - 3, z, s, 0, R() * 2)); put('moon', T(x, H(x) + R() * 14 - 3, z, s * 1.6), [.8 + R() * .5, .7 + R() * .4, 1]); }
  } else {
    scatter(13 * L, 11, 26, (x, y, z) => put('tower', T(x, y - 1.5, z, .75 + R() * .5, (R() - .5) * .05, 0, (R() - .5) * .6))); scatter(24 * L, 30, 70, (x, y, z) => put('tower', T(x, y - 3, z, 1.4 + R() * 1.3, 0, 0, (R() - .5) * .5))); scatter(26 * L, 6.5, 20, (x, y, z) => put('deadTree', T(x, y - .2, z, .7 + R() * .6))); scatter(16 * L, 6, 12, (x, y, z) => put('lamp', T(x, y - .1, z, 1.1))); scatter(12 * L, 8, 24, (x, y, z) => put('gear', T(x, y + R() * 3, z, .6 + R(), R(), .3, (R() - .5)), [.7, .8, 1.1])); scatter(30 * L, 5.5, 14, (x, y, z) => put('stoneRock', T(x, y, z, .7 + R() * 1.6)));
  }
  // planting on the playable terrain itself
  if (terrain) for (const s of surfaces(terrain)) {
    if (s.k === 3) continue; const { x, y } = s; const cave = inCave(x) && y < (runs.find(c => x > c[0] - 2 && x < c[1] + 2)?.[3] ?? 0), z = () => -4.6 + R() * 5.4, sm = s.k === 2;
    if (world === 1 && !sm) { for (let i = 0; i < 5; i++) put('grass', T(x + (R() - .5) * .5, y, i < 2 ? .1 + R() * .55 : z(), .7 + R() * .6), [.8 + R() * .3, .8 + R() * .35, .8]); if (R() < .07) put('fern', T(x, y, -1.2 - R() * 3, .55 + R() * .5)); if (R() < .1) put('flower', T(x, y, z(), .7 + R() * .5), R() < .5 ? [1, .8, .9] : [.85, .9, 1.2]); if (R() < .025 && !cave) put('bellflower', T(x, y - .1, -2.6 - R() * 1.6, .45 + R() * .35, 0, 0, R() - .5)); }
    else if (world === 2 && !sm) { if (R() < .5) put('grass', T(x, y, z(), .7 + R() * .6), [.35, 1, .9]); if (R() < .12) put('coral', T(x, y - .05, -.8 - R() * 3.4, .35 + R() * .5), [.8 + R() * .4, .6 + R() * .5, .7 + R() * .6]); if (R() < .07) put('kelp', T(x, y, -1.5 - R() * 3, .4 + R() * .4)); if (R() < .02 && !cave) put('column', T(x, y - R() * 5, -3.6, .6)); }
    else if (world === 3) { if (R() < .12) put('stoneRock', T(x, y, R() < .5 ? .75 : -2 - R() * 2.6, .25 + R() * .4)); if (R() < .03) put('gearSmall', T(x, y + .25, -2.4 - R() * 2, .8 + R() * .8, 0, .2, R())); if (R() < .02 && !cave) put('pipe', T(x, y - .5, -4, .45)); }
    else if (world === 4) { if (R() < .14) put('shard', T(x, y, -1.4 - R() * 3, .35 + R() * .45)); if (R() < .09) put('glowShard', T(x, y, z() - .3, .5 + R() * .5)); if (R() < .4) put('grass', T(x, y, z(), .6 + R() * .4), [1.1, .55, 2.2]); }
    else if (world === 5) { if (R() < .06) put('stoneRock', T(x, y, -1.6 - R() * 2.8, .3 + R() * .5)); if (R() < .022) put('lamp', T(x, y, -2.1, .95)); if (R() < .03 && !cave) put('deadTree', T(x, y, -3 - R() * 1.4, .38 + R() * .25)); if (R() < .12) put('grass', T(x, y, z(), .8), [1.3, 1.1, 2.6]); }
  }
  // split long runs into chunks so off-screen instances are skipped
  const noCast = new Set(['grass', 'flower', 'glowShard']);
  if (bags.tree) { const far = bags.tree.filter(q => q.m[14] < -17); bags.tree = bags.tree.filter(q => q.m[14] >= -17); if (far.length) bags.treeFar = far; }
  for (const n in bags) { if (!bags[n].length) continue; const g = {}; for (const q of bags[n]) (g[Math.floor(q.m[12] / 40) + (q.m[14] < -26 ? 'f' : 'n')] ||= []).push(q); for (const k in g) out.push(r.statics(mesh(r, n), g[k], !noCast.has(n) && !k.endsWith('f'))); }
  return { statics: out, Y, H, inCave, free() { out.forEach(s => r.freeStatics(s)); own.forEach(m => r.freeMesh(m)); } };
}

// Turns the destructible grid into rounded, organic rock: marching squares for the outline, a height field for the
// front face, and side walls running back into the scene. Rebuilt per chunk when terrain changes.
import { fbm, noise2, clamp, hash2 } from '../core/math.js';
import { MT } from '../gfx/geometry.js';
import { ROCK, BRITTLE, METAL, CRYSTAL } from '../sim/terrain.js';
export const CH = 24; // cells per chunk side (12 units)
const ZB = -5.2, ISO = .49;

export function chunkGeo(T, cx0, cy0) {
  const solid = (x, y) => { const k = y < 0 ? T.at(x, 0) : T.at(x, y); return k && k !== CRYSTAL ? 1 : 0; };
  const N = CH + 1, pad = 5, W = N + pad * 2, sum = new Int32Array((W + 1) * (W + 1)); let any = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const v = solid(cx0 + x - pad, cy0 + y - pad); any |= v; sum[(y + 1) * (W + 1) + x + 1] = v + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x]; }
  if (!any) return null;
  // average of the (2r)^2 cells round a grid corner
  const avg = (x, y, r) => { const X = x - cx0 + pad, Y = y - cy0 + pad, a = clamp(X - r, 0, W), b = clamp(X + r, 0, W), c = clamp(Y - r, 0, W), d = clamp(Y + r, 0, W), s = (q, w) => sum[w * (W + 1) + q]; return (s(b, d) - s(a, d) - s(b, c) + s(a, c)) / (4 * r * r); };
  const F = new Float32Array((N + 2) * (N + 2)), Z = new Float32Array((N + 2) * (N + 2)), id = (x, y) => (y + 1) * (N + 2) + x + 1;
  for (let y = -1; y <= N; y++) for (let x = -1; x <= N; x++) { const X = cx0 + x, Y = cy0 + y, d = Math.max(0, avg(X, Y, 3) - .5) * 3, k = 1 - Math.min(1, d / 1.25); F[id(x, y)] = avg(X, Y, 1); Z[id(x, y)] = 1.25 - .85 * k * k + (fbm(X * .21, Y * .21, 3) - .5) * 1.1 * Math.min(1, d); }
  const pos = [], nor = [], col = [], dep = [], ups = [], idx = [];
  // distance straight up to open air, in units, so grass and snow can hang over an edge evenly
  const field = (X, Y) => X >= -1 && X <= N && Y >= -1 && Y <= N ? F[id(X, Y)] : avg(cx0 + X, cy0 + Y, 1);
  const up = (x, y) => { let X = Math.floor(x), Y = Math.floor(y); if (x > X && F[id(X + 1, Y)] > F[id(X, Y)]) X++; if (y > Y) { if (F[id(X, Y)] > ISO) return 0; Y++; } for (let j = Y; j < Y + 4; j++) { const a = field(X, j), b = field(X, j + 1); if (b <= ISO) return Math.min(2, Math.max(0, (j + (a > ISO ? (a - ISO) / (a - b) : 0) - y) * .5)); } return 2; };
  const V = (x, y, z, nx, ny, nz, k, deep = 0, u = 2) => { dep.push(deep); ups.push(u); const l = Math.hypot(nx, ny, nz) || 1; pos.push(x, y, z); nor.push(nx / l, ny / l, nz / l); col.push(k); return pos.length / 3 - 1; };
  const memo = new Map();
  const front = (x, y, k) => { // interpolated vertex in cell-corner coordinates
    const key = x * 4096 + y + k * 1e8, m = memo.get(key); if (m !== undefined) return m;
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, z = (Z[id(ix, iy)] * (1 - fx) + Z[id(ix + 1, iy)] * fx) * (1 - fy) + (Z[id(ix, iy + 1)] * (1 - fx) + Z[id(ix + 1, iy + 1)] * fx) * fy;
    const gx = Z[id(ix + 1, iy)] - Z[id(ix, iy)], gy = Z[id(ix, iy + 1)] - Z[id(ix, iy)], ex = F[id(ix + 1, iy)] - F[id(ix, iy)], ey = F[id(ix, iy + 1)] - F[id(ix, iy)], edge = fx || fy ? 1.2 : 0;
    const v = V((cx0 + x) * .5, (cy0 + y) * .5, z, -gx * 2 - ex * edge, -gy * 2 - ey * edge, 1, k, clamp((avg(Math.round(cx0 + x), Math.round(cy0 + y), 5) - .5) * 2.1), up(x, y)); memo.set(key, v); return v;
  };
  for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
    const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], f = c.map(([a, b]) => F[id(a, b)]), inn = f.map(v => v > ISO); if (!inn.some(Boolean)) continue;
    let kind = T.at(cx0 + x, cy0 + y); if (!kind || kind === CRYSTAL) { kind = ROCK; for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const q = T.at(cx0 + x + a, cy0 + y + b); if (q && q !== CRYSTAL) { kind = q; break; } } }
    const poly = [], cuts = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (inn[i]) poly.push(c[i]); if (inn[i] !== inn[j]) { const t = clamp((ISO - f[i]) / (f[j] - f[i])), p = [c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]; poly.push(p); cuts.push({ p, out: inn[i] }); } }
    const vs = poly.map(p => front(p[0], p[1], kind)); for (let i = 1; i < vs.length - 1; i++) idx.push(vs[0], vs[i], vs[i + 1]);
    // side walls, from each exit cut to the next entry
    for (let i = 0; i < cuts.length; i++) if (cuts[i].out) { const A = cuts[i].p, B = cuts[(i + 1) % cuts.length].p; const nx = (B[1] - A[1]), ny = -(B[0] - A[0]); // outward
      const gx = (f[1] + f[2] - f[0] - f[3]), gy = (f[2] + f[3] - f[0] - f[1]), s = nx * gx + ny * gy > 0 ? -1 : 1, ia = front(A[0], A[1], kind), ib = front(B[0], B[1], kind), za = pos[ia * 3 + 2], zb = pos[ib * 3 + 2], ua = ups[ia], ub = ups[ib];
      let pa, pb; for (let q = 0; q <= 5; q++) { const t = q / 5, za2 = za + (ZB - za) * t, zb2 = zb + (ZB - zb) * t, a = V((cx0 + A[0]) * .5, (cy0 + A[1]) * .5, za2, nx * s, ny * s, q ? 0 : .5, kind, 0, ua), b = V((cx0 + B[0]) * .5, (cy0 + B[1]) * .5, zb2, nx * s, ny * s, q ? 0 : .5, kind, 0, ub); if (q) idx.push(pa, pb, b, pa, b, a); pa = a; pb = b; } }
  }
  if (!idx.length) return null;
  const n = pos.length / 3, buf = new ArrayBuffer(n * 24), f32 = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf);
  for (let i = 0; i < n; i++) { f32[i * 6] = pos[i * 3]; f32[i * 6 + 1] = pos[i * 3 + 1]; f32[i * 6 + 2] = pos[i * 3 + 2]; const o = i * 24; for (let k = 0; k < 3; k++) i8[o + 12 + k] = nor[i * 3 + k] * 127; const kd = col[i], C = [kd === BRITTLE ? 128 : kd === METAL ? 0 : 255, ups[i] * 127.5, 255, dep[i] * 255]; u8.set(C, o + 16); u8.set([225, 0, 0, MT.TERRAIN], o + 20); }
  return { v: buf, i: new Uint32Array(idx), r: 20 };
}
// Four-channel map for the 2D light simulation: solid, lava, water, and how deep each cell lies inside the rock
export function lightMap(sim) {
  const T = sim.terrain, d = new Uint8Array(T.w * T.h * 4); for (let i = 0; i < T.g.length; i++) d[i * 4] = T.g[i] === CRYSTAL ? 60 : T.g[i] ? 255 : 0;
  for (const p of sim.of('pool')) for (let y = Math.max(0, Math.floor(p.y * 2)); y < Math.min(T.h, p.top * 2); y++) for (let x = Math.floor(p.x * 2); x < Math.min(T.w, (p.x + p.w) * 2); x++) if (!d[(y * T.w + x) * 4]) d[(y * T.w + x) * 4 + (p.kind === 'lava' ? 1 : 2)] = p.kind === 'lava' ? clamp(255 - (p.top - y / 2) * 60, 0, 255) : 255;
  const W = T.w, H = T.h, D = new Float32Array(W * H); for (let i = 0; i < D.length; i++) D[i] = T.g[i] && T.g[i] !== CRYSTAL ? 99 : 0; // two-pass chamfer distance to air
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = D[i]; if (!v) continue; if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - W] + 1); if (x) v = Math.min(v, D[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, D[i - W + 1] + 1.41); } D[i] = v; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = D[i]; if (v) { if (x < W - 1) v = Math.min(v, D[i + 1] + 1); if (y < H - 1) { v = Math.min(v, D[i + W] + 1); if (x < W - 1) v = Math.min(v, D[i + W + 1] + 1.41); if (x) v = Math.min(v, D[i + W - 1] + 1.41); } D[i] = v; } d[i * 4 + 3] = Math.min(255, v * 25.5); }
  return d;
}
// Exposed top surfaces, for planting things: [{x, y, kind}]
export function surfaces(T) { const out = []; for (let x = 0; x < T.w; x++) for (let y = 1; y < T.h; y++) if (!T.at(x, y) && T.at(x, y - 1) && T.at(x, y - 1) !== CRYSTAL) out.push({ x: x * .5 + .25, y: y * .5, k: T.at(x, y - 1), open: !T.at(x, y + 1) && !T.at(x, y + 3) }); return out; }
export { hash2, noise2 };

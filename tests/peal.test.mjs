import test from 'node:test'; import assert from 'node:assert/strict';
import { score } from '../src/view/pealView.js';
const CH = [0, 1, 5, 4, 0, 3, 1, 4], tune = (n, gap = 1) => Array.from({ length: n }, (_, i) => [i * gap, (i * 5) % 11]);
test('four runs become eight bars that keep to the harmony', () => {
  const s = score([tune(21), tune(9, 2), tune(21, .5), tune(14)], CH); assert.ok(s.length > 24);
  s.forEach((n, i) => { assert.ok(n.s >= 0 && n.s < 128, 'inside the eight bars'); assert.ok(n.d >= 0 && n.d <= 11, 'on the stave'); assert.ok(n.len >= 2 && n.len <= 8); if (i) assert.ok(n.s > s[i - 1].s, 'one note at a time');
    if (n.s % 8 === 0) { const c = CH[(n.s >> 4) % CH.length]; assert.ok([0, 2, 4].includes(((n.d - c) % 7 + 7) % 7), `strong beat ${n.s} fits its chord`); } });
  for (let k = 0; k < 4; k++) assert.ok(s.some(n => n.k === k), `run ${k + 1} is heard`);
});
test('missing or tiny runs do not break the finale', () => { assert.deepEqual(score([undefined, [], undefined, []], CH), []); assert.equal(score([[[0, 3]], undefined, [[4, 30]], []], CH).length, 2); });

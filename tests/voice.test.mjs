// The ear: does a wobbly, breathy voice come out as the tune that was sung?
import test from 'node:test'; import assert from 'node:assert/strict';
import { pitchOf, midi, Ear, rhythm, fitScale } from '../src/audio/voice.js'; import { encode, decode, nameOf } from '../src/levels/song.js'; import { rng } from '../src/core/math.js';
const RATE = 16000, MAJOR = [0, 2, 4, 5, 7, 9, 11];
// notes: [midi, seconds], with a breath between; a voice-like tone with vibrato, drift and noise
export function sing(notes, { rate = RATE, gap = .13, noise = .012, seed = 4, off = 0 } = {}) {
  const R = rng(seed), out = []; let ph = 0; const quiet = s => { for (let i = 0; i < s * rate; i++) out.push((R() - .5) * noise); }; quiet(.3);
  for (const [m, s] of notes) { const n = Math.floor(s * rate); for (let i = 0; i < n; i++) { const t = i / rate, f = 440 * 2 ** ((m + off - 69 + Math.sin(t * 34) * .22 - Math.exp(-t * 26) * .9) / 12); ph += f / rate; let v = 0; for (let k = 1; k < 9; k++) v += Math.sin(ph * k * Math.PI * 2) / k * (Math.abs(f * k - 650) < 260 || Math.abs(f * k - 1080) < 260 ? 1.5 : .55); out.push(v * .13 * Math.min(1, t * 30, (s - t) * 22) + (R() - .5) * noise); } quiet(gap); }
  return Float32Array.from(out);
}
const hear = x => { const ear = new Ear(); for (let i = 0; i + 683 < x.length; i += 341) { const p = pitchOf(x.subarray(i, i + 683), RATE); ear.push(i / RATE, p.f && p.clear > .78 && p.rms > .012 ? midi(p.f) : null); } return ear.notes; };
test('pitch is found from a deep hum to a high one, vibrato and all', () => { for (const m of [43, 50, 57, 64, 71, 78]) { const x = sing([[m, .5]], { gap: 0 }).subarray(9000, 9683), p = pitchOf(x, RATE); assert.ok(Math.abs(midi(p.f) - m) < .35, `${m} heard as ${midi(p.f).toFixed(2)}`); } });
test('silence and noise are not notes', () => { const R = rng(9), x = Float32Array.from({ length: 16000 }, () => (R() - .5) * .3); assert.equal(hear(x).length, 0); assert.equal(hear(new Float32Array(16000)).length, 0); });
test('a sung tune comes back as the same steps, whoever sings it', () => {
  const tune = [[60, .4], [62, .4], [64, .4], [60, .4], [64, .4], [65, .4], [67, .8]], want = [0, 1, 2, 0, 2, 3, 4];
  for (const off of [-14, -5.3, 0, 7.4]) { const n = hear(sing(tune, { off })); assert.equal(n.length, 7, `${off}: heard ${n.map(q => q.m.toFixed(1))}`); assert.deepEqual(fitScale(n.map(q => q.m), MAJOR), want); assert.equal(rhythm(n.map(q => q.t0)).length, 7); }
});
test('song codes survive the trip and refuse anything else', () => {
  const R = rng(3); for (let k = 0; k < 200; k++) { let b = 0; const s = { w: 1 + Math.floor(R() * 5), seed: 1 + Math.floor(R() * 90), notes: Array.from({ length: 5 + Math.floor(R() * 16) }, (_, i) => [i ? b += .5 + Math.floor(R() * 4) * .5 : 0, Math.floor(R() * 12)]) }; assert.deepEqual(decode(encode(s)), s); assert.match(nameOf(s.notes), /^The \w+ \w+$/); }
  for (const bad of ['', null, '61-a1b1c1d1e', '11-a1b1', '11-a1b1c1d1z', '11-a9b1c1d1e', '1<b>-a1b1c1d1e', '11-' + 'a1'.repeat(40) + 'a']) assert.equal(decode(bad), null, String(bad));
});

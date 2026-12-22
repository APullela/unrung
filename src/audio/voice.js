// Hearing the player. A hummed or sung tune becomes notes on this machine; the sound is held in memory only while the
// page listens, is never stored, and is never sent anywhere.
import { clamp } from '../core/math.js';

// McLeod's pitch method: how well does the sound line up with itself a little later?
export function pitchOf(x, rate) {
  const n = x.length; let e = 0; for (let i = 0; i < n; i++) e += x[i] * x[i]; const rms = Math.sqrt(e / n); if (rms < .006) return { rms, f: 0, clear: 0 };
  const hi = Math.min(n >> 1, Math.ceil(rate / 70)), d = new Float32Array(hi + 2); let past = false, max = 0; const peaks = [];
  for (let t = 1; t <= hi + 1; t++) { let a = 0, m = 0; for (let i = 0; i < n - t; i++) { a += x[i] * x[i + t]; m += x[i] * x[i] + x[i + t] * x[i + t]; } d[t] = m ? 2 * a / m : 0; }
  for (let t = 2; t <= hi; t++) { if (d[t] < 0) past = true; if (past && d[t] > 0 && d[t] >= d[t - 1] && d[t] > d[t + 1]) { peaks.push(t); max = Math.max(max, d[t]); } }
  const t = peaks.find(q => d[q] > max * .88); if (!t) return { rms, f: 0, clear: 0 };
  const a = d[t - 1], b = d[t], c = d[t + 1], T = t + (a - c) / (2 * (a - 2 * b + c) || 1), f = rate / T; return { rms, f: f < 950 ? f : 0, clear: b };
}
export const midi = f => 69 + 12 * Math.log2(f / 440);

// Splits a wandering pitch into notes. A new pitch has to hold still for a moment before it counts.
export class Ear {
  constructor() { this.notes = []; this.cur = this.cand = null; }
  push(t, m) {
    const c = this.cur, q = this.cand; if (m === null) { if (c && t - c.t1 > .085) this.end(); if (q && t - q.t1 > .05) this.cand = null; return false; }
    if (c && Math.abs(m - c.m) < .8) { c.t1 = t; c.m += (m - c.m) * .1; this.cand = null; return false; }
    if (q && Math.abs(m - q.m) < .8) { q.t1 = t; q.m += (m - q.m) * .35; if (t - q.t0 > .085) { this.end(); this.cur = q; this.notes.push(q); this.cand = null; return true; } } else this.cand = { t0: t, t1: t, m };
    return false;
  }
  end() { this.cur = null; }
}
// Beats between notes, judged against the usual gap so that slow and quick singers get the same tune.
export function rhythm(ts) { const g = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b), mid = clamp(g[g.length >> 1] || .5, .16, 1.4); let b = 0; return ts.map((t, i) => i ? b += clamp(Math.round((t - ts[i - 1]) / mid * 2) / 2, .5, 2) : 0); }
// Fits a sung tune to a world's scale: tries every key and keeps the one that needs the least bending.
export function fitScale(ms, scale) {
  const lo = Math.min(...ms); let best = -1, root = 0;
  for (let k = 0; k < 12; k++) { let s = 0; ms.forEach((m, i) => { const q = ((m - k) % 12 + 12) % 12; let near = 9; for (const v of [...scale, 12]) near = Math.min(near, Math.abs(q - v)); s += Math.max(0, 1 - near * 1.6) + ((i === 0 || i === ms.length - 1) && (q < .5 || q > 11.5) ? .35 : 0); }); if (s > best) { best = s; root = k; } }
  while (root + 12 <= lo + .5) root += 12; while (root > lo + .5) root -= 12;
  const D = ms.map(m => { const q = m - root, o = Math.floor((q + .5) / 12), r = q - o * 12; let i = 0, near = 99; [...scale, 12].forEach((v, k) => { if (Math.abs(r - v) < near) { near = Math.abs(r - v); i = k; } }); return o * scale.length + i; });
  const min = Math.min(...D), max = Math.max(...D), off = max > 11 ? min : 0; return D.map(d => clamp(d - off, 0, 11));
}

const TAP = `registerProcessor('tap',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0}process(i){const x=i[0][0];if(x)for(let k=0;k<x.length;k++){this.b[this.n++]=x[k];if(this.n===1024){this.port.postMessage(this.b.slice());this.n=0}}return true}})`;
export class Voice {
  constructor() { this.on = false; this.m = null; this.rms = 0; }
  // Resolves once sound is arriving; rejects if there is no microphone or the player says no.
  async start(c, heard) {
    if (this.on) { this.heard = heard; return; } const me = this.tok = {}; const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } }); if (this.tok !== me) { s.getTracks().forEach(t => t.stop()); return; }
    this.s = s; this.heard = heard; this.on = true; this.c = c; if (!c.tapReady) { const u = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); c.tapReady = 1; } if (this.tok !== me) return;
    this.src = c.createMediaStreamSource(s); this.node = new AudioWorkletNode(c, 'tap', { numberOfOutputs: 0 }); this.src.connect(this.node); this.t = 0; this.prev = new Float32Array(1024); this.keep = []; const D = 3;
    this.node.port.onmessage = ({ data }) => {
      const w = new Float32Array(Math.floor(2048 / D)), at = i => i < 1024 ? this.prev[i] : data[i - 1024]; for (let i = 0; i < w.length; i++) { let v = 0; for (let k = 0; k < D; k++) v += at(i * D + k); w[i] = v / D; } this.prev = data; this.t += 1024 / c.sampleRate;
      const p = pitchOf(w, c.sampleRate / D); this.rms = p.rms; this.m = p.f && p.clear > .78 && p.rms > .012 ? midi(p.f) : null; if (this.recording) { this.keep.push(data); if (this.keep.length > 1800) this.keep.shift(); } this.heard?.(this.t, this.m, p.rms);
    };
  }
  record() { this.keep = []; this.recording = true; this.t0 = this.t; }
  // What was just sung, as one stretch of sound
  take() { this.recording = false; const k = this.keep; this.keep = []; if (!k?.length) return null; const out = new Float32Array(k.length * 1024); k.forEach((b, i) => out.set(b, i * 1024)); return out; }
  stop() { this.tok = null; this.on = false; this.m = null; this.keep = []; this.recording = false; this.s?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); if (this.node) this.node.port.onmessage = null; this.s = this.src = this.node = null; }
}

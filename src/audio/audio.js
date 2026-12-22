// Everything you hear is synthesised here: instruments, score, effects, voices and room acoustics.
import { clamp } from '../core/math.js';
const SC = { lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10] };
export const hz = m => 440 * 2 ** ((m - 69) / 12);
export const deg = (root, sc, d) => { const s = SC[sc], n = s.length, o = Math.floor(d / n); return root + s[((d % n) + n) % n] + o * 12; };
// The theme always stops one step above home. Only the ending plays the last note.
export const THEME = [[0, 4, 1.5], [1.5, 5, .5], [2, 7, 2], [4, 6, 1], [5, 4, 1], [6, 2, 2], [8, 4, 1.5], [9.5, 5, .5], [10, 9, 2], [12, 8, 1], [13, 4, 1], [14, 1, 2]];
const SONGS = {
  title: { bpm: 62, root: 62, sc: 'major', ch: [0, 5, 3, 4], lead: 'music', pad: 'warm', arp: [0, 2, 4, 7, 4, 2], arpI: 'pluck', arpDiv: 3 },
  map: { bpm: 74, root: 60, sc: 'lydian', ch: [0, 4, 5, 3], lead: 'flute', pad: 'warm', arp: [0, 4, 7, 4], arpI: 'music', arpDiv: 2 },
  1: { bpm: 96, root: 62, sc: 'lydian', ch: [0, 1, 5, 4, 0, 3, 1, 4], lead: 'flute', pad: 'warm', arp: [0, 2, 4, 7, 9, 7, 4, 2], arpI: 'pluck', arpDiv: 2, bass: [1, 0, 0, 1, 0, 1, 0, 0], drums: 'wood' },
  2: { bpm: 72, root: 57, sc: 'dorian', ch: [0, 3, 6, 4, 0, 5, 3, 4], lead: 'choir', pad: 'choir', arp: [0, 4, 7, 9, 7, 4], arpI: 'bell', arpDiv: 1.5, bass: [1, 0, 0, 0, 1, 0, 0, 0], drums: 'soft' },
  3: { bpm: 122, root: 52, sc: 'phryg', ch: [0, 0, 1, 0, 5, 5, 1, 1], lead: 'brass', pad: 'dark', arp: [0, 0, 7, 0, 4, 0, 7, 8], arpI: 'mallet', arpDiv: 2, bass: [1, 0, 1, 1, 0, 1, 1, 0], drums: 'forge' },
  4: { bpm: 84, root: 64, sc: 'lydian', ch: [0, 1, 0, 1, 5, 4, 3, 1], lead: 'glass', pad: 'air', arp: [0, 4, 8, 11, 9, 4, 7, 2], arpI: 'music', arpDiv: 3, bass: [1, 0, 0, 0, 0, 0, 1, 0], drums: 'space' },
  5: { bpm: 120, root: 57, sc: 'minor', ch: [0, 0, 5, 5, 3, 3, 4, 4], lead: 'strings', pad: 'dark', arp: [0, 2, 4, 2, 7, 4, 2, 4], arpI: 'pluck', arpDiv: 2, bass: [1, 0, 0, 0, 1, 0, 0, 0], drums: 'clock' },
};
export class Audio {
  constructor() { this.vol = { master: .8, music: .7, sfx: .8 }; this.song = null; this.layer = .4; this.boss = 0; this.slow = 1; }
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C();
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.release.value = .2; lim.connect(c.destination); this.master = G(this.vol.master, lim);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.connect(this.master); this.music = G(this.vol.music * 1.05, this.lp); this.sfxB = G(this.vol.sfx, this.master);
    const ir = (len, dec, dark) => { const n = c.sampleRate * len | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (Math.random() * 2 - 1 - l) * (1 - t * dark); d[i] = l * (1 - t) ** dec; } } return b; };
    const conv = (b, g) => { const v = c.createConvolver(); v.buffer = b; const o = G(g, this.master); v.connect(o); return { in: v, out: o }; }; this.hall = conv(ir(3.8, 2.6, .85), .32); this.room = conv(ir(.7, 3, .6), .2); this.mSend = G(.35); this.music.connect(this.mSend); this.mSend.connect(this.hall.in); this.sSend = G(.35); this.sfxB.connect(this.sSend); this.sSend.connect(this.hall.in); this.sSend.connect(this.room.in);
    // slap echo whose delay is the measured distance to the walls
    this.dly = c.createDelay(1.2); this.dly.delayTime.value = .12; this.fb = G(.25); this.dOut = G(0, this.master); this.sSend.connect(this.dly); this.dly.connect(this.fb); this.fb.connect(this.dly); this.dly.connect(this.dOut);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n; this.wind = this.loopNoise(300, .7); setInterval(() => this.tick(), 40); if (this.want) this.play(this.want);
  }
  setVol(k, v) { this.vol[k] = v; if (!this.c) return; const t = this.c.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, .05); this.music.gain.setTargetAtTime(this.vol.music * 1.05, t, .05); this.sfxB.gain.setTargetAtTime(this.vol.sfx, t, .05); }
  loopNoise(f, q) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.sfxB); s.start(); return { b, g }; }
  // ---- voices ----
  osc(type, f, t, dur, peak, { a = .005, out = this.sfxB, f1, ft = dur, det = 0, pan = 0, lp, lp1, sus = 0 } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + ft); o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); if (sus) { g.gain.setValueAtTime(peak * sus, t + dur * .7); } g.gain.exponentialRampToValueAtTime(.0001, t + dur); let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(lp, t); if (lp1) q.frequency.exponentialRampToValueAtTime(lp1, t + dur); o.connect(q); n = q; } n.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(out); } else g.connect(out); o.start(t); o.stop(t + dur + .05); return o;
  }
  hiss(t, dur, peak, { f = 1200, f1, q = 1, type = 'bandpass', a = .003, out = this.sfxB } = {}) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .05); }
  // A cast bell: hum, prime, minor-third tierce, quint, nominal
  bell(f, t, v = .3, len = 3, out = this.sfxB) { for (const [r, a, d] of [[.5, .5, 1], [1, .8, .8], [1.19, .45, .6], [1.5, .25, .5], [2, .6, .45], [2.51, .22, .3], [3.01, .16, .22], [4.1, .1, .14]]) this.osc('sine', f * r, t, len * d, v * a * .5, { a: .002, out, det: Math.random() * 6 - 3 }); this.hiss(t, .03, v * .15, { f: f * 5, out }); }
  inst(n, m, t, dur, v, out = this.music) {
    const f = hz(m), O = (ty, k, p, o = {}) => this.osc(ty, f * k, t, dur, v * p, { out, ...o });
    switch (n) {
      case 'pluck': this.osc('triangle', f, t, Math.max(.5, dur), v * .8, { out, lp: 3400, lp1: 500 }); this.osc('sine', f * 2, t, .25, v * .25, { out }); break;
      case 'music': this.osc('sine', f, t, 1.6, v * .7, { out }); this.osc('sine', f * 3.01, t, .5, v * .22, { out }); this.osc('sine', f * 5.4, t, .16, v * .12, { out }); break;
      case 'bell': this.bell(f, t, v * .55, 2.4, out); break;
      case 'mallet': this.osc('square', f, t, .22, v * .28, { out, lp: 1500, lp1: 300 }); this.osc('sine', f * 2.76, t, .12, v * .3, { out }); break;
      case 'flute': { const o = O('sine', 1, .8, { a: .07, sus: .8 }); O('triangle', 2, .1, { a: .09 }); this.vib(o, t, 5.2, 5); this.hiss(t, Math.min(dur, .2), v * .05, { f: f * 2, q: 3, out }); break; }
      case 'glass': { const o = O('sine', 1, .6, { a: .16, sus: .8 }); O('sine', 2.003, .25, { a: .2 }); O('sine', 3.99, .06, { a: .02 }); this.vib(o, t, 4, 4); break; }
      case 'strings': for (const d of [-9, 0, 8]) this.vib(O('sawtooth', 1, .2, { a: .14, det: d, lp: 1900, sus: .85 }), t, 5.6, 6); break;
      case 'brass': for (const d of [-6, 5]) O('sawtooth', 1, .28, { a: .05, det: d, lp: 1500, lp1: 700, sus: .8 }); O('square', .5, .12, { lp: 500 }); break;
      case 'choir': for (const [k, p, d] of [[1, .22, -8], [1, .22, 7], [2, .06, 3]]) this.vib(O('sawtooth', k, p, { a: .25, det: d, lp: 1000, lp1: 760, sus: .85 }), t, 4.8, 9); O('sine', 1, .3, { a: .2, sus: .8 }); break;
      case 'warm': for (const d of [-7, 7]) O('triangle', 1, .3, { a: dur * .3, det: d, lp: 1300, sus: .8 }); break;
      case 'dark': for (const d of [-8, 8]) O('sawtooth', 1, .16, { a: dur * .25, det: d, lp: 480, sus: .8 }); break;
      case 'air': for (const d of [-5, 6]) O('sine', 1, .3, { a: dur * .35, det: d, sus: .8 }); O('sine', 3, .05, { a: dur * .4 }); break;
      case 'bass': this.osc('triangle', f, t, dur, v, { out, lp: 700 }); this.osc('sine', f / 2, t, dur, v * .6, { out }); break;
    }
  }
  vib(o, t, r, d) { const c = this.c, l = c.createOscillator(), g = c.createGain(); l.frequency.value = r; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(d, t + .4); l.connect(g); g.connect(o.detune); l.start(t); o.onended = () => { try { l.stop(); } catch { /* already stopped */ } }; }
  drum(kit, i, t, v) {
    const o = this.music, K = (f, d, a) => this.osc('sine', f, t, d, a * v, { f1: f * .35, ft: d * .5, out: o }), H = (f, d, a, q = 1) => this.hiss(t, d, a * v, { f, q, out: o }), b = i % 16;
    if (kit === 'wood') { if (b === 0 || b === 10) K(120, .22, .5); if (b === 4 || b === 12) this.osc('triangle', 780, t, .07, .16 * v, { f1: 500, out: o }); if (b % 2 === 0) H(6500, .035, .06); if (b === 7 || b === 14) this.osc('triangle', 1100, t, .05, .1 * v, { out: o }); }
    else if (kit === 'soft') { if (b === 0) K(90, .5, .4); if (b === 8) H(900, .3, .06); if (b % 4 === 2) H(5000, .08, .025); }
    else if (kit === 'forge') { if (b % 4 === 0) K(105, .25, .8); if (b === 4 || b === 12) { H(1800, .16, .26); this.osc('square', 320, t, .1, .07 * v, { out: o }); } if (b === 6 || b === 14 || b === 3) for (const f of [1730, 2590, 4110]) this.osc('sine', f, t, .28, .05 * v, { out: o }); if (b % 2) H(7000, .03, .06); }
    else if (kit === 'space') { if (b === 0) K(70, .9, .4); if (b === 6 || b === 11) this.osc('sine', 1900 + b * 90, t, .3, .035 * v, { f1: 900, out: o }); }
    else if (kit === 'clock') { if (b % 4 === 0) this.osc('square', b % 8 ? 1500 : 2100, t, .025, .09 * v, { out: o, lp: 5000 }); if (b === 0) K(80, .4, .5); if (b === 10) K(80, .25, .25); }
    else { if (b === 0 || b === 6 || b === 8) K(120, .22, .95); if (b === 4 || b === 12) { H(1700, .18, .4); K(210, .1, .3); } H(8000, .03, b % 2 ? .05 : .1); if (b >= 13) K(160 - b * 5, .12, .4); }
  }
  // ---- score ----
  play(name) { this.want = name; if (!this.c || this.song === SONGS[name]) return; const t = this.c.currentTime; this.song = SONGS[name] || null; this.pos = 0; this.next = t + .15; }
  stop() { this.want = null; this.song = null; }
  tick() {
    const c = this.c, s = this.song; if (!s || c.state !== 'running') return; const sp = 60 / s.bpm / 4 / (this.boss ? 1.14 : 1) / this.slow; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .14) { this.step(s, this.pos++, this.next, sp); this.next += sp; }
  }
  step(s, i, t, sp) {
    const L = this.boss ? 1 : this.layer, bar = Math.floor(i / 16), b = i % 16, ch = s.ch[bar % s.ch.length], N = d => deg(s.root, s.sc, d);
    if (b === 0) for (const d of [0, 2, 4]) this.inst(s.pad, N(ch + d) - (s.root > 58 ? 12 : 0), t, sp * 17, .13);
    const div = 4 / s.arpDiv * 2; if (L > .2 && Math.floor(i / div) !== Math.floor((i - 1) / div)) { const k = Math.floor(i / div), a = s.arp[k % s.arp.length]; this.inst(s.arpI, N(ch + a) + (s.root < 56 ? 12 : 0), t, sp * div * 1.6, .1 + .05 * L + (k % s.arp.length ? 0 : .04)); }
    if (s.bass && L > .42 && b % 2 === 0 && s.bass[b / 2]) this.inst('bass', N(ch) - 24 + (s.root < 56 ? 12 : 0), t, sp * 3.5, .26 * L);
    if (s.drums && L > .55) this.drum(this.boss ? 'boss' : s.drums, i, t, .5 * L);
    if (s.peal) { for (const n of s.peal) if (n.s === i) { const m = N(n.d) + (s.root < 58 ? 12 : 0); this.inst('bell', m, t, 1, .5); this.inst(s.lead, m, t, sp * n.len * 1.1, .24); } if (i > s.last) this.song = null; return; }
    const cyc = bar % 16; if (L > .3 && (cyc >= 4 && cyc < 8 || cyc >= 12) || this.boss && cyc % 4 < 2) { const beat = (i % 64) / 4; for (const [q, d, l] of THEME) if (Math.abs(q - beat) < .01) this.inst(s.lead, N(d) + (s.root < 56 ? 24 : s.root < 60 ? 12 : 0), t, l * sp * 4 * 1.05, .2 + .08 * L); }
  }
  // The finale: a world's own band playing the player's tunes. notes = [{ s: sixteenth, d: degree, len }]
  chords(w) { return SONGS[w].ch; }
  // where the finale's music has got to, in seconds, so that the picture can follow the sound
  clock() { const s = this.song; return this.c?.state === 'running' && s?.peal ? this.pos * 15 / s.bpm - (this.next - this.c.currentTime) : undefined; }
  // the last note of the theme, played nowhere but at the end
  home() { if (!this.c) return; const t = this.c.currentTime + .01; this.bell(146.8, t, .9, 9); this.bell(293.7, t + .02, .5, 8); for (const m of [50, 57, 62, 66, 69]) this.inst('warm', m, t, 7, .17); }
  peal(w, notes, bpm) { if (!this.c) return; this.want = null; this.song = { ...SONGS[w], bpm, peal: notes, last: notes.length ? notes[notes.length - 1].s + 16 : 0 }; this.pos = 0; this.next = this.c.currentTime + .1; this.layer = 1; this.boss = 0; }
  // Play the finished journey back as a melody: notes = [[beat, degree], ...]
  melody(notes, { world = 1, bpm = 150, inst = 'music', delay = .3, resolve = false, vol = .3 } = {}) { if (!this.c) return 0; const s = SONGS[world], t0 = this.c.currentTime + delay, q = 60 / bpm; let end = 0; for (const [b, d] of notes) { this.inst(inst, deg(s.root + (s.root < 58 ? 12 : 0), s.sc, d), t0 + b * q, q * 2.2, vol, this.sfxB); end = Math.max(end, b); } if (resolve) this.bell(hz(s.root), t0 + (end + 2) * q, .5, 6); return delay + (end + 2) * q; }
  chime(world, d, v = .3) { if (!this.c) return; const s = SONGS[world]; this.bell(hz(deg(s.root + (s.root < 58 ? 12 : 0), s.sc, d)), this.c.currentTime + .005, v, 2.6); }
  // Ditto says back what was sung: the player's own voice, small and bright
  repeat(data, k) { const c = this.c, b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); const s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.playbackRate.value = k; h.type = 'highpass'; h.frequency.value = 420; let pk = .02; for (const v of data) pk = Math.max(pk, Math.abs(v)); g.gain.value = Math.min(9, .5 / pk); s.connect(h); h.connect(g); g.connect(this.sfxB); s.start(); }
  // Cast rays through the terrain: the room decides its own reverb
  listen(sim) {
    if (!this.c) return; const T = sim.terrain, p = sim.p; let sum = 0, open = 0; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = .5; while (d < 26 && !T.solidAt(p.x + dx * d, p.y + dy * d) && p.y + dy * d < sim.level.h) d += .5; if (d >= 26 || p.y + dy * d >= sim.level.h) open++; sum += Math.min(d, 26); }
    const mean = sum / 16, enc = 1 - open / 16, t = this.c.currentTime, S = (q, v) => q.setTargetAtTime(v, t, .35); this.acoustics = { mean, enc }; S(this.hall.out.gain, .1 + enc * enc * .5 * clamp(mean / 9, .3, 1.2)); S(this.room.out.gain, enc * clamp(1.4 - mean / 7, 0, 1) * .5); S(this.dly.delayTime, clamp(mean * 2 / 60, .04, .6)); S(this.dOut.gain, clamp(enc * enc * mean / 26, 0, .3)); S(this.lp.frequency, p.swim ? 620 : p.slowing ? 1500 : 20000);
    if (this.wind) { S(this.wind.g.gain, clamp(Math.hypot(p.vx, p.vy) / 90 + (1 - enc) * .015, 0, .16)); S(this.wind.b.frequency, 260 + Math.hypot(p.vx, p.vy) * 45); } this.slow = p.slowing ? .5 : 1;
  }
  sfx(ev, sim) {
    if (!this.c) return; const t = this.c.currentTime + .001, w = sim?.level.world || 1, s = SONGS[w], N = d => hz(deg(s.root + (s.root < 58 ? 12 : 0), s.sc, d)), far = sim && ev.x !== undefined ? clamp(1.25 - Math.abs(ev.x - sim.p.x) / 22) : 1, O = (...a) => this.osc(...a), H = (...a) => this.hiss(...a); if (far <= 0) return;
    switch (ev.t) {
      case 'step': H(t, .05, .05, { f: 500 + Math.random() * 500 + (w === 5 ? 1800 : 0), q: .8 }); break;
      case 'jump': O('sine', ev.k === 2 ? 420 : 260, t, .16, .14, { f1: ev.k === 2 ? 880 : 520 }); if (ev.k === 2) this.bell(N(7), t, .06, .5); H(t, .09, .06, { f: 900, f1: 2400 }); break;
      case 'land': H(t, .12, Math.min(.3, .05 + ev.v * .012), { f: 260, q: .7 }); O('sine', 110, t, .1, Math.min(.35, ev.v * .018), { f1: 55 }); break;
      case 'dash': H(t, .26, .3, { f: 700, f1: 4200, q: .9 }); O('sawtooth', 180, t, .2, .07, { f1: 620, lp: 1600 }); break;
      case 'hum': if (ev.src === 'foe') break; for (const [d, v] of [[0, .24], [4, .14], [7, .1]]) O('triangle', N(d), t, 1.1, v * (ev.src === 'pound' ? .5 : 1), { a: .04 }); O('sine', N(0) / 2, t, .9, .22, { a: .03 }); break;
      case 'shatter': for (let i = 0; i < 14; i++) O('sine', 1700 + Math.random() * 4600, t + Math.random() * .3, .25, .05); H(t, .4, .3, { f: 5200, type: 'highpass' }); break;
      case 'blast': case 'slam': O('sine', 95, t, .6, .7 * far, { f1: 28 }); H(t, .5, .5 * far, { f: 700, f1: 120, q: .5 }); break;
      case 'poundStart': H(t, .2, .12, { f: 2400, f1: 500 }); break;
      case 'note': this.osc('sine', N(7 + [0, 2, 4, 7, 9, 11][(ev.deg ?? ev.n) % 6] + (ev.deg > 5 ? 12 : 0)), t, .5, .16); this.osc('sine', N(14 + [0, 2, 4, 7, 9, 11][ev.n % 6]), t + .05, .5, .09); break;
      case 'mote': [0, 4, 7, 11, 14].forEach((d, i) => this.bell(N(d + 7), t + i * .09, .14, 1.8)); break; case 'heart': [4, 7].forEach((d, i) => O('sine', N(d + 7), t + i * .08, .4, .15)); break;
      case 'check': this.bell(N(0), t, .42, 4); this.bell(N(4), t + .22, .26, 4); break;
      case 'goal': this.bell(N(-7), t, .75, 8); this.bell(N(0), t + .02, .45, 6); [4, 7, 9, 11, 14].forEach((d, i) => this.bell(N(d), t + .6 + i * .16, .16, 3)); break;
      case 'ability': [0, 2, 4, 7, 9, 11, 14].forEach((d, i) => this.inst('music', deg(s.root + 12, s.sc, d), t + i * .1, 1.5, .26, this.sfxB)); O('sine', N(-7), t, 3, .3, { a: .5 }); break;
      case 'bell': this.bell(N(ev.id % 5), t, .34 * far, 3.4); break;
      case 'hurt': O('square', 300, t, .22, .16, { f1: 90, lp: 1300 }); this.osc('sine', 640, t, .3, .16, { f1: 590 }); H(t, .12, .22, { f: 1500 }); break;
      case 'die': [7, 4, 2, 0, -3].forEach((d, i) => this.osc('triangle', N(d), t + i * .13, .5, .16)); break; case 'respawn': O('sine', N(0), t, .5, .1, { f1: N(7), a: .1 }); break;
      case 'kill': H(t, .2, .24, { f: 900, f1: 200 }); O('sine', 330, t, .2, .2, { f1: 80 }); this.osc('sine', N(9), t + .04, .35, .1); break;
      case 'hit': case 'stun': O('triangle', 700, t, .12, .14, { f1: 380 }); break; case 'pop': O('sine', 500, t, .08, .1 * far, { f1: 900 }); break;
      case 'splashIn': case 'splashOut': H(t, .5, .1 + Math.min(.3, ev.v * .02), { f: 1400, f1: 380, q: .6 }); O('sine', 210, t, .25, .12, { f1: 420 }); break; case 'stroke': H(t, .25, .08, { f: 600, f1: 260 }); break;
      case 'bounce': O('sine', 170, t, .4, .35, { f1: 620 }); O('triangle', 340, t, .3, .1, { f1: 1200 }); break; case 'crumble': H(t, .35, .16, { f: 420, q: .6 }); break; case 'crumbleOff': H(t, .5, .2, { f: 260, q: .5 }); break;
      case 'grapple': H(t, .1, .16, { f: 3200 }); O('square', 1200, t + .03, .06, .05, { lp: 4000 }); O('sine', 2400, t + .05, .3, .05); break;
      case 'flip': case 'invert': O('sine', 200, t, .5, .22, { f1: ev.g < 0 ? 800 : 70 }); O('sine', 300, t, .5, .1, { f1: ev.g < 0 ? 1200 : 105 }); break;
      case 'quench': H(t, 3, .5, { f: 4800, f1: 700, q: .4 }); O('sine', 60, t, 1.6, .5, { f1: 30 }); break;
      case 'ch': if (ev.v) { H(t, .4, .1 * far, { f: 320, q: 2 }); O('square', 90, t, .3, .05 * far, { lp: 400 }); } break; case 'plateOn': O('square', 220, t, .08, .1, { lp: 900 }); break;
      case 'slowOn': O('sine', 620, t, .7, .18, { f1: 150 }); break; case 'slowOff': O('sine', 150, t, .4, .14, { f1: 560 }); break;
      case 'rewindOn': H(t, .8, .2, { f: 500, f1: 5200 }); O('sawtooth', 120, t, .7, .08, { f1: 900, lp: 2200 }); break; case 'rewindOff': this.bell(N(7), t, .22, 2); break;
      case 'spit': O('sine', 260, t, .15, .16 * far, { f1: 620 }); break; case 'fuse': H(t, .7, .12 * far, { f: 6000, q: 2 }); break; case 'lunge': H(t, .2, .2 * far, { f: 1900, f1: 3800 }); break;
      case 'roar': for (const d of [-14, 0, 9]) O('sawtooth', 74, t, .9, .2, { f1: 48, det: d * 3, lp: 620, a: .06 }); H(t, .8, .22, { f: 300, q: .7 }); break; case 'choke': this.bell(N(4), t, .3, 2); H(t, .5, .1, { f: 800 }); break;
      case 'clang': for (const f of [830, 1390, 2210]) O('square', f, t, .2, .04, { lp: 4000 }); break;
      case 'bossHit': this.bell(N(0), t, .6, 2.4); H(t, .25, .4, { f: 1300 }); O('sine', 140, t, .35, .6, { f1: 40 }); break; case 'bossPhase': this.sfx({ t: 'roar' }, sim); this.bell(N(-7), t, .5, 5); break;
      case 'bossDie': O('sine', 80, t, 2.4, .8, { f1: 24 }); H(t, 2, .5, { f: 900, f1: 90, q: .4 }); [0, 4, 7, 11].forEach((d, i) => this.bell(N(d), t + .5 + i * .22, .36, 5)); break;
      case 'echoOn': O('sine', N(9), t, .5, .06, { a: .03 }); break; case 'foeRing': for (const d of [0, 1]) O('sawtooth', N(d - 7), t, .8, .07, { lp: 900, a: .05 }); break;
      case 'ui': O('sine', N(7), t, .09, .08); break; case 'uiGo': [0, 4, 7].forEach((d, i) => this.osc('sine', N(d + 7), t + i * .05, .4, .11)); break; case 'uiNo': O('triangle', 180, t, .16, .12, { f1: 120 }); break; case 'uiBack': O('sine', N(4), t, .1, .08, { f1: N(0) }); break;
    }
  }
  // Characters speak in pitched syllables rather than recorded words
  voice(who, text) { if (!this.c) return; const V = { Pim: [330, 'triangle', .07, .11], Ditto: [780, 'sine', .055, .08], Sordine: [196, 'sawtooth', .1, .1], Wren: [560, 'sine', .08, .1] }[who]; if (!V) return; const t = this.c.currentTime + .03, syl = clamp(Math.round(text.replace(/[^a-z]/gi, '').length / 2.8), 1, 22); let h = 0; for (let i = 0; i < syl; i++) { h = (h * 31 + text.charCodeAt((i * 3) % text.length)) >>> 0; const f = V[0] * 2 ** ([0, 2, 4, 7, 9, -3][h % 6] / 12), up = text.endsWith('?') && i > syl - 3 ? 1.25 : 1; this.osc(V[1], f * up, t + i * V[2] * 1.15, V[2] * 1.5, V[3], { f1: f * up * (.94 + (h % 5) * .03), a: .012, lp: who === 'Sordine' ? 900 : 3200 }); } }
}
export const scaleOf = w => SC[SONGS[w].sc];
// Records what the player does during a level, as music: one note per beat, pitched by height.
export class RunRecorder {
  constructor() { this.n = []; this.t0 = 0; this.last = -1; }
  hit(t, y) { const b = Math.floor(t * 2); if (b === this.last) return; this.last = b; this.n.push([t, y]); }
  finish(max = 20) { const a = this.n; if (!a.length) return [[0, 0], [1, 2], [2, 4], [3, 7]]; const ys = a.map(q => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), k = Math.max(1, a.length / max), pick = []; for (let i = 0; i < a.length; i += k) pick.push(a[Math.floor(i)]); let b = 0; return pick.map((q, i) => { const g = i ? clamp(Math.round((q[0] - pick[i - 1][0]) / (a[a.length - 1][0] / pick.length || 1)), .5, 2) : 0; b += g; return [b, Math.round((q[1] - lo) / (hi - lo || 1) * 11)]; }); }
}

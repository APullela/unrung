// Everything you hear is made while the game runs. forge.js builds the instruments, score.js writes the parts,
// effects.js says what each happening sounds like, and this file seats the band, mixes it and keeps time.
import { clamp } from '../core/math.js';
import { SC, SONGS, THEME, IN_FOUR, deg, players, chordAt, harmony } from './score.js';
import { effect, creature } from './effects.js';
export { deg, THEME };
export const hz = m => 440 * 2 ** ((m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440);

// Where everyone sits. pan: left to right. room: how much of them the hall hears. lo: nothing below this.
// a: seconds to speak. rel: seconds to fall silent. ring: left to ring by itself. vib: cents of vibrato once a note has settled.
const SEAT = {
  tine: { pan: .34, room: .5, ring: 1 }, harp: { pan: -.3, room: .4, rel: .7 }, warm: { room: .5, lo: 110, a: .5, rel: .9 }, strings: { room: .55, lo: 170, a: .16, rel: .4, vib: 7 }, flute: { pan: .14, room: .55, a: .055, rel: .16, vib: 13 },
  bass: { room: .06, rel: .14 }, hand: { pan: .5, room: .75, ring: 1 }, bell: { room: .7, ring: 1 }, choir: { room: .8, lo: 190, a: .2, rel: .5, vib: 8 }, hum: { room: .65, lo: 130, a: .4, rel: .8 }, marimba: { pan: -.44, room: .3, ring: 1 }, horn: { pan: -.2, room: .6, a: .05, rel: .22, vib: 4, open: 1 },
  dark: { room: .35, a: .4, rel: .7 }, glass: { pan: .18, room: .9, a: .12, rel: .6, vib: 6 }, air: { room: .8, lo: 140, a: .7, rel: 1.2 }, spic: { pan: .4, room: .4, lo: 160, ring: 1 }, ah: { room: .3, a: .014, rel: .07 }, eh: { room: .3, a: .014, rel: .07 }, ee: { room: .3, a: .014, rel: .07 }, oh: { room: .3, a: .014, rel: .07 },
  kick: { room: .05 }, taiko: { pan: -.12, room: .45 }, tom: { pan: .3, room: .35 }, dum: { pan: .08, room: .22 }, tek: { pan: -.32, room: .3 }, block: { pan: .55, room: .4 }, block2: { pan: -.55, room: .4 }, shake: { pan: .46, room: .12 }, hat: { pan: -.42, room: .1 }, ride: { pan: .34, room: .3 }, snare: { pan: .05, room: .35 }, brush: { pan: -.24, room: .3 }, clap: { room: .4 },
  anvil: { pan: .58, room: .55 }, pipe: { pan: -.62, room: .55 }, tick: { pan: -.5, room: .35 }, tock: { pan: .5, room: .35 }, ratchet: { pan: .3, room: .4 }, drop: { pan: -.2, room: 1 }, pulse: { room: .2 }, swell: { room: .5 }, crash: { pan: .2, room: .5 },
};
// A mixing desk: one channel strip for each player, made when that player first plays
class Desk {
  constructor(A, dry, wet) { this.A = A; this.out = A.gain(1, dry); this.wet = wet && A.gain(1, wet); this.s = {}; }
  seat(n) {
    if (this.s[n]) return this.s[n]; const { c } = this.A, q = SEAT[n] || {}, first = c.createGain(); let k = first; const then = b => { k.connect(b); k = b; };
    if (q.lo) { const b = c.createBiquadFilter(); b.type = 'highpass'; b.frequency.value = q.lo; b.Q.value = .5; then(b); } if (q.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = q.pan; then(p); }
    k.connect(this.out); if (this.wet && q.room) k.connect(this.A.gain(q.room, this.wet)); return this.s[n] = first;
  }
  leave(secs) { const t = this.A.c.currentTime; for (const g of [this.out, this.wet]) g?.gain.setTargetAtTime(0, t, secs / 4); setTimeout(() => { this.out.disconnect(); this.wet?.disconnect(); }, secs * 1000 + 400); }
}
// How each character speaks: pitch, size of head, speed, loudness, how far the voice wanders, breath
const WHO = { Pim: [67, 1.14, .098, .3, 4, .02], Ditto: [79, 1.42, .072, .22, 7, 0], Sordine: [54, .92, .142, .42, 3, .05], Wren: [71, 1.1, .11, .24, 5, .03] }, MOUTH = { a: 'ah', e: 'eh', i: 'ee', y: 'ee', o: 'oh', u: 'oh' };

export class Audio {
  constructor() { this.vol = { master: .8, music: .7, sfx: .8 }; this.song = null; this.layer = .4; this.boss = 0; this.slow = 1; this.kit = {}; this.drums = {}; this.places = {}; this.where = 0; this.hop = 0; this.pos = 0; }
  // The band is built in the background from the moment the page opens, so it is ready before anybody presses a key
  build() {
    if (this.smith || typeof Worker === 'undefined') return; const w = this.smith = new Worker(new URL('./forgeWorker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: z }) => { if (z.done) { this.built = true; return; } const b = new AudioBuffer({ length: z.ch[0].length, numberOfChannels: z.ch.length, sampleRate: z.rate }); z.ch.forEach((d, i) => b.copyToChannel(d, i)); if (z.drum) this.drums[z.drum] = b; else if (z.room) { if (this.rooms) this.rooms[z.room].buffer = b; } else if (z.place) { this.places[z.place] = b; if (this.where === z.place) this.breathe(); } else (this.kit[z.name] ||= []).push({ m: z.m, b, loop: z.loop }); };
    w.onerror = () => { this.smith = null; };
  }
  gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  start(given) {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = given || new C({ latencyHint: 'interactive' }), G = (v, to) => this.gain(v, to); if (!given) this.build();
    const lim = this.lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .16; lim.connect(c.destination); this.master = G(this.vol.master, lim);
    // Music goes through its volume, a little glue and tone, the filter that water and pauses close, and a hand that lowers it when somebody speaks.
    // What it sends to the hall goes through the same filter and hand. There is one hall for everybody, because halls are what costs.
    const F = (type, f, to, db) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (db) b.gain.value = db; else b.Q.value = .4; b.connect(to); return b; }, room = (n, to, v) => { const k = c.createConvolver(), o = G(v, to); k.connect(o); this.rooms = { ...this.rooms, [n]: k }; return { in: k, out: o }; };
    this.hall = room('hall', this.master, .5); this.room = room('room', this.master, .15); this.dk = [G(1, this.master), G(1, this.hall.in)]; this.lps = this.dk.map(d => F('lowpass', 20000, d));
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -22; glue.knee.value = 12; glue.ratio.value = 2; glue.attack.value = .02; glue.release.value = .3; glue.connect(F('lowshelf', 130, F('peaking', 900, F('highshelf', 2000, this.lps[0], 4), 2), -2)); this.music = G(this.vol.music, glue); this.musicW = G(this.vol.music, this.lps[1]);
    this.sfxB = G(this.vol.sfx, this.master); this.sSend = G(.35); this.sfxB.connect(this.sSend); this.nave = G(.3, this.hall.in); this.sSend.connect(this.nave); this.sSend.connect(this.room.in); this.smith?.postMessage({ rooms: c.sampleRate, small: this.small });
    // an echo whose delay is the measured distance to the walls
    this.dly = c.createDelay(1.2); this.dly.delayTime.value = .12; this.fb = G(.25); this.dOut = G(0, this.master); this.sSend.connect(this.dly); this.dly.connect(this.fb); this.fb.connect(this.dly); this.dly.connect(this.dOut);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.wind = this.loopNoise(300, .7); this.lfo = c.createOscillator(); this.lfo.frequency.value = 5.3; this.lfo.start();
    this.fx = new Desk(this, this.sfxB); this.air = G(0, this.sfxB); this.far = G(1, this.hall.in); this.farDry = G(.25, this.sfxB); this.far.connect(this.farDry); this.talk = G(1.8, this.sfxB); if (!given) setInterval(() => this.tick(), 40); if (this.want) this.play(this.want); if (this.where) this.at(this.where, true);
  }
  setVol(k, v) { this.vol[k] = v; if (!this.c) return; const t = this.c.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, .05); for (const g of [this.music, this.musicW]) g.gain.setTargetAtTime(this.vol.music, t, .05); this.sfxB.gain.setTargetAtTime(this.vol.sfx, t, .05); }
  loopNoise(f, q) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.sfxB); s.start(); return { b, g }; }

  // ---- making a sound ----
  // One note from one player. Until that instrument has been built a plain tone stands in for it.
  note(p, m, t, dur, v, { desk = this.fx, out, a, rel, bend } = {}) {
    const c = this.c, q = SEAT[p] || {}, zs = this.kit[p], to = out || desk.seat(p); t = Math.max(t, c.currentTime); if (!zs) return void this.osc('triangle', hz(m), t, Math.max(.35, dur), v * .5, { a: q.a ? Math.min(q.a, dur / 3) : .004, lp: 2200, out: to });
    let z = zs[0]; for (const k of zs) if (Math.abs(k.m - m) < Math.abs(z.m - m)) z = k; const s = c.createBufferSource(), g = c.createGain(), rate = 2 ** ((m - z.m) / 12 + (Math.random() - .5) / 400), P = s.playbackRate; s.buffer = z.b; P.value = rate; a ??= q.a ?? 0; rel ??= q.rel ?? .12; let end;
    if (bend) { P.setValueAtTime(rate * 2 ** (bend / 12), t); P.exponentialRampToValueAtTime(rate, t + Math.min(.09, dur * .5)); }
    if (q.open) { const f = c.createBiquadFilter(); f.type = 'lowpass'; try { f.frequency.automationRate = 'k-rate'; } catch { /* only costs more */ } f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(900 + v * 9000, t + .09); f.frequency.exponentialRampToValueAtTime(700 + v * 4200, t + Math.max(.2, dur)); s.connect(f); f.connect(g); } else s.connect(g); g.connect(to);
    if (z.loop) {
      s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(a, dur * .6)); g.gain.setTargetAtTime(0, t + dur, rel / 3); end = t + dur + rel * 1.8;
      if (q.vib && dur > .42) { const w = this.gain(0); w.gain.setValueAtTime(0, t + .18); w.gain.linearRampToValueAtTime(rate * q.vib * 5.8e-4, t + .18 + Math.min(.5, dur * .5)); this.lfo.connect(w); w.connect(P); s.onended = () => this.lfo.disconnect(w); } s.start(t, Math.random() * z.b.duration);
    } else { g.gain.setValueAtTime(v, t); end = t + z.b.duration / rate; if (!q.ring) { g.gain.setTargetAtTime(0, t + dur, rel / 3); end = Math.min(end, t + dur + rel * 2); } s.start(t); } s.stop(end);
  }
  hit(d, t, v, { desk = this.fx, out, rate = 1 } = {}) { const b = this.drums[d]; if (!b) return; const c = this.c, s = c.createBufferSource(), g = this.gain(v, out || desk.seat(d)); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - .5) * .03); s.connect(g); s.start(Math.max(t, c.currentTime)); }
  osc(type, f, t, dur, peak, { a = .005, out = this.sfxB, f1, ft = dur, det = 0, lp, lp1, sus = 0 } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + ft); o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); if (sus) g.gain.setValueAtTime(peak * sus, t + dur * .7); g.gain.exponentialRampToValueAtTime(.0001, t + dur); let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(lp, t); if (lp1) q.frequency.exponentialRampToValueAtTime(lp1, t + dur); o.connect(q); n = q; } n.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05); return o;
  }
  hiss(t, dur, peak, { f = 1200, f1, q = 1, type = 'bandpass', a = .003, out = this.sfxB } = {}) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .05); }
  // A bell by its pitch: a hand bell if it is high, a cast one if it is not
  bell(f, t, v = .3, len = 3, out) { const m = midi(f); this.note(m > 76 ? 'hand' : 'bell', m, t, len, v * 1.1, { out }); }

  // ---- the score ----
  play(name, wait = .15) { this.want = name; const s = SONGS[name] || null; if (this.c && this.song !== s) { this.cut(); this.song = s; if (s) { this.desk = new Desk(this, this.music, this.musicW); this.pos = 0; this.next = this.c.currentTime + wait; } } if (s) this.at(+name || 0); }
  stop() { this.want = null; this.song = null; if (this.c) this.cut(1.4); }
  cut(secs = 1) { this.desk?.leave(secs); this.desk = null; }
  tick() {
    const c = this.c, s = this.song; if (c.state !== 'running') return; if (this.where && this.air.gain.value > .004 && Math.random() < .02) creature(this, this.where); if (!s) return; const sp = 60 / s.bpm / 4 / (this.boss ? 1.14 : 1) / this.slow; if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;
    while (this.song === s && this.next < c.currentTime + .14) { this.step(s, this.pos++, this.next, sp); this.next += sp; }
  }
  step(s, i, t, sp) {
    const desk = this.desk, k = s.gain || 1; for (const q of players(s, i, s.peal ? 1 : this.boss ? 1 : this.layer, s.peal ? 0 : this.boss)) { const at = t + q.off * sp + Math.random() * .007, v = q.v * k * (.92 + Math.random() * .16); if (q.drum) this.hit(q.drum, at, v, { desk }); else this.note(q.p, q.m, at, q.len * sp, v, { desk }); }
    if (s.peal) { for (const n of s.peal) if (n.s === i) { const m = deg(s.root, s.sc, n.d) + (s.root < 58 ? 12 : 0); this.note('hand', m, t, 1, .5 * k, { desk }); this.note(s.lead[0], m, t, sp * n.len * 1.1, s.lead[2] * 1.3 * k, { desk }); if (i % 8 === 0) this.note('bell', m - 12, t, 1, .2 * k, { desk }); } if (i > s.last) this.song = null; }
  }
  // The k-th note of the chord that is sounding now, counted upwards from just above `low`. Whatever the player does fits the music.
  tone(w, k, low = 62) { const s = SONGS[w], live = this.song && (this.song === s || this.song.peal), ch = live ? chordAt(this.song, Math.max(0, this.pos - 1)) : 0, r = deg(s.root, s.sc, ch), o = Math.floor(k / 3); return deg(s.root, s.sc, ch + [0, 2, 4][k - o * 3]) + o * 12 + 12 * Math.ceil((low - r) / 12); }
  duck(db, hold) { const t = this.c.currentTime; for (const { gain: g } of this.dk) { g.cancelScheduledValues(t); g.setTargetAtTime(10 ** (-db / 20), t, .03); g.setTargetAtTime(1, t + hold, .4); } }
  // Closes a door on the music (f is where the treble stops) or opens it again
  shade(f = 20000, secs = .1) { if (this.c) for (const q of this.lps) q.frequency.setTargetAtTime(f, this.c.currentTime, secs); }
  dip(f, secs) { this.dipT = this.c.currentTime + secs; this.shade(f, .03); }
  // The finale: a world's own band playing the player's tunes. notes = [{ s: sixteenth, d: degree, len }]
  chords(w) { return SONGS[w].A; }
  peal(w, notes, bpm) { if (!this.c) return; this.want = null; this.cut(.8); this.at(0); this.song = { ...SONGS[w], ...IN_FOUR[w], form: 'A', bpm, peal: notes, last: notes.length ? notes[notes.length - 1].s + 16 : 0 }; this.desk = new Desk(this, this.music, this.musicW); this.pos = 0; this.next = this.c.currentTime + .1; this.layer = 1; this.boss = 0; }
  // where the finale's music has got to, in seconds, so that the picture can follow the sound
  clock() { const s = this.song; return this.c?.state === 'running' && s?.peal ? this.pos * 15 / s.bpm - (this.next - this.c.currentTime) : undefined; }
  // How many beats have been heard since this piece began, by the clock of the loudspeaker
  beat() { const s = this.song, c = this.c; if (!s || c?.state !== 'running' || this.vol.music < .02) return null; const sp = 15 / s.bpm / (this.boss && !s.peal ? 1.14 : 1) / this.slow; return Math.max(0, (this.pos - (this.next - c.currentTime + (c.outputLatency || 0)) / sp) / 4); }
  get bpm() { return this.song ? this.song.bpm * (this.boss && !this.song.peal ? 1.14 : 1) * this.slow : 90; }
  // the last note of the theme, played nowhere but at the end
  home() { if (!this.c) return; const t = this.c.currentTime + .01; this.bell(73.4, t, .8, 9); this.bell(146.8, t, .8, 9); this.bell(293.7, t + .02, .5, 8); [50, 57, 62, 66, 69].forEach((m, i) => { this.note('warm', m, t + i * .03, 7, .15, { a: .3 }); this.note('strings', m + 12, t + .2 + i * .05, 6.4, .07, { a: 1.6, rel: 2 }); }); [62, 69, 74, 78].forEach((m, i) => this.note('choir', m, t + .5 + i * .1, 6, .08, { a: 1.6, rel: 2 })); [74, 78, 81, 86, 90].forEach((m, i) => this.note('hand', m, t + .5 + i * .26, 1, .12)); this.hit('crash', t, .1); }
  // Plays a finished journey back as a melody: notes = [[beat, degree], ...]. With `band` it is given chords of its own.
  melody(notes, { world = 1, bpm = 150, inst = 'tine', delay = .3, vol = .3, band, resolve = false } = {}) {
    if (!this.c || !notes.length) return 0; const s = SONGS[world], up = s.root < 58 ? 12 : 0, t0 = this.c.currentTime + delay, q = 60 / bpm, N = d => deg(s.root, s.sc, d); let end = 0; for (const [b, d, l] of notes) { this.note(inst, N(d) + up, t0 + b * q, (l || 1.6) * q, vol); if (band) this.note('hand', N(d) + up + 12, t0 + b * q + .012, 1, vol * .3); end = Math.max(end, b); }
    if (band) for (const [b, ch, len] of Array.isArray(band) ? band : harmony(notes, s)) { const t = t0 + b * q, r = N(ch) - 12 * Math.ceil((N(ch) - 57) / 12); [0, 2, 4].forEach((k, i) => { const m = N(ch + k) - N(ch) + r; this.note('warm', m, t, len * q, .11, { a: .12 }); this.note('harp', m + (i ? 0 : 12), t + i * q * .5, q * 2, .12); }); this.note('bass', r - 12, t, len * q * .9, .2); }
    if (resolve) this.bell(hz(s.root), t0 + (end + 2) * q, .5, 6); return delay + (end + 2) * q;
  }
  chime(world, d, v = .3) { if (!this.c) return; const s = SONGS[world], m = deg(s.root + (s.root < 58 ? 12 : 0), s.sc, d), t = this.c.currentTime + .005; this.note('bell', m, t, 2.6, v * .9); this.note('hand', m + 12, t, 2, v * .35); }
  // Ditto says back what was sung: the player's own voice, small and bright
  repeat(data, k) { const c = this.c, b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); const s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.playbackRate.value = k; h.type = 'highpass'; h.frequency.value = 420; let pk = .02; for (const v of data) pk = Math.max(pk, Math.abs(v)); g.gain.value = Math.min(9, .5 / pk); s.connect(h); h.connect(g); g.connect(this.sfxB); s.start(); }

  // Wren laughs in thirds
  laugh(t) { [0, 4, 7, 4, 12, 7, 16].forEach((k, i) => { const at = t + i * .13 + (i > 3 ? .1 : 0), h = 1.24; this.note('hand', 74 + k, at, .3, .13); if (this.kit.ah) this.say(this.kit.ah, 74 + k - 12 * Math.log2(h), h, at, .085, .13, 1.5, this.talk); this.hiss(at - .012, .04, .02, { f: 2600, out: this.talk }); }); }
  // The ringing goes round the world: each place takes one bar of the theme on its own instrument, over its own chord
  toll(w, t) { const i = w - 1, [p, up] = [['flute', 12], ['choir', 12], ['horn', 0], ['glass', 12]][i], ch = [0, 2, 5, 4][i], N = d => deg(62, 'lydian', d), q = .92; this.note('bell', [50, 54, 47, 45][i], t, 6, .7); for (const [b, d, l] of THEME) if (b >= i * 4 && b < i * 4 + 4) this.note(p, N(d) + up, t + .5 + (b - i * 4) * q, l * q, p === 'horn' ? .3 : .22); [0, 2, 4, 7].forEach((k, j) => this.note(j % 2 ? 'hum' : 'strings', N(ch + k) - (i > 1 ? 12 : 0), t + .1, 5.2, .1, { a: .8, rel: 1 })); this.note('harp', N(ch), t + .5, 2, .2); this.note('harp', N(ch + 4), t + .5 + q, 2, .16); this.note('harp', N(ch + 7), t + .5 + q * 2, 2, .16); }

  // ---- being somewhere ----
  // The air of a world: leaves, water, a furnace, a hum, wind. It thins to almost nothing in the Hush and comes back with the sound.
  at(w, again) { if (w === this.where && !again) return; this.where = w; if (!this.c) return; const old = this.bed, t = this.c.currentTime; this.bed = null; if (old) { old.g.gain.setTargetAtTime(0, t, .4); old.s.stop(t + 2.4); } if (!w) return; if (this.places[w]) this.breathe(); else this.smith?.postMessage({ place: w }); }
  breathe() { if (this.bed) return; const c = this.c, s = c.createBufferSource(), g = this.gain(0, this.air); s.buffer = this.places[this.where]; s.loop = true; s.connect(g); g.gain.setTargetAtTime(1, c.currentTime, .8); s.start(0, Math.random() * 8); this.bed = { s, g }; if (!this.airSet) this.air.gain.value = .12; }
  airing(k) { if (!this.c) return; this.airSet = true; this.air.gain.setTargetAtTime(.05 + .19 * clamp(k), this.c.currentTime, .6); }
  // Cast rays through the terrain: the room decides its own reverb
  listen(sim) {
    if (!this.c) return; const T = sim.terrain, p = sim.p; let sum = 0, open = 0; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = .5; while (d < 26 && !T.solidAt(p.x + dx * d, p.y + dy * d) && p.y + dy * d < sim.level.h) d += .5; if (d >= 26 || p.y + dy * d >= sim.level.h) open++; sum += Math.min(d, 26); }
    const mean = sum / 16, enc = 1 - open / 16, t = this.c.currentTime, S = (q, v) => q.setTargetAtTime(v, t, .35); this.acoustics = { mean, enc }; S(this.nave.gain, .25 + enc * enc * 1.3 * clamp(mean / 9, .3, 1.2)); S(this.room.out.gain, enc * clamp(1.4 - mean / 7, 0, 1) * .5); S(this.dly.delayTime, clamp(mean * 2 / 60, .04, .6)); S(this.dOut.gain, clamp(enc * enc * mean / 26, 0, .3)); if (!(t < this.dipT)) this.shade(p.swim ? 620 : p.slowing ? 1500 : 20000, .35);
    if (this.wind) { S(this.wind.g.gain, clamp(Math.hypot(p.vx, p.vy) / 90, 0, .16)); S(this.wind.b.frequency, 260 + Math.hypot(p.vx, p.vy) * 45); } this.slow = p.slowing ? .5 : 1; this.airing(this.layer);
  }
  sfx(ev, sim) { if (this.c) effect(this, ev, sim); }
  // Nobody here speaks a language with a dictionary, but they do speak: every vowel is sung by a throat, every consonant is a breath or a tap,
  // and the pitch follows the sentence. The words on the screen decide all of it.
  voice(who, text) {
    const V = WHO[who]; if (!this.c || !V) return; const [base, head, pace, loud, range, breath] = V, t0 = this.c.currentTime + .03, out = this.talk, words = text.toLowerCase().match(/[a-z’']+|[.,?!…—]/g) || [], syl = []; let t = 0, n = 0;
    for (const w of words) { if (!/[a-z]/.test(w)) { t += /[.?!…]/.test(w) ? pace * 2.2 : pace * 1.1; continue; } const bits = w.replace(/e$/, (q, i) => i > 2 ? '' : q).match(/[^aeiouy]*[aeiouy]+/g) || [w + 'e']; bits.forEach((b, i) => { const c = b.replace(/[aeiouy]+$/, ''), v = b.slice(c.length), stress = i === 0 && w.length > 3 ? 1 : 0, len = pace * (v.length > 1 ? 1.35 : 1) * (i === bits.length - 1 ? 1.18 : .92); syl.push({ t, c, v: MOUTH[v[0]], len, stress }); t += len; n++; }); t += pace * .3; }
    if (!syl.length) return; const total = t, k = Math.min(1, 3.4 / total), ask = /\?\s*$/.test(text), cry = /!\s*$/.test(text), scale = [0, 2, 4, 7, 9, 12]; let h = 7; for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    syl.forEach((s, i) => { h = (h * 1103515245 + 12345) >>> 0; const u = s.t / total, last = i === syl.length - 1, d = scale[(h >>> 8) % Math.min(6, 2 + (range >> 1))] - 2 + s.stress * 2 - u * range * .5 + (ask && i > syl.length - 4 ? (i - syl.length + 4) * 2.4 : 0) + (cry ? 1.5 : 0) - (last && !ask ? 2 : 0), m = base + d, at = t0 + s.t * k, len = s.len * k, z = m - 12 * Math.log2(head), zs = this.kit[s.v]; const vol = loud * (.82 + s.stress * .3) * (1 - u * .15);
      if (/s|z|f|x|h|c|j/.test(s.c)) this.hiss(at - .008, .055, loud * .11, { f: /h/.test(s.c) ? 2600 : 6200, q: .8, a: .012, out }); else if (/t|k|p|q/.test(s.c)) this.hiss(at, .016, loud * .2, { f: /k|q/.test(s.c) ? 2000 : 3600, q: 1.2, out }); else if (/b|d|g/.test(s.c)) this.osc('sine', 170, at, .035, loud * .4, { f1: 80, out });
      if (zs) this.say(zs, z, head, at + .012, len * .86, vol, /[mnlrwvbdg]/.test(s.c) ? -2.2 : .6, out); else this.osc('triangle', hz(m), at, len, vol * .3, { a: .012, lp: 1800, out }); if (breath) this.hiss(at, len, breath * loud, { f: 1900 * head, q: .6, a: .03, out }); });
    this.duck(3, total * k);
  }
  // a bigger or smaller head moves every resonance of the voice at once, so the vowel is made low or high and then played faster or slower
  say(zs, m, head, t, dur, v, scoop, out) { const c = this.c; let z = zs[0]; for (const k of zs) if (Math.abs(k.m - m) < Math.abs(z.m - m)) z = k; const s = c.createBufferSource(), g = this.gain(0, out), r = 2 ** ((m - z.m) / 12) * head, P = s.playbackRate; s.buffer = z.b; s.loop = true; P.setValueAtTime(r * 2 ** (scoop / 12), t); P.exponentialRampToValueAtTime(r, t + dur * .4); P.exponentialRampToValueAtTime(r * .965, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .014); g.gain.setTargetAtTime(v * .7, t + .03, dur * .4); g.gain.setTargetAtTime(0, t + dur, .018); s.connect(g); s.start(t, Math.random() * .4); s.stop(t + dur + .12); }
}
export const scaleOf = w => SC[SONGS[w].sc];
// Records what the player does during a level, as music: one note per beat, pitched by height.
export class RunRecorder {
  constructor() { this.n = []; this.t0 = 0; this.last = -1; }
  hit(t, y) { const b = Math.floor(t * 2); if (b === this.last) return; this.last = b; this.n.push([t, y]); }
  finish(max = 20) { const a = this.n; if (!a.length) return [[0, 0], [1, 2], [2, 4], [3, 7]]; const ys = a.map(q => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), k = Math.max(1, a.length / max), pick = []; for (let i = 0; i < a.length; i += k) pick.push(a[Math.floor(i)]); let b = 0; return pick.map((q, i) => { const g = i ? clamp(Math.round((q[0] - pick[i - 1][0]) / (a[a.length - 1][0] / pick.length || 1)), .5, 2) : 0; b += g; return [b, Math.round((q[1] - lo) / (hi - lo || 1) * 11)]; }); }
}

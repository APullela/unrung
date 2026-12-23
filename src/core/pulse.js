// The beat of the music, for everything that moves to it. The main loop keeps it; anybody may read it.
import { clamp, damp } from './math.js';
export const pulse = {
  b: 0, k: 0, // beats since the music began, and how much of it there is to dance to (0 to 1)
  // heard: beats by the audio clock, or null when nothing plays. bpm is only needed to glide between readings.
  tick(dt, heard, bpm = 90, k = 1) {
    if (heard === null || heard === undefined) { this.k = damp(this.k, 0, 2.5, dt); this.b += dt * bpm / 60; return; }
    this.b += dt * bpm / 60; const e = heard - this.b; this.b += Math.abs(e) > .5 ? e : e * Math.min(1, dt * 7); this.k = damp(this.k, clamp(k), 2, dt);
  },
  // 1 on the beat, then gone
  hit(lag = 0, sharp = 6) { const b = this.b - lag; return Math.exp(-sharp * (b - Math.floor(b))) * this.k; },
  // a jump that takes off and lands on the beat: 0 to 1
  hop(lag = 0) { const b = this.b - lag, f = b - Math.floor(b); return 4 * f * (1 - f) * this.k; },
  // from side to side, one side a beat, with a little overshoot: -1 to 1
  lean(lag = 0) { const b = this.b - lag, n = Math.floor(b), f = b - n; return (n % 2 ? 1 : -1) * (1 - 2 * Math.exp(-7 * f) * Math.cos(10 * f)) * this.k; },
};

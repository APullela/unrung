// Decides when the picture must be made cheaper. The time between frames cannot tell a slow machine from one that caps itself:
// a phone saving its battery shows thirty a second whatever it is asked to draw. So while things look slow the work itself is timed,
// and quality only drops if there is too much of it.
import { clamp, damp } from './math.js';
export const SLOW = 21.5, FULL = 15;
export class Pace {
  constructor() { this.reset(3000); } // the first seconds are spent warming up and say little
  reset(wait) { this.slow = 0; this.n = 0; this.last = []; this.wait = wait; this.hung = 0; }
  get work() { const a = [...this.last].sort((x, y) => x - y); return a[1] ?? a[0] ?? 0; } // waiting and idling only ever add to a reading, so a low one is nearest the truth
  // gap: milliseconds since the last frame. Answers 'time' when this frame's work should be measured, or how many steps quality should drop, or 0.
  frame(gap) {
    if (gap <= 400) this.hung = 0; else if (++this.hung < 3) return 0; // one long pause is a hidden tab or a hitch, three in a row are a struggle
    const ms = this.hung ? Math.min(gap, 3000) : gap; this.n++; if ((this.wait -= ms) > 0) return 0; this.slow = damp(this.slow, gap > SLOW ? 1 : 0, 1.2, ms / 1000);
    if (this.slow > .75 && this.last.length > (this.work > 60 ? 1 : 4) && this.work > FULL) { const n = clamp(Math.round(Math.log(this.work / FULL) / .5), 1, 6); this.reset(600); return n; }
    return this.slow > .35 && (this.n % 6 === 0 || gap > 60) ? 'time' : 0;
  }
  timed(ms) { this.last.push(ms); if (this.last.length > 7) this.last.shift(); }
}

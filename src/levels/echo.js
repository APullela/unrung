// Echoes. A finished run is kept as a melody; here the melody is laid out as ground. Pitch is height, time is distance.
import { Level } from './dsl.js';
import { rng, clamp } from '../core/math.js';
const FOES = { 1: ['mute', 'hopper'], 2: ['mute', 'hopper', 'spitter'], 3: ['cinder', 'mute'], 4: ['mute', 'hopper', 'flit'], 5: ['mute', 'flit', 'hopper'] };
const GAPS = { // each takes the cursor, a width and a dice roll
  1: [(l, w) => l.gap(w), (l, w) => l.gap(w + 4).echo(-(w + 4) / 2, .3, 2.6), (l, w) => l.gap(w + 3).plank(-(w + 3) / 2, 1, 2.4)],
  2: [(l, w) => l.gap(w + 5, { floor: 6, water: .7 }).foe('jelly', -(w + 5) / 2, -3), (l, w) => l.gap(w + 4), (l, w) => l.gap(w + 5, { floor: 4, spikes: 1 }).plank(-(w + 5) / 2, .6, 2.4)],
  3: [(l, w) => l.gap(w + 8, { floor: 8, lava: 5 }).hook(-(w + 8) / 2, 5.4), (l, w) => l.gap(w + 5, { floor: 7, lava: 4 }).crumble(-(w + 5) / 2, .2), (l, w) => l.gap(w + 6, { floor: 7, lava: 4 }).mover(-(w + 6) / 2 - 1.5, 0, 3, 0, 3.2, 2.4)],
  4: [(l, w) => l.gap(w + 7).mover(-(w + 7) / 2, -.5, 0, 2.6, 3.4, 2.4), (l, w) => l.gap(w + 9).hook(-(w + 9) / 2, 5.6), (l, w) => l.gap(w + 5, { floor: 5, spikes: 1 }).crumble(-(w + 5) / 2, .4)],
  5: [(l, w) => l.gap(w + 8).crumble(-(w + 8) * .66, .3).crumble(-(w + 8) * .33, .6), (l, w) => l.gap(w + 9).hook(-(w + 9) / 2, 5.6), (l, w) => l.gap(w + 7, { floor: 5, spikes: 1 }).mover(-(w + 7) / 2 - 2, .2, 4, 0, 2.8, 2.2)],
};
export function echoLevel(src, name, notes, seed, abilities, song = false) {
  const world = +src[0], R = rng(seed * 131 + notes.length * 7 + world), N = notes.length, lo = 13, l = new Level({ id: 'E' + src, name: 'Echo of ' + name, world, seed: seed + 60, h: 64, y0: lo + notes[0][1] * .9, abilities, isEcho: true });
  l.start(8); if (song) l.hint(-4.5, ['←', '→', 'Space', 'C'], 'Walk, jump, hum'); let mote = 0; const third = Math.ceil(N / 3);
  notes.forEach(([b, d], i) => {
    const nx = notes[i + 1], dur = nx ? nx[0] - b : 1, y = lo + d * .9, up = y - l.y;
    if (i) { if (up > 4.5) l.up(up); else { GAPS[world][Math.floor(R() * 3)](l, 3 + R() * 1.6); up > 0 ? l.up(Math.min(up, 3)) : l.down(-up); } }
    l.ground(clamp(3.4 + dur * 2.6, 4, 9)).put('note', -clamp(1.7 + dur * 1.3, 2, 4.5), 1.1, { deg: d });
    if (i && R() < .42) l.foe(FOES[world][Math.floor(R() * FOES[world].length)], -1.6, .6);
    if (song && i === 1 && abilities.includes('dash')) l.hint(-2.5, ['X', 'E'], 'Dash, and swing from rings'); if (i && i % 5 === 0) l.check(-2.6); if (i % third === Math.floor(third / 2) && mote < 3) { mote++; l.mote(-2, 4.6); l.plank(-2, 2.3, 2); }
  });
  while (mote++ < 3) l.ground(4).mote(-2, 3.4); return l.ground(4).goal().done();
}

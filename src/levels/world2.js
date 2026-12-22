import { Level } from './dsl.js';
const D = 'Ditto', P = 'Pim', A = ['hum', 'climb', 'double'];

export const w2 = [
  () => new Level({ id: '2-1', name: 'The Flooded Nave', world: 2, seed: 21, abilities: A })
    .start(8).ground(6).gap(12, { floor: 5, water: .6 }).notes(5, -10, -2.5, 8, -.4).hint(-13, ['←', '↑', '→', '↓'], 'Swim. Jump at the surface to leap out')
    .ground(6).foe('mute', -2).ground(4).gap(16, { floor: 8, water: 1 }).rect(-9, -4, 2, 14).foe('jelly', -12, -3).foe('jelly', -4, -3.6).notes(4, -10, -6.4, 4).mote(-1.4, -7)
    .ground(6).check(-3).ground(5).shrine(-2, 'dash').hint(2, ['X'], 'Dash, in any of eight directions')
    .talk(3, [P, 'Someone used to sing here.'], [D, 'Used to sing here.'], [P, 'What happened to the song?'], [D, 'What happened to the song?'])
    .ground(6).gap(11).notes(5, -10, 1.6, 9, 1.4).ground(5).foe('hopper', -2).gap(11.5).ground(5).up(3).ground(4).check(-2)
    .gap(20, { floor: 4, spikes: 1 }).plank(-15, 1, 2).plank(-6, 1, 2).notes(4, -13.5, 2.5, 6, .8).foe('flit', -10, 4)
    .ground(6).foe('spitter', -2, .6).ground(4).gap(18, { floor: 9, water: .8 }).rect(-12.5, -5, 1.5, 12).rect(-6.5, -9, 1.5, 6).foe('eel', -9, -7, { span: 3 }).foe('jelly', -3.5, -4).mote(-9, -2.4).notes(3, -5.5, -7, 3)
    .ground(6).check(-3).rect(0, 5, 14, 40).ground(14).spikes(-11, 3).spikes(-5, 3).notes(3, -10.5, 2.4, 2, .3).foe('mute', -7)
    .up(3).ground(5).gap(12).crumble(-6, 1.5).ground(6).foe('spitter', -2, .6).mote(-9, 6.2).ground(6).goal().done(),

  () => new Level({ id: '2-2', name: 'Tidebell Cloister', world: 2, seed: 22, h: 50, abilities: [...A, 'dash'] })
    .start(8).ground(6).bell(-1.5, 2.2, 't1').hint(-3, ['C'], 'Tide bells raise and lower the water')
    .gap(12, { floor: 7, water: 6, pool: { ch: 't1', alt: 13.4 } }).up(6).ground(6).notes(4, -10, -4, 3).check(-3)
    .talk(-1, [P, 'The tide still listens.'], [D, 'Still listens.'])
    .foe('hopper', 2).ground(8).gap(22, { floor: 8, water: .8 }).rect(-19, -5.5, 16, 1.5).rect(-12, -4, 1.5, 12).foe('jelly', -15, -2.2, { amp: .8 }).foe('eel', -8, -7.2, { span: 6 }).notes(6, -18, -7, 14).mote(-9, -2.6)
    .ground(6).check(-3).foe('mute', -1).gap(18, { floor: 9, water: .7, pool: { cx: 0 } }).zone(-18, -9, 18, 5, { ax: -14 }).zone(-18, -4, 18, 3.4, { ax: 13 }).foe('jelly', -9, -2).notes(5, -14, -2, 10).mote(-16.6, -8.2)
    .ground(5).up(4).ground(5).foe('spitter', -2, .6).gap(11).ground(4).check(-2)
    .bell(0, 2.4, 't2').ground(2).gap(10, { floor: 3, water: -5, pool: { ch: 't2', alt: 18 - 0, rate: 4 } }).rect(-6, -3, 1.4, 6).notes(3, -4, 4, 3)
    .up(6).ground(6).foe('flit', -1, 4).ground(4).gap(16).mover(-14, 0, 5, 0, 4).mover(-6, 2, 4, 0, 4, 3, { ph: .5 }).foe('flit', -8, 5).mote(-8, 7)
    .up(2).ground(6).check(-4).gap(14, { floor: 10, water: 1 }).foe('jelly', -10, -3).foe('jelly', -7, -5, { ph: 1, t: 1 }).foe('jelly', -4, -3).notes(5, -12, -8, 10)
    .ground(5).foe('hopper', -2).slope(6, -2).ground(5).goal().done(),

  () => new Level({ id: '2-3', name: 'The Broken Sluice', world: 2, seed: 23, h: 54, abilities: [...A, 'dash'] })
    .start(8).ground(4).talk(0, [P, 'All that water, held by glass.'], [D, 'Held by glass!'], [P, 'Ditto. Do not hum yet.'], [D, 'Hum yet?'])
    // raised cistern behind crystal: shatter it, the basin fills, swim out
    .ground(4).gap(16, { floor: 8 }).rect(-15, 1, 12, 1).rect(-15, 1, 1, 8).rect(-4, 2, 1, 2, 'crystal').rect(-4, 4, 1, 5).flow(-16, -8, 16, 17, 'water', [-14, 2, 10, 6]).hint(-17, ['C'], 'Break the glass and let the water in').notes(4, -14, -7, 11)
    .up(1).ground(6).check(-3).foe('mute', 1).ground(7).gap(9).ground(5).foe('spitter', -2, .6).gap(20, { floor: 9, water: .8 }).rect(-15, -9, 1.5, 5.5).rect(-9.5, -5.5, 1.5, 12).rect(-4, -9, 1.5, 5.5).foe('eel', -12, -2, { span: 2 }).foe('jelly', -6, -4).mote(-12, -8).notes(4, -17, -4, 14)
    .ground(6).check(-3).up(4).ground(5).foe('hopper', -2).gap(17, { floor: 5, spikes: 1 }).crumble(-13).crumble(-8.5, 1).crumble(-4, 1).notes(5, -13, 2.4, 10, .4).mote(-8.5, 5.4)
    .ground(6).check(-3).ground(4)
    // second cistern, taller
    .gap(18, { floor: 11 }).rect(-17, 1.5, 14, 1).rect(-17, 2, 1, 10).rect(-4, 2.5, 1, 2, 'crystal').rect(-4, 4.5, 1, 7.5).rect(-10, -11, 2, 4).flow(-18, -11, 18, 23, 'water', [-16, 2.5, 12, 9]).foe('mute', -13, -10.4).foe('mute', -5, -10.4).notes(4, -16, -9, 5).mote(-9, -5.8)
    .ground(6).foe('spitter', -1, .6).check(-4).ground(4).gap(12).foe('flit', -6, 3).ground(3).gap(12).foe('flit', -6, 2).ground(6).foe('hopper', -2).goal().done(),

  () => new Level({ id: '2-B', name: 'The Undertow', world: 2, seed: 24, h: 44, isBoss: 1, abilities: [...A, 'dash'] })
    .start(8).ground(6).notes(5, -8, 1, 6).ground(5).check(-2).talk(-1, [P, 'I can hear it breathing between the notes.'], [D, 'Between the notes...'])
    .boss('undertow', 32, 14).put('boss', -6, 4, { kind: 'undertow' }).put('pool', -32, 0, { kind: 'water', w: 32, top: 12 + 9 }).plank(-26, 9.6, 3).plank(-16, 9.6, 3).plank(-6, 9.6, 3)
    .ground(6).goal(12).done(),
];

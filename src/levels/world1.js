import { Level } from './dsl.js';
const D = 'Ditto', P = 'Pim';

export const w1 = [
  () => new Level({ id: '1-1', name: 'Cold Bronze', world: 1, seed: 11, abilities: [] })
    .start(9).hint(-5, ['←', '→'], 'Walk')
    .talk(-1, [P, '...'], [D, '...'], [P, 'You too?'], [D, 'You too!'])
    .ground(7).notes(4, -6, 1, 5).up(1).ground(6).hint(-5, ['Space'], 'Jump. Hold it to jump higher').up(2).ground(6).notes(3, -5, 1, 4)
    .slope(6, -2).ground(5).gap(3).ground(5).notes(5, -9, 1.6, 6, 1.2).gap(4).ground(8).foe('mute', -3).hint(-7, ['Space'], 'Land on a Mute to scatter it')
    .notes(3, -6, 3.2, 4).up(1.5).ground(5).up(1.5).ground(5).mote(-2.5, 4.4).plank(-2.5, 2.2, 3)
    .slope(5, -3).ground(8).check(-5).gap(4.5).ground(3).gap(4.5).notes(3, -9, 2, 6, .6).ground(10).foe('mute', -6).foe('mute', -2)
    .up(2).ground(7).shrine(-3.5, 'hum').hint(-2, ['C'], 'Hum. Things that remember sound will answer')
    .talk(2, [P, 'It hums.'], [D, 'It hums!'], [P, 'No. You hum. I only... hold it.'], [D, 'Hold it.'])
    .ground(8).rect(-3, 0, 1.5, 6, 'crystal').rect(-3, 6, 1.5, 40, 'rock').notes(3, -.5, 1, 0, 0)
    .ground(6).gap(10).echo(-7.5, .2, 3).echo(-2.8, .6, 3).hint(-10.5, ['C'], 'Hum near the pale outlines').notes(5, -8.5, 1.6, 7, .4)
    .ground(8).foe('mute', -3).check(-6).slope(8, 3).ground(5).gap(4).ground(4).up(2).ground(4).gap(9).echo(-6.6, 1, 2.5).echo(-2.4, 1.6, 2.5)
    .ground(7).mote(-6, -3.2).rect(-7, -4.4, 3, 3.4, 'air').rect(-5, 0, 1.4, 3, 'crystal').foe('mute', -1.5)
    .ground(6).slope(6, -2).ground(9).foe('mute', -6).foe('mute', -3).notes(5, -8, 1, 7).mote(-1, 6.8).plank(-4, 2.3, 2.6).plank(-.6, 4.6, 2.6)
    .up(1.5).ground(4).gap(4.5).ground(7).goal().done(),

  () => new Level({ id: '1-2', name: 'Moss Stair', world: 1, seed: 12, h: 60, abilities: ['hum'] })
    .start(8).ground(6).shrine(-2, 'climb').hint(2, ['↑'], 'Lean into a wall and hold up to climb. Jump to kick off')
    .ground(6).up(4).ground(6).notes(3, -5, 1, 4).foe('mute', -2).up(5).ground(5).column(3, -5.6, -4, 3)
    .gap(5).ground(5).check(-3).up(3).ground(4).gap(4).rect(-4, 3, 0, 0).ground(6).foe('hopper', -2)
    // chimney
    .ground(5).rect(-1, 5, 1.5, 12).up(12).ground(5).column(5, -6.6, -10, 9).talk(-3, [P, 'High up.'], [D, 'Up! Up! Up!'])
    .ground(6).foe('mute', -2).slope(8, -4).ground(7).cap(-3).hint(-5, ['↓'], 'Bouncecaps throw you skyward').notes(4, -3, 3, 0).column(4, -3, 3, 4)
    .up(5.5).ground(6).mote(-3, 6).plank(-3, 4.2, 2.5).gap(6).cap(-3, -2.5, 22).rect(-4, -3, 2, .5).ground(6).foe('hopper', -2).check(-5)
    .gap(12, { floor: 5, spikes: 1 }).plank(-9.5, .5, 2.5).plank(-5.5, 1.5, 2.5).plank(-1.8, 1, 2).notes(5, -10, 2.4, 8, .6)
    .ground(6).ground(6).rect(-3, 4, 1.5, 10).up(9).ground(5).foe('mute', -2).column(4, -5.8, -7, 6)
    .ground(5).gap(8).cap(-4, -4, 24).rect(-5, -4.5, 2, .5).up(2).ground(6).mote(-10, 5).check(-4)
    .slope(10, -5).foe('hopper', -4).ground(6).foe('hopper', -2).rect(-1.5, 0, 1, 5, 'crystal').rect(-1.5, 5, 1, 40)
    .ground(7).gap(9).echo(-6.8, .8, 2.5).echo(-2.6, 2, 2.5).up(3).ground(5).up(5).ground(5).mote(-9.6, 3.4)
    .foe('mute', -2).slope(6, -3).ground(8).foe('hopper', -4).goal().done(),

  () => new Level({ id: '1-3', name: 'Rootsong', world: 1, seed: 13, h: 56, abilities: ['hum', 'climb'] })
    .start(8).ground(7).foe('flit', -1, 3).ground(5).shrine(-2, 'double').hint(1, ['Space', 'Space'], 'Jump again in the air')
    .ground(5).gap(7.5).notes(5, -7, 2, 6.5, 1.6).ground(6).up(4).ground(6).foe('mute', -3).foe('flit', -1, 4).gap(7).ground(4).gap(7.5).ground(6).check(-3)
    .talk(-2, [P, 'The roots are singing.'], [D, 'Singing...'], [P, 'Very quietly.'], [D, 'Quietly!'])
    .gap(14).crumble(-11.5, .5).crumble(-8, 1.2).crumble(-4.5, .8).notes(6, -12, 2.2, 9, .5).ground(6).mote(-12, 5.4)
    .foe('hopper', -2).ground(8).bell(-6.5, 2.2, 'a').door(-2, 0, 5, 'a').rect(-2, 5, 1, 45).hint(-7, ['C'], 'Hum at a bell to ring it')
    .ground(5).foe('mute', -1).gap(12).mover(-10, 0, 7, 0, 5).notes(4, -9, 1.4, 6).ground(5).gap(9).mover(-4.5, -2, 0, 7, 4.5).up(6).ground(6).check(-3)
    .foe('flit', 1, 3).ground(4).gap(16).echo(-13.5, .4).echo(-9, 1.6, 2).echo(-4.6, .8, 2).foe('flit', -8, 4).notes(5, -13, 2.4, 9, .8)
    .ground(8).mote(-3, 8).plank(-3, 4, 2.4).foe('hopper', -3).slope(6, -3)
    .ground(6).rect(0, 6, 7, 40).ground(7).spikes(-5, 3).ground(4).up(4).ground(4).rect(-1, 4.5, 1.5, 9).up(10).ground(6).column(5, -6.6, -8, 7)
    .foe('mute', -2).gap(8).ground(5).check(-3).gap(18).cap(-13.5, -3, 23).rect(-14.5, -3.5, 2, .5).cap(-5.5, -2, 23).rect(-6.5, -2.5, 2, .5).mote(-9.5, 5.6)
    .ground(7).foe('hopper', -3).foe('flit', -1, 4).gap(8).ground(6).goal().done(),

  () => new Level({ id: '1-B', name: 'Old Thrum', world: 1, seed: 14, h: 40, isBoss: 1, abilities: ['hum', 'climb', 'double'] })
    .start(8).ground(6).notes(5, -8, 1, 6).ground(5).check(-2).talk(-1, [P, 'Something large is sleeping on the bell.'], [D, 'Sleeping on the bell!'], [P, 'Shh.'], [D, 'SHH!'])
    .boss('thrum', 30, 16).put('boss', -9, 1.6, { kind: 'thrum' }).plank(-24, 3.6, 3.4).plank(-8, 3.6, 3.4)
    .ground(6).goal(12).done(),
];

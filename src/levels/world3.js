import { Level } from './dsl.js';
const D = 'Ditto', P = 'Pim', A = ['hum', 'climb', 'double', 'dash'];

export const w3 = [
  () => new Level({ id: '3-1', name: 'Hook and Chain', world: 3, seed: 31, abilities: A })
    .start(8).ground(6).foe('mute', -1).ground(5).shrine(-2, 'grapple').hint(1, ['E'], 'Throw your line to a hook. Jump to let go')
    .ground(4).gap(13, { floor: 9, lava: 6 }).hook(-6.5, 5).notes(5, -10, .6, 7, -.6).ground(6).foe('cinder', -2).talk(-3, [P, 'Hot.'], [D, 'Hot! Hot! Hot!'])
    .gap(20, { floor: 9, lava: 6 }).hook(-15, 5).hook(-6, 5.5).notes(6, -17, 1, 14, .4).mote(-10.4, 7).ground(6).check(-3)
    .ground(9).belt(-9, 9, 4).foe('cinder', -2).gap(8, { floor: 8, lava: 5 }).ground(9).belt(-9, 9, -4.5).put('grind', -4, 0, { r: .9 }).notes(3, -6, 2.6, 4, .4)
    .up(4).ground(5).foe('spitter', -1.5, .6, { k: 'slag' }).check(-4).gap(22, { floor: 11, lava: 7 }).hook(-17, 5).plank(-11, 0, 2.4).hook(-5.5, 5).put('grind', -11, 4.4, { r: .8, px: 0, py: 2, per: 3 }).notes(4, -8, 1.4, 5, -.4)
    .ground(6).foe('cinder', -2).ground(5).rect(-2, 0, 1.5, 4, 'brittle').rect(-2, 4, 1.5, 40).foe('cinder', -4, .5).hint(-6, ['!'], 'Cinderlings crack weak stone. Let one light its fuse')
    .put('cinder', -9, .5).ground(7).check(-3).slope(6, 3).ground(4).gap(24, { floor: 12, lava: 8 }).hook(-19.5, 5.5).hook(-12, 6.5).hook(-4.5, 6).mote(-12, 2.5).notes(5, -18, 3, 12, .5)
    .ground(6).foe('spitter', -1, .6, { k: 'slag' }).ground(6).mote(-2, 7.4).plank(-2, 4.4, 2).goal().done(),

  () => new Level({ id: '3-2', name: 'Soft Ground', world: 3, seed: 32, h: 70, y0: 50, abilities: [...A, 'grapple'] })
    .start(8).ground(5).shrine(-2, 'pound').hint(1, ['↓', 'C'], 'In the air, slam down. Weak stone will not hold')
    .ground(8).rect(-6, -10, 5, 10, 'air').rect(-6, -1.5, 5, 1.5, 'brittle').rect(-6, -6, 5, 1.5, 'brittle').rect(-1, 0, 1, 20, 'rock').rect(-1, -10, 1, 4, 'air').notes(3, -5, -3, 3)
    // passage right at -10
    .down(10).roof(6).ground(10).foe('cinder', -4).foe('cinder', -2).check(-8).rect(-1, 0, 1, 6, 'brittle').ground(8).foe('mute', -4).talk(-6, [P, 'The ground here has given up.'], [D, 'Given up?'], [P, 'We have not.'], [D, 'We have not!'])
    .ground(8).rect(-6, -12, 5, 12, 'air').rect(-6, -1.5, 5, 1.5, 'brittle').rect(-6, -5, 5, 1, 'brittle').rect(-6, -9, 5, 1, 'brittle').rect(-1, 0, 1, 6).rect(-1, -12, 1, 3, 'air').mote(-8.5, -7.6).rect(-10, -8.6, 4, 2, 'air').notes(3, -5, -4, 3)
    .down(12).ground(9).check(-6).gap(14, { floor: 6, lava: 3 }).crumble(-10.5, 0).crumble(-6.5, .4).crumble(-3, 0).notes(4, -10, 2, 7)
    .ground(6).foe('spitter', -1.5, .6, { k: 'slag' }).ground(12).rect(-12, 0, 12, 3, 'brittle').mote(-5, .8).rect(-6, .2, 2, 1.4, 'air').notes(4, -10, 4, 8)
    .roof(12).ground(5).check(-3).up(5).ground(5).foe('cinder', -2).gap(18, { floor: 10, lava: 6 }).hook(-13, 6).hook(-5, 6).put('grind', -9, 1, { r: .8, py: 4, per: 2.6 }).notes(4, -12, 2, 8)
    .ground(7).foe('cinder', -2).roof(0).ground(8).rect(-6, -8, 5, 8, 'air').rect(-6, -1, 5, 1, 'brittle').rect(-1, 0, 1, 30).rect(-1, -8, 1, 4, 'air').mote(-7.2, -6.8).rect(-8, -8, 2, 2.5, 'air')
    .down(8).roof(7).ground(8).check(-5).belt(-3, 3, 5).ground(10).belt(-10, 10, 5).put('grind', -6, 0, { r: .8 }).put('grind', -1, 0, { r: .8 }).ground(6).roof(0).goal().done(),

  () => new Level({ id: '3-3', name: 'Quench', world: 3, seed: 33, h: 74, y0: 14, abilities: [...A, 'grapple', 'pound'] })
    .start(8).ground(5).foe('cinder', -1).talk(-2, [P, 'Water above. Fire below.'], [D, 'Above! Below!'])
    // cistern over a wide lava bed: pour it and cross on the stone
    .ground(6).hint(-3, ['C'], 'Water turns lava to stone')
    .gap(26, { floor: 5, lava: 2 }).rect(-23, 5, 18, 1).rect(-23, 5, 1, 7).rect(-6, 6, 1, 1.5, 'crystal').rect(-6, 7.5, 1, 4.5).rect(-24, 6, 1, 1.5, 'air').rect(-23, 6, 1, 1.5, 'crystal').flow(-26, -3, 26, 16, 'water', [-22, 6, 16, 5]).notes(6, -24, .6, 22)
    .ground(6).check(-3).foe('spitter', 1, .6, { k: 'slag' }).ground(6).gap(16, { floor: 9, lava: 5 }).mover(-13, 0, 4, 0, 3.4, 2.4).hook(-4, 5.5).put('grind', -8, 3, { r: .8, px: 4, per: 3 }).mote(-7, 6.6)
    .ground(6).foe('cinder', -2).hint(-3, ['↓', 'C'], 'Slam beside the weak stone').rect(0, 0, 1.5, 3.5, 'brittle').rect(0, 3.5, 1.5, 60).ground(9).check(-3)
    .talk(-1, [P, 'It is getting warmer.'], [D, 'Warmer...'], [P, 'Climb. Climb!'], [D, 'CLIMB!'])
    // rising lava escape
    .put('trig', 3, 0, { ch: 'rise', w: 1 }).ground(5).gap(16, { floor: 3, lava: 2.4, pool: { ch: 'rise', alt: 42, rate: 1.75 } })
    .rect(-16, 0, 0, 0).plank(-14, 1, 3).plank(-9, 3.4, 3).plank(-4, 5.8, 3).hook(-8.5, 11.5).plank(-13, 9, 3).crumble(-9, 14).plank(-4, 16, 3).plank(-10, 19, 3).crumble(-14, 22, 2.4).plank(-8, 24.4, 3).plank(-3, 27, 2.4)
    .notes(3, -14, 2.4, 2).notes(3, -5, 7.4, 2).notes(3, -14, 10.4, 2).notes(3, -5, 17.4, 2).notes(3, -9, 25.8, 2).mote(-14.6, 25).rect(-21, 9, 5, 60)
    .up(29).ground(7).check(-3).gap(22, { floor: 12 }).hook(-17.5, 6).hook(-10.5, 7).hook(-4, 6).foe('flit', -8, 3).notes(5, -16, 3, 12).mote(-10.5, 10)
    .ground(8).belt(-8, 8, -4).put('grind', -3, 0, { r: .9 }).ground(6).goal().done(),

  () => new Level({ id: '3-B', name: 'Slagjaw', world: 3, seed: 34, h: 40, isBoss: 1, abilities: [...A, 'grapple', 'pound'] })
    .start(8).ground(6).notes(5, -8, 1, 6).ground(5).check(-2).talk(-1, [P, 'It has eaten the bell.'], [D, 'Eaten the bell!'], [P, 'Then it will ring from the inside.'])
    .boss('slagjaw', 32, 16).rect(-32, -2, 32, 2, 'brittle').put('boss', -8, 2.4, { kind: 'slagjaw' }).hook(-26, 7).hook(-16, 8).hook(-6, 7)
    .ground(6).goal(12).done(),
];

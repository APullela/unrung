import { Level } from './dsl.js';
const D = 'Ditto', P = 'Pim', A = ['hum', 'climb', 'double', 'dash', 'grapple', 'pound'];

export const w4 = [
  () => new Level({ id: '4-1', name: 'Upward, Falling', world: 4, seed: 41, h: 40, abilities: A })
    .start(8).ground(6).foe('mute', -2).ground(5).shrine(-2, 'flip').hint(1, ['V'], 'Turn your own gravity over. Once per landing')
    .talk(3, [P, 'Which way is down?'], [D, 'Down?'], [P, 'That is what I asked.'], [D, 'That is what I asked!'])
    .ground(4).roof(7).ground(7).spikes(-5, 5).notes(5, -6, 6, 5).ground(5).gap(12).notes(5, -11, 6, 10).ground(6).foe('mute', -3).check(-4)
    .ground(8).rect(-5, 0, 2, 5).notes(3, -5, 6.2, 2).ground(8).rect(-5, 3, 2, 8).ground(4).foe('hopper', -2).gap(18).rect(-12, 5.5, 2, 2).rect(-6, 5.5, 2, 2).notes(4, -16, 6, 5).put('spike', -12, 4.9, { w: 2, h: .6 }).mote(-9, 6.2)
    .ground(6).check(-3).roof(9).ground(20).spikes(-17, 3).put('spike', -12, 8, { w: 3, h: 1.2 }).spikes(-8, 3).put('spike', -4, 8, { w: 3, h: 1.2 }).notes(3, -16.5, 7, 2).notes(3, -11.5, 1, 2).notes(3, -7.5, 7, 2)
    .ground(5).check(-2).gap(14).put('grind', -9, 4.5, { r: 1, py: 3, per: 3 }).put('grind', -4, 7, { r: 1, py: -4, per: 3 })
    .ground(6).foe('mute', -3).foe('mute', -3, 8.2, { g: -1 }).roof(0).ground(4).up(3).ground(4).roof(8).ground(7).spikes(-6, 5).gap(8).rect(-5, 6, 2, 3).mote(-2, 7).ground(7).roof(0).slope(4, -2).ground(4).mote(-2, 6).plank(-2, 4, 2).goal().done(),

  () => new Level({ id: '4-2', name: 'Small Moons', world: 4, seed: 42, h: 50, y0: 16, abilities: [...A, 'flip'] })
    .start(8).ground(6).talk(-3, [P, 'They pull at you.'], [D, 'Pull at you.'], [P, 'So let them. Then let go.'])
    .gap(16).well(-8, 3.5, 7, 60, { s: 1.4 }).notes(6, -14, 3, 12, 1.4).hint(-17, ['Space', '→'], 'Leap at the moon and let it throw you')
    .ground(6).foe('mute', -2).gap(18).well(-13, 4, 6, 58, { s: 1.1 }).well(-5, 4, 6, 58, { s: 1.1 }).foe('orbiter', -9, 4, { rad: 2 }).mote(-9, 8).ground(6).check(-3)
    // zero-g cave
    .roof(14).ground(3).zone(0, -6, 30, 20, { g: 0 }).gap(30, { floor: 6 }).rect(-24, -6, 2, 9).rect(-16, 5, 2, 10).rect(-8, -6, 2, 10).foe('orbiter', -20, 5, { rad: 2.4 }).foe('orbiter', -12, 1, { rad: 2.4, sp: -1.6 }).foe('orbiter', -3.5, 5, { rad: 2 }).notes(4, -21, 8, 3).notes(4, -13, -2, 3).mote(-19, -4.6).hint(-32, ['←', '↑', '→', '↓'], 'Nothing weighs anything here. Drift')
    .roof(0).ground(6).check(-3).foe('spitter', -1, .6, { k: 'star' }).up(3).ground(5)
    .gap(26).well(-20, 3, 6.5, 62, { s: 1.3 }).well(-6, 5, 6.5, 62, { s: 1.3 }).plank(-13, 2, 2.4).foe('orbiter', -13, 5.4, { rad: 1.8 }).notes(5, -22, 6, 18, 1).ground(6).check(-3)
    .roof(8).ground(6).zone(0, 0, 14, 8, { g: -1 }).ground(14).foe('mute', -9, 7.2, { g: -1 }).foe('hopper', -4, 7, { g: -1 }).spikes(-13, 12).notes(5, -12, 7, 10)
    .ground(5).roof(0).gap(14).well(-7, 4, 7, 60, { s: 1.4 }).mote(-7, 9.4).ground(6).goal().done(),

  () => new Level({ id: '4-3', name: 'The Long Drop', world: 4, seed: 43, h: 64, y0: 14, abilities: [...A, 'flip'] })
    .start(8).ground(6).foe('hopper', -2).ground(6).zone(0, 0, 5, 24, { ay: 58 }).hint(-3, ['↑'], 'Pale columns of air fall upward').gap(5, { floor: 0 }).column(6, -2.5, 3, 18)
    .up(20).ground(6).check(-3).talk(-1, [P, 'Do not look down.'], [D, 'Look down?'], [P, 'It keeps changing.'])
    .roof(9).ground(5).bell(-3, 2.2, 'g1').zone(0, 0, 16, 9.5, { g: -1, ch: 'g1' }).hint(-4, ['C'], 'This bell turns the room over').ground(3).spikes(0, 11).ground(13).notes(6, -12, 8, 11).foe('mute', -6, 8.2, { g: -1 })
    .ground(5).check(-3).foe('spitter', 0, .6, { k: 'star' }).roof(0).ground(5).gap(12).zone(-12, -14, 12, 26, { ay: 30 }).put('grind', -9, 2, { r: 1, py: 5, per: 3 }).put('grind', -4, 7, { r: 1, py: -5, per: 3 }).mote(-6, 8)
    .ground(6).roof(10).ground(7).plate(-3, 'd1').put('block', -5.5, .6, { r: .55 }).hint(-6, ['→'], 'Push the weight onto the plate').ground(4).door(-1, 0, 10.5, 'd1').rect(-1, 9.5, 1, 40)
    .ground(6).check(-3).gap(24).rect(-20, 7, 3, 4).rect(-13, 7, 3, 4).rect(-6, 7, 3, 4).put('spike', -9.9, 9.4, { w: 3.6, h: 1.5 }).foe('orbiter', -14.5, 3, { rad: 2.2 }).foe('orbiter', -7, 3, { rad: 2.2, sp: -1.5 }).notes(6, -20, 5.6, 16).mote(-15, 9)
    .ground(6).roof(0).up(4).ground(5).check(-2).gap(18).well(-12, 4, 6, 60, { s: 1.2 }).hook(-4.5, 6).ground(6).foe('hopper', -2).zone(0, 0, 4, 16, { ay: 56 }).gap(4, { floor: 0 }).up(13).ground(6).mote(-8, 4).goal().done(),

  () => new Level({ id: '4-B', name: 'The Astrolabe', world: 4, seed: 44, h: 40, isBoss: 1, abilities: [...A, 'flip'] })
    .start(8).ground(6).notes(5, -8, 1, 6).ground(5).check(-2).talk(-1, [P, 'It is measuring us.'], [D, 'Measuring us.'], [P, 'What does it say?'], [D, '...small.'])
    .boss('astrolabe', 30, 13).rect(-30, 13, 30, 40, 'metal').put('boss', -9, 6.5, { kind: 'astrolabe' })
    .ground(6).goal(12).done(),
];

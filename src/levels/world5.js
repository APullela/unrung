import { Level } from './dsl.js';
const D = 'Ditto', P = 'Pim', S = 'Sordine', A = ['hum', 'climb', 'double', 'dash', 'grapple', 'pound', 'flip'];

export const w5 = [
  () => new Level({ id: '5-1', name: 'Slow Snow', world: 5, seed: 51, h: 46, abilities: A })
    .start(8).ground(6).foe('warden', -1, .8).ground(5).shrine(-2, 'slow').hint(1, ['Q'], 'Hold to drag the hour. You keep your own pace')
    .talk(3, [P, 'The snow stopped.'], [D, 'Stopped.'], [P, 'Mid-fall. She stopped even this.'])
    .roof(7).ground(16).put('grind', -13, .5, { r: 1.1, py: 5, per: .9 }).put('grind', -9, 5.5, { r: 1.1, py: -5, per: .9 }).put('grind', -5, .5, { r: 1.1, py: 5, per: .8 }).notes(4, -13, 1, 9)
    .ground(5).check(-2).roof(0).gap(18).mover(-15, 0, 5, 0, 1.4, 2.2).mover(-5, 1, -4, 3, 1.3, 2.2).notes(4, -14, 2.4, 9).mote(-9, 7)
    .ground(6).foe('warden', -2, .8).ground(5).bell(-4, 2.2, 'a', { timed: 1.3 }).hint(-6, ['C', 'Q'], 'This door will not wait. Make it').ground(10).door(-1.5, 0, 5, 'a').rect(-1.5, 5, 1, 40)
    .ground(6).check(-3).gap(20, { floor: 6, spikes: 1 }).put('grind', -15, 0, { r: 1, py: 7, per: 1 }).plank(-11, .5, 2.2).put('grind', -7.5, 7, { r: 1, py: -7, per: 1 }).hook(-15, 6).hook(-5, 6).notes(4, -14, 3, 10)
    .ground(6).foe('spitter', -1, .6, { k: 'hand' }).up(4).ground(5).foe('warden', -1, .8).check(-4).gap(14).mover(-12, -1, 0, 5, 1.2, 2).mover(-7, 4, 0, -5, 1.2, 2).mover(-2.5, -1, 0, 5, 1.2, 2).mote(-7, 7.5)
    .ground(7).roof(6).ground(10).put('grind', -8, 3, { r: 1.3, px: 6, per: 1.1 }).mote(-5, 4.8).roof(0).ground(5).goal().done(),

  () => new Level({ id: '5-2', name: "Yesterday's Footsteps", world: 5, seed: 52, h: 50, abilities: [...A, 'slow'] })
    .start(8).ground(6).shrine(-2, 'rewind').hint(1.5, ['R'], 'Hold to unwind. What you undo keeps walking without you')
    .talk(3, [P, 'There were two of me.'], [D, 'Two of me!'], [P, 'One of them did what I already did.'], [D, 'Already did.'])
    .ground(8).plate(-3, 'p1').hint(-5, ['R'], 'Stand here a while. Then unwind, and walk on past yourself').ground(8).door(-1, 0, 6, 'p1').rect(-1, 6, 1, 50).notes(3, -6, 1, 3)
    .ground(6).check(-3).foe('warden', 0, .8).ground(5).gap(12).mover(-6, 0, 0, 5, 2, 2.4).ground(7).mote(-9, 7)
    .plate(-3, 'p2').rect(-3.9, 0, 1.8, 0).ground(3).gap(7).put('door', -7, -.5, { w: 7, h: .5, ch: 'p2', open: 0 }).ground(3).door(-1, 0, 6, 'p2').rect(-1, 6, 1, 50).notes(3, -9, 1, 4)
    .ground(6).check(-3).roof(8).ground(16).put('grind', -12, 1, { r: 1.1, py: 5, per: .9 }).put('grind', -7, 6, { r: 1.1, py: -5, per: .9 }).put('spike', -12, 7.2, { w: 8, h: 1 }).foe('warden', -3, .8).roof(0)
    .ground(5).check(-2).up(4).ground(5).ground(6).plate(-4, 'p3').ground(5).rect(-1, 0, 1, 5).door(-1, 5, 4, 'p3').rect(-1, 9, 1, 50).mote(-3, 7.5).plank(-3, 5, 2)
    .ground(6).check(-3).gap(16).well(-8, 3.5, 7, 60, { s: 1.4 }).foe('orbiter', -8, 3.5, { rad: 3.2 }).ground(6).foe('warden', -2, .8).mote(-1, 7).plank(-1, 4, 2).ground(5).goal().done(),

  () => new Level({ id: '5-3', name: 'The Last Stair', world: 5, seed: 53, h: 84, abilities: [...A, 'slow', 'rewind'] })
    .start(8).ground(5).talk(-2, [S, 'Little bell. Go back to sleep.'], [P, 'You know me?'], [S, 'I know every sound you have not made.'], [D, 'Not made...'])
    .foe('warden', 0, .8).ground(6).gap(14).crumble(-11, .5).crumble(-7, 1).crumble(-3, 1.5).up(2).ground(5).check(-2)
    .up(8).ground(6).column(4, -6.6, -7, 6).foe('spitter', -1, .6, { k: 'hand' }).gap(18).hook(-13, 6).hook(-5, 6.5).put('grind', -9, 1, { r: 1, py: 5, per: 1.6 }).mote(-9, 9).ground(6).check(-3)
    .roof(8).ground(7).spikes(-5, 5).ground(8).put('spike', -7, 7.2, { w: 5, h: 1 }).ground(5).foe('mute', -3).roof(0).ground(4)
    .zone(0, 0, 5, 18, { ay: 58 }).gap(5, { floor: 0 }).up(15).ground(6).check(-3).talk(-1, [S, 'I had a daughter who laughed in thirds.'], [P, '...'], [S, 'She is not gone. She is only waiting. All of it is only waiting.'])
    .gap(16).echo(-13, .5, 2.4).echo(-8.5, 1.8, 2.2).echo(-4, 3, 2.2).foe('flit', -8, 5).up(4).ground(6).foe('warden', -1, .8).mote(-12, 7)
    .ground(5).check(-3).gap(20).well(-14, 4, 6.5, 60, { s: 1.2 }).mover(-6, 1, 0, 5, 1.3, 2.4).ground(6)
    .up(10).ground(5).rect(-7, 5, 1.5, 0).column(4, -5.7, -8, 7).check(-2).roof(9).ground(14).put('grind', -11, 1, { r: 1.1, py: 6, per: .9 }).put('grind', -6, 7, { r: 1.1, py: -6, per: .9 }).foe('warden', -2, .8).roof(0)
    .ground(6).mote(-3, 9).plank(-3, 4.4, 2).talk(-2, [S, 'Please. Turn around.'], [P, 'I have to know what I sound like.']).goal().done(),

  () => new Level({ id: '5-B', name: 'Sordine', world: 5, seed: 54, h: 44, isBoss: 1, abilities: [...A, 'slow', 'rewind'] })
    .start(8).ground(6).notes(5, -8, 1, 6).ground(5).check(-2)
    .boss('sordine', 32, 18).put('boss', -8, 4.5, { kind: 'sordine' }).plank(-26, 3.4, 3.4).plank(-16, 5.4, 3.4).plank(-6, 3.4, 3.4)
    .ground(6).goal(12).done(),
];

<p align="center">
  <a href="https://apullela.github.io/unrung/"><img src="media/logo.png" width="560" alt="UNRUNG"></a>
</p>
<p align="center">
  A platformer about a bell that has never made a sound.<br>
  <a href="https://apullela.github.io/unrung/"><b>Play it in your browser</b></a>
</p>

<img src="media/ring.webp" width="100%" alt="Pim runs through a forest drawn in ink on bare paper and strikes an old bell. Colour floods out from it across the grass, the trees and a village.">

The world of Cadence ran on sound. Five great bells kept it going, and each one held a law: growth, tide, fire, weight
and time. Then somebody stopped them. No sound, no colour. The whole place has gone back to being a drawing.

Pim is small, made of brass, and the only bell nobody ever rang. Ditto is a spark who can only repeat what other people
say. Between them they have to go and wake the world up.

Colour follows sound. Ring a bell and it pours out over the paper. Hum, and the paper gets wet for a moment and dries
again. Catch a note and it stays.

## Five worlds

| | |
|---|---|
| <img src="media/wood.jpg" width="420" alt="Swings and trees, half painted and half still ink"> | **Foundling Wood: growth**<br>Climb, hum, and jump a second time off nothing at all. |
| <img src="media/canticle.jpg" width="420" alt="A drowned cathedral in turquoise light"> | **Drowned Canticle: tide**<br>A cathedral under water. Swim it, dash it, ring the tide up and down, or break the dam and see where the water goes. |
| <img src="media/cinderworks.jpg" width="420" alt="Slagjaw, an iron furnace with eyes, in a red foundry"> | **Cinderworks: fire**<br>Swing on a line, and hit the ground hard enough to leave a hole in it. |
| <img src="media/orrery.jpg" width="420" alt="The Astrolabe turning above violet islands"> | **Weightless Orrery: weight**<br>Down is a matter of opinion. Fall upward, and go round small moons. |
| <img src="media/hour.jpg" width="420" alt="A frozen city of stopped clocks at night"> | **The Stopped Hour: time**<br>Drag the hour until it crawls. Unwind it, and the you that you undid keeps walking and holds the door. |

Twenty levels, five bosses, seven films you can skip, and forty-five motes in places you would not think to look.

## Sing a level

<img src="media/sing.jpg" width="100%" alt="Bells hang on a stave across a landscape, one for each note of the tune">

Choose **Sing a level** and hum something. Every note becomes ground to stand on: high notes are high places, long notes
are long ones. Ditto sings it back to you, and then you walk it. Before the level opens, a bot plays it in the background
to be sure it can be finished.

If you like it, send it to a friend. The link *is* the level, all of it, so there is no server and nothing to sign up for.
Your browser asks before the microphone is used, and the sound never leaves your machine. No microphone? Play the tune on
the keyboard.

## Things worth trying

- **Hum near a wall.** The ring you see is a real wave. It bounces, bends round corners, and lights what it touches.
- **Listen to the caves.** The echo is measured from the cave you are standing in. Break a wall and it sounds different.
- **Stand still for a moment.** Where the colour is back, everything moves to the beat, Pim included. Paper does not dance.
- **Jump, and jump again.** Each jump plucks the next note of whatever chord the band is playing. So does almost everything else you do.
- **Finish a level.** The way you moved becomes a melody. When the last bell is rung, all twenty are played back to you as one piece of music, and nobody else's will sound the same.
- **Go back to a finished level** and walk its Echo: a new level grown from that melody.
- **Hum with your own voice.** In Options, set *Hum with* to *Your own voice*, and do it for real.

## Controls

| | Keys | Gamepad |
|---|---|---|
| Walk, climb, swim, aim | Arrows or WASD | Left stick or D-pad |
| Jump | Space or Z | A |
| Hum. In the air with down held: slam | C or J | B |
| Dash | X or Shift | X or right trigger |
| Line | E or K | Y or right bumper |
| Upturn | V or L | Left bumper |
| Drag the hour | Q or I | Left trigger |
| Unwind | R or U | Click a stick |
| Pause | Esc or P | Start |

Pim learns these one at a time. On a phone or tablet, buttons appear on the screen.

Eight hearts, or never losing one, are in Options, along with screen shake and a switch for the Hush, if you would rather
see every world in full colour from the start.

## Run it yourself

```
npm start
```

Then open the address it prints. You need [Node](https://nodejs.org) 18 or newer and nothing else. There is nothing to
install and nothing to build.

## How it is made

There is no engine underneath and there are no libraries. There are also no image, model, sound or music files: the
worlds, the characters, the lettering, the voices and the songs are all made by the code in this repository. The band is
built while the page opens, from the arithmetic of strings, bars, skins and throats. The people in the story speak no
language you know, but every vowel comes from the words on the screen. The font is written by [`tools/font.mjs`](tools/font.mjs), and the pictures on this page are taken from the running game by
[`tools/press.mjs`](tools/press.mjs).

| | |
|---|---|
| [`src/gfx`](src/gfx) | WebGL2 renderer: HDR, shadows, ambient occlusion, depth of field, bloom, and the ink and paper of the Hush |
| | Bounced light in the plane you play in, by radiance cascades, redone as the ground is broken |
| | Sound as a wave equation on the graphics card, which carries light and wet paint with it |
| [`src/sim`](src/sim) | The game itself at a fixed 60 steps a second: ground that breaks, water that flows, time that runs backwards |
| [`src/sim/solver.js`](src/sim/solver.js) | The bot that plays every level, using the same controls you have |
| [`src/levels`](src/levels) | The levels, and the code that turns a melody into one |
| [`src/audio`](src/audio) | The band ([`forge.js`](src/audio/forge.js)), its parts ([`score.js`](src/audio/score.js)), echoes, and the ear that hears you sing |
| [`src/cine`](src/cine) | The films |
| [`src/view`](src/view), [`src/ui`](src/ui) | Characters, scenery, menus and the map |

`npm test` runs the checks, including the bot's recorded route through each of the twenty levels. `npm run solve` makes the
bot find its way through all of them again from nothing.

It needs a browser with WebGL2. It has been tested in Chrome on a Mac with an Apple M5, and in the engines behind Safari
and Firefox on the same machine. It lowers its own resolution when a computer cannot keep up. The plan it was built from is in [PLAN.md](PLAN.md).

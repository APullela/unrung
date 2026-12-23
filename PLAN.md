# UNRUNG: build plan

Specs: `docs/superpowers/specs/`. This file is the resume point. A box is ticked only when the task is finished **and**
was checked in the running game or by a test.

## The game

**Premise.** The world of Cadence is kept turning by five great bells. Each bell keeps one law: growth, tide, fire,
weight and time. **Sordine**, keeper of the bells, silenced them, and a quiet called the Hush drained the colour from
everything, so that the world is a drawing again. **Pim**, a small bell-child cast but never rung, wakes in the foundry
with a hollow where a voice should be. With **Ditto**, a spark that can only repeat what others say, Pim walks out to
ring the five bells.

**Turn.** Sordine is Pim's maker. The last peal took her daughter Wren; Wren's final laugh was caught in the bronze that
became Pim. A note never rung can never fade, so Sordine hushed the world to keep it. Ringing Pim means losing it.

**Payoff.** Pim rings. The note sounds, fades, and the world echoes it back. Ditto speaks first words of its own.

**Signature idea.** Colour follows sound. The world is ink on paper until something rings. The music does the same,
gaining layers as a level is restored.

| World | Law | New mechanics | Boss |
|---|---|---|---|
| 1 Foundling Wood | growth | run, jump, hum, wall climb, double jump, echo platforms, bounce caps | Old Thrum |
| 2 Drowned Canticle | tide | swimming, dash, currents, tide bells, breakable dams and flowing water | The Undertow |
| 3 Cinderworks | fire | grapple, ground pound that craters terrain, lava, conveyors | Slagjaw |
| 4 Weightless Orrery | weight | gravity flip, gravity wells, lift fields | The Astrolabe |
| 5 Stopped Hour | time | time slow, rewind that leaves an Echo of you behind | Sordine |

**It must feel like a game, not a website.** No scrolling page, cards, pill buttons, stock fonts or feature blurbs. Every
screen is part of the world, and the lettering is the game's own.

## Systems that grow out of sound

- [x] **Ink and paper.** The Hush is drawn: hatching in world space, a line redrawn a few times a second, pigment gathering at the edge of colour.
- [x] **Sound you can see.** A hum puts energy into a 2D wave equation on the GPU. Walls reflect and bend it, and it carries light and wet paint that dries.
- [x] **Colour that stays.** Notes, bells and freed creatures paint a map the level keeps. Colour seeps in behind Pim, and a beaten boss gives its arena back blow by blow.
- [x] **Flatland global illumination.** Radiance cascades over the play plane: glowing things cast soft, bounced, coloured light with real occlusion, updated as terrain breaks.
- [x] **Rooms you can hear.** Reverb is measured by casting rays through the live level, so carving a hole changes the sound.
- [x] **Your run is the music.** The route through each level becomes a melody, and the final peal is made from them.
- [x] **Echoes.** A finished level's melody grows a new level. A bot proves it can be finished before it opens.
- [x] **Sing a level.** Hum or play a tune, hear Ditto repeat it, walk it, and send it to a friend as a link that holds the whole level.
- [x] **Painted ground.** One flat tone per stone, brushed tops, a fringe that follows the true edge, and things buried deep in the rock.

## Architecture

Zero dependencies, plain ES modules, no build step. `src/sim` never touches the DOM or GPU, so tests can run it in Node.

- `src/core` maths, noise, input, saves
- `src/sim` fixed-step simulation: terrain, player, entities, bosses, fluid, snapshots, and the solver bot
- `src/levels` cursor-based level language, the levels, Echoes and Songs
- `src/gfx` WebGL2 HDR renderer, shaders, shadows, post-processing
- `src/view` turns simulation state into rendered scenes: terrain meshes, characters, backdrops, particles, map
- `src/cine` cutscene director and scenes
- `src/audio` the forge that builds the instruments, the score, the mixing desk, effects tuned to the chord, speech, and pitch detection
- `src/ui` menus, captions, HUD
- `tools` dev server, screenshot rig, offline listener that measures the sound, solver, typeface generator, release pictures; `tests` unit tests and recorded routes

## Phases

### 1 Foundation
- [x] Repo, server, plan, public GitHub repo
- [x] Maths, noise, input
- [x] Simulation: terrain grid, player movement, snapshots
- [x] Unit tests

### 2 Renderer
- [x] WebGL2 HDR pipeline, shadows, point lights
- [x] Post: SSAO, bloom, god rays, depth of field, Hush, shockwaves, grading, FXAA
- [x] Particles
- [x] Headless screenshot rig

### 3 Mechanics
- [x] All abilities
- [x] Destructible terrain, water bodies, flowing fluid
- [x] Gravity zones and wells
- [x] Rewind and Echo
- [x] Enemies
- [x] Five bosses

### 4 Content
- [x] World 1 to 5 levels
- [x] Solver bot completes every level
- [x] World backdrops and props

### 5 Presentation
- [x] Pim, Ditto, Sordine, enemy and boss models with animation
- [x] Animated title screen leading into play
- [x] World map, HUD, pause, settings, saves
- [x] Cutscenes: opening, four interludes, reveal, ending
- [x] The peal: after the ending, the player's own twenty melodies are scored for each world's band and rung on one stave through all five worlds, then sunrise on the cliff where the opening ended
- [x] Music and sound

### 6 Release and polish
- [x] README, About, GitHub Pages
- [x] Performance pass, automatic quality
- [x] Gamepad and touch, on its side and upright
- [x] Other engines: WebKit 27 and Firefox 162 play levels, bosses, films, the peal, singing and the map with no errors; shaders compile in parallel; automatic quality times the work, so a phone capped at 30 frames keeps its picture
- [ ] Screenshot review of every level, scene and menu
- [x] Full play-through check on the hosted build (from an empty save: recorded routes through all 20 levels, real key presses in every menu, all films, the finale, then a reload)

### 7 Further
- [x] The band rebuilt: nineteen physically modelled or spectral instruments and a drum kit made in a worker, a real score (forms, two tunes a world, voice-led chords, fills), one hall, effects on the current chord, speaking voices, the air of each world, films scored; levels and balance set by measurement
- [x] The world keeps time: whatever has its colour back moves on the beat (grass, trees, notes, bells, caps, Pim standing still), what is still paper stands still, and a hum ripples through the grass
- [x] Hints are written on the rock underfoot, where they cover nobody

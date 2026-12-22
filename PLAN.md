# UNRUNG: build plan

Specs: `docs/superpowers/specs/`. This file is the resume point: tick tasks as they are finished **and verified**.

## The game

**Premise.** The world of Cadence is kept turning by five great bells. Each bell keeps one law: growth, tide, fire,
weight and time. **Sordine**, keeper of the bells, silenced them, and a grey quiet called the Hush drained the colour
from everything. **Pim**, a small bell-child cast but never rung, wakes in the foundry with a hollow where a voice should
be. With **Ditto**, a spark that can only repeat what others say, Pim walks out to ring the five bells.

**Turn.** Sordine is Pim's maker. The last peal took her daughter Wren; Wren's final laugh was caught in the bronze that
became Pim. A note never rung can never fade, so Sordine hushed the world to keep it. Ringing Pim means losing it.

**Payoff.** Pim rings. The note sounds, fades, and the world echoes it back. Ditto speaks first words of its own.

**Signature idea.** The Hush is a shader: the world is grey until bells are rung, and colour spreads outward from each one.
The music does the same, gaining layers as a level is restored.

| World | Law | New mechanics | Boss |
|---|---|---|---|
| 1 Foundling Wood | growth | run, jump, wall climb, ring pulse, double jump, echo platforms, bounce caps | Old Thrum |
| 2 Drowned Canticle | tide | swimming, dash, currents, tide bells, breakable dams and flowing water | The Undertow |
| 3 Cinderworks | fire | grapple, ground pound that craters terrain, lava, conveyors | Slagjaw |
| 4 Weightless Orrery | weight | gravity flip, gravity wells, lift fields | The Astrolabe |
| 5 Stopped Hour | time | time slow, rewind that leaves an Echo of you behind | Sordine |

## Boundary-pushing systems

The user asked for no limit and for ideas nobody has tried. Each of these grows out of the theme of sound.

- [ ] **Sound you can see.** A hum injects energy into a real 2D wave equation on the GPU. Terrain reflects and bends the wave, so rings bounce round caves and light what they touch.
- [ ] **Flatland global illumination.** Radiance cascades over the play plane: every glowing thing casts soft, bounced, coloured light with real occlusion, updated as terrain is destroyed.
- [ ] **Rooms you can hear.** Reverb and echo are measured by casting rays through the live level, so caverns ring and carving a hole changes the sound.
- [ ] **Your run is the music.** The route taken through each level is turned into a melody. The final peal is made from the player's own journeys, so no two endings sound alike.

## Architecture

Zero dependencies, plain ES modules, no build step. `src/sim` never touches the DOM or GPU, so tests can run it in Node.

- `src/core` maths, noise, input, saves
- `src/sim` fixed-step simulation: terrain, player, entities, bosses, fluid, snapshots
- `src/levels` cursor-based level language and the levels
- `src/gfx` WebGL2 HDR renderer, shaders, shadows, post-processing, particles
- `src/view` turns simulation state into rendered scenes: terrain meshes, characters, backdrops
- `src/cine` cutscene director and scenes
- `src/audio` synthesised instruments, sequencer, effects
- `src/ui` landing page, menus, HUD, world map
- `tools` dev server, headless screenshot rig; `tests` unit tests and the solver bot

## Phases

### 1 Foundation
- [ ] Repo, server, plan, public GitHub repo
- [ ] Maths, noise, input
- [ ] Simulation: terrain grid, player movement, snapshots
- [ ] Unit tests

### 2 Renderer
- [ ] WebGL2 HDR pipeline, shadows, point lights
- [ ] Post: SSAO, bloom, god rays, depth of field, Hush colour, shockwaves, grading, FXAA
- [ ] Particles
- [ ] Headless screenshot rig

### 3 Mechanics
- [ ] All abilities
- [ ] Destructible terrain, water bodies, flowing fluid
- [ ] Gravity zones and wells
- [ ] Rewind and Echo
- [ ] Enemies
- [ ] Five bosses

### 4 Content
- [ ] World 1 to 5 levels
- [ ] Solver bot completes every level
- [ ] World backdrops and props

### 5 Presentation
- [ ] Pim, Ditto, Sordine, enemy and boss models with animation
- [ ] Landing page
- [ ] World map, HUD, pause, settings, saves
- [ ] Cutscenes: opening, four interludes, reveal, ending
- [ ] Music and sound

### 6 Release and polish
- [ ] README, About, GitHub Pages
- [ ] Performance pass, automatic quality
- [ ] Gamepad and touch
- [ ] Screenshot review of every level, scene and menu
- [ ] Full play-through check on the hosted build

# Building a world for The Last Train

Read `CLAUDE.md` first: it is the brief. This file is how a world plugs in. The exact types are in `src/core/types.ts`; `worlds/_example/index.ts` is a small working world to copy from.

## Start

```
npm install
cp -r worlds/_example worlds/<id>      # lower case, digits and dashes; change id and name in meta.ts
npm run dev                            # open /?world=<id>&dock to stand at your platform
npm run check -- <id>                  # must pass before you push; add --quick while working
npm run types                          # TypeScript, strict
npm run play -- steps.json             # scripted play with pictures (see scripts/play.mjs)
```

Your folder is `worlds/<id>/` and nothing else. It is found automatically; there is no list to edit. Keep `CONCEPT.md` (push it first, to claim the idea), `DECISIONS.md`, and `reviews/` in it. If core lacks something, build it in your folder and tell the foundation thread.

| File | What it is |
|---|---|
| `meta.ts` | Name, tagline, colours, media, notes, secret count. Loaded for every world at start, so import only `defineMeta`. |
| `index.ts` | `export default defineWorld({ async create(ctx) { … return instance } })`. Loaded only when a train heads your way. |
| `audio/music.mp3`, `audio/departure.mp3` | Ethan's own audio slot (mp3, ogg, wav, m4a). If there, it plays instead of your generated music. Leave the folder empty. |

## Scale and space

- 1 unit is 1 metre, Y is up, coordinates are your own. Put the stop near the origin.
- Player: 1.75 m tall, eyes at 1.62, 0.32 radius. Walks 4.6 m/s, runs 8.6, jumps about 1.1 m, climbs steps up to 0.45 m and slopes up to about 50°. Doorways at least 1.2 × 2.3 m.
- Train: 5 cars, 105 m, 3.2 m wide, floor 1.2 m above the rail. Constants in `CAR`, `PLATFORM`, `TRAIN_LENGTH`.
- Platform: top 1.2 m above the rail, edge 1.75 m from the track centre, on the side named in `track.platform`, level for the whole train. `buildPlatform()` makes a plain one; dress it or make your own to the same measurements.
- A good world is about 600 to 2000 m across, with 100 m or more of height you can climb, descend or ride.

## Track: how any departure joins any arrival

`instance.track = { arrival, departure, platform }`, each a list of `RailNode`: `{ p: [x,y,z], speed?, up?, roll?, rail? }`.

- **s is the train's nose.** `arrival` runs from your entry gate to where the nose stops. `departure` starts at that same point, in the same direction, and runs to your exit gate.
- **Both 400 m at the very least, 600 to 1500 m to be worth watching.** The path may climb, dive, loop, bank or run upside down. `up` and `roll` steer the tilt; `rail: 'none'` means flying (no track drawn), `'water'` and `'light'` are the other looks.
- **Straight and level for the last 130 m before the stop**, straight for the first and last 40 m at the gates.
  Splines bow between far-apart nodes, so end your arrival with the helper: `arrival: [...yours, ...straightIn([0,0,0], heading)]` (0 heads to -Z, 90 to +X), your own last node about 200 m out.
- **A gate is only a frame: a position, a direction and an up.** The journey ends at a gate frame of its own, and travel joins the two rigidly, so any exit fits any entry. Your scene is drawn live through the doorway before the train is in it. Never build a portal yourself, and put nothing solid within 6 m of the track or right behind the entry gate.
- **`meta.arrivalMedium` and `departureMedium`** (`land sky sea deep space under void`) tell the journey what the train should be moving through at the gate, so an ocean world puts its gate above its own waves and dives during its arrival. Say how in the two notes.
- Your world is alive while the train rides through it: `update` runs, chunks stream round the train, zones apply. `onArrive` and `onDepart` mark the doors opening and shutting.
- The first big view from the window belongs in the arrival. Both sides have windows.

`buildTrack(path, look)` draws rails and sleepers wherever the nodes ask for them. `new Rail(nodes)` gives `.point(s) .tangent(s) .up(s) .pose(s) .length`, so shape your ground round it.

## What `ctx` gives you

| | |
|---|---|
| `ctx.add(obj)`, `ctx.solid(obj, {moving, tag, bounce})` | Put in the scene; solid makes every mesh collide (instanced ones too). `moving: true` follows the object and carries whoever stands on it. `tag` sets footsteps: wood metal stone water glass snow sand carpet earth. `userData.noCollide = true` skips a mesh. |
| `ctx.physics` | `addHeight(fn)`, `addGeometry(geo, matrix)` for simple stand-ins, `raycast` (solid meshes), `raycastTerrain` (height functions), `water = (p) => surfaceY or null` (players in it swim). |
| `ctx.stream.terrain({ height, color, minX… })` | Ground from a height function: levels of detail, streaming and collision done. Solid only from above, so rooms and tunnels can lie under it. Use `hole` for the openings. |
| `ctx.stream.region(at, radius, build)` | A chunk: built when the player is near, freed when far. Use `c.group.add(obj)`, `c.solid(obj)`, `c.onFree(fn)`: only these are freed with the chunk, not `ctx.add`, `ctx.interact` or `ctx.onTick` called inside it (pass their removers to `c.onFree`). `ctx.stream.share(x)` for geometry and materials used by several chunks. |
| `ctx.env.set / to / zone` | Sky, sun, fog, clouds, stars, aurora, rain, snow, wind, rim, exposure and grade. `to(preset, seconds)` changes over time, `zone(at, radius, feather, preset)` by place. All values are in `EnvPreset`. |
| `ctx.player` | `position velocity launch() teleport() setFlying() frozen killY`, `tuning` (speed, jump, gravity), `gravityField` (walk on spheres, walls, ceilings). Set `tuning`, `killY` and `gravityField` any time, also in `create`: they belong to your world and start when the player steps out. A jump keeps the speed of a moving platform. |
| `ctx.interact({ at, radius, label, use, enabled })` | A prompt for touch, keys and pad. Labels are plain verbs: "Open the hatch". Not offered through walls, unless you pass `through: true`. |
| `ctx.action({ label, use, enabled })` | One extra button for your mechanic: Q, pad Y, or a labelled button on touch. |
| `ctx.secret(id, title)` | Record a find. `ctx.save.get/set` is your own drawer; `ctx.items` (`giveItem hasItem takeItem`) are objects carried between worlds, run by the train team. |
| `ctx.audio` | `note fm pluck pad hit bed spot clock file`. All stop by themselves on leaving. `spot(at)` is sound from a place. Schedule music with `clock`, never `setInterval`. |
| `ctx.hud.note(text)`, `ctx.onTick(fn)`, `ctx.density`, `ctx.quality`, `ctx.rng`, `ctx.time` | One quiet line of text; a per-frame call; 1 on PC and 0.45 on phones; seeded randomness. |
| `await ctx.breathe()` | Hands the frame back. Your world is built *during a journey*, so call it at least every 5 ms of work. |
| `ctx.track(x)` | Frees something the scene does not hold: spare textures, targets, listeners. |

Helpers from `'../../src/core'`: `matte painted shiny glow beam` materials, `paint displace merge at scatter sweep drawTexture mottle` for geometry and textures, `noise2 noise3 fbm2 fbm3 ridge2 rng smooth damp`.

## The shared look

One game, many worlds: soft light, painted colour, and distance that melts into the sky.

- Three's Lambert, Phong, Standard and Toon materials are already patched with wrapped light, a sky-coloured rim and fog that takes the colour of the sky behind it. Use `matte`/`painted` for nearly everything and `shiny` for what is close and wet, glazed or metal.
- Your art direction lives in palette, light, shape and grade: set `zenith horizon tint shadowTint saturation bloom` with intent. Pick 3 to 5 colours and let one of them be rare.
- The final pass adds soft contact shadows (PC), sun shafts and bloom. `shafts` in the env sets how strongly light streams past things in front of the sun. Terrain gets fine shader grain by default; put `grain(material, { scale, amount, bump })` on any other big plain surface.
- Shape before texture. A strong silhouette against the sky beats detail nobody sees. No default-looking primitives: bevel, taper, bend, displace, vary.
- Custom `ShaderMaterial` is welcome for water, skies, creatures and magic. For matching fog, set `fog: true`, include the fog chunks, and merge `UniformsLib.fog`. Add effects to built-in materials through `onBeforeCompile`; it works together with the shared style. Give each different patch its own `customProgramCacheKey`.
- Output is linear and unbounded; the final pass does tone and grade. Brightness above about 1.2 blooms. Do not add tone mapping or your own post-processing.
- Everything original and made in code. No downloads, no fonts, no brands, no known characters.

## Performance budget

Cloud machines have no graphics card, so we count instead. Totals include the train and shadows. The check fails at the limit; aim for the target.

| | Target PC | Limit PC | Target phone | Limit phone |
|---|---|---|---|---|
| Draw calls | 300 | 450 | 160 | 260 |
| Triangles | 1.2 M | 2.2 M | 400 k | 800 k |

- Merge what never moves, instance what repeats, chunk what is far apart. Many copies in one `InstancedMesh` spread over 500 m cannot be culled: one per chunk.
- Animate in the vertex shader where you can. No per-frame allocation in `update`. At most 2 point lights near the player, none with shadows. Textures up to 1024, few of them.
- Transparent layers cost phones the most: keep overlapping ones few.
- Leaving must free everything. The check loads your world twice and fails on anything left behind.

## The instance

`create` returns `{ track, tour, update, music?, onArrive?, onDepart?, dispose? }`.

**`tour`** is how the check and the critics see your world: at least 5 `TourStop`s over your regions, landmarks and interiors, `{ name, at, look, via?, path?, before? }`. The check *walks* from each to the next in a straight line (or through `path`), so it proves the place can be explored. Put the walkable stops first. The check walks back to the train from the stops before the first `via: 'jump'` or `oneWay: true`, so mark lifts, rides and drops with one of those. Use `via: 'jump'` only where your own mechanic is the way up, and `before()` to set the mechanic going.

**`music`** is `{ start, update(dt, position), departure }`: a score that answers to where the player is, and a short melody of your own as the train pulls out.

## The check

`npm run check -- <id>` opens the world in headless Chrome at PC and phone size. It fails on: console errors; track rules broken; anything solid (or the ground) in the train's way; not being able to step off, walk the tour to within 1.6 m of each stop's height, or walk back the same way and board; a prompt that throws when used; an exception in `music`, `onArrive` or `onDepart`; `create` working over 500 ms without a breath, or `update` over 5 ms or 300 KB a frame; chunks that leave things behind when the player goes and returns; draw calls or triangles over the limit; memory left behind; anything loaded from outside. Pictures and `report.json` go to `.shots/<id>/`. **Look at the pictures.** Passing means it works, not that it is good.

## Quality bar

A world is ready for its critic when all of this is true:

1. **Several regions you would describe differently**, each with its own light, sound and shape; interiors; real height.
2. **Huge landmarks** seen from the train, that you can walk to and get into or onto.
3. **One mechanic found nowhere else** that changes how you move or see, taught without a wall of text.
4. **It changes while you are there**: by place, by time, and because of you. Three or more secrets.
5. **A reason to exist.** Someone, or something, was here for a purpose, and the shapes show it.
6. **Arrival and departure you would ride again.** They belong to this world and no other.
7. **No emptiness.** In any direction, something draws you within 20 seconds of walking.
8. **Every picture from the check could be the picture that sells the game.**

Critics score ambition, art, exploration, play, music, performance, and arrival and departure out of 10, and save to `worlds/<id>/reviews/NN.md`.

## Other teams

- `src/travel/` travel system · `src/journeys/` in-between places · `src/train/` carriages, passengers, carried items · `src/core/`, `scripts/` foundation. `src/train/index.ts` exports `createTrain(game)`, `src/travel/index.ts` exports `createTravel(game)`; both contracts are in `types.ts`.
- The player aboard walks in straight train space (nose z = 0, car i centred at z = 10.5 + 21 i, floor y = 0), so walking works in a loop or a dive. `placeTrain` and `trainToWorld` in `src/core/trainspace.ts` do the bending.
- Train materials must keep three's clipping chunks: travel cuts carriages at a doorway, half in each space.
- `game.renderSpace(space, camera, { clear, clip, shadows })` draws a space without touching stencil. `game.loadWorld(id)` builds in slices and can hold two worlds at once.
- The game's state is on `window.__LT` in every build. `?world=<id>` starts there, `&dock` starts at the platform, `&quality=low` shows the phone version.

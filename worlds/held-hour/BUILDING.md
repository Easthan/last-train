# For whoever builds a part of The Held Hour

Read CONCEPT.md, WORLD.md (root), then `layout.ts`, `hours.ts`, `parts.ts`, `kit.ts` here. `landmarks.ts` and `index.ts` show how it hangs together.

- x is east, z is south (the train arrives heading north, -z). Station: nose at 0,0,0; the train lies z 0..105 at x 0; platform and promenade are west of it (x -9.15 to about -50, y 1.2); the town's terraces are east (y 1.2 to x 33, 9.2 to x 58, 18.2 to about x 84, z -96..128). Bowl centre (-170,-360). Face at z -588. `ground(x,z)` is the rock, `sandAt(x,z,hour)` the sand.
- **Everything is a pure function of the hour** `w.H.h` (0..24; the sun is held at 18.83, golden, just before sunset). No state that cannot run backwards. `w.H.speed` is hours per second, signed.
- Things built and ruined over the day: `piece(paintedGeo, {birth, fall, rest, group, seed, pivot})`, `mergeTimed([...])`, `chronoMesh(geo, w.H)`: stones fly together after `birth`, tumble to `rest` (a y) after `fall` and are gone by midnight. One draw call however many stones. Give them simple separate colliders with `ctx.physics.addGeometry` and `solidBetween`. Leave `fall` out for things that must always be there, and leave `birth` out too if so.
- Wheels: `gear()` + `wheels(H, geo, list)`: instanced, turning with the hour on the GPU. Use wheels that plainly do something.
- Colours: rose #c96a4b, terracotta #d98f6c, cream #efe4cc, brass #c8963e, verdigris #5f9a8a, dark plum #3a2a3c. **Blue #2450d8 only for things that move time** (bars, hands, stays). Ruby #ff3b4a only as tiny jewels. Shapes from watchmaking: jewel settings, bridges with curved edges, engraved plates, column wheels, hairsprings. No default-looking boxes.
- `w.bars.add([x,y,z], {r})` makes an hour bar (flat ground needed, r+1 all round).
- Budget is tight: the whole world must stay under 300 draw calls PC and 160 phone in any view, train included, and about 90 and 80 are already taken. Merge by area, instance repeats, wrap areas in `ctx.stream.region(at, radius, build)` where they are small or indoors. At most 25 draw calls visible from your part at once. Smaller numbers when `ctx.density < 1`. Free everything through ctx (`ctx.track` for spare geometry).
- No per-frame allocation in `update`. Everything original, in code, seeded with `rng`, never Math.random.
- A 0.45 m step is the most the player climbs; doorways at least 1.4 x 2.4 m; colliders simple.
- **See it**: `node worlds/held-hour/shoot.mjs /tmp/NAME.jpg --part yourpart "a=18.83:x,y,z>lx,ly,lz" "b=9:..." ` gives a tiled picture (name=hour:feet>look at). Look at your pictures and be hard on them: would this shot sell the game? Try 4 or more hours of the day, both near and far. `--phone` for phone. Then `npx tsc --noEmit`.
- Walk it: `npm run play -- steps.json` (see scripts/play.mjs). `{"eval":"LT.game.travel.space.hh.H.set(9)"}` sets the hour. Use your own --out folder.
- Edit only the files named as yours. Do not commit, push, install, or stop other processes; the owner commits. Others are working in this same folder.
- Your build function returns `{ update?, tour? }`; tour stops are walked in straight lines through `path` by the check, so give good ones (2 or 3, at beautiful views).
- Finish with a short report: what is there, coordinates of the best views, secrets, anything the owner must wire up.

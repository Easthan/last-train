# Journeys: the in-between places

Each file in `places/` is one place the train passes through between worlds (35 to 75 s). `index.ts` chains
1 to 3 of them for any pair of worlds by matching media (land, sky, sea, deep, space, under, void).
`places/unfinished-bridge.ts` is the reference for structure and quality.

## Rules
- One default-exported `PassageDef` per file. Everything made in code. No shared state between places.
- **The player looks out of the SIDE windows**, eye 2.75 m above the rail, in a carriage about 30 to 100 m behind the nose.
  Curve the path around the big sights (pass them at 25 to 150 m on alternating sides) and bank so the windows look at them.
  Also check F (front), B (rear) and X (outside), on phone portrait (360x640) as well.
- Path: starts at the origin heading -Z, level. First and last 60 m straight with no net bank. Tightest radius 90 m or more. 25 to 90 m/s.
- `keys` starts with `seam(ends.enter, 0), seam(ends.enter, 0.02)` and ends with `seam(ends.exit, 0.975), seam(ends.exit, 1)`. That shared
  look at the ends is what makes doorways invisible, so keep big objects out of the first and last 60 m unless fog or cover hides them.
- Nothing pops: things appear out of fog, darkness, cloud, water or from behind something. Use a generous `reach`.
- Scenery stays 6 m or more from the track centre (the train is 3 m wide, 4.2 m tall) all along: check with `tr.dist(p)`.
- Budget: 100 draw calls, 300k triangles, few large transparent layers. `await ctx.breathe()` between chunks of building; no slice over 60 ms.
  At `ctx.quality === 'low'` cut counts by about 40%.
- A place is a short story: an opening image, a turn, a climax you would show a friend, and an exit. Something happens because the
  train passes. At least one small secret that rewards a second ride. Vary by `ctx.seed` (mirror left/right, times, arrangements).

## Kit (`../kit`)
- `new Track().go(metres, {yaw, pitch, roll, bank, local})`, `tr.at(s) -> {p,fwd,up,right,quat}`, `tr.off(s,x,y)`, `tr.offFlat`, `tr.near(x,z)`, `tr.dist(p)`.
- `new Space(ctx, tr, {keys, dome, speed, rails, weather, gate, loop})`; `sp.add/mesh/scatter/onTick`; `sp.sky.now` for live values.
- Materials: `sp.sky.matte({}, {rim, grain, grainSize, grainY, glowVertex, vertex, fragment, head, uniforms})` (default), `.glossy` (metal, ice), `.shader({...})` (free-form,
  see falls in the reference). All melt into the sky colour behind them. Every custom material must come from these.
- Shapes: `Shape` (merged, vertex painted), `tube`, `sheet`, `warp`, `paint`, `col`. Ground: `terrain`, `sea`. Air: `motes`, `puffs`, `cloudGeo`+`cloudMat`, `flock`.
- `dress.ts` hangs lamps along the first and last 175 m of every place (5.7 m arches underground) and sets the doorway style: leave 9 m clear around the track there.
- Lamp glows: `puffs(sp, list, { add: true, halo: true, near: 0.05, drift: 0 })`.
- New places must be added to `catalog.ts`.
- Never wrap `material.onBeforeCompile`; use `fragment`, `head`, `headFrag`.
- The game has no tone mapping in materials: colours above about 1.2 bloom. Ride for real: `npm run ride -- _example _proving --places a,b --view L`.
- Sound: `Score.for(sp, {...})` with a key, scale, chords, tune and voice levels along the ride.
- Need something the kit lacks? Write it inside your own file.

## Look at it
`node tools/journeys/shoot.mjs <id> --u 0.1,0.3,0.5 --views L,R,X,F --size 640x360 --out /tmp/shots/x.jpg` prints numbers and errors and writes a contact sheet. `--seed`, `--low`, `--yaw`, `--pitch`, `--enter`, `--exit`.

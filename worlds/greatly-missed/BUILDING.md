# How this world is built (read before touching a room)
Read `CONCEPT.md` and `layout.ts` (all coordinates), then `kit.ts` (material + helpers), `sdf.ts` (soft bodies), `shell.ts` (rooms).

- Each room file exports `build(H: House): Promise<Part>`. Build in world coordinates into `part.group`. `part.update` runs only while the part is visible (`SEES` in `index.ts`).
- Nearly everything uses `H.mat` through `Batch`: `b.add(geometry, colour, kind, { solid, tag, key })` then `await b.build(ctx, group, H.mat, () => ctx.breathe())`. That makes a few merged meshes. Kinds: plain woodX woodY woodZ boards knit cloth glaze tile paperA paperB brick glow metal paper snow rug skin. `glow` colours are light sources (keep them few; a colour multiplied to about 1.5 to 3 blooms).
- `H.matBoth` for thin cloth, petals, paper. Repeated things: InstancedMesh with a `join([...])` geometry (it carries the `aK` attribute the material needs). Moving things: their own mesh, geometry in local coordinates.
- Collision comes from the same meshes (`solid: true` is default). Use `solid: false` for thin, high or fiddly parts and add an invisible simple stand-in through `ctx.physics.addGeometry(geo, matrix)`.
- The player is 1.75 m, steps up 0.45 m, slopes to 50 degrees. Give every place meant to be climbed a real walkable route (ramps from rulers, stacked books as stairs of 0.4 m, threads, ribbons).
- Scale trick: big things need detail at player size too: stitches, crumbs, pins, nail heads, stamps, price labels, scratches, thread ends, buttons, coins. Nothing may look like a bare box, cylinder or sphere: turn it on a lathe with a real profile, bevel, bend, dent.
- RED (`C.red`) only for missed things, their tags, and thread leading to them.
- No Math.random (use `rng`), no downloads, no three lights with shadows; at most one PointLight per room file. Await `ctx.breathe()` between chunks of work. No allocation per frame in update.
- Budget per room, all in: about 45 draw calls and 250k triangles on PC; with `H.low`, use fewer segments and instances (aim for half).
- Keep 6 m clear round the railway (`ARRIVAL`, `DEPARTURE` in layout.ts), and keep the beam paths open (`M`, `T`).
- Do NOT commit, and edit only your own files. Several people work in this folder at once. Check with `npx tsc --noEmit` and pictures: write a steps file in /tmp and run `npm run -s play -- /tmp/x.json --out .shots/<yourname>` (see scripts/play.mjs; teleport, look, shot). Look at the pictures with Read, honestly, and rework what looks generic.

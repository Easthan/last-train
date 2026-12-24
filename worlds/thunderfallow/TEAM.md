# Thunderfallow: how the parts fit

Read `CONCEPT.md`, `shared.ts` (layout, palette, `glass()`, `wet()`, lamps, the `Part` and `RodSpec` contract), then `../../WORLD.md`. The open picture is a dusk sea under a chained storm: ink teal, bruised violet, verdigris copper, cold lilac lightning. **Amber is the rare colour and only ever means harvested light.**

- Edit **only your own file(s)**. `index.ts`, `shared.ts`, `ground.ts`, `sea.ts`, `circuit.ts`, `weather.ts`, `music.ts` belong to the lead; if you need a change there, say so in your final message.
- Your file exports one async `buildX(k)` returning a `Part`: `rods` (feet on flat solid ground, 3 m clear radius, open sky above, nothing solid within 2.5 m; circuit.ts draws the rod), `tour` stops (`via: 'jump'` on the first of your part, then walkable in straight lines or with `path`), `update`, `onRaise`, `onHarvest` (the storm has been let go: dawn, everything amber).
- A road of glass is drawn between any two raised rods within 350 m: it leaves the foot of the rod rising at about 30 degrees with an arch of up to 46 m. Keep that way clear, or give the rod an `approach`.
- `k.wake[rodId].value` goes 0.12 → 0.65 (rod raised) → 1 (joined). Use it so the place wakes when its rod does.
- `k.U` has `tfFlash` (lightning now), `tfTime`, `tfHarvest`: use them in shaders; `glass(k, …)` already does.
- `k.lamp(at, color, power, range)` for real light: only the two nearest burn at once, so also use glowing geometry.
- Geometry in code only. Use `sweep`, `merge`, `paint`, `displace`, lathe and extrude shapes with bevels, tapers and bends. **No bare boxes and cylinders, no flat untextured walls**: break big surfaces up with ribs, plates, courses, rivets, stains in vertex colour. Silhouette first.
- Budget for your region with everything in view: under 45 draw calls and 220k triangles on PC, half that on phones (`ctx.density`, `ctx.quality === 'low'`). Merge per area. Small dressing goes in `ctx.stream.region`; the big silhouette is always there, because it is seen from across the world.
- `await ctx.breathe()` at least every 5 ms of building work. No per-frame allocation. Seeded `rng`, not Math.random.
- Everything the player touches is solid (`ctx.solid`, or `ctx.physics.addGeometry` with a simple stand-in for detailed shapes). Doorways 1.4 × 2.4 m or more, steps up to 0.4 m, ramps under 40 degrees, no traps you cannot walk out of.
- See your work: `node worlds/thunderfallow/tools/shoot.mjs /tmp/<you>/a.jpg /tmp/<you>/views.json` (contact sheet from any camera, also `"eval"` and `"flash"`), then look at the picture and be harsh. Walk it: `npm run play -- steps.json --out /tmp/<you>` with `teleport` and `walkTo`. Types: `npx tsc --noEmit -p . | grep thunderfallow`.

# Building a region of The Perennial

Read `CONCEPT.md`, then `lib/layout.ts` (all positions), `lib/geo.ts` (shapes and plants), `lib/garden.ts` (planting, bridges, Elders), `regions/quay.ts` (an example). The repo's `WORLD.md` has the core API.

A region is one file: `export async function buildX(g: Garden): Promise<Region>`. Edit only your own files. `await ctx.breathe()` at least every 5 ms of work.

**Look.** Bone, celadon, verdigris and copper hulls with moss; living wood; ink-teal shadow. Coral only for blossom. No bare primitives: use `loft` (torn, double-walled hulls), `slab`, `tube`, `turned`, `lump`. Big readable silhouettes first, then ribs, pipes, hatches, windows, then plants.
- `g.m.hull` for ship plating (geometry from `loft`/`plated`), `hull2` if both sides show, `plain`/`plain2` for wood, brass, creatures (`tint`), `bark` for roots and branches (`tube`), plants through `g.plant` / `g.scatter`. Every geometry needs `aux`: use the lib's makers, and `bake([...])` to merge.
- Moss, dormant colours, the pool of daylight and the opening wave are in the materials. You get them free. Night kinds (`lampLily rosette wand`) open only without daylight.

**Rules.** The player is 1.75 m; doors at least 1.4 x 2.4; walkable slopes under 30 degrees; steps under 0.4. Floors must be continuous where people walk. Nothing solid within 6 m of the train's line (`new Rail(ARRIVAL)`, `new Rail(DEPARTURE)`; check distances in code or by eye). The bridges' ends in `ENDS` land on your floor: leave 5 m clear in front of them and no wall in the way.
- Colliders: `ctx.solid(mesh, {tag})` for merged static meshes; for detailed ones use a simple stand-in through `ctx.physics.addGeometry`. Set `userData.noCollide` on decoration.
- Structure that should be seen from afar goes straight in the scene as 2 to 6 merged meshes. Plants and small detail go in `ctx.stream.region(at, 170, c => ...)` chunks (use `c.group`, `c.solid`), counts times `ctx.density`.
- Budget per region, in view: 20 draw calls and 130k triangles on PC, 12 and 45k on a phone. Check `g.high`.
- No per-frame allocation. Everything random from `rng('name')`.
- Give 1 to 3 tour stops with walkable straight-line `path`s from the bridge end you name in your report.

**See it.** `node scripts/play.mjs /tmp/x.json --out /tmp/x` from the repo root, with steps like `{"dock":"perennial"},{"eval":"LT.before(0)"},{"teleport":[x,y,z],"look":[x,y,z]},{"wait":2},{"shot":"name"}`. (Set `"look"` as its own step too.) `LT.game.travel.space.instance.garden.setDay(false)` for night, `.bridges.get(id).growNow()`. Add your region to `index.ts` locally if it is not there; only 4 cores are shared by everyone, so run one browser at a time and take several shots per run. Look at every picture and be hard on it: would it sell the game?

# Building a face of Meguri

Read CONCEPT.md, then `layout.ts` (places, `P(deg, r, up)`, `ground`, `outward`, `SITES`, river, lake), `look.ts` (materials and parts), `years.ts` (`Stage`: what your `build(s)` gets), and `src/core/kit.ts` (`paint at merge scatter sweep displace glow`). WORLD.md has scale, player and budget.

**Your file**: `worlds/meguri/<season>.ts` exports `<season>: Face`, plus files beginning `<season>-` if you want to split. Edit nothing else. If the shared files need something, do it in yours and say so at the end.

**How it works.** `build(s)` is called afresh whenever your face shows another century: `s.age` is -1 (a hundred years ago), 0 (now), 1 (a hundred years on). Put things in with `s.add` / `s.solid`, prompts with `s.interact`, per-frame work with `s.onTick`. All of it is freed for you when the years turn, geometry and own materials included (materials from `s.mats` are kept). `await s.breathe()` often. Never keep state between builds except through `s.deed()` / `s.doDeed()` / `s.ctx.save`. Positions are world space: build at the origin, then place with `P(deg, r)` and `outward(deg)`.

**Look.** Woodblock printing. Strong silhouettes, few colours, big shapes first, then rich carving up close. Nothing default-looking: bevel, taper, bend, overlap. `mats.paint` for soft things, `mats.flat` for carved, `mats.cloth` two-sided, `mats.lamp` for light (blooms), `mats.leaf[kind]` with `foliage()` for leaves (pivot at the instance origin). Snow, moss, wear and seasonal leaf colour happen by themselves in those shaders. Vermilion is rare: at most one or two touches in a view. Paint geometry with `paint(g, color or (p,n,out)=>…)`. Set `castShadow` / `receiveShadow` on big meshes.

**Budget for your face, each age:** at most 26 draw calls and 220 k triangles on a PC, and on phones (`s.ctx.quality === 'low'`) half the triangles and at most 18 calls. So merge everything static into one mesh per material, instance repeats, animate in shaders or by moving a few objects. No point lights. Solid things: use simple hidden stand-ins for anything detailed (`s.ctx.physics.addGeometry` returns a collider; remove it in `s.onFree(() => s.ctx.physics.remove(c))`), or `s.solid(mesh)` for plain meshes. Interiors need 1.4 × 2.4 m doors and steps under 0.45 m.

**Keep clear.** Nothing within 6 m of the railway (`out` in layout.ts; distance to `out.point(s)`), nothing on the Round Road or trails except what you mean to be met there. Paths in: see `TRAILS` in layout.ts.

**The person.** Oito, the last walker, is somewhere on every face in ages -1 and 0. She is a girl of nine a hundred years ago and a very old woman now, and after that she is only remembered. Use `walker()` for people. Words are one short line by `s.ctx.hud.note(...)`: plain, warm, a little dry, never explaining the mechanic outright.

**Look at it.** `node worlds/meguri/tools/look.mjs views.json /tmp/<season>` (see the head of the file; pick centuries with "age" and finished deeds with "deeds"). It takes about 15 s. Only 4 processor cores are shared by five builders: keep to 8 views a run, one run at a time. View the pictures with the Read tool, at player height as well as from outside, in all three ages, and be hard on them: would this sell the game? Rebuild what looks generic. `npx tsc --noEmit` must be clean for your files.

**Save.** `git add` and `git commit` only your own files after each working step (`git commit -m "Meguri <season>: …" -- worlds/meguri/<season>*.ts`), with the last lines
`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01FKVGRnaF1B31ToVHeMh4m4`. Do not push, switch branches, stash or reset: others work in the same folder.

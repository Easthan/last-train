#!/usr/bin/env node
/**
 * npm run check -- <world id> [--quick] [--out dir]
 * Opens a world as a player would and fails on anything that would spoil it. See WORLD.md, "The check".
 */
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { openGame } from './lib.mjs';
const args = process.argv.slice(2), id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--out'), quick = args.includes('--quick'), flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
if (!id || !existsSync(`worlds/${id}/index.ts`)) { console.error('Usage: npm run check -- <world id> [--quick]\nNo such world: ' + id); process.exit(2); }
const out = flag('--out') ?? `.shots/${id}`; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
// Hard limits, train included. Aim for the targets in WORLD.md, which are lower.
const LIMIT = { high: { calls: 450, triangles: 2_200_000 }, low: { calls: 260, triangles: 800_000 } };
const fails = [], notes = [], report = { id, when: new Date().toISOString(), views: [] }; const fail = (m) => { fails.push(m); console.log('  ✗ ' + m); };
const t0 = Date.now(); let views = 0;
async function run(quality, size) {
  const ok = (m) => console.log(`  ✓ ${quality === 'low' ? 'phone' : 'pc'}: ${m}`), g = await openGame({ ...size, query: `quality=${quality}`, phone: quality === 'low' }), { page } = g, lt = (fn, a) => page.evaluate(fn, a), lim = LIMIT[quality];
  const shot = async (name) => { await page.screenshot({ path: `${out}/${String(++views).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 86 }); };
  const view = async (name, s) => { report.views.push({ quality, name, ...s }); await shot(`${quality}-${name}`); if (s.calls > lim.calls) fail(`${quality} "${name}": ${s.calls} draw calls, limit ${lim.calls}`); if (s.triangles > lim.triangles) fail(`${quality} "${name}": ${(s.triangles / 1e6).toFixed(2)}M triangles, limit ${lim.triangles / 1e6}M`); };
  try {
    await lt((i) => window.__LT.dock(i), id); const track = await lt(() => window.__LT.track());
    if (track.problems.length) track.problems.forEach(fail); else ok(`track joins: ${track.arrival.toFixed(0)} m in, ${track.departure.toFixed(0)} m out`);
    if (quality === 'high') {
      for (const [f, side] of [[0.02, 0], [0.25, -1], [0.45, 1], [0.65, 0], [0.85, track.arrival % 2 ? -1 : 1]]) await view(`arrival ${Math.round(f * 100)}`, await lt(([s, d]) => window.__LT.ride(s, d), [track.arrival * f, side]));
      await lt(() => window.__LT.endRide());
    }
    await view('carriage', await lt(() => window.__LT.shot()));
    // Step out through the open door.
    const outR = await lt((p) => window.__LT.walkTo(p, 1.2), track.doorOut); if (!outR.ok) fail(`cannot step off the train (stopped at ${outR.pos})`); else ok('stepped off the train');
    const st = await lt(() => window.__LT.state()); if (st.inTrain) fail('still counted as aboard after stepping off'); if (!st.grounded && outR.ok) notes.push('player was not standing on the platform right after stepping off');
    const tour = await lt(() => window.__LT.tour()); if (tour.length < 5) fail(`tour has ${tour.length} stops, needs at least 5`); if (tour.filter((t) => t.via !== 'jump').length < 3) fail(`at least 3 tour stops must be reached by walking, this has ${tour.filter((t) => t.via !== 'jump').length}: add stops near the platform, or leave out via:'jump' where one can simply walk (add path: [...] round corners and up stairs)`);
    let walked = 0; let lastWalk = track.doorOut;
    for (let i = 0; i < tour.length; i++) {
      const t = tour[i]; await lt((n) => window.__LT.before(n), i); await lt(() => window.__LT.step(0.2, null));
      if (!quick && t.via !== 'jump' && (quality === 'high' || i < 3)) { for (const p of [...(t.path ?? []), t.at]) { const r = await lt((q) => window.__LT.walkTo(q), p); if (!r.ok) { fail(`cannot walk to "${t.name}": stuck at ${r.pos}, ${r.left} m short, ${r.dy} m of height left${Math.abs(r.dy) > 1.6 && r.left < 3 ? " (right spot, wrong level: list the stairs or ramp in path, or use via:'jump' for a lift or ride)" : ''}`); await view(`stuck ${t.name}`, await lt((l) => { window.__LT.look(l); return window.__LT.shot(); }, p)); break; } } walked++; lastWalk = t.at; }
      await lt((s) => { const w = window.__LT.game.player.position; if (Math.hypot(w.x - s.at[0], w.z - s.at[2]) > 3 || Math.abs(w.y - s.at[1]) > 4) window.__LT.teleport(s.at, s.look); }, t);
      const s = await lt(async (l) => { await window.__LT.step(0.8, null); window.__LT.look(l); return window.__LT.shot(0.1); }, t.look), p = await lt(() => window.__LT.state());
      if (p.mode === 'walk' && t.at[1] - p.pos[1] > (p.grounded ? 8 : 1.6)) fail(`nothing to stand on at "${t.name}": fell from ${t.at[1].toFixed(1)} to ${p.pos[1]}`); await view(t.name, s);
    }
    if (walked) ok(`walked ${walked} of ${tour.length} tour stops`);
    if (quality === 'high' && !quick) {
      // Back to the train from the stops before the first jump, ride or one-way drop, the way we came.
      const chain = []; for (const t of tour) { if (t.via === 'jump' || t.oneWay) break; chain.push(...(t.path ?? []), t.at); } const back = chain.reverse(); back.splice(0, Math.max(0, back.length - 14));
      if (back.length) { await lt((p) => window.__LT.teleport(p), back[0]); await lt(() => window.__LT.step(0.5, null)); for (const p of back.slice(1)) { const r = await lt((q) => window.__LT.walkTo(q, 3), p); if (!r.ok) { fail(`cannot walk back towards the train: stuck at ${r.pos}, ${r.left} m short of ${p}`); await lt((q) => window.__LT.teleport(q), p); } } }
      const b = await lt(async (p) => { const a = await window.__LT.walkTo(p[0], 1.1); const c = await window.__LT.walkTo(p[1], 0.9); return { ...c, first: a.ok, state: window.__LT.state() }; }, [track.board, track.doorIn]);
      if (!b.ok || !b.state.inTrain) fail(`cannot walk back aboard the train (at ${b.pos})`); else ok('walked back aboard'); void lastWalk;
      const blocked = await lt(() => window.__LT.sweep()); if (blocked.length) blocked.forEach(fail); else ok('nothing stands in the way of the train');
      for (const f of [0.3, 0.7, 0.97]) await view(`departure ${Math.round(f * 100)}`, await lt(([s, d]) => window.__LT.ride(s, d), [track.arrival + track.departure * f, f < 0.5 ? 1 : 0])); await lt(() => window.__LT.endRide());
      const grew = await lt(() => window.__LT.churn()); if (grew.length) fail(`chunks leak when the player goes away and comes back: ${grew.join(', ')} after two rounds (use c.group, c.solid and c.onFree inside a region, and ctx.stream.share for what chunks have in common)`); else ok('chunks are freed and rebuilt cleanly');
      const cb = await lt(() => window.__LT.callbacks()); if (cb.bad.length) cb.bad.forEach((m) => fail(`callback failed, ${m}`)); else ok('music and arrival callbacks run'); report.cost = cb;
      if (cb.slice > 500) fail(`create() works for ${cb.slice.toFixed(0)} ms without await ctx.breathe(): the ride would freeze`); else if (cb.slice > 60) notes.push(`longest stretch of create() without ctx.breathe(): ${cb.slice.toFixed(0)} ms (aim for under 10)`);
      if (cb.ms > 5) fail(`update() takes ${cb.ms.toFixed(1)} ms a frame`); else if (cb.ms > 1.2) notes.push(`update() takes ${cb.ms.toFixed(1)} ms a frame (aim for under 1)`); if (cb.kb > 300) fail(`update() allocates ${cb.kb.toFixed(0)} KB a frame`); else if (cb.kb > 12) notes.push(`update() allocates ${cb.kb.toFixed(0)} KB a frame (aim for none: reuse vectors)`);
      const used = await lt(() => window.__LT.useAll()); if (used.bad.length) used.bad.forEach((m) => fail('using ' + m)); else ok(`used ${used.n} prompts`);
      // Leave and come back twice: whatever stays the second time is a leak.
      const heap = () => lt(async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 700)); window.gc?.(); } return { mb: performance.memory.usedJSHeapSize / 1e6, timers: window.__LT.running() }; });
      const m1 = { ...(await lt(() => window.__LT.unload())) }, h1 = await heap(); await lt((i) => window.__LT.dock(i), id); await lt(() => window.__LT.shot()); const m2 = { ...(await lt(() => window.__LT.unload())) }; const h2 = await heap(); if (h2.mb - h1.mb > 8) fail(`${(h2.mb - h1.mb).toFixed(0)} MB of ordinary memory stays behind each visit: something outside the world still points at it`); if (h2.timers > h1.timers) fail(`${h2.timers - h1.timers} setInterval still running after leaving (use ctx.onTick or ctx.audio.clock)`); report.heap = [h1, h2]; report.memory = { firstLeave: m1, secondLeave: m2 };
      if (m2.geometries - m1.geometries > 2 || m2.textures - m1.textures > 2) fail(`memory is not freed on leaving: ${m2.geometries - m1.geometries} geometries and ${m2.textures - m1.textures} textures stay behind each visit (track them with ctx.track or ctx.stream.share)`); else ok('memory freed on leaving');
    }
  } catch (e) { fail(`crashed: ${String(e.message ?? e).split('\n').slice(0, 4).join(' | ')}`); try { await shot('crash'); } catch { /* gone */ } }
  const es = [...new Set([...g.errors])]; if (es.length) { fail(`${es.length} error(s) in the console`); es.slice(0, 6).forEach((e) => console.log('      ' + e.slice(0, 700))); report.errors = es; } if (g.outside.size) fail('loads something from outside: ' + [...g.outside].slice(0, 3).join(', ')); await g.close();
}
await Promise.all([run('high', { width: 1280, height: 720 }), run('low', { width: 390, height: 780 })]);
const worst = (q, k) => Math.max(0, ...report.views.filter((v) => v.quality === q).map((v) => v[k])); console.log(`\n  PC worst view: ${worst('high', 'calls')} draw calls, ${(worst('high', 'triangles') / 1e6).toFixed(2)}M triangles · phone: ${worst('low', 'calls')} calls, ${(worst('low', 'triangles') / 1e6).toFixed(2)}M`);
notes.forEach((n) => console.log('  · ' + n)); report.fails = fails; report.passed = !fails.length; writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
console.log(`\n${fails.length ? `FAILED: ${fails.length} problem(s)` : 'PASSED'} · ${views} pictures in ${out} · ${((Date.now() - t0) / 1000).toFixed(0)} s\n`); process.exit(fails.length ? 1 : 0);

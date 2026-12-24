#!/usr/bin/env node
/**
 * Ride from one world to another and look out of the window the whole way.
 *   npm run ride -- <from> <to> [--view L|R|F|B|X] [--places a,b] [--every 6] [--skip 20] [--phone] [--out dir] [--size 640x360] [--seams]
 * Views: Left and Right window, Front, Back, X outside. --places forces the in-between places.
 * --seams takes pictures only near doorways. Prints what each stretch costs and anything that would hitch.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { openGame } from './lib.mjs';
const a = process.argv.slice(2), opt = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d), has = (n) => a.includes(n);
const [from, to] = a, view = opt('--view', 'L'), every = +opt('--every', 6), skipAt = +opt('--skip', 1e9), places = opt('--places'), phone = has('--phone');
const [width, height] = opt('--size', phone ? '390x780' : '640x360').split('x').map(Number), out = opt('--out', `.shots/ride-${from}-${to}-${view}`);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const g = await openGame({ phone, width, height, query: `quality=${phone ? 'low' : 'high'}` }), { page } = g;
const t0 = Date.now(), log = []; let n = 0;
await page.evaluate(async ([from, to, view, places]) => {
  const LT = window.__LT, G = LT.game, T = G.travel, V = G.player.position.constructor; await LT.dock(from); await LT.step(0.5, null);
  if (places) { const PLACES = [], ids = places.split(','); for (const i of ids) PLACES.push((await import(/* @vite-ignore */ `/src/journeys/places/${i}.ts`)).default); const M = ['land', 'sky', 'sea', 'deep', 'space', 'under', 'void'];
    const defs = ids.map((i) => PLACES.find((p) => p.id === i)); if (defs.some((d) => !d)) throw new Error('places are: ' + PLACES.map((p) => p.id).join(' '));
    const seam = []; for (let i = 0; i <= defs.length; i++) { const l = i ? defs[i - 1].to : M, r = i < defs.length ? defs[i].from : M; seam.push(l.find((m) => r.includes(m)) ?? r[0]); }
    T.planner = { planJourney: () => ({ id: 'forced', title: '', spaces: defs.map((d, i) => ({ id: d.id, title: d.title, create: (c) => d.build(c, { enter: seam[i], exit: seam[i + 1] }) })) }) }; }
  const p = G.player, stand = { L: [-0.75, Math.PI / 2 - 0.45], R: [0.75, -Math.PI / 2 + 0.45], F: [0, 0], B: [0, Math.PI], X: [0, 0] }[view];
  const at = view === 'F' ? 3 : view === 'B' ? 102 : 10.5 + 21 + 3.4;
  window.__aim = () => { if (p.aboard) { p.position.set(stand[0], 0.02, at); p.velocity.set(0, 0, 0); } p.yaw = stand[1]; p.pitch = view === 'X' ? 0 : 0.04; };
  window.__draw = () => { __aim(); G.placeCamera(0); const c = G.camera; if (view === 'X' && p.aboard) { const m = G.train.cars[1].matrixWorld, o = new V(9, 5.5, 0).applyMatrix4(m), l = new V(-3, 2, -60).applyMatrix4(m); c.position.copy(o); c.up.setFromMatrixColumn(m, 1); c.lookAt(l); c.up.set(0, 1, 0); c.updateMatrixWorld(); }
    const pr = G.renderer.info.programs.length, tm = performance.now(); G.render(); const s = LT.stats(); return { ms: performance.now() - tm, made: s.programs - pr, calls: s.calls, tris: s.triangles, geo: s.geometries, tex: s.textures }; };
  __aim(); await LT.step(0.1, null); T.depart(to); if (T.state === 'docked') throw new Error('did not depart');
  window.__go = async (sec) => { const r = T.ride; let worst = null, hitch = 0; for (let t = 0; t < sec - 1e-6; t += 1 / 30) { __aim(); const q = performance.now(); G.update(1 / 30); hitch = Math.max(hitch, performance.now() - q); if (Math.round(t * 30) % 5 === 4) await new Promise((f) => setTimeout(f, 0));
      const near = r.stages.some((s) => s.gate && Math.abs(s.leg.start - (r.nose - at)) < 90 && s.gate.open > 0); if (Math.round(t * 30) % (near ? 6 : 30) === 0) { const d = __draw(); if (!worst || d.calls > worst.calls) worst = { ...d, made: (worst?.made ?? 0) + d.made }; else worst.made += d.made; } }
    const d = __draw(); return { ...r.stats(), eyeToGate: Math.min(...r.stages.map((s) => (s.gate ? Math.abs(s.leg.start - (r.nose - at)) : 1e9))), worst, update: hitch, geo: d.geo, tex: d.tex, made: d.made, travel: T.state, canSkip: T.canSkip }; };
}, [from, to, view, places]);
let t = 0, last = -1e9, skipped = false;
while (t < 420) {
  const s = await page.evaluate((x) => window.__go(x), 0.5); t += 0.5; const near = s.eyeToGate < 75; if (t >= skipAt && !skipped) { skipped = true; console.log('  skip:', await page.evaluate(() => window.__LT.game.travel.ride.skip())); }
  log.push({ t, ...s }); const shoot = has('--seams') ? near : near || t - last >= every || s.travel === 'docked';
  if (s.worst.made || s.made) console.log(`  t=${t}: ${s.worst.made + s.made} shaders compiled late in ${s.space}`);
  if (shoot) { last = t; const name = `${String(++n).padStart(3, '0')}-${t}s-${s.space}`; await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(`${String(n).padStart(3)} t=${t} ${s.space} ${s.nose}m ${s.speed}m/s [${s.stages.join(' > ')}] doors ${s.doorways} · ${s.worst.calls} calls ${(s.worst.tris / 1e6).toFixed(2)}M · update ${s.update.toFixed(0)}ms · geo ${s.geo} tex ${s.tex}${s.building ? ' · building ' + s.building : ''}`); }
  if (s.travel === 'docked' && t > 3) break;
}
const by = {}; for (const l of log) { const b = (by[l.space] ??= { seconds: 0, calls: 0, tris: 0, update: 0 }); b.seconds += 0.5; b.calls = Math.max(b.calls, l.worst.calls); b.tris = Math.max(b.tris, l.worst.tris); b.update = Math.max(b.update, l.update); }
console.log(`\n${t} s ride in ${((Date.now() - t0) / 1000).toFixed(0)} s`); console.table(by); if (g.errors.length) console.log('Console errors:\n' + [...new Set(g.errors)].join('\n').slice(0, 3000)); writeFileSync(`${out}/ride.json`, JSON.stringify(log)); await g.close(); process.exit(g.errors.length ? 1 : 0);

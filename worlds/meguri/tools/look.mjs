#!/usr/bin/env node
/**
 * Fast pictures of Meguri from anywhere: node worlds/meguri/tools/look.mjs views.json outdir [--phone]
 * views.json: [{ "n":"name", "deg":48, "r":262, "up":1.7,  "lookDeg":48, "lookR":246, "lookUp":18, "age":0, "deeds":["bough"], "free":true, "t":2, "eval":"js" }]
 * deg/r are bearing and distance from the mountain's axis; up is metres above the ground there ("y" for an absolute height). age -1|0|1 picks the century.
 * Default is what a player standing there sees. "free" puts a bare camera there instead (for overviews). "ride": 0..1 puts the train on the way in ("out": 0..1 on the way out), "side" -1|1|0.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { openGame } from '../../../scripts/lib.mjs';
const [file, out = '/tmp/look'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), phone = process.argv.includes('--phone'), V = JSON.parse(readFileSync(file, 'utf8')); mkdirSync(out, { recursive: true });
const g = await openGame({ width: phone ? 390 : 1120, height: phone ? 780 : 630, phone, query: `quality=${phone ? 'low' : 'high'}` }), { page } = g;
await page.addStyleTag({ content: '.hud{display:none!important}' }); await page.evaluate(() => window.__LT.dock('meguri'));
for (const v of V) {
  const r = await page.evaluate(async (v) => {
    const LT = window.__LT, G = LT.game, M = window.__meguri, D = Math.PI / 180, w = G.travel.space; const xz = (d, r) => [-330 + r * Math.cos(d * D), -52 + r * Math.sin(d * D)], y = (x, z, up, abs) => abs ?? (w.physics.height(x, z) ?? -20) + (up ?? 0);
    if (v.deeds) w.save.set('deeds', Object.fromEntries(v.deeds.map((d) => [d, true])));
    if (v.ride !== undefined || v.out !== undefined) { const t = LT.track(), s = v.out !== undefined ? t.arrival + t.departure * v.out : t.arrival * v.ride; await LT.ride(s, v.side ?? 0); await M.years.settle(); return LT.ride(s, v.side ?? 0); }
    LT.endRide(); const [x, z] = xz(v.deg, v.r), [lx, lz] = xz(v.lookDeg ?? v.deg, v.lookR ?? 0), Y = y(x, z, v.up ?? 0.1, v.y), L = [lx, y(lx, lz, v.lookUp ?? 2, v.lookY), lz];
    LT.teleport([x, v.free ? y(x, z, 0.1) : Y, z], L); M.years.setPhi((v.deg + 360 * (v.age ?? 0)) * D); await M.years.settle(); if (v.fresh) { for (const s of M.years.slots) s.goal = 0; await M.years.settle(); } if (v.eval) await new Function('LT', 'M', 'w', `return (async()=>{${v.eval}})()`)(LT, M, w); await LT.shot(v.t ?? 0.6);
    if (v.free) { const c = G.camera; c.position.set(x, Y, z); c.up.set(0, 1, 0); c.lookAt(...L); c.updateMatrixWorld(); w.env.update(0.001, G.focus); return LT.render(); } LT.look(L); return LT.render();
  }, v); await page.screenshot({ path: `${out}/${v.n}.jpg`, type: 'jpeg', quality: 82 }); console.log(v.n, `calls ${r.calls} tris ${(r.triangles / 1e3).toFixed(0)}k`);
}
if (g.errors.length) console.log('ERRORS\n' + [...new Set(g.errors)].join('\n').slice(0, 3000)); await g.close();

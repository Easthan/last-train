// node ride.mjs <repoDir> <from> <to> <outDir> [--phone] [--side left|right|fwd|walk] [--max 300]
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [repo, from, to, out0, ...f] = process.argv.slice(2), out = resolve(out0), opt = (n, d) => (f.includes(n) ? f[f.indexOf(n) + 1] : d), phone = f.includes('--phone'), side = opt('--side', 'left'), max = +opt('--max', 300);
process.chdir(repo); mkdirSync(out, { recursive: true });
const { openGame } = await import(pathToFileURL(repo + '/scripts/lib.mjs'));
const W = phone ? 390 : 1280, H = phone ? 844 : 720;
const g = await openGame({ phone, width: W, height: H, query: `quality=${phone ? 'low' : 'high'}&dpr=${phone ? 0.5 : 0.35}` }), { page } = g;
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', ...a);
log('worlds', await page.evaluate(() => window.__LT.game.worlds.map((w) => w.id).join(' ')));
await page.evaluate((i) => window.__LT.dock(i), from);
await page.evaluate(([phone]) => {
  const LT = window.__LT, G = LT.game, S = (window.__REC = { t: 0, rows: [], events: [], prev: null, last: null, n: 0 });
  const cv = document.createElement('canvas'); cv.width = phone ? 78 : 160; cv.height = phone ? 169 : 90; const cx = cv.getContext('2d', { willReadFrequently: true });
  const big = document.createElement('canvas'); big.width = G.renderer.domElement.width; big.height = G.renderer.domElement.height; const bx = big.getContext('2d');
  S.grab = () => { bx.drawImage(G.renderer.domElement, 0, 0, big.width, big.height); return big.toDataURL('image/jpeg', 0.82); };
  S.aim = (side) => { const p = G.player; if (side === 'fwd') { p.yaw = 0; p.pitch = 0; } else { p.yaw = side === 'left' ? Math.PI / 2 : -Math.PI / 2; p.yaw *= 0.8; p.pitch = 0.03; } };
  S.run = async (ticks, side) => {
    const evs = [], thumbs = [];
    for (let i = 0; i < ticks; i++) {
      if (side === 'walk') { const k = Math.floor(S.t / 9) % 2; G.input.script = { y: k ? 0.5 : -0.5 }; G.player.yaw = 0; }
      const u0 = performance.now(); G.update(1 / 30); const um = performance.now() - u0; S.t += 1 / 30; S.n++;
      if (S.n % 3 === 0) {
        const pg0 = G.renderer.info.programs.length, ge0 = G.renderer.info.memory.geometries, tx0 = G.renderer.info.memory.textures;
        if (G.player.aboard && S.dep === undefined) S.dep = S.t; if (side !== 'walk' && G.player.aboard) { if (!S.placed) { S.placed = 1; const m = S.pr = 1; G.player.teleport({ left: [-0.35, 0.02, 34.6], right: [0.35, 0.02, 34.6], fwd: [0, 0.02, 38] }[side]); } S.aim(side); } G.placeCamera(0); LT.render();
        cx.drawImage(G.renderer.domElement, 0, 0, cv.width, cv.height); const d = cx.getImageData(0, 0, cv.width, cv.height).data; let diff = 0, lum = 0; for (let k = 0; k < d.length; k += 4) { const l = d[k] * 0.3 + d[k + 1] * 0.6 + d[k + 2] * 0.1; lum += l; if (S.prev) diff += Math.abs(l - S.prev[k / 4]); } const np = new Float32Array(d.length / 4); for (let k = 0; k < d.length; k += 4) np[k / 4] = d[k] * 0.3 + d[k + 1] * 0.6 + d[k + 2] * 0.1; diff /= np.length; lum /= np.length;
        const m = G.renderer.info, st = LT.state(), row = { t: +S.t.toFixed(2), state: st.travel, space: st.space, world: st.world, pos: st.pos, diff: +diff.toFixed(2), lum: +lum.toFixed(1), um: +um.toFixed(1), calls: G.stats.calls, tris: G.stats.triangles, geo: m.memory.geometries, tex: m.memory.textures, prog: m.programs.length, dprog: m.programs.length - pg0, dgeo: m.memory.geometries - ge0, dtex: m.memory.textures - tx0, skip: st.canSkip, live: G.loaded.size };
        S.rows.push(row); const L = S.last, shot = S.grab(); const why = []; if (L && L.state !== row.state) why.push('state-' + row.state); if (L && L.space !== row.space) why.push('space-' + row.space); if (S.t > 1 && diff > 22 && L && !(L.state === 'docked' || S.t - S.dep < 0.4)) why.push('jump' + diff.toFixed(0)); if (L && L.space === row.space && Math.hypot(...row.world.map((v, j) => v - L.world[j])) > 30) why.push('teleport');
        if (why.length) evs.push({ t: row.t, why: why.join('+'), before: S.shot, after: shot }); S.shot = shot; S.prev = np; S.last = row; if (S.n % 60 === 0) thumbs.push({ t: row.t, state: row.state, space: row.space, shot });
      } else if (um > 40) S.events.push({ t: +S.t.toFixed(2), slowUpdate: +um.toFixed(0) });
      await new Promise((r) => setTimeout(r, 0));
    }
    return { evs, thumbs, last: S.last };
  };
}, [phone]);
const save = (n, d) => writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
// start: 2 s docked, then leave
let ev = 0; const frames = []; const take = (r) => { for (const e of r.evs) { ev++; const b = `ev${String(ev).padStart(2, '0')}-${e.t.toFixed(1)}s-${e.why.replace(/[^\w+-]/g, '')}`; if (e.before) save(b + '-A', e.before); save(b + '-B', e.after); log('EVENT', e.t, e.why); } for (const s of r.thumbs) { save(`f${String(Math.round(s.t)).padStart(3, '0')}-${s.state}`, s.shot); frames.push(s.t); } return r.last; };
take(await page.evaluate((s) => window.__REC.run(60, s), side)); await page.evaluate((i) => window.__LT.game.travel.depart(i), to);
let l, moved = false, t = 0; while (t < max) { l = take(await page.evaluate((s) => window.__REC.run(150, s), side)); t += 5; if (l.state !== 'docked') moved = true; if (moved && l.state === 'docked') break; }
const R = await page.evaluate(() => ({ rows: window.__REC.rows, slow: window.__REC.events, ec: window.__LT.errors }));
const by = {}; for (const r of R.rows) { const k = `${r.state}:${r.space}`, b = (by[k] ??= { from: r.t, to: r.t, calls: 0, tris: 0, um: 0, maxDiff: 0, progs: 0, dark: 0, flat: 0, live: 0 }); b.to = r.t; b.calls = Math.max(b.calls, r.calls); b.tris = Math.max(b.tris, r.tris); b.um = Math.max(b.um, r.um); b.maxDiff = Math.max(b.maxDiff, r.diff); b.progs += r.dprog; if (r.lum < 8) b.dark += 0.1; b.live = Math.max(b.live, r.live); }
console.log(`== ${from} -> ${to} ${phone ? 'phone' : 'pc'} ${side}: ended ${l.state} in ${l.space} after ${l.t}s`); console.table(by); console.log('slow updates', JSON.stringify(R.slow.slice(0, 20))); console.log('errors', [...new Set([...g.errors, ...R.ec])].slice(0, 8).join('\n').slice(0, 2500));
writeFileSync(`${out}/data.json`, JSON.stringify(R)); await g.close();

// node worlds/held-hour/shoot.mjs out.jpg [--part a,b] [--phone] [--ride 0.4:-1] name=hour:x,y,z>lx,ly,lz ...   One picture per view, tiled. Views may float: y is where the feet are put.
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { openGame } from '../../scripts/lib.mjs';
const a = process.argv.slice(2), out = a[0], opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined), phone = a.includes('--phone'), part = opt('--part'), dir = `/tmp/shoot-${process.pid}`; mkdirSync(dir, { recursive: true });
const g = await openGame({ width: phone ? 390 : 1000, height: phone ? 780 : 562, phone, query: `quality=${phone ? 'low' : 'high'}${part ? '&part=' + part : ''}` }), { page } = g; const files = [];
await page.evaluate(() => window.__LT.dock('held-hour'));
for (const v of a.slice(1)) { const m = v.match(/^(\w+)=([\d.]+):([-\d.,]+)>([-\d.,]+)$/), r = v.match(/^ride=([\d.]+):(-?\d)$/); if (!m && !r) continue; let s;
  if (r) s = await page.evaluate(([f, d]) => { const t = window.__LT.track(); return window.__LT.ride((t.arrival + (f > 1 ? t.departure : 0)) * (f > 1 ? 1 : f) - (f > 1 ? t.departure * (2 - f) : 0), d); }, [+r[1], +r[2]]);
  else { const n = (x) => x.split(',').map(Number); s = await page.evaluate(async ([h, p, l]) => { const w = window.__LT.game.travel.space; window.__LT.endRide(); w.hh.H.set(h); const pl = window.__LT.game.player; pl.frozen = true; window.__LT.teleport(p, l); const o = await window.__LT.shot(0.7); pl.frozen = false; return o; }, [+m[2], n(m[3]), n(m[4])]); }
  const f = `${dir}/${files.length}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); files.push(f); console.log(v, JSON.stringify(s)); }
if (g.errors.length) console.log('ERRORS\n' + [...new Set(g.errors)].join('\n').slice(0, 3000)); await g.close(); execSync(`montage ${files.join(' ')} -tile ${phone ? 4 : files.length > 2 ? 2 : 1}x -geometry +3+3 ${out}`);

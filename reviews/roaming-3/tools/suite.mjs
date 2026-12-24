// node suite.mjs <dist> controls|live|map|trip|leak   Repeatable checks of what a player's hands and phone feel.
import { open, serve } from './h.mjs';
const [dist, part, a1, a2] = process.argv.slice(2), s = await serve(dist); const say = (ok, m, x = '') => console.log(`${ok ? 'ok  ' : 'BAD '} ${part}: ${m}`, typeof x === 'string' ? x : JSON.stringify(x));
const first = (t) => t.ev(() => __LT.game.worlds[0].id), hud = (t) => t.ev(() => ({ map: __LT.game.hud.mapOpen, menu: document.querySelector('.menu').classList.contains('on') }));
let t; try {
  if (part === 'controls') {
    t = await open({ url: s.url, query: 'quality=low', w: 960, h: 540, out: '/tmp/shots/controls' }); let P = t.page, kb = P.keyboard; P.setDefaultTimeout(15000); const id = a1 || await first(t); await t.ev((i) => __LT.dock(i), id);
    const tap = async (b, axes = [0, 0, 0, 0]) => { await t.pad(axes, [b]); await t.step(.1); await t.pad([0, 0, 0, 0], []); await t.step(.15); };
    const dest = () => t.state().then((q) => q.travel === 'departing'), pick = () => t.ev(() => !!__LT.game.hud.chosen);
    await tap(8); say((await hud(t)).map, 'pad View opens map'); for (const b of [15, 14, 13, 12]) if (!(await pick())) await tap(b); await t.shot('pad-map'); await tap(0); await t.shot('pad-chosen'); await tap(0); await t.step(.5); say(!!(await dest()), 'pad can choose a station and depart', await hud(t));
    const fresh = async () => { await t.close(); t = await open({ url: s.url, query: 'quality=low', w: 960, h: 540, out: '/tmp/shots/controls' + Math.random().toString(36).slice(2, 5) }); t.page.setDefaultTimeout(15000); await t.ev((i) => __LT.dock(i), id); };
    await fresh(); await tap(9); say((await hud(t)).menu, 'pad Start opens settings'); await tap(1); say(!(await hud(t)).menu, 'pad B closes settings'); await t.ev(() => { window.__pad = null; if (document.querySelector('.menu').classList.contains('on')) __LT.game.hud.back(); });
    await fresh(); P = t.page; kb = P.keyboard; await kb.press('m'); await t.step(.2); for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) if (!(await pick())) { await kb.press(k); await t.step(.1); } await kb.press('Enter'); await t.step(.2); await t.shot('key-chosen'); await kb.press('Enter'); await t.step(.5); say(!!(await dest()), 'keys can choose a station and depart', await hud(t));
    await t.step(6); await kb.press('m'); await t.step(.2); await t.shot('map-moving'); say((await hud(t)).map, 'map opens while moving'); await kb.press('Escape'); await t.step(.2); say(!(await hud(t)).map, 'Escape closes map');
    await P.waitForTimeout(500); await P.click('.bar button:last-child'); await t.step(.2); await P.click('.menu input >> nth=0'); await kb.press('Escape'); await t.step(.3); say(!(await hud(t)).menu, 'Escape closes settings from a slider'); await t.ev(() => { if (document.querySelector('.menu').classList.contains('on')) __LT.game.hud.back(); }); await t.step(.4);
    const p0 = (await t.state()).pos; await kb.down('w'); await t.step(1); await kb.up('w'); const p1 = (await t.state()).pos; say(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > .8, 'W walks after panels', [p0, p1]);
  }
  if (part === 'live') {
    t = await open({ url: s.url, query: 'quality=low', w: 480, h: 270, live: true, out: '/tmp/shots/live' }); await t.shot('title'); await t.page.keyboard.press('Enter');
    await t.ev(() => { const g = __LT.game; window.__f = { n: 0, dark: 0, last: 0, gaps: [], res: new Set() }; const c = document.createElement('canvas'); c.width = 16; c.height = 9; const x = c.getContext('2d', { willReadFrequently: true });
      const read = () => { x.clearRect(0, 0, 16, 9); x.drawImage(g.renderer.domElement, 0, 0, 16, 9); const p = x.getImageData(0, 0, 16, 9).data; let q = 0; for (let i = 0; i < p.length; i += 4) q += p[i] + p[i + 1] + p[i + 2]; return q / 432; };
      const f = window.__f; let end = null; for (const k of ['adapt', 'render']) { const o = g[k]?.bind(g); if (o) g[k] = (...a) => { const r = o(...a); end = read(); f.res.add(g.renderer.domElement.width); return r; }; }
      const tick = () => { if (end !== null) { f.n++; if (end < 3 && f.last > 20) f.dark++; f.last = end; end = null; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await t.page.waitForTimeout(22000); const f = await t.ev(() => ({ ...__f, res: [...__f.res] })); say(f.n > 0 && f.dark === 0, 'no black frames as resolution adapts', f); await t.shot('end');
  }
  if (part === 'map') {
    const [w, h] = (a1 || '780x360').split('x').map(Number); t = await open({ url: s.url, query: 'quality=low', phone: w < 900, w, h, out: '/tmp/shots/map' + w }); const id = await first(t); await t.ev((i) => __LT.dock(i), id); await t.ev(() => __LT.game.hud.toggleMap()); await t.page.waitForTimeout(600); await t.shot('map');
    const r = await t.ev(() => { const b = [...document.querySelectorAll('.stop')], bad = [], small = []; for (const x of b) { x.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); const q = x.querySelector('i')?.getBoundingClientRect() ?? x.getBoundingClientRect(); const e = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)?.closest('.stop'); if (e !== x) bad.push(x.textContent); const z = x.getBoundingClientRect(); if (z.height < 40 || z.width < 40) small.push([x.textContent, Math.round(z.width), Math.round(z.height)]); } return { n: b.length, bad, small: small.slice(0, 4) }; }); say(!r.bad.length, `every station can be tapped at ${w}x${h}`, r);
    await t.ev(() => { __LT.game.hud.toggleMap(); __LT.game.hud.back(); }); await t.page.waitForTimeout(500); await t.shot('menu'); const g = await t.ev(() => { const x = document.querySelector('.menu .go').getBoundingClientRect(); return [x.top, x.bottom, innerHeight]; }); say(g[1] <= g[2], 'settings exit on screen', g);
  }
  if (part === 'leak') {
    t = await open({ url: s.url, query: 'quality=low', phone: true, out: '/tmp/shots/leak' }); const ids = a1 ? a1.split(',') : (await t.ev(() => __LT.game.worlds.map((w) => w.id))).slice(0, 5); await t.ev((i) => __LT.dock(i), ids[0]);
    for (const id of [...ids.slice(1), ids[0], ...ids.slice(1)]) { const r = await t.ev(async (i) => { const g = __LT.game; __LT.teleport(__LT.track().doorIn); await __LT.step(.1, null); g.travel.depart(i); let k = 0; await __LT.step(2.5, null); while (g.travel.state !== 'docked' && k++ < 170) { if (g.travel.canSkip) g.travel.skip(); await __LT.step(2, null); } __LT.render(); const q = __LT.stats(); return { sp: g.travel.space.id, st: g.travel.state, s: k * 2, calls: q.calls, tri: q.triangles, geo: q.geometries, tex: q.textures, prog: q.programs, heap: Math.round(performance.memory.usedJSHeapSize / 1e6), loaded: g.loaded.size }; }, id); say(r.sp === id && r.st === 'docked', id, r); }
  }
} catch (e) { say(false, 'crashed', String(e.message).slice(0, 500)); }
if (t?.errors.length) say(false, 'console', [...new Set(t.errors)].slice(0, 5)); await t?.close(); s.close();

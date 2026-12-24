#!/usr/bin/env node
/**
 * Play the game from a script, for critics and for debugging.
 *   npm run play -- steps.json [--out dir] [--phone] [--url https://…]
 * steps.json is a list. Each step is one of:
 *   {"dock":"world-id"}                          open a world with the train at its platform
 *   {"walkTo":[x,y,z]}                           walk there with real movement
 *   {"look":[x,y,z]}   {"teleport":[x,y,z]}      aim, or jump to a place
 *   {"hold":{"y":1,"sprint":true},"seconds":3}   hold inputs: x y (-1..1) lookX lookY (rad/s) jump sprint down use alt
 *   {"wait":2}   {"use":true}                    let time pass; use what is nearest
 *   {"ride":0.4,"side":-1}                       place the train at a fraction of the line in; side -1 left, 1 right, 0 ahead
 *   {"depart":"world-id"}   {"skip":true}        take the train (you must be aboard)
 *   {"until":"docked","max":240,"every":10}      run until that travel state, with a picture every so many seconds
 *   {"shot":"name"}   {"state":true}   {"eval":"js expression, LT is the debug api"}
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { openGame } from './lib.mjs';
const a = process.argv.slice(2), opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined), steps = JSON.parse(readFileSync(a[0], 'utf8')), out = opt('--out') ?? '.shots/play', phone = a.includes('--phone'); mkdirSync(out, { recursive: true });
const g = await openGame({ url: opt('--url'), phone, width: phone ? 390 : 1280, height: phone ? 780 : 720, query: `quality=${phone ? 'low' : 'high'}` }), { page } = g; let n = 0;
const pic = async (name) => { const f = `${out}/${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 86 }); return f; }, run = (fn, x) => page.evaluate(fn, x);
for (const s of steps) {
  let r; try {
    if (s.dock) r = await run((i) => window.__LT.dock(i), s.dock); else if (s.walkTo) r = await run((p) => window.__LT.walkTo(p), s.walkTo); else if (s.look) await run((p) => window.__LT.look(p), s.look); else if (s.teleport) await run((p) => window.__LT.teleport(p), s.teleport);
    else if (s.hold) await run(([h, t]) => window.__LT.step(t, h).then(() => window.__LT.step(0.03, null)), [s.hold, s.seconds ?? 1]); else if (s.wait) await run((t) => window.__LT.step(t, null), s.wait); else if (s.use) r = await run(async () => { const k = window.__LT.use(); await window.__LT.step(0.1, null); return k; });
    else if (s.ride !== undefined) r = await run(([f, d]) => window.__LT.ride(window.__LT.track().arrival * f, d), [s.ride, s.side ?? 0]); else if (s.depart) await run((i) => window.__LT.game.travel.depart(i), s.depart); else if (s.skip) await run(() => window.__LT.game.travel.skip());
    else if (s.until) { let t = 0; const every = s.every ?? 10; r = 'timed out'; await run(() => window.__LT.step(3, null)); while (t < (s.max ?? 240)) { await run((e) => window.__LT.step(e, null), every); t += every; await run(() => window.__LT.render()); const st = await run(() => window.__LT.state()); await pic(`ride-${t}s-${st.travel}`); if (st.travel === s.until) { r = `${s.until} after ${t} s in ${st.space}`; break; } } }
    else if (s.eval) r = await run((c) => new Function('LT', `return (async()=>(${c}))()`)(window.__LT), s.eval); if (s.shot) { r = await run(() => window.__LT.shot(0.2)); r.file = await pic(s.shot); } if (s.state) r = await run(() => window.__LT.state());
  } catch (e) { r = 'ERROR ' + String(e.message).split('\n')[0]; } console.log(JSON.stringify(s), '→', JSON.stringify(r) ?? 'ok');
}
if (g.errors.length) console.log('\nConsole errors:\n' + [...new Set(g.errors)].join('\n').slice(0, 4000)); await g.close();

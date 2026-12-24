// Real-device style harness: plays a production build with real touch, mouse, key and pad events.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
export const serve = (dir) => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })); });
const PAD = `(()=>{const st={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};window.__pad=null;window.__padOn=()=>{window.__pad=st};window.__padSet=(a,b)=>{if(a)st.axes=a;st.buttons.forEach((x,i)=>{x.pressed=!!b?.includes(i);x.value=+x.pressed})};navigator.getGamepads=()=>window.__pad?[{id:'Test pad',index:0,connected:true,mapping:'standard',axes:[...st.axes],buttons:st.buttons.map(x=>({...x})),timestamp:performance.now()}]:[null,null,null,null]})()`;
export async function open({ url, phone = false, w, h, query = '', live = false, storage, dpr = 1, out = '/tmp/shots' }) {
  fs.mkdirSync(out, { recursive: true }); w ??= phone ? 390 : 1280; h ??= phone ? 780 : 720;
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'];
  const browser = await pw.chromium.launch({ args }); const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: dpr });
  await ctx.addInitScript(PAD); if (storage) await ctx.addInitScript((s) => { if (!localStorage.getItem('last-train-save')) localStorage.setItem('last-train-save', s); }, JSON.stringify(storage));
  const page = await ctx.newPage(); page.setDefaultTimeout(180000); const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|software|favicon|KHR_parallel|AudioContext was not/i.test(m.text())) errors.push(m.type() + ': ' + m.text().slice(0, 600)); }); page.on('pageerror', (e) => errors.push('page: ' + String(e.stack ?? e).slice(0, 900)));
  await page.goto(`${url}?${live ? '' : 'check=1&'}${query}`); await page.waitForFunction(() => window.__LT?.ready, null, { timeout: 170000 });
  const cdp = await ctx.newCDPSession(page); let n = 0;
  const T = { page, ctx, errors, cdp, ev: (f, a) => page.evaluate(f, a), step: (s) => page.evaluate((t) => window.__LT.step(t, null), s), state: () => page.evaluate(() => window.__LT.state()),
    touch: (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) }),
    pad: (a, b) => page.evaluate(([x, y]) => { window.__padOn(); window.__padSet(x, y); }, [a, b]),
    shot: async (name) => { if (!live) await page.evaluate(() => window.__LT.render()); const f = `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 80 }); return f; }, close: () => browser.close() };
  return T;
}

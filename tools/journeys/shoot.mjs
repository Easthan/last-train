#!/usr/bin/env node
// Photographs a journey place. Usage:
//   node tools/journeys/shoot.mjs <id> [--u 0.1,0.3,0.5] [--views L,R,X] [--size 640x360] [--out file.jpg] [--seed 1] [--low] [--enter land --exit sky] [--yaw 0 --pitch 0] [--check]
// Writes one contact sheet (rows = moments, columns = views) and prints numbers. --check fails on errors or leaks.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let esbuild; try { esbuild = require('esbuild'); } catch { esbuild = require('/tmp/lab/node_modules/esbuild'); }
const { chromium } = require('playwright');
const a = process.argv.slice(2), id = a[0], opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const us = opt('u', '0.02,0.15,0.3,0.45,0.6,0.75,0.9,0.98').split(',').map(Number), views = opt('views', 'L,R,X').split(',');
const [w, h] = opt('size', '640x360').split('x').map(Number), out = resolve(opt('out', `/tmp/shots/${id}.jpg`));
const js = (await esbuild.build({ entryPoints: [root + '/tools/journeys/lab.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', sourcemap: false, logLevel: 'error', plugins: [{ name: 'one', setup(b) { b.onResolve({ filter: /^the-places$/ }, () => ({ path: 'x', namespace: 'one' })); b.onLoad({ filter: /.*/, namespace: 'one' }, () => ({ contents: `import p from './${id}'; export const PLACES = [p];`, resolveDir: root + '/src/journeys/places', loader: 'ts' })); } }] })).outputFiles[0].text;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); const errors = [];
p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall')) errors.push(m.text().slice(0, 1500)); });
await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: js });
const args = [id, Number(opt('seed', 1)), a.includes('--low') ? 'low' : 'high', opt('enter'), opt('exit')];
try {
  console.log(JSON.stringify(await p.evaluate((x) => lab.open(...x), args)));
  await p.evaluate(([w, h, c, r]) => { const k = document.createElement('canvas'); k.width = w * c; k.height = h * r; window.sheet = k; }, [w, h, views.length, us.length]);
  let maxC = 0, maxT = 0;
  for (let r = 0; r < us.length; r++) for (let c = 0; c < views.length; c++) {
    const i = await p.evaluate(([u, v, w, h, c, r, y, pt]) => { const i = lab.shot(u, v, w, h, y, pt); const x = window.sheet.getContext('2d'); x.drawImage(document.querySelector('canvas'), c * w, r * h, w, h); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.font = '16px sans-serif'; const s = `u ${u} ${v}  ${i.calls} calls ${Math.round(i.tris / 1000)}k`; x.strokeText(s, c * w + 8, r * h + 20); x.fillText(s, c * w + 8, r * h + 20); return i; }, [us[r], views[c], w, h, c, r, Number(opt('yaw', 0)), Number(opt('pitch', 0))]);
    maxC = Math.max(maxC, i.calls); maxT = Math.max(maxT, i.tris);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from((await p.evaluate(() => window.sheet.toDataURL('image/jpeg', 0.86))).split(',')[1], 'base64'));
  console.log(JSON.stringify({ maxCalls: maxC, maxTris: maxT, out }));
  console.log('after leaving', JSON.stringify(await p.evaluate(() => lab.close())));
} catch (e) { errors.push(String(e)); }
if (errors.length) { console.log('ERRORS\n' + [...new Set(errors)].slice(0, 6).join('\n---\n')); process.exitCode = 1; }
await b.close();

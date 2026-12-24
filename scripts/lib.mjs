import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
const require = createRequire(import.meta.url); let count = 0;
export async function loadPlaywright() {
  for (const p of ['playwright', 'playwright-core']) try { return require(p); } catch { /* next */ }
  const root = execSync('npm root -g').toString().trim(); return require(root + '/playwright');
}
/** Start the game on a free port. --url plays a deployed build instead. */
export async function openGame({ url, width = 1280, height = 720, query = '', phone = false } = {}) {
  let server = null; const cache = `node_modules/.vite-${process.pid}-${count++}`;
  if (!url) { server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir: cache, optimizeDeps: { include: ['three', 'three-mesh-bvh', 'three/examples/jsm/utils/BufferGeometryUtils.js'] } }); await server.listen(); url = `http://127.0.0.1:${server.httpServer.address().port}/`; }
  const { chromium } = await loadPlaywright(); const opts = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--enable-precise-memory-info', '--js-flags=--expose-gc'] };
  let browser; try { browser = await chromium.launch(opts); } catch (e) { if (!existsSync('/opt/pw-browsers/chromium')) throw e; browser = await chromium.launch({ ...opts, executablePath: '/opt/pw-browsers/chromium' }); }
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }); const page = await ctx.newPage(); page.setDefaultTimeout(240000); const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); else if (/THREE\.|WebGL:|GL_INVALID/.test(m.text()) && m.type() === 'warning' && !/GPU stall|software/i.test(m.text())) errors.push('warning: ' + m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e))); const outside = new Set(); page.on('request', (r) => { const u = r.url(); if (!u.startsWith(url.split('?')[0].replace(/[^/]*$/, '')) && !/^(data|blob):/.test(u)) outside.add(u); });
  await page.goto(`${url}?check=1&${query}`); await page.waitForFunction(() => window.__LT?.ready, null, { timeout: 120000 });
  return { page, errors, outside, close: async () => { await browser.close(); await server?.close(); if (server) execSync(`rm -rf ${cache}`); } };
}

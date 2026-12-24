/** Words and buttons over the view. Few, quiet, and out of the way. */
import type { Game } from './game';
import { hash, rng } from './rng';
import type { WorldMeta } from './types';
import './hud.css';
const el = (tag: string, cls: string, parent: HTMLElement, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e; };
export class Hud {
  root: HTMLElement; private p: HTMLElement; private pText: HTMLElement; private pKey: HTMLElement; private cap: HTMLElement; private notes: HTMLElement; private map: HTMLElement; private skipB: HTMLElement; private title: HTMLElement | null = null; private last: string | null = null; private capT = 0; private menu: HTMLElement; mapOpen = false; private chosen: string | null = null;
  constructor(private g: Game) {
    this.root = el('div', 'hud', g.el); if (g.checking) this.root.dataset.check = '1'; const stick = el('div', 'stick', this.root), knob = el('i', '', stick); g.input.setStickUI(stick, knob);
    this.p = el('button', 'prompt', this.root); this.pKey = el('kbd', '', this.p); this.pText = el('span', '', this.p); this.p.onclick = () => g.input.press('use');
    this.cap = el('div', 'caption', this.root); this.notes = el('div', 'notes', this.root); this.map = el('div', 'panel map', this.root); this.menu = el('div', 'panel menu', this.root);
    const bar = el('div', 'bar', this.root); const mb = el('button', 'round', bar, ''); mb.setAttribute('aria-label', 'Route map'); mb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 18c5 0 3-11 8-11h4"/><circle cx="5" cy="18" r="2.2"/><circle cx="18.5" cy="7" r="2.2"/></svg>'; mb.onclick = () => this.toggleMap();
    const sb = el('button', 'round', bar); sb.setAttribute('aria-label', 'Settings'); sb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg>'; sb.onclick = () => this.toggleMenu();
    const j = el('button', 'round jump', this.root); j.setAttribute('aria-label', 'Jump'); j.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>'; j.onpointerdown = (e) => { e.preventDefault(); g.input.press('jump', true); }; j.onpointerup = j.onpointercancel = j.onpointerleave = () => g.input.press('jump', false);
    this.skipB = el('button', 'skip', this.root, 'Skip this journey'); this.skipB.onclick = () => g.travel.skip(); const dev = () => { this.root.dataset.device = g.input.device; this.pKey.textContent = g.input.device === 'pad' ? 'X' : 'E'; }; g.input.onDevice = dev; dev();
  }
  prompt(t: string | null) { if (this.mapOpen || this.menu.classList.contains('on')) t = null; if (t === this.last) return; this.last = t; this.p.classList.toggle('on', !!t); if (t) this.pText.textContent = t; }
  /** Large words at the foot of the view, as on arriving somewhere. */
  caption(title: string, line = '', seconds = 6) { this.cap.innerHTML = ''; el('h2', '', this.cap, title); if (line) el('p', '', this.cap, line); this.cap.classList.add('on'); this.capT = seconds; }
  /** One short line: what just happened, or what someone says. */
  note(text: string, seconds = 5) { const n = el('div', 'note', this.notes, text); requestAnimationFrame(() => n.classList.add('on')); setTimeout(() => { n.classList.remove('on'); setTimeout(() => n.remove(), 700); }, seconds * 1000); while (this.notes.children.length > 3) this.notes.firstChild!.remove(); }
  secret(title: string, n: number, of: number) { this.note(`✦ ${title} · ${n} of ${of}`, 7); }
  update(dt: number) { if (this.capT > 0 && (this.capT -= dt) <= 0) this.cap.classList.remove('on'); this.skipB.classList.toggle('on', this.g.travel.canSkip); }
  back() { if (this.mapOpen) this.toggleMap(); else this.toggleMenu(); }
  private lock() { const open = this.mapOpen || this.menu.classList.contains('on') || !!this.title; this.g.input.enabled = !open; if (open) this.g.input.releasePointer(); this.root.classList.toggle('open', open); }
  toggleMap() { if (this.title) return; this.menu.classList.remove('on'); this.mapOpen = !this.mapOpen; this.map.classList.toggle('on', this.mapOpen); if (this.mapOpen) { this.chosen = null; this.drawMap(); } this.lock(); }
  private drawMap() {
    const g = this.g, save = g.save.data, here = g.travel.space.id, list = g.worlds.filter((w) => !w.hidden || g.save.get('reveal:' + w.id, false)), m = this.map; m.innerHTML = '';
    const tall = innerHeight > innerWidth, W = tall ? 620 : 1000, H = tall ? 860 : 600, pos = layout(list, W, H, tall), at = (id: string) => pos.get(id); const c = this.chosen ? list.find((w) => w.id === this.chosen) : undefined;
    const pathOf = (a: [number, number], b: [number, number]) => { const mx = (a[0] + b[0]) / 2; return `M${a[0]} ${a[1]}C${mx} ${a[1]} ${mx} ${b[1]} ${b[0]} ${b[1]}`; };
    const seen = (w: WorldMeta) => !!save.visited[w.id]; let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Route map"><defs><radialGradient id="gl"><stop offset="0" stop-color="#ffd48a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd48a" stop-opacity="0"/></radialGradient></defs>`;
    const order = [...list].sort((a, b) => at(a.id)![0] - at(b.id)![0]); order.forEach((w, i) => { const near = order.slice(i + 1).sort((p, q) => d2(at(w.id)!, at(p.id)!) - d2(at(w.id)!, at(q.id)!)).slice(0, 2); for (const n of near) s += `<path class="line" d="${pathOf(at(w.id)!, at(n.id)!)}"/>`; });
    for (const k of Object.keys(save.journeys)) { const [a, b] = k.split('>'); if (at(a) && at(b)) s += `<path class="ridden" d="${pathOf(at(a)!, at(b)!)}"/>`; }
    if (c && at(here)) s += `<path class="next" d="${pathOf(at(here)!, at(c.id)!)}"/>`; s += '</svg>';
    const board = el('div', 'board', m); board.innerHTML = s; const svg = board.firstChild as SVGSVGElement;
    for (const w of list) {
      const [x, y] = at(w.id)!, b = el('button', 'stop' + (seen(w) ? ' seen' : '') + (w.id === here ? ' here' : '') + (w.id === this.chosen ? ' sel' : ''), board); b.style.left = (x / W) * 100 + '%'; b.style.top = (y / H) * 100 + '%'; b.style.setProperty('--a', w.colors[1]); b.style.setProperty('--b', w.colors[2]); el('i', '', b); el('span', '', b, w.name); b.onclick = () => { this.chosen = w.id; this.drawMap(); };
    } void svg;
    const f = el('div', 'foot', m), w = c ?? list.find((x) => x.id === here); const tx = el('div', 'about', f);
    if (w) { el('h2', '', tx, w.name); el('p', '', tx, w.tagline); const n = save.secrets[w.id]?.length ?? 0; if (seen(w)) el('small', '', tx, w.secrets ? `${n} of ${w.secrets} secrets found` : 'Visited'); }
    const act = el('div', 'act', f); const go = el('button', 'go', act) as HTMLButtonElement; const docked = g.travel.state === 'docked', ok = docked && g.inTrain && !!c && c.id !== here; go.disabled = !ok;
    go.textContent = !docked ? 'The train is moving' : !g.inTrain ? 'Board the train to travel' : !c || c.id === here ? 'Choose a station' : 'Depart'; go.onclick = () => { if (!c) return; this.toggleMap(); g.travel.depart(c.id); }; el('button', 'close', act, 'Close').onclick = () => this.toggleMap();
  }
  private toggleMenu() {
    if (this.title) return; if (this.mapOpen) this.toggleMap(); const on = this.menu.classList.toggle('on'), g = this.g, s = g.save.data.settings, m = this.menu; m.innerHTML = ''; this.lock(); if (!on) return; const box = el('div', 'box', m); el('h2', '', box, 'Settings');
    const row = (label: string, v: number, min: number, max: number, fn: (v: number) => void) => { const r = el('label', 'row', box, label), i = document.createElement('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.05'; i.value = String(v); i.oninput = () => { fn(Number(i.value)); g.save.touch(); }; r.appendChild(i); };
    row('Volume', s.volume, 0, 1, (v) => { s.volume = v; g.audio.setVolume('master', v); }); row('Music', s.music, 0, 1, (v) => { s.music = v; g.audio.setVolume('music', v); }); row('Look speed', s.sensitivity, 0.3, 2.5, (v) => { s.sensitivity = v; g.input.sensitivity = v; });
    const pick = (label: string, opts: [string, string][], cur: string, fn: (v: string) => void) => { const r = el('label', 'row', box, label), q = document.createElement('select'); for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = v === cur; q.appendChild(o); } q.onchange = () => { fn(q.value); g.save.touch(); }; r.appendChild(q); };
    pick('Look up and down', [['0', 'Normal'], ['1', 'Inverted']], s.invertY ? '1' : '0', (v) => { s.invertY = v === '1'; g.input.invertY = s.invertY; }); pick('Detail (after reload)', [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']], s.quality, (v) => { s.quality = v as 'auto'; });
    el('p', 'keys', box, g.input.device === 'touch' ? 'Left thumb walks, push further to run. Right thumb looks. Tap a label to use things.' : g.input.device === 'pad' ? 'Left stick walks, right stick looks. A jumps, X uses, R2 runs, View opens the map.' : 'WASD walks, Shift runs, Space jumps, C dives, E uses, M opens the map.');
    const act = el('div', 'act', box); if (document.documentElement.requestFullscreen) el('button', 'close', act, 'Full screen').onclick = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); };
    let sure = false; const rs = el('button', 'close', act, 'Start over'); rs.onclick = () => { if (!sure) { sure = true; rs.textContent = 'Erase progress?'; return; } g.save.reset(); g.save.flush(); location.reload(); }; el('button', 'go', act, 'Back to the train').onclick = () => this.toggleMenu();
  }
  /** Opening words over the moving train. Resolves on the first touch or key. */
  showTitle(again: boolean): Promise<void> {
    const t = (this.title = el('div', 'title', this.root)); el('h1', '', t, 'The Last Train'); el('p', '', t, again ? 'Your seat is still warm.' : 'It stops everywhere, once more.'); const b = el('button', 'go', t, again ? 'Ride on' : 'Come aboard'); this.lock();
    return new Promise((ok) => { const go = () => { removeEventListener('keydown', key); this.title = null; t.classList.add('off'); setTimeout(() => t.remove(), 1500); this.lock(); ok(); }, key = (e: KeyboardEvent) => { if (['Enter', 'Space', 'KeyE'].includes(e.code)) go(); }; b.onclick = go; addEventListener('keydown', key); const pad = setInterval(() => { if (!this.title) clearInterval(pad); else if (navigator.getGamepads?.().some((p) => p?.buttons.some((x) => x.pressed))) { clearInterval(pad); go(); } }, 100); });
  }
}
const d2 = (a: [number, number], b: [number, number]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
/** Spread the stations: start from each world's own spot (or its name), then push apart. */
function layout(list: WorldMeta[], W: number, H: number, tall: boolean) {
  const pad = tall ? 70 : 80, pts = list.map((w) => { const r = rng(hash(w.id) ^ 0x51), m = w.map ?? [r(), r()]; const [u, v] = tall ? [m[1], m[0]] : m; return [pad + u * (W - pad * 2), pad * 0.7 + v * (H - pad * 1.7)] as [number, number]; }), min = Math.sqrt((W * H) / Math.max(4, list.length)) * 0.82;
  for (let k = 0; k < 160; k++) for (let i = 0; i < pts.length; i++) { for (let j = 0; j < i; j++) { let dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1]; const d = Math.hypot(dx, dy * 1.5) || 1; if (d < min) { const f = ((min - d) / d) * 0.25; dx *= f; dy *= f; pts[i][0] += dx; pts[i][1] += dy; pts[j][0] -= dx; pts[j][1] -= dy; } } pts[i][0] = Math.min(W - pad, Math.max(pad, pts[i][0])); pts[i][1] = Math.min(H - pad, Math.max(pad * 0.6, pts[i][1])); }
  return new Map(list.map((w, i) => [w.id, pts[i]]));
}

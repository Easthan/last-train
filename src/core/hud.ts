/** Words and buttons over the view. Few, quiet, and out of the way. */
import type { Game } from './game';
import { Guide } from './guide';
import { hash, rng } from './rng';
import type { WorldMeta } from './types';
import './hud.css';
const el = (tag: string, cls: string, parent: HTMLElement, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e; };
export class Hud {
  root: HTMLElement; private p: HTMLElement; private pText: HTMLElement; private pKey: HTMLElement; private cap: HTMLElement; private notes: HTMLElement; private map: HTMLElement; private skipB: HTMLElement; private actB: HTMLElement; private diveB: HTMLElement; private title: HTMLElement | null = null; private last: string | null = null; private capT = 0; private menu: HTMLElement; mapOpen = false; private chosen: string | null = null;
  constructor(private g: Game) {
    this.root = el('div', 'hud', g.el); if (g.checking) this.root.dataset.check = '1'; const stick = el('div', 'stick', this.root), knob = el('i', '', stick); g.input.setStickUI(stick, knob);
    this.p = el('button', 'prompt', this.root); this.pKey = el('kbd', '', this.p); this.pText = el('span', '', this.p); this.p.onclick = () => g.input.press('use');
    this.cap = el('div', 'caption', this.root); this.notes = el('div', 'notes', this.root); this.map = el('div', 'panel map', this.root); this.menu = el('div', 'panel menu', this.root);
    const bar = el('div', 'bar', this.root); const mb = el('button', 'round', bar, ''); mb.setAttribute('aria-label', 'Route map'); mb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 18c5 0 3-11 8-11h4"/><circle cx="5" cy="18" r="2.2"/><circle cx="18.5" cy="7" r="2.2"/></svg>'; mb.onclick = () => this.toggleMap();
    const sb = el('button', 'round', bar); sb.setAttribute('aria-label', 'Settings'); sb.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/></svg>'; sb.onclick = () => this.toggleMenu();
    const j = el('button', 'round jump', this.root); j.setAttribute('aria-label', 'Jump'); j.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg>'; j.onpointerdown = (e) => { e.preventDefault(); g.input.press('jump', true); }; j.onpointerup = j.onpointercancel = j.onpointerleave = () => g.input.press('jump', false);
    addEventListener('resize', () => { if (this.mapOpen) this.drawMap(true); });
    this.diveB = el('button', 'round dive', this.root); this.diveB.setAttribute('aria-label', 'Go down'); this.diveB.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 10l6 6 6-6"/></svg>'; this.diveB.onpointerdown = (e) => { e.preventDefault(); g.input.dive(true); }; this.diveB.onpointerup = this.diveB.onpointercancel = this.diveB.onpointerleave = () => g.input.dive(false);
    this.actB = el('button', 'action', this.root); const ak = el('kbd', '', this.actB, 'Q'); el('span', '', this.actB); this.actB.onclick = () => g.input.press('alt');
    this.guide = new Guide(g, el('div', 'hint', this.root), mb);
    this.skipB = el('button', 'skip', this.root, 'Skip this journey'); this.skipB.onclick = () => g.travel.skip(); const dev = () => { this.root.dataset.device = g.input.device; this.pKey.textContent = g.input.device === 'pad' ? 'X' : 'E'; ak.textContent = g.input.device === 'pad' ? 'Y' : 'Q'; }; g.input.onDevice = dev; dev();
  }
  prompt(t: string | null) { if (this.mapOpen || this.menu.classList.contains('on')) t = null; if (t === this.last) return; this.last = t; this.p.classList.toggle('on', !!t); if (t) this.pText.textContent = t; }
  /** Large words at the foot of the view, as on arriving somewhere. */
  caption(title: string, line = '', seconds = 6) { this.cap.innerHTML = ''; el('h2', '', this.cap, title); if (line) el('p', '', this.cap, line); this.cap.classList.add('on'); this.capT = seconds; }
  /** One short line: what just happened, or what someone says. */
  note(text: string, seconds = 5) { const n = el('div', 'note', this.notes, text); requestAnimationFrame(() => n.classList.add('on')); setTimeout(() => { n.classList.remove('on'); setTimeout(() => n.remove(), 700); }, seconds * 1000); while (this.notes.children.length > 3) this.notes.firstChild!.remove(); }
  secret(title: string, n: number, of: number) { this.note(`✦ ${title} · ${n} of ${of}`, 7); }
  private guide!: Guide;
  private lastAct: string | null = null;
  update(dt: number) { this.steer(); this.guide.update(dt); const g = this.g, a = g.player.aboard || g.inTrain ? null : g.travel.space.currentAction, t = a ? (typeof a.label === 'function' ? a.label() : a.label) : null; if (t !== this.lastAct) { this.lastAct = t; this.actB.classList.toggle('on', !!t); if (t) this.actB.lastChild!.textContent = t; } this.diveB.classList.toggle('on', g.player.mode !== 'walk'); if (this.capT > 0 && (this.capT -= dt) <= 0) this.cap.classList.remove('on'); this.skipB.classList.toggle('on', this.g.travel.canSkip); }
  back() { if (this.mapOpen) this.toggleMap(); else this.toggleMenu(); }
  private lock() { const open = this.mapOpen || this.menu.classList.contains('on') || !!this.title; const was = this.g.input.enabled; this.g.input.enabled = !open; if (open) this.g.input.releasePointer(); else if (!was) { (document.activeElement as HTMLElement | null)?.blur?.(); this.g.input.grabPointer(); } this.root.classList.toggle('open', open); }
  toggleMap() { if (this.title) return; this.menu.classList.remove('on'); this.mapOpen = !this.mapOpen; this.map.classList.toggle('on', this.mapOpen); if (this.mapOpen) { this.chosen = null; this.drawMap(); } this.lock(); }
  private stops: { id: string; x: number; y: number }[] = [];
  private drawMap(keep = false) {
    const g = this.g, save = g.save.data, here = g.travel.space.id, list = g.worlds.filter((w) => !w.hidden || g.save.get('reveal:' + w.id, false)), m = this.map, was = m.querySelector('.scroll')?.scrollTop ?? 0; m.innerHTML = '';
    const scroll = el('div', 'scroll', m), foot = el('div', 'foot', m), W = m.clientWidth || innerWidth, room = Math.max(180, (m.clientHeight || innerHeight) - (W < 700 ? 196 : innerHeight < 500 ? 84 : 126)), pos = layout(list, W, room), H = pos.height, at = (id: string) => pos.at.get(id);
    this.stops = list.map((w) => ({ id: w.id, x: at(w.id)![0], y: at(w.id)![1] })); const c = this.chosen ? list.find((w) => w.id === this.chosen) : undefined, seen = (w: WorldMeta) => !!save.visited[w.id];
    const pathOf = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return Math.abs(dx) > Math.abs(dy) ? `M${a[0]} ${a[1]}C${a[0] + dx / 2} ${a[1]} ${a[0] + dx / 2} ${b[1]} ${b[0]} ${b[1]}` : `M${a[0]} ${a[1]}C${a[0]} ${a[1] + dy / 2} ${b[0]} ${a[1] + dy / 2} ${b[0]} ${b[1]}`; };
    let s = `<svg width="${W}" height="${H}" aria-hidden="true">`; for (const [i, j] of tree(this.stops)) s += `<path class="line" d="${pathOf([this.stops[i].x, this.stops[i].y], [this.stops[j].x, this.stops[j].y])}"/>`;
    for (const k of Object.keys(save.journeys)) { const [p, q] = k.split('>'); if (at(p) && at(q)) s += `<path class="ridden" d="${pathOf(at(p)!, at(q)!)}"/>`; }
    if (c && at(here) && c.id !== here) s += `<path class="next" d="${pathOf(at(here)!, at(c.id)!)}"/>`; s += '</svg>';
    const board = el('div', 'board', scroll); board.style.height = H + 'px'; board.innerHTML = s;
    for (const w of list) { const [x, y] = at(w.id)!, b = el('button', 'stop' + (seen(w) ? ' seen' : '') + (w.id === here ? ' here' : '') + (w.id === this.chosen ? ' sel' : ''), board); b.style.left = x + 'px'; b.style.top = y + 'px'; b.innerHTML = roundel(w); el('span', '', b, w.name); b.onclick = () => this.choose(w.id); }
    const w = c ?? list.find((x) => x.id === here), tx = el('div', 'about', foot);
    if (w) { el('h2', '', tx, w.name); el('p', '', tx, w.tagline); const n = save.secrets[w.id]?.length ?? 0, done = Object.keys(save.visited).filter((k) => at(k)).length; el('small', '', tx, seen(w) ? (w.secrets ? `${n} of ${w.secrets} secrets found` : 'Visited') : w === c ? 'Not yet visited' : `${done} of ${list.length} stations visited`); }
    const act = el('div', 'act', foot), go = el('button', 'go', act) as HTMLButtonElement, docked = g.travel.state === 'docked', ok = docked && g.inTrain && !!c && c.id !== here; go.disabled = !ok;
    go.textContent = !docked ? 'The train is moving' : !g.inTrain ? 'Board the train to travel' : !c || c.id === here ? 'Choose a station' : 'Depart'; go.onclick = () => this.leave(); el('button', 'close', act, 'Close').onclick = () => this.toggleMap();
    if (keep) scroll.scrollTop = was; else { const p = at(here); if (p) scroll.scrollTop = p[1] - room / 2; }
  }
  private choose(id: string) { this.chosen = id; this.drawMap(true); const p = this.stops.find((s) => s.id === id), sc = this.map.querySelector('.scroll'); if (p && sc && (p.y < sc.scrollTop + 60 || p.y > sc.scrollTop + sc.clientHeight - 90)) sc.scrollTo({ top: p.y - sc.clientHeight / 2 }); }
  private leave() { const id = this.chosen; if (!id || !this.g.inTrain || this.g.travel.state !== 'docked' || id === this.g.travel.space.id) return; this.toggleMap(); this.g.travel.depart(id); }
  private steerMenu(n: { x: number; y: number; ok: boolean }) {
    const f = [...this.menu.querySelectorAll<HTMLElement>('input,select,button')], cur = document.activeElement as HTMLElement, i = f.indexOf(cur); if (n.y) f[(Math.max(0, i) + (i < 0 ? 0 : n.y) + f.length) % f.length].focus();
    if (n.x && i >= 0) { if (cur instanceof HTMLInputElement) { cur.value = String(Number(cur.value) + n.x * 0.1); cur.dispatchEvent(new Event('input')); } else if (cur instanceof HTMLSelectElement) { cur.selectedIndex = Math.min(cur.options.length - 1, Math.max(0, cur.selectedIndex + n.x)); cur.dispatchEvent(new Event('change')); } else f[(i + n.x + f.length) % f.length].focus(); }
    if (n.ok && cur instanceof HTMLButtonElement && this.g.input.device === 'pad') cur.click();
  }
  /** Arrow keys and gamepad move over the map. */
  private steer() {
    const n = this.g.input.menu; if (this.menu.classList.contains('on')) { this.steerMenu(n); return; } if (!this.mapOpen) return; if (n.ok) { this.leave(); return; } if (!n.x && !n.y) return;
    const from = this.stops.find((s) => s.id === (this.chosen ?? this.g.travel.space.id)) ?? this.stops[0]; let best: string | null = null, score = 1e9;
    for (const s of this.stops) { const dx = s.x - from.x, dy = s.y - from.y, along = dx * n.x + dy * n.y; if (s === from || along < 8) continue; const k = along + Math.abs(dx * n.y - dy * n.x) * 2.2; if (k < score) { score = k; best = s.id; } } if (best) this.choose(best);
  }
  private toggleMenu() {
    if (this.title) return; if (this.mapOpen) this.toggleMap(); const on = this.menu.classList.toggle('on'), g = this.g, s = g.save.data.settings, m = this.menu; m.innerHTML = ''; this.lock(); if (!on) return; const box = el('div', 'box', m); el('h2', '', box, 'Settings');
    const row = (label: string, v: number, min: number, max: number, fn: (v: number) => void) => { const r = el('label', 'row', box, label), i = document.createElement('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = '0.05'; i.value = String(v); i.oninput = () => { fn(Number(i.value)); g.save.touch(); }; r.appendChild(i); };
    row('Volume', s.volume, 0, 1, (v) => { s.volume = v; g.audio.setVolume('master', v); }); row('Music', s.music, 0, 1, (v) => { s.music = v; g.audio.setVolume('music', v); }); row('Look speed', s.sensitivity, 0.3, 2.5, (v) => { s.sensitivity = v; g.input.sensitivity = v; });
    const pick = (label: string, opts: [string, string][], cur: string, fn: (v: string) => void) => { const r = el('label', 'row', box, label), q = document.createElement('select'); for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = v === cur; q.appendChild(o); } q.onchange = () => { fn(q.value); g.save.touch(); }; r.appendChild(q); };
    pick('Look up and down', [['0', 'Normal'], ['1', 'Inverted']], s.invertY ? '1' : '0', (v) => { s.invertY = v === '1'; g.input.invertY = s.invertY; }); pick('Detail (after reload)', [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']], s.quality, (v) => { s.quality = v as 'auto'; });
    el('p', 'keys', box, g.input.device === 'touch' ? 'Left thumb walks, push further to run. Right thumb looks. Tap a label to use things, the arrow to jump.' : g.input.device === 'pad' ? 'Left stick walks, right stick looks. A jumps, X uses, R2 runs, View opens the map.' : 'WASD walks, Shift runs, Space jumps, C dives, E uses, Q does what the place allows, M opens the map.');
    const act = el('div', 'act', box); if (document.documentElement.requestFullscreen) el('button', 'close', act, 'Full screen').onclick = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); };
    let sure = false; const rs = el('button', 'close', act, 'Start over'); rs.onclick = () => { if (!sure) { sure = true; rs.textContent = 'Erase progress?'; return; } g.save.reset(); g.save.flush(); location.reload(); }; el('button', 'go', act, 'Back to the game').onclick = () => this.toggleMenu();
  }
  /** Opening words over the moving train. Resolves on the first touch or key. */
  showTitle(again: boolean): Promise<void> {
    document.getElementById('boot')?.remove(); const t = (this.title = el('div', 'title', this.root)); el('h1', '', t, 'The Last Train'); el('p', '', t, again ? 'Your seat is still warm.' : 'It stops everywhere, once more.'); const b = el('button', 'go', t, again ? 'Ride on' : 'Come aboard'); this.lock();
    return new Promise((ok) => { const go = () => { removeEventListener('keydown', key); this.title = null; t.classList.add('off'); setTimeout(() => t.remove(), 1500); this.lock(); ok(); }, key = (e: KeyboardEvent) => { if (['Enter', 'Space', 'KeyE'].includes(e.code)) go(); }; b.onclick = go; addEventListener('keydown', key); const pad = setInterval(() => { if (!this.title) clearInterval(pad); else if (navigator.getGamepads?.().some((p) => p?.buttons.some((x) => x.pressed))) { clearInterval(pad); go(); } }, 100); });
  }
}
type P2 = [number, number];
/** Stations in loose rows: near their own spot on the map, never overlapping however many there are. */
function layout(list: WorldMeta[], W: number, room: number): { at: Map<string, P2>; height: number } {
  const phone = W < 700 || innerHeight < 500, sx = phone ? 92 : 136, sy = phone ? 96 : 108, n = list.length, pad = phone ? 10 : 46, inner = W - pad * 2, most = Math.max(2, Math.floor(inner / sx)), cols = Math.min(most, Math.max(2, Math.ceil(Math.sqrt((n * inner * sy) / (Math.max(room, sy) * sx))))), rows = Math.ceil(n / cols), height = Math.max(room, rows * sy + 30);
  const want = list.map((w) => { const r = rng(hash(w.id) ^ 0x51); return { id: w.id, u: w.map?.[0] ?? r(), v: w.map?.[1] ?? r(), r }; }).sort((a, b) => a.v - b.v), at = new Map<string, P2>(), ch = (height - 20) / rows;
  for (let j = 0; j < rows; j++) { const row = want.slice(Math.floor((j * n) / rows), Math.floor(((j + 1) * n) / rows)).sort((a, b) => a.u - b.u), cw = inner / row.length; row.forEach((w, i) => { const jx = Math.max(0, cw - sx) * 0.42, jy = Math.max(0, ch - sy) * 0.42 + (cw > sx * 1.2 ? 8 : 0); at.set(w.id, [Math.round(pad + (i + 0.5) * cw + (w.r() * 2 - 1) * jx), Math.round(10 + (j + 0.42) * ch + (w.r() * 2 - 1) * jy)]); }); }
  return { at, height };
}
/** Shortest set of lines that reaches every station. */
function tree(s: { x: number; y: number }[]): P2[] {
  const out: P2[] = [], from = s.map(() => 0), d = s.map((p) => (s[0] ? Math.hypot(p.x - s[0].x, p.y - s[0].y) : 0)), inn = s.map((_, i) => i === 0);
  for (let k = 1; k < s.length; k++) { let b = -1; for (let i = 0; i < s.length; i++) if (!inn[i] && (b < 0 || d[i] < d[b])) b = i; inn[b] = true; out.push([from[b], b]); for (let i = 0; i < s.length; i++) { const e = Math.hypot(s[i].x - s[b].x, s[i].y - s[b].y); if (!inn[i] && e < d[i]) { d[i] = e; from[i] = b; } } } return out;
}
/** A little enamel picture of each world, painted from its three colours. */
function roundel(w: WorldMeta): string {
  const r = rng(hash(w.id)), [a, b, c] = w.colors, id = 'r' + hash(w.id).toString(36), sun = [r.range(12, 36), r.range(11, 20)], ridge = (y: number, h: number) => { let p = `M0 48V${y}`; for (let x = 0; x <= 48; x += 6) p += `L${x} ${(y - h * r()).toFixed(1)}`; return p + 'V48Z'; };
  return `<svg class="rd" viewBox="0 0 48 48" aria-hidden="true"><clipPath id="${id}"><circle cx="24" cy="24" r="21"/></clipPath><g clip-path="url(#${id})"><rect width="48" height="48" fill="${a}"/><circle cx="${sun[0]}" cy="${sun[1]}" r="${r.range(3, 7.5).toFixed(1)}" fill="${c}"/><path d="${ridge(34, 14)}" fill="${b}" opacity=".55"/><path d="${ridge(41, 9)}" fill="${b}"/></g><circle class="rim" cx="24" cy="24" r="21.6"/></svg>`;
}

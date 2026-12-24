/** One set of intentions from touch, mouse + keyboard, gamepad, or a script. */
export class Input {
  /** -1..1: x right, y forward. */
  move = { x: 0, y: 0 };
  /** Radians to turn this frame. */
  look = { x: 0, y: 0 };
  jump = false; sprint = false; down = false;
  /** True only on the frame it was pressed. */
  pressed = { jump: false, use: false, map: false, back: false, alt: false };
  /** Which kind of device was last used, for prompts. */
  device: 'keys' | 'touch' | 'pad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  /** Steps over a panel, from arrow keys or gamepad; works while the game itself is not taking input. */
  menu = { x: 0, y: 0, ok: false };
  private menuT = 0;
  sensitivity = 1; invertY = false;
  /** Off while a panel is open. */
  enabled = true;
  /** Scripted input for the check: when set, it replaces the devices. */
  script: { x?: number; y?: number; lookX?: number; lookY?: number; jump?: boolean; sprint?: boolean; down?: boolean; use?: boolean; alt?: boolean } | null = null;
  onDevice?: (d: Input['device']) => void;

  private keys = new Set<string>(); private hits = new Set<string>();
  private lx = 0; private ly = 0;
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private looker: { id: number; x: number; y: number; moved: number; t: number } | null = null;
  /** Thumb speed in pixels a millisecond, smoothed. */
  private speed = 0;
  private calm = 0; private locked = false;
  private padPrev: boolean[] = [];
  private ui: { base: HTMLElement; knob: HTMLElement } | null = null;
  private jumpHeld = false; private downHeld = false; private dragging = false;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      const t = e.target as HTMLInputElement; if (t?.tagName === 'INPUT' && t.type === 'text') return; const onButton = !this.enabled && t?.tagName === 'BUTTON';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (['Space', 'Tab'].includes(e.code) && this.enabled)) e.preventDefault();
      if (onButton && ['Enter', 'Space'].includes(e.code)) return;
      if (!e.repeat) this.hits.add(e.code); this.keys.add(e.code); this.use('keys');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.stick = null; this.looker = null; this.jumpHeld = this.downHeld = false; this.showStick(false); });
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') { this.use('touch'); this.touchStart(e); el.setPointerCapture(e.pointerId); return; }
      this.use('keys'); if (!this.enabled) return;
      this.dragging = true; el.setPointerCapture(e.pointerId);
      try { const p = el.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* dragging still works */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') { this.touchMove(e); return; }
      const lock = !!document.pointerLockElement; if (lock !== this.locked) { this.locked = lock; this.calm = performance.now() + 60; return; } if (e.timeStamp < this.calm) return; // browsers report a leap as the pointer is captured
      if (document.pointerLockElement === el || this.dragging) { this.lx += clampMove(e.movementX) * 0.0022; this.ly += clampMove(e.movementY) * 0.0022; }
    });
    const up = (e: PointerEvent) => { this.dragging = false; if (this.stick?.id === e.pointerId) { this.stick = null; this.showStick(false); } if (this.looker?.id === e.pointerId) this.looker = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private use(d: Input['device']) { if (this.device !== d) { this.device = d; this.onDevice?.(d); } }
  setStickUI(base: HTMLElement, knob: HTMLElement) { this.ui = { base, knob }; }
  private showStick(on: boolean) { if (!this.ui) return; this.ui.base.classList.toggle('on', on); if (on && this.stick) { this.ui.base.style.left = this.stick.x + 'px'; this.ui.base.style.top = this.stick.y + 'px'; this.ui.knob.style.transform = ''; } }
  private touchStart(e: PointerEvent) {
    if (e.clientX < innerWidth * 0.45 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.showStick(true); }
    else if (!this.looker) this.looker = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, t: e.timeStamp }, this.speed = 0;
  }
  private touchMove(e: PointerEvent) {
    if (this.stick?.id === e.pointerId) {
      const s = this.stick, R = 54; let dx = e.clientX - s.x, dy = e.clientY - s.y; const l = Math.hypot(dx, dy);
      // The base follows a thumb that slides past the edge, so it never runs out of reach.
      if (l > R) { s.x += dx - (dx / l) * R; s.y += dy - (dy / l) * R; dx *= R / l; dy *= R / l; if (this.ui) { this.ui.base.style.left = s.x + 'px'; this.ui.base.style.top = s.y + 'px'; } }
      s.dx = dx / R; s.dy = dy / R; if (this.ui) this.ui.knob.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (this.looker?.id === e.pointerId) {
      const k = 2.9 / Math.min(innerWidth, 700), dx = e.clientX - this.looker.x, dy = e.clientY - this.looker.y;
      const dt = Math.max(1, e.timeStamp - this.looker.t), sp = Math.hypot(dx, dy) / dt; this.speed += (sp - this.speed) * (1 - Math.exp(-dt / 40)); this.looker.t = e.timeStamp; const boost = 1 + Math.min(1.1, this.speed / 1.7);
      this.lx += dx * k * boost; this.ly += dy * k * boost; this.looker.x = e.clientX; this.looker.y = e.clientY;
    }
  }
  dive(held: boolean) { this.downHeld = held; }
  /** Take the mouse back for looking (after a panel closes). */
  grabPointer() { if (this.device !== 'keys' || !matchMedia('(pointer: fine)').matches) return; try { (this.el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* a click will do it */ } }
  /** On-screen buttons call this. */
  press(name: keyof Input['pressed'], held?: boolean) { if (name === 'jump') this.jumpHeld = !!held; if (held !== false) this.hits.add('ui:' + name); }

  poll(dt: number) {
    const k = this.keys, h = this.hits, on = (...c: string[]) => c.some((x) => k.has(x)), hit = (...c: string[]) => c.some((x) => h.has(x));
    let x = 0, y = 0;
    if (on('KeyD', 'ArrowRight')) x++; if (on('KeyA', 'ArrowLeft')) x--; if (on('KeyW', 'ArrowUp')) y++; if (on('KeyS', 'ArrowDown')) y--;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.sprint = on('ShiftLeft', 'ShiftRight'); this.jump = on('Space') || this.jumpHeld; this.down = on('KeyC') || this.downHeld;
    if (this.stick) {
      const { dx, dy } = this.stick, m = Math.hypot(dx, dy), dead = 0.12, g = m < dead ? 0 : ((m - dead) / (1 - dead)) / m;
      x = dx * g; y = -dy * g; if (m > 0.93) this.sprint = true;
    }
    this.menuT -= dt; this.menu = { x: +hit('ArrowRight', 'KeyD') - +hit('ArrowLeft', 'KeyA'), y: +hit('ArrowDown', 'KeyS') - +hit('ArrowUp', 'KeyW'), ok: hit('Enter', 'KeyE') };
    let use = hit('KeyE', 'Enter', 'KeyF', 'ui:use'), map = hit('KeyM', 'ui:map') || (this.enabled && hit('Tab')), back = hit('Escape', 'ui:back'), jp = hit('Space', 'ui:jump'), alt = hit('KeyQ', 'KeyR', 'ui:alt');
    const pad = navigator.getGamepads?.()?.find((p) => p?.connected && p.mapping === 'standard');
    if (pad) {
      const ax = (i: number) => { const v = pad.axes[i] ?? 0, a = Math.abs(v); return a < 0.14 ? 0 : (Math.sign(v) * (a - 0.14)) / 0.86; };
      const b = pad.buttons.map((q) => q.pressed), p = (i: number) => b[i] && !this.padPrev[i];
      if (ax(0) || ax(1)) { x = ax(0); y = -ax(1); this.use('pad'); }
      const rx = ax(2), ry = ax(3); if (rx || ry) { this.lx += Math.sign(rx) * rx * rx * 2.9 * dt; this.ly += Math.sign(ry) * ry * ry * 2.1 * dt; this.use('pad'); }
      this.jump ||= b[0]; this.sprint ||= b[10] || b[7]; this.down ||= b[6] || b[11];
      const mx = ax(0) + (b[15] ? 1 : 0) - (b[14] ? 1 : 0), my = ax(1) + (b[13] ? 1 : 0) - (b[12] ? 1 : 0); if (Math.hypot(mx, my) < 0.4) this.menuT = 0; else if (this.menuT <= 0) { this.menuT = 0.28; if (Math.abs(mx) > Math.abs(my)) this.menu.x = Math.sign(mx); else this.menu.y = Math.sign(my); } this.menu.ok ||= p(0) || p(2);
      jp ||= p(0); use ||= p(2); back ||= p(9) || (!this.enabled && p(1)); alt ||= p(3); map ||= p(8); if (b.some(Boolean)) this.use('pad');
      this.padPrev = b;
    }
    this.look.x = this.lx * this.sensitivity; this.look.y = this.ly * this.sensitivity * (this.invertY ? -1 : 1); this.lx = this.ly = 0;
    this.move.x = x; this.move.y = y;
    this.pressed = { jump: jp, use, map, back, alt }; h.clear();
    const s = this.script;
    if (s) {
      this.move.x = s.x ?? 0; this.move.y = s.y ?? 0; this.look.x = (s.lookX ?? 0) * dt; this.look.y = (s.lookY ?? 0) * dt;
      this.sprint = !!s.sprint; this.down = !!s.down; this.pressed.jump = !!s.jump && !this.jump; this.jump = !!s.jump;
      this.pressed.use = !!s.use; this.pressed.alt = !!s.alt; s.use = false; s.alt = false;
    }
    if (!this.enabled) { this.move.x = this.move.y = this.look.x = this.look.y = 0; this.jump = this.sprint = this.down = false; this.pressed.jump = this.pressed.use = this.pressed.alt = false; }
  }
  releasePointer() { if (document.pointerLockElement) document.exitPointerLock(); }
}
const clampMove = (v: number) => Math.max(-320, Math.min(320, v));

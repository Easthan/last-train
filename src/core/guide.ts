/** Teaches a first-time rider one thing at a time, only when it matters, then never again. */
import type { Game } from './game';
type Step = { id: string; when(g: Game): boolean; done(g: Game): boolean; text: Record<'keys' | 'touch' | 'pad', string>; pulse?: boolean };
export class Guide {
  private turned = 0; private walked = 0; private last = { x: 0, z: 0, yaw: 0 }; private left = false; private cur: Step | null = null; private wait = 1.2; private off: boolean;
  private steps: Step[] = [
    { id: 'look', when: () => true, done: () => this.turned > 1.1, text: { keys: 'Move the mouse to look around', touch: 'Drag on the right to look around', pad: 'Right stick looks around' } },
    { id: 'walk', when: () => true, done: () => this.walked > 3, text: { keys: 'W A S D to walk', touch: 'Drag on the left to walk', pad: 'Left stick walks' } },
    { id: 'out', when: (g) => g.travel.state === 'docked' && g.inTrain, done: () => this.left, text: { keys: 'The doors are open. Step out and explore', touch: 'The doors are open. Step out and explore', pad: 'The doors are open. Step out and explore' } },
    { id: 'run', when: (g) => !g.inTrain, done: (g) => this.walked > 14 && (g.input.sprint || this.walked > 60), text: { keys: 'Hold Shift to run', touch: 'Push further to run', pad: 'Hold the right trigger to run' } },
    { id: 'map', when: (g) => this.left && g.inTrain && g.travel.state === 'docked', done: (g) => g.hud.mapOpen, pulse: true, text: { keys: 'Press M to choose where the train goes next', touch: 'Open the route map to choose where to go next', pad: 'Press View to choose where the train goes next' } },
  ];
  constructor(private g: Game, private el: HTMLElement, private mapButton: HTMLElement) { this.off = g.checking || Object.keys(g.save.data.visited).length > 2; }
  update(dt: number) {
    const g = this.g, p = g.player; if (this.off || !g.input.enabled) { this.show(null); return; }
    this.turned += Math.min(0.3, Math.abs(p.yaw - this.last.yaw)); const m = Math.hypot(p.position.x - this.last.x, p.position.z - this.last.z); if (m < 1) this.walked += m; this.last = { x: p.position.x, z: p.position.z, yaw: p.yaw };
    if (g.travel.state === 'docked' && !g.inTrain) this.left = true;
    if (this.cur && this.cur.done(g)) { g.save.set('taught:' + this.cur.id, true); this.cur = null; this.wait = 0.9; this.show(null); }
    if (this.cur && !this.cur.when(g)) { this.cur = null; this.show(null); }
    if (!this.cur && (this.wait -= dt) <= 0) { this.cur = this.steps.find((s) => !g.save.get('taught:' + s.id, false) && s.when(g)) ?? null; if (this.cur?.done(g)) { g.save.set('taught:' + this.cur.id, true); this.cur = null; } }
    this.show(this.cur);
  }
  private shown = '';
  private show(s: Step | null) { const t = s ? s.text[this.g.input.device] : ''; if (t === this.shown) return; this.shown = t; if (t) this.el.textContent = t; this.el.classList.toggle('on', !!t); this.mapButton.classList.toggle('pulse', !!s?.pulse); }
}

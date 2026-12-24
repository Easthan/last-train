/** Where a beast takes you when you ask, and how the herd sees the train off. */
import { Vector3 } from 'three';
import { smooth, type WorldContext } from '../../src/core';
import type { Beast } from './beast';
import { V } from './geo';
import { rails } from './ommer';

const P = (l: number[][]) => l.map(([x, y, z]) => V(x, y, z));
/** One circuit each: through the cloud top, round the rain, into the dark, over Ommer's antlers. */
export const ROUTES: Record<string, Vector3[]> = {
  bower: P([[-300, -20, 270], [-170, -62, 560], [30, -84, 720], [-60, -40, 920], [-400, 40, 840], [-640, 60, 520], [-590, 24, 60], [-470, 8, 40]]),
  tarn: P([[350, -10, 300], [520, 30, 560], [800, 84, 500], [960, 66, 200], [950, 44, -200], [830, 36, -400], [710, 34, -300]]),
  hush: P([[-330, -4, 280], [-480, -34, 520], [-760, -64, 420], [-880, -110, 100], [-800, -170, -300], [-640, -196, -640], [-470, -184, -560]]),
  vane: P([[-260, 60, 40], [-160, 170, 330], [40, 205, 560], [230, 200, 700]]),
};
export interface Farewell { active: boolean; update(aboard: boolean, focus: Vector3, sung: readonly string[], sing: (b: Beast) => void): void }
/** The herd closes in beside the departing train, sings in turn, and peels away one by one. Beasts you never named keep their distance. */
export function farewell(ctx: WorldContext, beasts: Beast[]): Farewell {
  void ctx; const r = rails.out, from = new Map<Beast, { p: Vector3; yaw: number; berth: Beast['berth'] }>(), said = new Set<Beast>(), o = new Vector3(), t = new Vector3(); let s = 0; const near = (f: Vector3) => { const d0 = r.point(s, o).distanceTo(f), step = d0 > 50 ? 6 : 1; let b = 1e9, bs = 0; const lo = d0 > 50 ? 0 : Math.max(0, s - 30), hi = d0 > 50 ? r.length : Math.min(r.length, s + 60); for (let q = lo; q <= hi; q += step) { const d = r.point(q, o).distanceTo(f); if (d < b) { b = d; bs = q; } } s = bs; return b; };
  const slot = (i: number, known: boolean) => ({ side: i % 2 ? 1 : -1, wide: (known ? 172 : 330) + 36 * (i >> 1), lead: [120, 70, -190, -200][i], up: [-26, 4, -50, 40][i], join: 70 + i * 55, leave: 1010 + i * 60 });
  return { active: false, update(aboard, focus, sung, sing) {
    const on = aboard && focus.z < -40 && near(focus) < 45 && s > 60; if (!on) { if (this.active) { this.active = false; for (const b of beasts) { const f = from.get(b); if (f) b.snap(f.berth); } from.clear(); said.clear(); } return; }
    if (!this.active) { this.active = true; for (const b of beasts) from.set(b, { p: b.group.position.clone(), yaw: b.yaw, berth: b.berth }); }
    beasts.forEach((b, i) => { const known = sung.includes(b.s.id), k = slot(i, known), f = from.get(b)!, a = smooth(k.join, k.join + 430, s), away = smooth(k.leave, k.leave + 420, s), q = s + k.lead, over = Math.max(0, q - r.length); r.point(Math.min(q, r.length - 1), o); r.tangent(Math.min(q, r.length - 1), t).setY(t.y * 0.6).normalize(); o.addScaledVector(t, over); const side = V(-t.z, 0, t.x).normalize(); o.addScaledVector(side, k.side * (k.wide + away * 260)).add(V(0, k.up - away * 120, 0));
      const e = f.p.clone().lerp(o, a); e.y += Math.sin(a * Math.PI) * (f.p.y < -60 ? -30 : 18); const want = Math.atan2(t.x + k.side * away * side.x * 0.8, t.z + k.side * away * side.z * 0.8), turn = Math.atan2(Math.sin(want - f.yaw), Math.cos(want - f.yaw)); b.escort(e, f.yaw + turn * smooth(0, 0.55, a), k.side * 0.05 * Math.sin(a * Math.PI) - k.side * away * 0.09, 0.25 + 0.9 * a);
      if (known && !said.has(b) && a > 0.86) { said.add(b); sing(b); } });
  } };
}

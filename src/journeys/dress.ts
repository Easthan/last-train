// The lamplighters' lamps. The railway hangs lamps at both ends of every place, a different kind for whatever
// surrounds the train there, so something with a shape always passes the windows where two places meet.
import { Color, Quaternion, Vector3 } from 'three';
import type { GateStyle, Medium } from './types';
import type { Ends, Space } from './kit/space';
import { Shape } from './kit/geo';
import { Puff, puffs } from './kit/fx';
import { rng } from './kit/rand';

const GATE: Record<Medium, GateStyle> = {
  land: { kind: 'ring', radius: 24, color: '#ffdca0' }, sky: { kind: 'cloud', radius: 34, color: '#f3f0ee' }, sea: { kind: 'water', radius: 28, color: '#5fb8b4' },
  deep: { kind: 'water', radius: 26, color: '#1c7f90' }, space: { kind: 'ring', radius: 32, color: '#a9d0ff' }, under: { kind: 'tunnel', radius: 7.5, color: '#3a2a22' }, void: { kind: 'mirror', radius: 28, color: '#fff6ea' },
};
const HOT = new Color(3.2, 1.9, 0.8), COOL = new Color(0.7, 2.4, 2.6);
const hot = () => HOT, cool = () => COOL;

/** One lamp, at the origin of its own frame: x out from the track, y up, lamp glass near (0, 3, 0). */
function lamp(m: Medium): Shape {
  const s = new Shape();
  if (m === 'land' || m === 'sea') {
    s.cyl(0.09, 0.14, 14, { p: [0, -3, 0] }, '#2c3a38', 8).torus(0.5, 0.05, { p: [-0.5, 4, 0] }, '#2c3a38', 14, Math.PI).cyl(0.05, 0.2, 0.22, { p: [-1, 3.95, 0] }, '#c9a565', 8).ball(0.24, { p: [-1, 3.65, 0] }, hot, 1);
    if (m === 'sea') s.cone(1.1, 1.6, { p: [0, -1.4, 0] }, '#c8493c', 10).cyl(1.1, 0.7, 0.8, { p: [0, -2.6, 0] }, '#f1e6d2', 10);
  } else if (m === 'sky') {
    s.lathe([[0.01, 7.4], [0.7, 7.1], [1.15, 6.3], [1, 5.4], [0.45, 4.5], [0.3, 4.4]], {}, (p) => (Math.floor((Math.atan2(p.z, p.x) / Math.PI) * 4 + 8) % 2 ? '#e9b45c' : '#f7ecd8'), 16);
    for (const a of [0, 1.57, 3.14, 4.71]) s.beam(new Vector3(Math.cos(a) * 0.35, 4.4, Math.sin(a) * 0.35), new Vector3(Math.cos(a) * 0.12, 3.3, Math.sin(a) * 0.12), 0.03, '#5d4630');
    s.ball(0.26, { p: [0, 3, 0] }, hot, 1).cyl(0.2, 0.05, 0.16, { p: [0, 2.7, 0] }, '#c9a565', 8);
  } else if (m === 'deep') {
    s.cyl(0.03, 0.03, 60, { p: [0, 33, 0] }, '#3a5a5c', 4).cyl(0.03, 0.03, 40, { p: [0, -18, 0] }, '#3a5a5c', 4).lathe([[0.05, 4], [0.5, 3.8], [0.62, 3.2], [0.78, 2.5], [0.7, 2.46]], {}, '#2f8f96', 12).ball(0.3, { p: [0, 2.9, 0] }, cool, 1);
  } else if (m === 'space') {
    s.torus(0.9, 0.07, { p: [0, 3, 0] }, '#b9c4dc', 20).torus(0.9, 0.05, { p: [0, 3, 0], r: [0, 1.57, 0] }, '#8b97b8', 20).ball(0.22, { p: [0, 3, 0] }, hot, 1);
  } else if (m === 'void') {
    s.cyl(0.02, 0.02, 60, { p: [0, 33.4, 0] }, '#b08a5a', 4).cone(0.55, 0.45, { p: [0, 3.35, 0] }, '#d2543f', 14).ball(0.22, { p: [0, 3, 0] }, hot, 1);
  } else {
    // An arch of old timber and iron, a lamp on each side.
    for (let i = 0; i < 12; i++) { const a = (i / 11) * Math.PI * 1.24 - 0.38, b = ((i + 1) / 11) * Math.PI * 1.24 - 0.38, R = 5.7; if (i < 11) s.beam(new Vector3(Math.cos(a) * R, 2.6 + Math.sin(a) * R, 0), new Vector3(Math.cos(b) * R, 2.6 + Math.sin(b) * R, 0), 0.5, i % 2 ? '#6d4a33' : '#7f5a3d', 0.7); }
    for (const x of [-1, 1]) s.box(0.16, 0.34, 0.34, { p: [x * 5.25, 4, 0] }, '#c9a565').ball(0.2, { p: [x * 5.05, 3.9, 0] }, hot, 1);
  }
  return s;
}

export function dress(sp: Space, ends: Ends): void {
  const tr = sp.track, L = tr.length, r = rng(sp.ctx.seed + 401), glass = sp.sky.matte({}, { rim: 0.4, glowVertex: 0.45, fogScale: 0.6 });
  sp.gate = { ...GATE[ends.enter], ...(sp.gate?.kind === 'none' ? { kind: 'none' as const } : {}) };
  for (const [m, from, to, at] of [[ends.enter, 8, 175, 0], [ends.exit, L - 175, L - 6, L]] as [Medium, number, number, number][]) {
    const list = [], glow: Puff[] = [], step = m === 'under' ? 13 : 21; let k = 0;
    for (let s = from; s < to; s += step, k++) {
      const f = tr.at(s);
      if (m === 'under') { if (Math.abs(s - at) > 120) continue; list.push({ p: f.p, q: f.quat }); for (const x of [-4.9, 4.9]) glow.push({ p: tr.off(s, x, 3.9), size: 2.2, a: 0.7, color: '#ffa550' }); continue; }
      const side = k % 2 ? 1 : -1, x = side * r.range(6.2, 7.4), y = m === 'land' || m === 'sea' ? 0 : r.range(-0.6, 1), hang = m === 'land' || m === 'sea';
      list.push({ p: tr.off(s, x, y), q: f.quat.clone(), s: side > 0 || !hang ? 1 : ([-1, 1, 1] as [number, number, number]) });
      glow.push({ p: tr.off(s, hang ? x - side : x, y + (hang ? 3.65 : 3)), size: m === 'deep' ? 4.2 : 2.8, a: 0.8, color: m === 'deep' ? '#4fe0e8' : '#ffb860' });
    }
    // Mirrored copies turn their faces inside out, so posts on the left are turned about instead.
    for (const l of list) if (Array.isArray(l.s)) { l.s = 1; l.q!.multiply(HALF); }
    sp.scatter(lamp(m).build(), glass, list.map((l) => ({ ...l, at: undefined })));
    puffs(sp, glow, { add: true, halo: true, near: 0.05, drift: 0, s: at, reach: 1400 });
  }
}
const HALF = new Quaternion(0, 1, 0, 0);

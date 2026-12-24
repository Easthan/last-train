/** Walls, roofs, windows, doors and running gear: the body of a carriage, inside and out. */
import { BoxGeometry, BufferGeometry, CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import { CAR } from '../core/trainspace';
import { Geo, M, st, type Style } from './geo';
import { IN, WINDOWS, type P3 } from './layout';
import { letters } from './letters';
import { DOOR, outline, SKYLIGHTS, type Sky } from './openings';

export const PAINT = { lacquer: st('#5c1220', 0.24, 0.05, 'lacquer'), deep: st('#3a0c17', 0.26, 0.05, 'lacquer'), cream: st('#dcc9a0', 0.4, 0, 'lacquer'), brass: st('#c8954a', 0.27, 1, 'brass'), dull: st('#8d6a38', 0.45, 1, 'brass'), copper: st('#4a6f68', 0.55, 0.2, 'iron'), copperLight: st('#76988a', 0.55, 0.2, 'iron'), iron: st('#26262b', 0.55, 0.6, 'iron'), black: st('#121216', 0.5, 0.3), steel: st('#a9adb3', 0.25, 1, 'brass'), rust: st('#4a3a33', 0.8, 0.2, 'iron') };
/** What each room is finished in. */
export interface Trim { panel: Style; frame: Style; upper: Style; ceil: Style; rib: Style; floor: Style; metal: Style; drape?: Style }
/** Each carriage wears its own colour round the windows; below and above, one train. */
const BANDS = ['#22365c', '#5c1220', '#20493f', '#41606b', '#d6cba8'], NAMES = ['LANTERN', 'SALOON', 'DINING', 'SLEEPER', 'GARDEN'];
const Y0 = -0.32, BAND = 0.55, TOP = 2.28;
/** Outside of the side wall at height y: a slight belly, tucked in at foot and shoulder. */
export const hullX = (y: number) => 1.6 - 0.032 * (y - 0.55) ** 2 - (y < 0 ? 0.1 * y * y : 0);
const roofY = (x: number, c = 0) => 2.34 + 0.76 * Math.max(0, 1 - (x / 1.58) ** 2) ** 0.42 - c, vaultY = (x: number) => TOP + 0.5 * Math.sqrt(Math.max(0, 1 - (x / IN.wall) ** 2));
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const spread = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Across the arch, closer together near the shoulders. */
const arch = (a: number, b: number, w: number, n: number) => { const t0 = Math.asin(a / w), t1 = Math.asin(b / w); return spread(t0, t1, n).map((t) => Math.sin(t) * w); };
export interface Body { hull: Geo; room: Geo; glass: Geo; walls: BufferGeometry[] }
export const PANE = st('#ffffff', 0.05), STAINED = st('#ffffff', 0.05, 0, 'woodZ');

export function buildShell(b: Body, i: number, t: Trim) {
  const { hull, room, glass } = b, nose = i === 0, tail = i === CAR.count - 1, z0 = nose ? -8.75 : -9.98, z1 = tail ? 8.75 : 9.98, d = DOOR.half, band = st(BANDS[i], 0.24, 0.03, 'lacquer'), box = (w: number, h: number, l: number, x: number, y: number, z: number) => { const g = new BoxGeometry(w, h, l); g.translate(x, y, z); b.walls.push(g); };
  const n = room.seg(9, 5);
  for (const s of [-1, 1] as const) {
    const wins = WINDOWS[i].filter((w) => w.side === s), loops = wins.map((w) => ({ w, l: outline(w, 0, n) }));
    for (const [a, c] of [[z0, -d], [d, z1]]) {
      const holes = loops.filter(({ w }) => w.z > a && w.z < c).map(({ l }) => l), rect: [number, number][] = [[a, BAND], [c, BAND], [c, TOP], [a, TOP]];
      hull.flat(rect, holes, (z, y) => [s * hullX(y), y, z], [s, 0.02, 0], band); room.flat(rect, holes, (z, y) => [s * IN.wall, y, z], [-s, 0, 0], t.upper);
      hull.grid([a, c].map((z) => spread(Y0, BAND, 5).map((y) => v(s * hullX(y), y, z))), PAINT.deep); room.flat([[a, 0], [c, 0], [c, BAND], [a, BAND]], [], (z, y) => [s * IN.wall, y, z], [-s, 0, 0], t.panel);
      const line = (y: number, r: number, st1: Style) => hull.run([[s * hullX(y - r), y - r], [s * (hullX(y) + r), y - r * 0.5], [s * (hullX(y) + r), y + r * 0.5], [s * hullX(y + r), y + r]], a, c, st1); line(BAND, 0.022, PAINT.brass); line(0.06, 0.012, PAINT.brass); line(TOP - 0.01, 0.02, PAINT.brass); line(Y0 + 0.02, 0.03, PAINT.iron);
      // Skirting, chair rail and cornice.
      const rail = (pts: [number, number][], q: Style) => room.run(pts.map(([o, y]) => [s * (IN.wall - o), y] as [number, number]), a, c, q); rail([[0, 0.13], [0.012, 0.125], [0.02, 0.1], [0.02, 0]], t.frame); rail([[0, 0.6], [0.02, 0.595], [0.034, 0.575], [0.034, 0.555], [0.016, 0.54], [0.012, 0.52], [0, 0.515]], t.frame); rail([[0.1, 2.36], [0.075, 2.325], [0.06, 2.32], [0.035, 2.28], [0.03, 2.255], [0, 2.245]], t.frame);
      // Raised panels between skirting and rail.
      const cells = Math.round((c - a) / 0.93), w = (c - a) / cells; for (let k = 0; k < cells; k++) { const p0 = a + k * w + 0.09, p1 = a + (k + 1) * w - 0.09, loop: [number, number][] = [[p0, 0.19], [p1, 0.19], [p1, 0.46], [p0, 0.46]]; room.mould(loop, [[0.03, 0], [0.018, 0.013], [0.004, 0.009], [-0.02, 0.0], [-0.045, 0.012]], (z, y, up) => [s * (IN.wall - up), y, z], t.frame); room.flat(loop.map(([z, y]) => [z + (z === p0 ? 0.045 : -0.045), y + (y < 0.3 ? 0.045 : -0.045)]), [], (z, y) => [s * (IN.wall - 0.012), y, z], [-s, 0, 0], t.panel); hull.mould(loop.map(([z, y]) => [z, y - 0.07]), [[0.02, 0], [0.01, 0.009], [0, 0.009], [-0.01, 0]], (z, y, up) => [s * (hullX(y) + up), y, z], PAINT.brass); }
      box(0.16, 2.8, c - a, s * 1.48, 1.4, (a + c) / 2); if (Math.abs(a > 0 ? c : a) > 9.9) { const e = Math.sign(a + c); hull.box(0.13, 2.66, 0.09, s * 1.535, 0.99, e * 9.97, PAINT.deep, 0.02); hull.box(0.02, 2.5, 0.02, s * 1.605, 1.05, e * 9.93, PAINT.brass, 0.006); }
      if ((a > 0) === (s < 0)) { const zc = s < 0 ? a + 1.35 : c - 1.35; hull.box(0.05, 0.21, 1.5, s * (hullX(0.32) + 0.024), 0.31, zc, PAINT.deep, 0.005); letters(hull, NAMES[i], 0.13, PAINT.brass, (u, vv) => [s * (hullX(0.3) + 0.036), 0.245 + vv, zc - s * u], 0.34, 0.009); }
    }
    // Over the door.
    hull.flat([[-d, DOOR.head], [d, DOOR.head], [d, TOP], [-d, TOP]], [], (z, y) => [s * hullX(y), y, z], [s, 0, 0], band); room.flat([[-d, DOOR.head], [d, DOOR.head], [d, TOP], [-d, TOP]], [], (z, y) => [s * IN.wall, y, z], [-s, 0, 0], t.upper); room.run([[0.1, 2.36], [0.075, 2.325], [0.06, 2.32], [0.035, 2.28], [0.03, 2.255], [0, 2.245]].map(([o, y]) => [s * (IN.wall - o), y] as [number, number]), -d, d, t.frame); room.box(0.17, 0.05, 1.72, s * 1.475, DOOR.head + 0.005, 0, t.frame); for (const e of [-1, 1]) { room.box(0.2, DOOR.head, 0.055, s * 1.48, DOOR.head / 2, e * (d + 0.02), t.frame, 0.01); hull.box(0.03, 2.1, 0.05, s * (hullX(1) + 0.005), 1.07, e * (d + 0.03), PAINT.brass, 0.01); hull.tube([[s * 1.68, 0.25, e * (d + 0.16)], [s * 1.69, 0.9, e * (d + 0.16)], [s * 1.67, 1.55, e * (d + 0.16)]], 0.016, PAINT.brass, 6); for (const y of [0.25, 1.55]) hull.ball(0.03, s * 1.655, y, e * (d + 0.16), PAINT.brass, 1, 8); }
    hull.box(0.22, 0.05, 1.55, s * 1.56, -0.045, 0, PAINT.iron); hull.box(0.03, 0.02, 1.5, s * 1.655, -0.02, 0, PAINT.brass, 0.005); hull.box(0.06, 0.4, 1.6, s * 1.5, -0.2, 0, PAINT.deep);
    for (const y of [-0.45, -0.78]) { hull.box(0.24, 0.035, 0.7, s * 1.5, y, 0, PAINT.iron); } for (const e of [-1, 1]) hull.box(0.03, 0.8, 0.05, s * 1.46, -0.5, e * 0.36, PAINT.iron);
    // Door leaves: they slide into the wall.
    for (const e of [-1, 1]) room.moving('door', [e, 0, 0], () => { const P = DOOR.pane, x = s * 1.475, za = 0.0, zb = 0.8, loop: [number, number][] = [[e * P.z0, P.y0], [e * P.z1, P.y0], [e * P.z1, P.y1], [e * P.z0, P.y1]], leaf: [number, number][] = [[e * za, 0.01], [e * zb, 0.01], [e * zb, DOOR.head], [e * za, DOOR.head]]; for (const [q, sg] of [[t.frame, -s], [band, s]] as [Style, number][]) room.flat(leaf, [loop], (z, y) => [x + sg * 0.022, y, z], [sg, 0, 0], q); room.mould(loop, [[0.045, 0], [0.03, 0.014], [0.008, 0.014], [0, -0.02]], (z, y, up) => [x - s * (0.022 + up), y, z], t.metal); room.mould(loop, [[0.045, 0], [0.03, 0.014], [0.008, 0.014], [0, -0.02]], (z, y, up) => [x + s * (0.022 + up), y, z], PAINT.brass); room.box(0.05, 0.03, 0.72, x, 0.42, e * 0.4, t.metal, 0.008); room.box(0.06, 0.2, 0.03, x, 1.0, e * 0.075, t.metal, 0.012); room.box(0.046, DOOR.head, 0.012, x, DOOR.head / 2, e * 0.006, PAINT.black, 0.002); glass.moving('door', [e, 0, 0], () => glass.flat(loop, [], (z, y) => [x, y, z], [s, 0, 0], PANE)); });
    for (const { w, l } of loops) {
      const port = w.tint === 'port'; room.mould(l, [[0, -0.12], [0, 0], [0.008, 0.018], [0.03, 0.022], [0.045, 0.014], [0.07, 0.01], [0.085, 0]], (z, y, up) => [s * (IN.wall - up), y, z], port ? t.metal : t.frame); if (!port) room.mould(l, [[0.012, 0.021], [0.017, 0.029], [0.024, 0.021]], (z, y, up) => [s * (IN.wall - up), y, z], t.metal); hull.mould(l, [[0, -0.055], [0, 0.012], [0.02, 0.026], [0.05, 0.022], [0.065, 0]], (z, y, up) => [s * (hullX(y) + up), y, z], PAINT.brass);
      if (!port) { room.box(0.09, 0.028, w.w + 0.16, s * 1.37, w.sill - 0.005, w.z, t.frame, 0.01); room.box(0.04, 0.035, w.w - 0.01, s * 1.47, w.spring - 0.02, w.z, t.metal, 0.008); if (w.tint !== 'fan') room.box(0.035, w.head - w.sill - 0.03, 0.03, s * 1.47, (w.head + w.sill) / 2 - 0.01, w.z, t.metal, 0.008); } else for (let k = 0; k < 8; k++) { const q = (k / 8) * 6.283; room.ball(0.014, s * 1.375, (w.sill + w.head) / 2 + Math.sin(q) * ((w.head - w.sill) / 2 + 0.045), w.z + Math.cos(q) * (w.w / 2 + 0.045), t.metal, 1, 6); }
      glass.moving('none', [0, w.spring, w.z], () => glass.flat(l, [], (z, y) => [s * 1.485, y, z], [s, 0, 0], w.tint === 'fan' ? STAINED : PANE));
      if (t.drape && !port) for (const e of [-1, 1]) drape(room, s, w.z + e * (w.w / 2 - 0.02), e, 2.21, w.sill - 0.18, t.drape, t.metal);
      if (t.drape && !port) { room.tube([[s * 1.335, 2.225, w.z - w.w / 2 - 0.12], [s * 1.335, 2.225, w.z + w.w / 2 + 0.12]], 0.011, t.metal); for (const e of [-1, 1]) room.ball(0.024, s * 1.335, 2.225, w.z + e * (w.w / 2 + 0.13), t.metal, 1, 8); }
    }
  }
  roof(b, i, t, z0, z1);
  // Floor, and the floor's underside.
  room.flat([[-IN.wall - 0.1, z0], [IN.wall + 0.1, z0], [IN.wall + 0.1, z1], [-IN.wall - 0.1, z1]], [], (x, z) => [x, 0, z], [0, 1, 0], t.floor); box(3.2, 0.2, CAR.pitch, 0, -0.1, 0); box(3.2, 0.1, CAR.pitch, 0, 2.75, 0); hull.flat([[-1.5, z0], [1.5, z0], [1.5, z1], [-1.5, z1]], [], (x, z) => [x, Y0 + 0.05, z], [0, -1, 0], PAINT.black);
  for (const e of [-1, 1]) if (!((nose && e < 0) || (tail && e > 0))) bulkhead(b, e, t); if (nose) bow(b, -1, t); if (tail) bow(b, 1, t);
  // Hoops of timber or iron, between the windows.
  const hoops = i === 4 ? [-9.62, -7.6, -5.6, -3.6, -1.58, 1.58, 3.6, 5.6, 7.58, 8.68] : i === 0 ? [-8.72, -6.27, -3.77, -1.5, 1.3, 4.1, 6.9, 9.7] : [-9.7, -6.9, -4.1, -1.32, 1.32, 4.1, 6.9, 9.7]; for (const z of hoops) hoop(room, z, t.rib, t.metal, i === 3 ? 'l' : '');
  gear(hull, i);
}
function hoop(g: Geo, z: number, s: Style, metal: Style, only: string) {
  const path: [number, number, number, number][] = [], n = g.seg(16, 10); for (const y of [0.13, 0.6, 1.4, TOP]) path.push([IN.wall, y, -1, 0]); for (let k = 1; k < n; k++) { const a = (k / n) * Math.PI, x = Math.cos(a) * IN.wall, y = TOP + Math.sin(a) * 0.5; const nx = -Math.cos(a) / IN.wall, ny = -Math.sin(a) / 0.5, l = Math.hypot(nx, ny); path.push([x, y, nx / l, ny / l]); } for (const y of [TOP, 1.4, 0.6, 0.13]) path.push([-IN.wall, y, 1, 0]);
  const use = only ? path.filter((p) => p[1] > TOP - 0.01 || p[0] < 0) : path, w = 0.05; for (const [prof, q] of [[[[-w, 0], [-w, 0.022], [-w * 0.6, 0.038], [w * 0.6, 0.038], [w, 0.022], [w, 0]], s], [[[-0.008, 0.038], [-0.005, 0.045], [0.005, 0.045], [0.008, 0.038]], metal]] as [[number, number][], Style][]) g.grid(use.map(([x, y, nx, ny]) => prof.map(([a, u]) => v(x + nx * u, y + ny * u, z + a))), q, false, false);
}
/** A gathered curtain, held back toward the edge of the window. */
function drape(g: Geo, s: number, z: number, e: number, top: number, foot: number, c: Style, metal: Style) {
  const rows = g.seg(9, 6), cols = g.seg(20, 10); g.moving('drape', [s, top, z], () => { const grid: Vector3[][] = []; for (let r = 0; r <= rows; r++) { const f = r / rows, y = top + (foot - top) * f, pinch = 1 - 0.62 * Math.exp(-(((f - 0.6) / 0.16) ** 2)), wide = 0.2 * pinch + 0.04, row: Vector3[] = []; for (let k = 0; k <= cols; k++) { const q = k / cols; row.push(v(s * (1.335 - 0.02 * Math.cos(q * Math.PI * 9 + f * 0.6) * (0.6 + f * 0.5) * (0.5 + pinch * 0.5)), y - 0.01 * Math.sin(q * 20) * f, z + e * (0.09 - q * wide - (1 - pinch) * 0.02))); } grid.push(row); } g.grid(grid, c); });
  g.box(0.02, 0.035, 0.12, s * 1.318, top + (foot - top) * 0.6, z + e * 0.04, metal, 0.008);
}
function roof(b: Body, i: number, t: Trim, z0: number, z1: number) {
  const { hull, room, glass } = b, sk = SKYLIGHTS[i], cuts = [z0, ...sk.flatMap((s) => [s.z - s.l / 2, s.z + s.l / 2]), z1], n = room.seg(20, 12);
  for (let k = 0; k < cuts.length - 1; k++) { const a = cuts[k], c = cuts[k + 1], s: Sky | null = k % 2 ? sk[(k - 1) / 2] : null; for (const [x0, x1] of s ? [[-1, -s.x], [s.x, 1]] : [[-1, 1]]) { const X0 = sk[0].x, mid = Math.ceil(n / 3), all = (w: number) => [...arch(-w, -X0, w, mid), ...arch(-X0, X0, w, mid).slice(1), ...arch(X0, w, w, mid).slice(1)], span = (w: number) => { const q = all(w); return !s ? q : x0 === -1 ? q.slice(0, mid + 1) : q.slice(mid * 2); }; const deep = room.seg(4, 2); room.grid(spread(a, c, Math.max(1, Math.round((c - a) * 0.4 * deep / 4))).map((z) => span(IN.wall).map((x) => v(x, vaultY(x), z))), t.ceil); hull.grid([a, c].map((z) => span(1.58).map((x) => v(x, roofY(x), z))), PAINT.copper); }
    if (s) { const X = s.x, yo = roofY(X) + 0.03, yi = vaultY(X); for (const e of [-1, 1]) { room.box(0.03, yo - yi, c - a, e * X, (yo + yi) / 2, (a + c) / 2, t.frame, 0.008); const xs = arch(-X, X, 1.58, 8); for (const z of [a, c]) if (e > 0) { room.grid([z - 0.015, z + 0.015].map((q) => xs.map((x) => v(x, vaultY(x) - 0.004, q))), t.frame); for (const q of [z - 0.015, z + 0.015]) room.grid([xs.map((x) => v(x, vaultY(x) - 0.004, q)), xs.map((x) => v(x, roofY(x) + 0.02, q))], t.frame); } hull.box(0.05, 0.06, c - a + 0.06, e * (X + 0.02), yo - 0.01, (a + c) / 2, PAINT.brass, 0.012); }
      const m = i === 4 ? 3 : 1; for (let q = 1; q <= m; q++) { const z = a + ((c - a) * q) / (m + 1); room.tube(arch(-X, X, 1.58, 6).map((x) => [x, roofY(x) + 0.005, z]), 0.014, t.metal, room.seg(10, 6), 5); } if (i === 4) for (const x of [-0.6, 0, 0.6]) room.tube([[x, roofY(x), a], [x, roofY(x), c]], 0.012, t.metal); for (const z of [a, c]) hull.grid([z - 0.03, z + 0.03].map((q) => arch(-X, X, 1.58, 8).map((x) => v(x, roofY(x) + 0.045, q))), PAINT.brass);
      glass.grid([a, c].map((z) => arch(-X, X, 1.58, 8).map((x) => v(x, roofY(x) + 0.015, z))), PANE); }
  }
  for (const s of [-1, 1]) { hull.run([[s * 1.5, 2.27], [s * 1.6, 2.3], [s * 1.64, 2.35], [s * 1.62, 2.38], [s * 1.56, 2.38]], z0, z1, PAINT.copperLight); }
  // Seams, vents and a brass ridge.
  for (let z = Math.ceil(z0) + 0.5; z < z1; z += 1.0) if (!sk.some((s) => Math.abs(z - s.z) < s.l / 2 + 0.05)) hull.grid([z - 0.018, z + 0.018].map((q) => arch(-1.58, 1.58, 1.58, n).map((x) => v(x, roofY(x) + 0.016, q))), PAINT.copperLight);
  const free = [-9.3, -5.35, -1.2, 1.2, 5.5, 9.2].filter((z) => z > z0 && z < z1 && !sk.some((s) => Math.abs(z - s.z) < s.l / 2 + 0.25)); for (const z of free) hull.lathe([[0.17, 0], [0.13, 0.05], [0.1, 0.09], [0.1, 0.17], [0.19, 0.19], [0.17, 0.24], [0.03, 0.3], [0, 0.31]], 0, 3.07, z, PAINT.brass, 12);
}
function bulkhead(b: Body, e: number, t: Trim) {
  const { room, hull } = b, zi = e * 9.94, zo = e * 10.0, n = room.seg(8, 5), door: [number, number][] = [[-0.5, 0.0], [0.5, 0.0], [0.5, 1.72]]; for (let k = 1; k < n; k++) { const a = (k / n) * Math.PI; door.push([Math.cos(a) * 0.5, 1.72 + Math.sin(a) * 0.42]); } door.push([-0.5, 1.72]); const jamb: [number, number][] = door.slice(1).concat([door[0]]);
  const ring: [number, number][] = [...arch(-IN.wall, IN.wall, IN.wall, 16).reverse().map((x) => [x, vaultY(x)] as [number, number])], hole = door.slice(); const outer: [number, number][] = [[0.5, 0], [IN.wall, 0], ...ring, [-IN.wall, 0], [-0.5, 0], [-0.5, 1.72], ...hole.slice(3, -1).reverse(), [0.5, 1.72]];
  room.flat(outer, [], (x, y) => [x, y, zi], [0, 0, -e], t.upper); const ro: [number, number][] = [[0.5, -0.3], [1.55, -0.3], [1.52, 2.3], ...arch(-1.58, 1.58, 1.58, 16).reverse().map((x) => [x, roofY(x)] as [number, number]), [-1.52, 2.3], [-1.55, -0.3], [-0.5, -0.3], [-0.5, 1.72], ...hole.slice(3, -1).reverse(), [0.5, 1.72]]; hull.flat(ro, [], (x, y) => [x, y, zo], [0, 0, e], PAINT.deep);
  room.mould(jamb, [[0, -0.07], [0, 0], [0.01, 0.024], [0.05, 0.03], [0.075, 0.018], [0.1, 0]], (x, y, up) => [x, y, zi - e * up], t.frame, false); room.mould(jamb, [[0.018, 0.026], [0.026, 0.036], [0.034, 0.026]], (x, y, up) => [x, y, zi - e * up], t.metal, false); room.box(1.0, 0.012, 0.14, 0, 0.004, e * 9.97, t.metal, 0.004);
  for (const s of [-1, 1]) { room.mould([[s * 0.66, 0.2], [s * 1.3, 0.2], [s * 1.3, 1.95], [s * 0.66, 1.95]], [[0.03, 0], [0.018, 0.014], [0.004, 0.01], [-0.02, 0]], (x, y, up) => [x, y, zi - e * up], t.frame); const g = new BoxGeometry(1.08, 2.8, 0.14); g.translate(s * 1.04, 1.4, e * 9.96); b.walls.push(g); } const g = new BoxGeometry(1, 0.7, 0.14); g.translate(0, 2.5, e * 9.96); b.walls.push(g);
}
/** The rounded glass end: a lookout in front, a sitting place behind. */
function bow(b: Body, e: number, t: Trim) {
  const { room, hull, glass } = b, Z = e * 8.75, n = room.seg(28, 16), as = spread(-Math.PI / 2, Math.PI / 2, n), D = 1.55, P = (r: number, dd: number, a: number, y: number) => v(Math.sin(a) * r, y, Z + e * Math.cos(a) * dd), sill = 0.78, hd = 2.3;
  const ringO = (y: number, k = 0) => as.map((a) => P(hullX(y) + k, D + (hullX(y) - 1.6) + k, a, y)), ringI = (y: number, k = 0) => as.map((a) => P(IN.wall - k, D - 0.12 - k, a, y));
  const T = (rows: Vector3[][]) => rows[0].map((_, c) => rows.map((r) => r[c])); hull.grid(T([-0.32, -0.1, 0.15, 0.4, 0.62, sill].map((y) => ringO(y))), PAINT.lacquer); room.grid(T([ringI(0), ringI(sill)]), t.panel); room.grid(T([ringI(sill), as.map((a) => P(hullX(sill), D, a, sill))]), t.frame); room.grid(T([ringI(sill + 0.02, 0.06), ringI(sill - 0.02, 0.06), ringI(sill - 0.05)]), t.frame, false, false); room.grid(T([ringI(sill + 0.02, 0.06), ringI(sill + 0.02)]), t.frame); room.grid(T([ringI(0.13), ringI(0.12, 0.018), ringI(0, 0.02)]), t.frame, false, false);
  for (const [y, r] of [[sill, 0.035], [0.12, 0.014], [hd + 0.02, 0.035]]) hull.tube(ringO(y, 0.01).map((p) => p.toArray() as P3), r, PAINT.brass, n, 6);
  glass.grid(T([ringO(sill), ringO((sill + hd) / 2), ringO(hd)]), PANE); for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + (k / 8) * Math.PI; hull.tube([sill, 1.3, 1.8, hd].map((y) => P(hullX(y) + 0.012, D + hullX(y) - 1.588, a, y).toArray() as P3), 0.024, PAINT.brass, 5, 6); room.tube([sill, 1.3, 1.8, hd].map((y) => P(hullX(y) - 0.045, D + hullX(y) - 1.645, a, y).toArray() as P3), 0.022, t.metal, 5, 6); }
  const qs = spread(0, 1, 7).map((q) => 1 - q * q); hull.grid(T(qs.map((q) => as.map((a) => P(q * 1.62, q * (D + 0.02), a, roofY(q * 1.58))))), PAINT.copper); room.grid(T(qs.map((q) => as.map((a) => P(q * IN.wall, q * (D - 0.12), a, vaultY(q * IN.wall) + 0.01)))), t.ceil); room.tube(ringI(hd - 0.02, 0.01).map((p) => p.toArray() as P3), 0.03, t.frame, n, 6);
  room.flat([...as.map((a) => { const p = P(1.55, D, a, 0); return [p.x, p.z] as [number, number]; })], [], (x, z) => [x, 0, z], [0, 1, 0], t.floor); hull.flat([...as.map((a) => { const p = P(1.55, D, a, 0); return [p.x, p.z] as [number, number]; })], [], (x, z) => [x, Y0 + 0.02, z], [0, -1, 0], PAINT.black);
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + ((k + 0.5) / 10) * Math.PI, p = P(IN.wall + 0.06, D - 0.06, a, 1.4), g = new BoxGeometry(0.62, 2.8, 0.14); g.rotateY(Math.atan2(p.x / 1.4 ** 2, (p.z - Z) / 1.43 ** 2)); g.translate(p.x, 1.4, p.z); b.walls.push(g); }
  if (e < 0) face(b); else { for (const s of [-1, 1]) { const p = P(1.6, D, s * 0.95, 0.35); hull.lathe([[0.13, 0], [0.14, 0.05], [0.11, 0.09]], p.x, 0.35, p.z, PAINT.brass, 14, Math.PI / 2, 0, s * 0.95); const q = P(1.6, D + 0.085, s * 0.95, 0.35); hull.ball(0.1, q.x, 0.35, q.z, st('#ff2a18', 0.2, 0, 'none', 3), [1, 1, 0.55]); } hull.lathe([[0.2, 0], [0.2, 0.04], [0.13, 0.08], [0.12, 0.3], [0.16, 0.33], [0.02, 0.45]], 0, 3.02, 8.75, PAINT.brass, 14); hull.cyl(0.1, 0.1, 0.2, 0, 3.22, 8.75, st('#ff4a24', 0.2, 0, 'none', 3), 12); }
}
/** The front of the train: one great lantern, and brass whiskers that part the wind, the water and the snow. */
function face(b: Body) {
  const g = b.hull, z = -10.28; g.lathe([[0.02, -0.05], [0.44, -0.05], [0.47, 0.02], [0.5, 0.1], [0.5, 0.3], [0.54, 0.34], [0.52, 0.4], [0.45, 0.4], [0.44, 0.34]], 0, 0.27, z + 0.12, PAINT.brass, 32, -Math.PI / 2); g.ball(0.44, 0, 0.27, z - 0.16, st('#ffd9a0', 0.1, 0, 'none', 4), [1, 1, 0.42], 24); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; g.tube([[Math.cos(a) * 0.5, 0.27 + Math.sin(a) * 0.5, z - 0.24], [0, 0.27, z - 0.42], [-Math.cos(a) * 0.5, 0.27 - Math.sin(a) * 0.5, z - 0.24]], 0.012, PAINT.brass, 8, 5); }
  // A shell of brass ribs opens from the lantern across the whole face, following its curve.
  const on = (a: number, y: number, k: number): P3 => { const r = hullX(y) + k; return [Math.sin(a) * r, y, -8.75 - Math.cos(a) * (1.55 + hullX(y) - 1.6 + k)]; }, ribs = 15;
  for (let k = 0; k < ribs; k++) {
    const f = (k / (ribs - 1)) * 2 - 1, a1 = f * 1.5, y1 = 0.72 - 0.42 * Math.abs(f) ** 3, a0 = Math.sin(f * 1.45) * 0.3, y0 = 0.27 + Math.cos(f * 1.45) * 0.36, pts: P3[] = [];
    for (let q = 0; q <= 7; q++) { const t = q / 7; pts.push(on(a0 + (a1 - a0) * t, y0 + (y1 - y0) * t ** 0.8 - 0.05 * Math.sin(t * Math.PI) * Math.abs(f), 0.012 + 0.03 * Math.sin(t * Math.PI))); }
    g.tube(pts, 0.026 - 0.008 * Math.abs(f), PAINT.brass, 12, 7); g.ball(0.034, ...on(a1, y1, 0.02), PAINT.brass, 1, 8);
  }
  // The plough: curved bars gathered to an edge, for snow, leaves and water.
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const f = k / 6; g.tube([on(s * (0.05 + f * 1.15), -0.3, 0.02), [s * (0.05 + f * 1.12), -0.62, z - 0.16 + f * f * 0.75], [s * (0.05 + f * 1.05), -1.0, z - 0.52 + f * 1.0]], 0.03, SPOKE, 8, 6); }
  for (const s of [-1, 1]) g.tube([[0, -1.02, z - 0.56], [s * 0.55, -1.02, z - 0.05], [s * 1.14, -1.02, z + 0.5]], 0.042, PAINT.brass, 10, 7);
  // Crown lamp and a small prow figure: a swift, wings back.
  g.lathe([[0.26, 0], [0.24, 0.05], [0.15, 0.08], [0.14, 0.34], [0.2, 0.38], [0.02, 0.52]], 0, 3.02, -8.75, PAINT.brass, 16); g.cyl(0.125, 0.125, 0.22, 0, 3.24, -8.75, st('#ffd9a0', 0.2, 0, 'none', 3), 14);
  g.in(M(0, 2.62, -10.18, 0.25), () => { g.ball(0.07, 0, 0, 0, PAINT.brass, [0.75, 0.75, 2.6], 10); g.ball(0.052, 0, 0.03, -0.2, PAINT.brass, [1, 1, 1.25], 10); g.cyl(0.002, 0.014, 0.07, 0, 0.03, -0.28, PAINT.brass, 6, -Math.PI / 2); for (const s of [-1, 1]) { g.grid([[v(s * 0.03, 0.02, -0.09), v(s * 0.05, 0.02, 0.08)], [v(s * 0.2, 0.09, -0.04), v(s * 0.19, 0.08, 0.1)], [v(s * 0.38, 0.11, 0.12), v(s * 0.34, 0.1, 0.2)], [v(s * 0.54, 0.08, 0.36), v(s * 0.53, 0.08, 0.37)]], PAINT.brass); g.grid([[v(0, 0.01, 0.14), v(s * 0.03, 0.01, 0.14)], [v(s * 0.02, 0.02, 0.24), v(s * 0.08, 0.02, 0.36)]], PAINT.brass); } });
}
const SPOKE = st('#a3232c', 0.35, 0, 'lacquer');
function gear(g: Geo, i: number) {
  // Buffers, a link that meets the next carriage's, and the steps between.
  for (const e of [-1, 1]) if (!((i === 0 && e < 0) || (i === CAR.count - 1 && e > 0))) { g.box(2.6, 0.26, 0.12, 0, -0.42, e * 9.93, PAINT.deep, 0.03); for (const s of [-1, 1]) g.lathe([[0.12, 0], [0.1, 0.03], [0.075, 0.05], [0.075, 0.2], [0.05, 0.21], [0.05, 0.36], [0.2, 0.37], [0.21, 0.4], [0.16, 0.43], [0, 0.445]], s * 0.92, -0.42, e * 9.98, s > 0 ? PAINT.steel : PAINT.brass, 16, (e * Math.PI) / 2); g.box(0.16, 0.2, 0.36, 0, -0.5, e * 10.14, PAINT.rust, 0.04); g.ring(0.1, 0.028, e > 0 ? 0.0 : 0.05, -0.5, e * 10.42, PAINT.steel, e > 0 ? Math.PI / 2 : 0, e > 0 ? 0 : Math.PI / 2, 16); }
  for (const s of [-1, 1]) { g.box(0.1, 0.24, 18.6, s * 0.95, -0.42, 0, PAINT.iron, 0.02); g.tube([[s * 0.95, -0.52, -4.6], [s * 0.95, -0.86, -2.2], [s * 0.95, -0.86, 2.2], [s * 0.95, -0.52, 4.6]], 0.026, PAINT.iron, 3, 5); for (const z of [-2.2, 2.2]) g.box(0.05, 0.4, 0.07, s * 0.95, -0.68, z, PAINT.iron); g.box(0.42, 0.42, 1.5, s * 1.1, -0.68, -1.9 * s, PAINT.black, 0.03); g.cyl(0.2, 0.2, 1.7, s * 0.55, -0.68, 2.6 * s, PAINT.copper, 14, Math.PI / 2); for (const q of [-0.6, 0.6]) g.ring(0.205, 0.015, s * 0.55, -0.68, 2.6 * s + q, PAINT.brass, 0, 0, 16); }
  g.tube([[0.3, -0.5, -9.5], [0.35, -0.62, 0], [0.3, -0.5, 9.5]], 0.03, PAINT.copper, 6, 5);
  for (const bz of [-7, 7]) {
    const drive = i === 0 && bz < 0; for (const s of [-1, 1]) { g.box(0.09, 0.2, 2.9, s * 1.0, -0.64, bz, PAINT.iron, 0.03); g.box(0.14, 0.1, 0.9, s * 1.03, -0.5, bz, PAINT.rust, 0.02); for (const q of [-0.26, 0, 0.26]) g.cyl(0.075, 0.075, 0.2, s * 1.03, -0.4, bz + q, PAINT.rust, 8); for (const q of [-1.1, 1.1]) { g.box(0.13, 0.26, 0.26, s * 1.04, -0.72, bz + q, PAINT.iron, 0.03); g.lathe([[0, 0.05], [0.07, 0.04], [0.09, 0]], s * 1.11, -0.74, bz + q, PAINT.brass, 10, 0, -s * Math.PI / 2); g.box(0.1, 0.34, 0.07, s * 0.72, -0.7, bz + q * 0.5, PAINT.rust, 0.02); } }
    g.box(1.9, 0.16, 0.5, 0, -0.56, bz, PAINT.iron, 0.04);
    for (const q of [-1.1, 1.1]) g.moving('wheel', [0, -0.74, bz + q], () => { g.cyl(0.07, 0.07, 1.6, 0, -0.74, bz + q, PAINT.steel, 8, 0, Math.PI / 2); for (const s of [-1, 1]) { const x = s * 0.72; g.lathe([[0.06, 0.09], [0.12, 0.08], [0.12, 0.02], [0.36, 0.01], [0.365, 0.055], [0.455, 0.05], [0.46, -0.03], [0.49, -0.045], [0.49, -0.07], [0.36, -0.06], [0.1, -0.05]], x, -0.74, bz + q, PAINT.steel, 24, 0, -s * Math.PI / 2); g.add(new TorusGeometry(0.39, 0.012, 5, g.seg(28, 14)), M(x + s * 0.062, -0.74, bz + q, 0, Math.PI / 2), PAINT.cream); g.add(new CylinderGeometry(0.115, 0.115, 0.1, 14), M(x + s * 0.04, -0.74, bz + q, 0, 0, Math.PI / 2), PAINT.brass); const ns = g.detail > 0.8 ? 11 : 8; for (let k = 0; k < ns; k++) { const a = (k / ns) * 6.283; g.box(0.05, 0.27, 0.05, x + s * 0.06, -0.74 + Math.cos(a) * 0.245, bz + q + Math.sin(a) * 0.245, SPOKE, 0.012, 0, a); } if (drive) g.cyl(0.05, 0.05, 0.14, x + s * 0.12, -0.74 + 0.17, bz + q, PAINT.brass, 8, 0, Math.PI / 2); } });
    if (drive) g.moving('rod', [0, 0, 0], () => { for (const s of [-1, 1]) { g.box(0.045, 0.1, 2.35, s * 0.9, -0.57, bz, PAINT.steel, 0.02); for (const q of [-1.1, 1.1]) g.cyl(0.09, 0.09, 0.055, s * 0.9, -0.57, bz + q, PAINT.brass, 12, 0, Math.PI / 2); } });
  }
}
/** The folding passage between two carriages. Bends with both. */
export function gangway(g: Geo) {
  const cloth = st('#6a3a2c', 0.7, 0, 'leather'), hoopS = st('#8d6a38', 0.4, 1, 'brass'), n = 14, sec: [number, number][] = [[-0.68, -0.02], [-0.7, 1.7], ...spread(1, 7, 6).map((k) => [-Math.cos((k / 8) * Math.PI) * 0.7, 1.7 + Math.sin((k / 8) * Math.PI) * 0.55] as [number, number]), [0.7, 1.7], [0.68, -0.02]];
  const at = (z: number, fn: () => void) => g.moving('joint', [(z - 10) / 1, 0, 0], fn); const rows: { z: number; k: number }[] = Array.from({ length: n + 1 }, (_, i) => ({ z: 10 + i / n, k: i % 2 ? 0.12 : 0 }));
  for (const [r0, r1] of rows.slice(1).map((r, i) => [rows[i], r])) for (let j = 0; j < sec.length - 1; j++) { const p = [r0, r0, r1, r1].map((r, q) => { const s = sec[q === 0 || q === 3 ? j : j + 1], l = Math.hypot(s[0], s[1] - 1.1) || 1; return v(s[0] + (s[0] / l) * r.k, s[1] + ((s[1] - 1.1) / l) * r.k, r.z); }); const no = p[1].clone().sub(p[0]).cross(p[3].clone().sub(p[0])).normalize(), id = p.map((q) => { let o = 0; at(q.z, () => { o = g.vert(q, no, cloth); }); return o; }); g.tri(id[0], id[1], id[2]); g.tri(id[0], id[2], id[3]); }
  for (const z of [10.0, 10.333, 10.666, 11.0]) { const zs = Math.min(10.98, Math.max(10.02, z)); at(zs, () => g.tube(sec.map(([x, y]) => [x * 0.97, y - 0.01, zs] as P3), 0.018, hoopS, 18, 5)); }
  for (let k = 0; k < 5; k++) { const a = 10 + k * 0.2, pts = [[-0.62, a], [0.62, a], [0.62, a + 0.2], [-0.62, a + 0.2]], id = pts.map(([x, z]) => { let o = 0; at(z, () => { o = g.vert(v(x, 0.004, z), v(0, 1, 0), st('#6e5a3c', 0.45, 0.8, 'brass')); }); return o; }); g.tri(id[0], id[2], id[1]); g.tri(id[0], id[3], id[2]); }
}

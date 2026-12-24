/** The people of the canyon. Where each one is and what they are doing depends on the hour and nothing else, so their day runs either way. */
import { Color, Mesh, MeshLambertMaterial, Sphere, Vector3 } from 'three';
import { clamp, lerp, rng, smooth, type TourStop } from '../../src/core';
import type { HH } from './kit';
import { crowd, SHAPES, type Build, type Crowd } from './folk-body';
import { Build as Tri } from './garden-grow';
import { railX } from './town-kit';
import { mod } from './hours';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }

// Left arm, right arm, nod, turn, lean, sway, sit, lantern, key, parasol, arms out, head tilt; then how much of it beats, and which beat.
type Pose = number[]; const N = 12;
const P = (o: Partial<Record<'l' | 'r' | 'nod' | 'turn' | 'lean' | 'sway' | 'sit' | 'lamp' | 'sun' | 'out' | 'tilt' | 'beat' | 'kind', number>>): Pose => [o.l ?? 0, o.r ?? 0, o.nod ?? 0, o.turn ?? 0, o.lean ?? 0, o.sway ?? 0, o.sit ?? 0, o.lamp ?? 0, 0, o.sun ?? 0, o.out ?? 0.06, o.tilt ?? 0, o.beat ?? 0, o.kind ?? 0];
const SHUT = P({ nod: -0.62, lean: 0.1, out: 0.02 }), REST = P({ nod: 0.04 }), POLISH = P({ l: 0.4, r: 1.25, lean: 0.16, nod: -0.2, beat: 1, kind: 1 }), WIND = P({ l: 1.32, r: 1.32, nod: -0.12, lean: 0.05, beat: 1, kind: 2 }), WOUND = P({ nod: 0.12, out: 0.1 }), TALK = P({ l: 0.25, r: 0.75, turn: 0.15, nod: 0.05, beat: 1, kind: 3 }), SWEEP = P({ l: 0.75, r: 0.9, lean: 0.12, nod: -0.25, beat: 1, kind: 4 }), CARRY = P({ l: 1.25, r: 1.25, nod: 0.08 }), STROLL = P({ l: 0.15, r: 0.95, sun: 1, nod: 0.05 }), MARCH = P({ l: 0.5, r: 0.5, nod: 0.12 }), DANCE = P({ l: 0.35, r: 0.35, out: 1.15, nod: 0.12, beat: 1, kind: 5 }), PLAY = P({ l: 2.5, r: 2.4, out: 0.4, nod: 0.3, beat: 1, kind: 5 });
const STARS = P({ nod: 0.78, lean: -0.1, out: 0.12 }), LIGHT = P({ l: 1.15, r: 0.1, nod: 0.5, lamp: 1, lean: -0.04 }), GLOW = P({ l: 1.5, r: 0.3, out: 0.5, nod: 0.3, lamp: 1, beat: 1, kind: 5 }), GAZE = P({ l: 0.3, r: 0.9, nod: 0.75, lean: -0.08 }), SEAT = P({ l: 0.62, r: 0.62, sit: 1, nod: -0.05 }), SEATUP = P({ l: 0.5, r: 0.5, sit: 1, nod: 0.75, lean: -0.1 });

/** One moment of a day: from here the person goes in a line to the next, or round a ring if r is set. */
interface Key { h: number; x: number; y: number; z: number; yaw: number; pose: Pose; ring?: { x: number; z: number; r: number; a: number; w: number } }
const Y = 1.225, SUNWARD = 1.353 /* the bearing of the held sun, as a turn from north towards the west */, LANE = -47.5, RING = { x: -35, z: 39 };
const TAU = Math.PI * 2;
interface Person { kind: Build; i: number; day: Key[]; night: Key[]; scale: number; seed: number; key: number; at: Vector3; look: number; crowd: Crowd; slot: number; still: boolean }

export async function buildFolk(w: HH): Promise<Part> {
  const { ctx, H } = w, hi = ctx.quality === 'high', count = hi ? 70 : 32, r = rng('the people of the rail');
  // ------------------------------------------------ who stands where when the sun is held
  const taken = (z: number) => { const m = mod(z + 44 + 4, 8) - 4; if (Math.abs(m) < 0.72) return Math.sign(m || 1) * 0.74 - m; for (const t of [-14, 13, 33, 61, 82]) if (Math.abs(z - t) < 0.62) return Math.sign(z - t || 1) * 0.64 - (z - t); return 0; };
  const slots: number[] = []; for (const e of [1, -1]) { let z = 23 + e * 0.5, n = 0; while (slots.length < (e > 0 ? Math.ceil((count - 5) / 2) : count - 5)) { z += taken(z); slots.push(z); const d = Math.abs(z - 23); n++; z += e * ((hi ? 1.02 : 1.8) + d * d * (hi ? 0.0015 : 0.002) + (n % 4 === 3 ? 0.75 : 0) + r() * 0.25); } }
  slots.sort((a, b) => a - b);
  const people: { kind: Build; z: number; role?: 'alone' | 'parent' | 'lifted' | 'lean1' | 'lean2' }[] = []; const mix: Build[] = ['striker', 'lady', 'elder', 'striker', 'lady', 'keeper', 'child', 'lady', 'elder', 'striker'];
  slots.forEach((z, i) => people.push({ kind: i % 17 === 5 ? 'child' : mix[(i * 7 + (i >> 2)) % 10], z }));
  const near = (z: number) => people.reduce((b, p, i) => (!p.role && Math.abs(p.z - z) < Math.abs(people[b].z - z) ? i : b), 0);
  { const a = near(27.3), z = people[a].z; people[a] = { kind: 'striker', z, role: 'parent' }; people.push({ kind: 'child', z, role: 'lifted' }); const c = near(18.5); people[c].kind = 'striker'; people[c].role = 'lean1'; people.push({ kind: 'lady', z: people[c].z - 0.66, role: 'lean2' }); for (const p of people) if (!p.role && Math.abs(p.z - people[c].z + 0.66) < 0.85) p.z -= 0.7; people.push({ kind: 'elder', z: 36, role: 'alone' }); }
  const ALONE = { x: railX(36) + 6, z: 36 };
  const size = (i: number) => 1.22 + 0.11 * (((i * 37) % 11) / 11), reach = (k: Build, i: number) => { const S = SHAPES[k], q = S.shoulder / 1.72, z = size(i), a = k === 'child' ? 1.35 : Math.acos(clamp((S.shoulder - 0.07 * q - 1.19 / z) / S.arm, -0.9, 0.98)); return { a, d: z * S.arm * Math.sin(a) + (k === 'child' ? 0.34 : 0.12) }; };

  // ------------------------------------------------ writing one person's day
  const total = people.length, bridge = (toEast: boolean, z: number, from: [number, number]): [number, number, number][] => { const way: [number, number, number][] = [[LANE, Y, -1], [-21, Y, -4], [-16.2, Y, -24], [-7.1, 6.78, -24], [9.1, 6.98, -24], [9.1, 6.98, -21.9], [9.1, Y, -12.4], [10.2, Y, z]]; return toEast ? [[from[0], Y, from[1]], ...way] : [...way.reverse(), [from[0], Y, from[1]]]; };
  const write = (p: (typeof people)[number], i: number): [Key[], Key[]] => {
    const q = rng(900 + i * 13), day: Key[] = [], night: Key[] = []; let out = day; const child = p.kind === 'child', lady = p.kind === 'lady', east = !p.role && i % 5 === 2, rx = railX(p.z), h = reach(p.kind, i);
    const put = (hr: number, x: number, z: number, yaw: number, pose: Pose, y = Y, ring?: Key['ring']) => out.push({ h: hr, x, y, z, yaw, pose, ring });
    /** Travel along points, arriving at the end of the time, at an even pace. */
    const go = (h0: number, h1: number, pts: [number, number, number][], pose: Pose, yaw: number, end: Pose) => { const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2])); pts.forEach(([x, y, z], k) => put(lerp(h0, h1, L[k] / (L[L.length - 1] || 1)), x, z, yaw, k === pts.length - 1 ? end : pose, y)); };
    // The place at the rail.
    let R = { x: rx + h.d, y: Y, z: p.z, yaw: SUNWARD + q.range(-0.05, 0.05), pose: P({ l: h.a, r: h.a, nod: 0.05 + 0.05 * q(), turn: q.range(-0.1, 0.1), lean: 0.04 + 0.05 * q() }) };
    if (!p.role && lady && q() < 0.45) R.pose = P({ l: h.a, r: 0.85, sun: 1, nod: 0.05 }); else if (!p.role && q() < 0.16) R.pose = P({ l: h.a, r: 2.05, nod: 0.02, out: -0.12 }); /* shading the eyes */
    if (p.role === 'parent') { R.pose = P({ l: h.a, r: 2.75, out: 0.1, nod: 0.08 }); } if (p.role === 'lifted') { const par = people.findIndex((o) => o.role === 'parent'), ph = reach('striker', par); R = { x: rx + ph.d + 0.1, y: Y + SHAPES.striker.shoulder * size(par) - 0.2, z: p.z - 0.6, yaw: SUNWARD, pose: P({ l: 0.5, r: 2.2, out: 0.3, nod: 0.1, sit: 1 }) }; }
    if (p.role === 'lean1') R.pose = P({ l: 0.35, r: h.a, sway: 0.085, tilt: 0.2, nod: 0.02, out: 0.24 }); if (p.role === 'lean2') R.pose = P({ l: h.a, r: 0.3, sway: -0.13, tilt: -0.34, nod: 0.02 });
    if (p.role === 'alone') R = { x: ALONE.x, y: Y, z: ALONE.z, yaw: -Math.PI / 2, pose: SEAT };
    const shut = p.role === 'alone' ? P({ l: 0.62, r: 0.62, sit: 1, nod: -0.6, lean: 0.12 }) : [0, 0, SHUT[2], 0, 0.1, R.pose[5], 0, 0, 0, 0, 0.02, 0, 0, 0];
    // Morning. Threes and fours share a spot: someone winds, someone is wound, someone talks.
    const g = Math.floor(i / 3), m = i % 3, gz = -30 + ((g * 23.7) % 118), gx = [-20.5, -31, -39, -50][g % 4] + q.range(-1, 1), wind = !east && g % 2 === 0, wa = q() * 6.28;
    let work: [number, number, number, Pose]; if (east) work = [10.2, -6 + ((i * 11) % 60), Math.PI / 2 + q.range(-1, 1), q() < 0.5 ? SWEEP : POLISH]; else if (child) work = [gx, gz, wa, PLAY]; else if (wind) work = m === 0 ? [gx, gz, 0.4, WOUND] : m === 1 ? [gx + 0.33, gz + 0.86, 0.4, WIND] : [gx - 1.5, gz - 0.7, -1.4, TALK]; else work = [gx + Math.cos(m * 2.1) * 1.1, gz + Math.sin(m * 2.1) * 1.1, Math.atan2(Math.cos(m * 2.1), Math.sin(m * 2.1)), m === 0 ? CARRY : m === 1 ? TALK : SWEEP];
    const [wx, wz, wy, wp] = work, wake = 4.6 + q() * 0.9, rank = i >> 1, side = i % 2 ? 1 : -1, qx = LANE + side * 0.85, qz = lerp(29, 90, rank / (total / 2)), pz = qz - 62;
    const morning = (h0: number, h1: number, from: [number, number], pose: Pose) => go(h0, h1, east ? bridge(true, wz, from) : [[from[0], Y, from[1]], [wx, Y, wz]], pose, wy, wp);
    put(0, R.x, R.z, R.yaw, shut); put(wake - 0.5, R.x, R.z, R.yaw, shut); put(wake, p.role === 'lifted' ? R.x + 0.9 : R.x, R.z, R.yaw, REST); morning(wake + 0.15, wake + 1.9, [p.role === 'lifted' ? R.x + 0.9 : R.x, R.z], REST);
    // Second half of the morning is spent somewhere else, if not across the line.
    if (!east) { put(8.7 + q() * 0.6, wx, wz, wy, wp); const ox = -24 - 24 * q(), oz = clamp(gz + q.range(-14, 14), -32, 90), op = child ? PLAY : q() < 0.45 ? TALK : lady ? STROLL : POLISH; put(9.6 + q() * 0.3, ox, oz, wa, op); put(11 + q() * 0.2, ox, oz, wa + 0.4, op); } else put(10.4 + q() * 0.2, wx, wz, wy, wp);
    const pm = lady ? STROLL : p.kind === 'keeper' ? CARRY : MARCH; if (east) go(10.7, 11.85, bridge(false, wz, [qx, qz]), REST, 0, pm); else put(11.8, qx, qz, 0, pm);
    put(12, qx, qz, 0, pm); put(13.25, qx, pz, 0, pm);
    // The afternoon dance: two rings, one each way.
    const inner = i % 3 === 0, ringN = inner ? Math.ceil(total / 3) : Math.floor((total * 2) / 3), idx = inner ? i / 3 : i - Math.floor(i / 3) - 1, rr = inner ? (hi ? 6.2 : 3.6) : hi ? 10.4 : 6.6, om = (inner ? -1 : 1) * 1.9, ang = (idx / ringN) * TAU; const ring = { x: RING.x, z: RING.z, r: rr, a: ang, w: om };
    const on = (hr: number, a: number) => [RING.x + Math.cos(a + om * hr) * rr, RING.z + Math.sin(a + om * hr) * rr] as const; const D0 = 13.95, D1 = 15.1, [ax, az] = on(0, ang), [bx, bz] = on(D1 - D0, ang); put(D0, ax, az, 0, DANCE, Y, ring); put(D1, bx, bz, 0, DANCE);
    // Then two by two along the water that is not there, and at last to the rail.
    const sx = [-44, -31, -22][g % 3] + (m - 1) * 0.9, sz = clamp(gz * 0.8 + 6, -26, 80); put(15.75 + q() * 0.1, sx, sz, 0, lady ? STROLL : REST); const arrive = p.role === 'alone' ? 16.9 : 17.35 + q() * 0.95; put(arrive - 0.75, sx, clamp(sz + (g % 2 ? 26 : -22), -30, 86), 0, lady ? STROLL : REST);
    if (p.role === 'lifted') { put(arrive, R.x + 1.1, R.z, R.yaw, REST); put(18.5, R.x + 1.1, R.z, R.yaw, REST); put(18.72, R.x, R.z, R.yaw, R.pose, R.y); } else if (p.role === 'parent') { put(arrive, R.x, R.z, R.yaw, REST); put(18.5, R.x, R.z, R.yaw, REST); put(18.72, R.x, R.z, R.yaw, R.pose); } else if (p.role === 'alone') { put(arrive, R.x - 0.25, R.z, R.yaw, REST); put(arrive + 0.3, R.x, R.z, R.yaw, R.pose); } else { put(arrive, R.x + 0.5, R.z, R.yaw, REST); put(arrive + 0.22, R.x, R.z, R.yaw, R.pose); }
    const tail = 19.35 + q() * 0.7; put(tail, R.x, R.z, R.yaw, R.pose, R.y); if (p.role === 'lifted') { put(tail + 0.25, R.x + 0.4, R.z, R.yaw, REST); } put(tail + 0.9, R.x, R.z, R.yaw, shut); put(24.01, R.x, R.z, R.yaw, shut);
    // The other night, the one with stars in it. The look goes along the rail like a wave from the middle; the one on the bench is last.
    out = night; const o = p.role === 'alone' ? 1.55 : p.role === 'lifted' ? 0 : clamp(Math.abs(p.z - 27) / 48) * 1.05 + q() * 0.22, up = 19.55 + o; put(18.8, R.x, R.z, R.yaw, R.pose, R.y); put(up, R.x, R.z, R.yaw, R.pose, R.y);
    if (p.role === 'alone') { put(up + 0.6, R.x, R.z, R.yaw, SEATUP); put(21.9, R.x, R.z, R.yaw, SEATUP); } else { const lift = p.role === 'lifted' ? P({ l: 2.5, r: 2.6, out: 0.35, nod: 0.6, sit: 1 }) : p.role === 'parent' ? P({ l: h.a, r: 2.75, out: 0.1, nod: 0.6 }) : p.role?.startsWith('lean') ? [...R.pose.slice(0, 2), 0.66, ...R.pose.slice(3)] : q() < 0.12 && !child ? GAZE : STARS; put(up + 0.65, R.x, R.z, R.yaw, lift, R.y); put(21.15 + o * 0.5, R.x, R.z, R.yaw, lift, R.y);
      if (p.role === 'lifted') put(21.6, R.x + 0.6, R.z, R.yaw, REST); else put(21.5 + o * 0.5, R.x, R.z, R.yaw, child ? STARS : LIGHT); }
    const N0 = 22.75, [cx, cz] = on(0, ang), om2 = om * 0.55, end = 27.3 + q() * 0.3; put(22.05 + o * 0.12, R.x, R.z, R.yaw, child ? STARS : LIGHT); put(N0, cx, cz, 0, child ? PLAY : GLOW, Y, { ...ring, w: om2 }); const ea = ang + om2 * (end - N0), ex = RING.x + Math.cos(ea) * rr, ez = RING.z + Math.sin(ea) * rr; put(end, ex, ez, 0, child ? PLAY : GLOW); put(end + 0.4, ex, ez, 0, child ? STARS : LIGHT); morning(28.2 + q() * 0.3, 30.2, [ex, ez], REST); put(31, wx, wz, wy, wp);
    return [day, night];
  };

  // ------------------------------------------------ bodies
  const coats = ['#a8452f', '#5c3a56', '#4f8a7c', '#c98a3c', '#8a3a3c', '#d9c4a0', '#6d4a34', '#3f6f66', '#b9603f', '#7a4a6a'], trims = ['#e8c48a', '#d98f6c', '#efe4cc', '#4b2f3c', '#e0a45c', '#7a3a36'], kinds: Build[] = ['striker', 'lady', 'elder', 'keeper', 'child'];
  const area = new Sphere(new Vector3(-28, 4, 24), 92), crowds: Crowd[] = [], list: Person[] = [];
  for (const k of kinds) { const mine = people.map((p, i) => ({ p, i })).filter((o) => o.p.kind === k); if (!mine.length) continue; const c = crowd(k, mine.length, hi, mine.map(({ i }) => [new Color(coats[(i * 7 + 3) % coats.length]).multiplyScalar(0.92 + 0.2 * r()), new Color(trims[(i * 5 + 1) % trims.length])]), area); crowds.push(c); ctx.add(c.mesh);
    mine.forEach(({ p, i }, slot) => { const [day, night] = write(p, i), q = rng(77 + i); list.push({ kind: k, i, day, night, scale: p.role === 'lifted' ? 0.86 : size(i), seed: q(), key: q.range(2, 5) * q.sign(), at: new Vector3(), look: 0, crowd: c, slot, still: true }); }); await ctx.breathe(); }

  // ------------------------------------------------ reading it back
  const where = (K: Key[], h: number, out: { x: number; y: number; z: number; k: number; t: number }) => {
    let k = 0; while (k < K.length - 2 && K[k + 1].h <= h) k++; const a = K[k], b = K[k + 1], t = clamp((h - a.h) / Math.max(1e-4, b.h - a.h)); out.k = k; out.t = t;
    if (a.ring) { const g = a.ring, u = (h - a.h) * g.w; out.x = g.x + Math.cos(g.a + u) * g.r; out.z = g.z + Math.sin(g.a + u) * g.r; out.y = a.y; return; }
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 0.01 && a.y === b.y) { out.x = a.x; out.z = a.z; out.y = a.y; return; }
    // Little pushes along the groove, not a slide.
    const n = Math.max(1, Math.round(L / 0.85)), u = t * n, f = Math.floor(u), s = L < 2 ? t * t * (3 - 2 * t) : (f + smooth(0.25, 1, u - f)) / n; out.x = a.x + dx * s; out.z = a.z + dz * s; out.y = a.y + (b.y - a.y) * s;
  };
  const p0 = { x: 0, y: 0, z: 0, k: 0, t: 0 }, p1 = { ...p0 }, p2 = { ...p0 }, pose = new Float32Array(14); let lastH = -99, lastRel = false, busy = true;
  const spoken = new Map<Person, number>();
  const place = (o: Person, h: number, rel: boolean, calm: number) => {
    const nightNow = rel && (h < 6.45 || h >= 19), K = nightNow ? o.night : o.day, hh = nightNow && h < 12 ? h + 24 : h; where(K, hh, p0); where(K, hh + 0.05, p1); where(K, hh - 0.05, p2);
    const a = K[p0.k], b = K[p0.k + 1], t = p0.t * p0.t * (3 - 2 * p0.t); let fx = -lerp(Math.sin(a.yaw), Math.sin(b.yaw), t), fz = -lerp(Math.cos(a.yaw), Math.cos(b.yaw), t), dx = p1.x - p2.x, dz = p1.z - p2.z; const L = Math.hypot(dx, dz), ringing = !!a.ring; let move = ringing ? 0 : L / (L + 0.55); if (L < 0.02) move = 0;
    if (ringing) { fx = a.ring!.x - p0.x; fz = a.ring!.z - p0.z; const l = Math.hypot(fx, fz); fx /= l; fz /= l; const s = a.ring!.w > 0 ? 0.8 : -0.8, tx = -fz * -s, tz = fx * -s; fx += tx; fz += tz; }
    else if (move) { fx = fx * (1 - move) + (dx / L) * move * 1.6; fz = fz * (1 - move) + (dz / L) * move * 1.6; } const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    for (let i = 0; i < 14; i++) { const v = a.pose[i] + (b.pose[i] - a.pose[i]) * (i === 13 ? Math.round(t) : t); pose[i] = v; } if (move > 0.02) { const keep = 1 - move; pose[2] *= keep; pose[4] = pose[4] * keep + 0.06 * move; pose[5] *= keep; pose[12] *= keep; if (pose[9] < 0.5 && pose[7] < 0.3) { pose[0] = pose[0] * keep + 0.25 * move; pose[1] = pose[1] * keep + 0.25 * move; } }
    // The beat of what they do, in the hour's own time.
    const e = pose[12] * calm, c = h * 95 + o.seed * 30; if (e > 0.01) { const s = Math.sin(c), s2 = Math.sin(c * 0.5); switch (Math.round(pose[13])) { case 1: pose[1] += 0.28 * s * e; pose[10] += 0.14 * Math.cos(c) * e; break; case 2: pose[0] += 0.2 * s * e; pose[1] -= 0.2 * s * e; break; case 3: pose[1] += 0.35 * s2 * e; pose[2] += 0.12 * s * e; pose[3] += 0.2 * s2 * e; break; case 4: pose[0] += 0.22 * s * e; pose[1] += 0.22 * s * e; pose[3] += 0.1 * s * e; pose[5] += 0.05 * s * e; break; default: pose[5] += 0.09 * s2 * e; pose[10] += 0.12 * s * e; pose[11] += 0.12 * s2 * e; } } else if (move > 0.3) pose[5] += 0.025 * Math.sin(c * 2);
    const at = spoken.get(o) ?? 0; if (at > 0) { const cx = ctx.camera.position.x - p0.x, cz = ctx.camera.position.z - p0.z, want = Math.atan2(fz * cx - fx * cz, fx * cx + fz * cz), g = smooth(0, 0.8, at) * smooth(0, 1, 6 - at + 0.001); pose[3] += (clamp(want, -1.25, 1.25) - pose[3]) * g; pose[2] += (0.04 - pose[2]) * g * 0.8; }
    const s = o.scale, i = o.slot * 4, m = o.slot * 16, M = o.crowd.M, A = o.crowd.A, B = o.crowd.B, C = o.crowd.C; for (let j = 0; j < 4; j++) { A[i + j] = pose[j]; B[i + j] = pose[4 + j]; C[i + j] = pose[8 + j]; } C[i] = nightNow || h > 6 && h < 19.6 ? mod(h * o.key * 9, TAU) : 0;
    // Columns: right, up, back.
    M[m] = -fz * s; M[m + 1] = 0; M[m + 2] = fx * s; M[m + 4] = 0; M[m + 5] = s; M[m + 6] = 0; M[m + 8] = -fx * s; M[m + 9] = 0; M[m + 10] = -fz * s; M[m + 12] = p0.x; M[m + 13] = p0.y; M[m + 14] = p0.z; M[m + 15] = 1; o.at.set(p0.x, p0.y, p0.z); o.still = L < 0.3;
  };

  // ------------------------------------------------ grooves they run in, and the bench of the one who faces the other way
  const b = new Tri(false), gy = 1.236, line = (x0: number, z0: number, x1: number, z1: number, wd = 0.045) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * wd, nz = ((x1 - x0) / l) * wd; b.quad([x0 - nx, gy, z0 - nz], [x0 + nx, gy, z0 + nz], [x1 + nx, gy, z1 + nz], [x1 - nx, gy, z1 - nz], [0, 1, 0]); }; b.paint('#c8963e');
  for (const e of [-1, 1]) line(LANE + e * 0.85, -34, LANE + e * 0.85, 91, 0.06); for (const rr of hi ? [6.2, 10.4] : [3.6, 6.6]) for (let i = 0; i < 64; i++) line(RING.x + Math.cos((i / 64) * TAU) * rr, RING.z + Math.sin((i / 64) * TAU) * rr, RING.x + Math.cos(((i + 1) / 64) * TAU) * rr, RING.z + Math.sin(((i + 1) / 64) * TAU) * rr, 0.06);
  for (const p of people) if (!p.role || p.role === 'parent' || p.role === 'lean1') line(railX(p.z) + 0.5, p.z, LANE - 0.85, p.z + (LANE - railX(p.z)) * 0.12);
  { const { x, z } = ALONE; b.paint('#a4683f'); for (let i = 0; i < 4; i++) b.box(x + 0.22 - i * 0.16, Y + 0.44, z, 0.14, 0.06, 2.2); for (let i = 0; i < 3; i++) b.box(x - 0.42 - i * 0.05, Y + 0.62 + i * 0.17, z, 0.05, 0.13, 2.2); b.paint('#8a5f2c'); for (const e of [-0.95, 0.95]) { b.box(x, Y + 0.2, z + e, 0.55, 0.42, 0.08); b.box(x - 0.45, Y + 0.7, z + e, 0.06, 0.7, 0.06); } }
  const floor = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 })); floor.receiveShadow = true; floor.userData.noCollide = true; floor.name = 'grooves'; ctx.add(floor);

  // ------------------------------------------------ a few of them speak
  const by = (role: string) => list.find((o) => people[o.i].role === role)!, pick = (k: Build, z: number) => list.filter((o) => o.kind === k && !people[o.i].role).sort((a, c) => Math.abs(people[a.i].z - z) - Math.abs(people[c.i].z - z))[0];
  const words: [Person | undefined, string, string, string][] = [
    [pick('keeper', 22), 'There is a stay in the drowned tower. Go back far enough into the morning and the sand will lift you to it.', 'I kept one light all this time, so we would not lose it. Look how many there are.', 'The sand is high early. That is when I climb the tower.'],
    [pick('striker', 14), 'At six the great hand lies level. We hid a stay at the very end of it, where nobody would walk.', 'I have struck every hour but this one. I did not know it had a sound.', 'At six the great hand is a bridge. I would not look down.'],
    [pick('elder', 33), 'The third stay is up on the beam. The lift only reaches it at noon.', 'I thought the dark would be empty.', 'Noon. The lift goes all the way up at noon.'],
    [by('parent'), 'Look well, little one. They say it is the last.', 'I told her it was the last. I have never been so glad to be wrong.', 'She wants to be lifted up. Later, I tell her. When it is time.'],
    [by('lifted'), 'It isn\'t moving. Is it tired?', 'There are more of them!', 'I can run faster than the bell.'],
    [by('lean2'), 'We said we would go in when it set.', 'It set. We have not gone in.', 'We are saving our places at the rail.'],
    [by('alone'), 'I have seen the sun. I would rather look at them.', 'There. I was hoping there was something else.', 'Everyone will be at the rail tonight. Everyone always is.'],
    [pick('lady', 45), 'Three stays hold the pendulum. One of us chose each of them, and none of us will say who.', 'Do they have names? We shall have to give them names.', 'We walk at noon, all of us. Then we dance, in case.'],
  ];
  for (const [o, held, after, day] of words) if (o) { const spot = new Vector3(); ctx.interact({ at: spot, radius: 2.7, label: 'Listen', enabled: () => { spot.copy(o.at); spot.y += o.kind === 'child' ? 0.9 : 1.55; return !H.held && o.still; }, use() { const h = H.h, dark = h > 20.6 || h < 4.6; spoken.set(o, 6); ctx.hud.note(w.released() ? (dark || h > 19.5 ? after : h > 16.5 ? 'It can set now. We will still be here.' : day) : dark ? 'Nothing. A spring, wound all the way down.' : h > 16.5 ? held : day, 7); } }); }

  const pl = ctx.player;
  return {
    update(dt) {
      const h = H.h, rel = w.released(); for (const [o, t] of spoken) { const n = t - dt; if (n <= 0) spoken.delete(o); else spoken.set(o, n); busy = true; }
      if (Math.abs(h - lastH) > 1e-5 || rel !== lastRel || busy) { busy = false; lastH = h; lastRel = rel; const calm = 1 / (1 + H.speed * H.speed * 4); for (let i = 0; i < list.length; i++) place(list[i], h, rel, calm); for (const c of crowds) c.flush(); }
      const nigh = Math.hypot(ctx.camera.position.x + 35, ctx.camera.position.z - 25) < 135; for (const c of crowds) c.mesh.castShadow = nigh;
      // Nobody can be walked through while the hour is quiet; they lean you aside, they never trap you.
      if (!H.held && !pl.aboard && Math.abs(H.speed) < 0.2 && pl.position.x > -80 && pl.position.x < 16) for (let i = 0; i < list.length; i++) { const o = list[i], dx = pl.position.x - o.at.x, dz = pl.position.z - o.at.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.01 && Math.abs(pl.position.y - o.at.y) < 1.8) { const k = Math.min(0.6 - d, dt * 5) / d; pl.position.x += dx * k; pl.position.z += dz * k; } }
    },
    tour: [{ name: 'the rail', at: [railX(23) + 9.5, 1.3, 27], look: [-170, 26, -2], via: 'jump' }, { name: 'faces', at: [railX(30) + 2.3, 1.3, 21], look: [railX(30) + 1.2, 2.5, 30] }],
  };
}

/** Everything that lives and moves in Tare: the Hung Folk, the traffic, the birds, the lanterns. */
import { Color, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { clamp, damp, midi, paint, rng } from '../../src/core';
import type { City, Part } from './balance';
import { ball, C, L, U } from './shared';
import { distantFigure, figure, FOLK_VERT, FOLK_VERT_HEAD, KINDS, type Kind } from './folk-figures';
import { attr, lively, quiet } from './folk-kit';
import { buildTraffic } from './folk-traffic';
import { buildAir } from './folk-air';

interface Soul {
  kind: number; tag?: string; scale: number; tint: Color; phase: number;
  /** Where on a path: centre line points, or a spot. pan: 0 fixed, -1 west, 1 east. */
  path: Vector3[]; s: number; dir: number; speed: number; loop: boolean; len: number; wait: number; pan: 0 | -1 | 1;
  yaw: number; home: number; pos: Vector3; ox: number; oz: number; lift: number; head: number; nod: number; line: number;
}
const LINES = [
  'My grandmother let out the line. My mother let out the line.', 'Red means weight. Red always means weight.', 'Lend it a while. The hook always gives it back.',
  'I dropped a spoon last spring. It fell on my roof in autumn.', 'Do not step aside for the dark. It is only lower down.', 'When you sink, someone you never met sees the morning.',
  'My cousin fell off on Tuesday. She was home by supper.', 'Which way is the ground? Ask the bird. Ask it twice.', 'You walk with your feet on it. How odd.', 'The train weighs more when someone is leaving.',
  'At the Skyhook a red weight hangs from nothing. Nobody asks.', 'The Sounding House pays by the fathom. We are all still owed.', 'I live downstairs. It is always evening there.', 'Bring the far side up and you must go down. That is manners.',
  'Leap when you are light. The roofs have doors.', 'I have been to the bottom shelf of the city. There was another.', 'Hold still. There. Now we are both level.', 'Three hundred years of rope. Where do they put it all?', 'The bells know which side is heavy before we do.', 'It rained upward once. We were very polite about it.',
];
const LIGHT = ['Oh! You have put yourself down somewhere.', 'Careful. You could be posted, at that weight.', 'I remember being lent out. The view is lovely.', 'Do not sneeze.'];
const TAGGED: Record<string, string[]> = {
  master: ['I weigh the city each hour. It weighs what it weighed.', 'One of you tips all of us. That is not a flaw.', 'The line below and the line above are the same thickness. Hm.', 'Nothing has ever been lost from Tare. I have checked twice.'],
  dropper: ['Ssh. I am waiting for it to land.', 'Four hundred and six pebbles. Not one has said anything.', 'Yesterday one hit my hat. From above.', 'If you go down, look out for my pebbles.'],
  inspector: ['Knife edge, clean. Pivot, clean. City, balanced.', 'This whole beam rests on a line you could cut bread with.', 'From here I can see both halves of everyone.', 'If a weight falls past you going down, wave. It returns.'],
};
const TINTS = ['#4f8f92', '#d9a24c', '#efe6d2', '#c97f74', '#5f7f84', '#c39a58', '#7a8f6a', '#e8d6b4', '#39617a'];

export async function buildFolk(city: City): Promise<Part> {
  const { ctx, balance } = city, r = rng('tare folk'), high = ctx.quality === 'high', P = ctx.physics;
  const traffic = await buildTraffic(city); await ctx.breathe(); const air = buildAir(city); await ctx.breathe();

  // ---- who is where. Paths are tested against what is really built, so nobody walks through a wall.
  const souls: Soul[] = [], down = new Vector3(0, -1, 0), o = new Vector3(), d = new Vector3();
  const clear = (x: number, y: number, z: number) => {
    const g = P.raycast(o.set(x, y + 1.5, z), down, 2.4); if (!g || Math.abs(g.distance - 1.5) > 0.3) return false;
    for (let i = 0; i < 4; i++) if (P.raycast(o.set(x, y + 0.9, z), d.set(i === 0 ? 1 : i === 1 ? -1 : 0, 0, i === 2 ? 1 : i === 3 ? -1 : 0), 0.75)) return false;
    return !P.raycast(o.set(x, y + 1.2, z), d.set(0, 1, 0), 2.2);
  };
  const soul = (kind: Kind, path: Vector3[], extra: Partial<Soul> = {}): Soul => {
    let len = 0; for (let i = 1; i < path.length; i++) len += path[i].distanceTo(path[i - 1]);
    const child = kind === 'child', s: Soul = { kind: KINDS.indexOf(kind), scale: child ? r.range(0.92, 1.1) : r.range(0.94, 1.1), tint: new Color(r.pick(TINTS)), phase: r() * 6.28, path, len, s: r() * len, dir: r.sign(), speed: r.range(0.55, 1.15) * (child ? 1.35 : kind === 'elder' ? 0.6 : 1), loop: false, wait: r() * 4, pan: 0, yaw: r() * 6.28, home: 0, pos: path[0].clone(), ox: 0, oz: 0, lift: 0, head: 0, nod: 0, line: r.int(0, LINES.length - 1), ...extra };
    s.home = extra.home ?? s.yaw; s.yaw = s.home; souls.push(s); return s;
  };
  const kind = () => r.pick(['elder', 'porter', 'porter', 'child', 'weigher', 'lantern', 'lantern'] as Kind[]), N = high ? 1 : 0.5;
  /** Walkers on the clear stretches of a line. */
  const lane = async (pts: Vector3[], gap: number, pan: 0 | -1 | 1 = 0) => {
    const run: Vector3[] = [], close = () => { if (run.length > 6) { const n = Math.max(1, Math.round((run.length / gap) * N * r.range(0.8, 1.3))); for (let i = 0; i < n; i++) soul(kind(), run.map((p) => p.clone()), { pan }); } run.length = 0; }, ox = pan * L.panX;
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (clear(p.x + ox, p.y, p.z)) run.push(p); else close(); if (i % 12 === 0) await ctx.breathe(); } close();
  };
  const circle = (R: number, a0 = 0, a1 = Math.PI * 2, y = 0) => Array.from({ length: Math.ceil(R * (a1 - a0)) }, (_, i) => { const a = a0 + i / R; return new Vector3(Math.cos(a) * R, y, Math.sin(a) * R); });
  const straight = (x0: number, x1: number, z: number) => Array.from({ length: Math.ceil(Math.abs(x1 - x0)) }, (_, i) => new Vector3(x0 + Math.sign(x1 - x0) * i, 0, z));
  await lane(circle(22.5), 13); await lane(circle(29), 14); await lane(circle(37), 16);
  await lane(straight(-50, 50, 47), 13); await lane(straight(-50, 50, 53), 17);
  for (const s of [-1, 1] as const) { await lane(straight(s * 45, s * 188, 4.1), 17); await lane(straight(s * 188, s * 45, -4.1), 17); await lane(straight(-46, 46, 3.9), 13, s); await lane(straight(46, -46, -3.9), 13, s); await lane(circle(44), 17, s); await lane(circle(30), 17, s); }
  /** Little knots of people who have stopped to talk. */
  const knot = async (x: number, z: number, spread: number, pan: 0 | -1 | 1 = 0) => { for (let t = 0; t < 14; t++) { const X = x + r.range(-spread, spread), Z = z + r.range(-spread, spread), n = r.int(2, 4), a0 = r() * 6; let ok = true; for (let i = 0; i < n && ok; i++) ok = clear(X + Math.cos(a0 + (i * 6.283) / n) * 0.95 + pan * L.panX, 0, Z + Math.sin(a0 + (i * 6.283) / n) * 0.95); if (!ok) continue; for (let i = 0; i < n; i++) { const a = a0 + (i * 6.283) / n; soul(kind(), [new Vector3(X + Math.cos(a) * 0.95, 0, Z + Math.sin(a) * 0.95)], { home: Math.atan2(-Math.cos(a), -Math.sin(a)), pan }); } await ctx.breathe(); return; } };
  const knots: [number, number, number, (0 | -1 | 1)?][] = [[26, 14, 5], [-26, 16, 5], [-24, -20, 5], [25, -18, 5], [-30, 50, 8], [22, 50, 8], [84, 0, 9], [-128, 0, 9], [0, 0, 18, -1], [-20, 0, 14, -1], [20, 12, 14, -1], [0, 0, 18, 1], [18, -10, 14, 1], [-20, 8, 14, 1]];
  for (const k of high ? knots : knots.filter((_, i) => i % 2 === 0)) await knot(k[0], k[1], k[2], k[3] ?? 0);
  // Three with names, or nearly.
  const spot = (x: number, y: number, z: number) => { for (let t = 0; t < 40; t++) { const X = x + (t ? r.range(-1, 1) * t * 0.12 : 0), Z = z + (t ? r.range(-1, 1) * t * 0.12 : 0); if (clear(X, y, Z)) return new Vector3(X, y, Z); } return new Vector3(x, y, z); };
  const mp = spot(3.1, 0, -27.8); soul('weigher', [mp], { tag: 'master', scale: 1.42, tint: new Color('#2f6f78'), home: 0 });
  const da = 0.62, dp = new Vector3(Math.cos(da) * 14.1, 0, Math.sin(da) * 14.1); const dropper = soul('child', [dp], { tag: 'dropper', scale: 1.05, tint: new Color('#e0a040'), home: Math.atan2(-dp.x, -dp.z) });
  const insp = soul('lantern', [new Vector3(4.6, L.beamY, 2.6)], { tag: 'inspector', scale: 1.1, tint: new Color('#efe6d2'), home: 1.2 });

  // ---- drawn only where the player could make them out.
  const REACH = high ? 125 : 75, NEAR = high ? 27 : 14, CAP = high ? 9 : 4, FAR = high ? 80 : 26, mat = ctx.stream.share(lively('folk', {}, FOLK_VERT_HEAD, FOLK_VERT));
  const crowd = [...KINDS, 'afar'].map((k, j) => { const im = quiet(new InstancedMesh(j < 5 ? figure(k as Kind) : distantFigure(), mat, j < 5 ? CAP : FAR), high); im.name = 'folk ' + k; im.count = 0; attr(im, 'aA', 4); attr(im, 'aL', 4); attr(im, 'aTint', 3); ctx.add(im); return im; });
  const A = crowd.map((c) => c.geometry.getAttribute('aA').array as Float32Array), LL = crowd.map((c) => c.geometry.getAttribute('aL').array as Float32Array), T = crowd.map((c) => c.geometry.getAttribute('aTint').array as Float32Array);
  const pebble = quiet(new Mesh(paint(ball(0.055, 0, 0, 0, 6), C.bone), city.mats.stone)); pebble.visible = false; ctx.add(pebble);

  let near: Soul | null = null, talking: Soul | null = null, talkT = 0, scan = 0; const nearAt = new Vector3(0, -9999, 0), lightLine = { i: 0 };
  ctx.interact({ at: nearAt, radius: 3.1, enabled: () => !!near, label: () => (near?.tag === 'master' ? 'Speak with the Weighmaster' : near?.tag === 'inspector' ? 'Speak with the inspector' : near && KINDS[near.kind] === 'child' ? 'Speak with the child' : 'Speak with them'), use() {
    const s = near; if (!s) return; talking = s; talkT = 5; const l = s.tag ? TAGGED[s.tag] : null; ctx.hud.note(balance.light && !s.tag && r() < 0.6 ? LIGHT[lightLine.i++ % LIGHT.length] : l ? l[s.line++ % l.length] : LINES[s.line++ % LINES.length]); s.line += s.tag ? 0 : 6;
    const b = (KINDS[s.kind] === 'child' ? 81 : s.tag === 'master' ? 57 : 66 + (s.kind * 5) % 9), n = 3 + (s.line % 3); for (let i = 0; i < n; i++) ctx.audio.note(midi(b + [0, 3, -2, 5, 2][(i + s.line) % 5]), { at: ctx.audio.now + i * 0.13, dur: 0.07, attack: 0.02, release: 0.18, gain: 0.07, type: 'triangle', reverb: 0.35, to: ctx.audio.sfx });
  } });

  const m = new Matrix4(), q = new Quaternion(), UPV = new Vector3(0, 1, 0), pos = new Vector3(), scl = new Vector3(), look = new Vector3();
  const along = (s: Soul, out: Vector3) => { if (s.path.length < 2) return out.copy(s.path[0]); const f = clamp(s.s / s.len, 0, 0.99999) * (s.path.length - 1), i = Math.floor(f); return out.copy(s.path[i]).lerp(s.path[i + 1], f - i); };
  let lastTilt = 0, rate = 0, swing = 0, swingV = 0, dropT = 2;
  return {
    update(dt, time) {
      traffic(dt, time); air(dt, time); if (dt <= 0) return;
      const f = ctx.focus, player = ctx.player, foot = !player.aboard;
      rate = damp(rate, clamp((balance.tilt - lastTilt) / dt, -0.4, 0.4), 3, dt); lastTilt = balance.tilt; swingV += (-(swing + rate * 1.1 + balance.tilt * 0.05) * 4.2 - swingV * 0.7) * dt; swing += swingV * dt;
      const lean = clamp(rate * 0.75 + balance.tilt * 0.035, -0.22, 0.22), hang = clamp(-swing, -0.2, 0.2);
      for (const c of crowd) c.count = 0;
      let best: Soul | null = null, bd = 3; scan++; if (talkT > 0 && (talkT -= dt) <= 0) talking = null;
      for (let n = 0; n < souls.length; n++) {
        const s = souls[n], py = s.pan ? balance.panY(s.pan) : s === insp ? -4.6 * Math.sin((L.swing * balance.tilt) / L.arm) : 0;
        along(s, pos); pos.x += s.pan * L.panX; pos.y += py; const D = Math.hypot(pos.x - f.x, pos.y - f.y, pos.z - f.z); if (D > REACH) { s.pos.copy(pos); continue; }
        const near2 = foot && D < 4.2 && Math.abs(pos.y - f.y) < 2.5; let want = s.home;
        if (s.path.length > 1) {
          if (near2 || talking === s) s.wait = Math.max(s.wait, 0.5);
          if (s.wait > 0) { s.wait -= dt; want = s.yaw; } else {
            const px = pos.x, pz = pos.z; s.s += s.dir * s.speed * dt * (1 + 0.25 * Math.sin(time * 1.25 + s.phase)); if (s.s <= 0 || s.s >= s.len) { s.s = clamp(s.s, 0, s.len); s.dir *= -1; s.wait = 1.5 + ((s.phase * 7) % 4); } else if (((time * 0.11 + s.phase) % 1) < dt * 0.11 && s.phase > 3) s.wait = 3 + (s.phase % 3);
            along(s, pos); pos.x += s.pan * L.panX; pos.y += py; const dx = pos.x - px, dz = pos.z - pz; want = dx * dx + dz * dz > 1e-9 ? Math.atan2(dx, dz) : s.yaw;
            // Things built later than the crowd: feel ahead now and then, and turn back at walls.
            if (D < 45 && (scan + n) % 24 === 0 && P.raycast(o.set(pos.x, pos.y + 1, pos.z), d.set(Math.sin(want), 0, Math.cos(want)), 1.2)) s.dir *= -1;
          }
        }
        // Step aside, and turn to look.
        const ax = pos.x + s.ox - f.x, az = pos.z + s.oz - f.z, ad = Math.hypot(ax, az), push = near2 && ad < 2.9 ? 2.9 - ad : 0; let tx = 0, tz = 0; if (push > 0) { const w = 1 / Math.max(0.05, ad); tx = s.ox + ax * w * push; tz = s.oz + az * w * push; const l = Math.hypot(tx, tz); if (l > 2.3) { tx *= 2.3 / l; tz *= 2.3 / l; } } else if (near2 && ad < 3.6) { tx = s.ox; tz = s.oz; }
        s.ox = damp(s.ox, tx, push > 0 ? 7 : 1.6, dt); s.oz = damp(s.oz, tz, push > 0 ? 7 : 1.6, dt); pos.x += s.ox; pos.z += s.oz;
        const toMe = Math.atan2(f.x - pos.x, f.z - pos.z); if (near2 && !(s === dropper && talking !== s)) want = toMe;
        let dy = want - s.yaw; dy -= Math.round(dy / 6.28318) * 6.28318; s.yaw += dy * (1 - Math.exp(-(near2 ? 3.2 : 2) * dt));
        let hy = toMe - s.yaw; hy -= Math.round(hy / 6.28318) * 6.28318; const care = foot && D < 9; s.head = damp(s.head, care && Math.abs(hy) < 1.9 ? clamp(hy, -1.05, 1.05) : 0.5 * Math.sin(time * 0.35 + s.phase * 3) * Math.sin(time * 0.13 + s.phase), 4, dt);
        s.nod = damp(s.nod, s === dropper && !(talking === s) ? 0.55 : care ? clamp(-(f.y + 1.62 - (pos.y + 1.75 * s.scale * (s.kind === 2 ? 0.64 : 1))) * 0.75, -0.6, 0.1) : 0.05 * Math.sin(time * 0.5 + s.phase), 4, dt);
        s.lift = damp(s.lift, balance.light && foot && D < 8 ? 0.42 * (1 - D / 8) : 0, 1.6, dt); s.pos.copy(pos);
        if (foot && D < bd) { look.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); const face = (pos.x - f.x) * look.x + (pos.z - f.z) * look.z; if (face > D * 0.62) { bd = D; best = s; } }
        let ki = D < NEAR ? s.kind : 5; if (ki < 5 && crowd[ki].count >= CAP) ki = 5; const c = crowd[ki], i = c.count; if (i >= c.instanceMatrix.count) continue; c.count++;
        m.compose(pos.setY(pos.y + 0.14 + s.lift), q.setFromAxisAngle(UPV, s.yaw), scl.setScalar(ki === 5 && s.kind === 2 ? s.scale * 0.64 : s.scale)); m.toArray(c.instanceMatrix.array, i * 16);
        const a = A[ki], l = LL[ki], cs = Math.cos(s.yaw), sn = Math.sin(s.yaw); a[i * 4] = s.phase; a[i * 4 + 1] = s.head; a[i * 4 + 2] = s.nod; a[i * 4 + 3] = 1 + s.lift * 5 + (talking === s ? 0.8 : 0);
        l[i * 4] = lean * cs; l[i * 4 + 1] = lean * sn; l[i * 4 + 2] = hang * cs; l[i * 4 + 3] = hang * sn; s.tint.toArray(T[ki], i * 3);
      }
      for (const c of crowd) { c.visible = c.count > 0; if (!c.count) continue; c.instanceMatrix.needsUpdate = true; for (const k of ['aA', 'aL', 'aTint']) c.geometry.getAttribute(k).needsUpdate = true; }
      // Hooks come first: never let small talk cover one.
      if (best) for (const h of balance.hooks.values()) if (h.ring.getWorldPosition(look).distanceToSquared(f) < 16) { best = null; break; }
      near = best; if (best) nearAt.copy(best.pos).setY(best.pos.y + 1.3 * best.scale); else nearAt.set(0, -9999, 0);
      // A pebble, dropped down the well. Nobody has heard one land.
      dropT += dt; if (dropT > 9) { dropT = 0; if (dropper.pos.distanceTo(f) < 40) ctx.audio.fm(midi(93), { dur: 0.25, gain: 0.03, ratio: 3.1, index: 1, to: ctx.audio.sfx }); }
      const pt = dropT - 0.4; pebble.visible = pt > 0 && pt < 5 && dropper.pos.distanceTo(f) < 90; if (pebble.visible) { pebble.position.set(dp.x * 0.86, 1.15 - 4.9 * pt * pt + 1.2 * pt * Math.exp(-pt * 3), dp.z * 0.86); pebble.rotation.x = pt * 4; }
      void U;
    },
  };
}

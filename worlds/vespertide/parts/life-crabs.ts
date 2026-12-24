/** Verger crabs: hermits who wear small lost bells. They ring when they run. */
import { Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { midi, rng } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { height, nearTrack } from '../layout';
import { Sculpt, wetLife } from './life-wet';
export function buildCrabs(k: Kit): Part {
  const { ctx } = k, hi = ctx.quality === 'high', s = new Sculpt(), c = new Color(), R = rng('vt-crabs'), red = new Color('#c8553a'), bone = new Color('#f0d8b4');
  // The bell on its back, tipped, with a rim, a crown loop and a patch of green.
  s.grid(hi ? 9 : 6, hi ? 14 : 9, (u, v) => { const a = v * Math.PI * 2, r = 0.035 + 0.12 * Math.pow(u, 0.55) + 0.06 * u ** 7, y = 0.34 - u * 0.29, t = -0.42, z = -0.05 + Math.cos(a) * r; c.set('#8a5a2c').lerp(new Color('#3f8f7c'), Math.max(0, 0.15 + 0.7 * Math.sin(a * 2 + u * 7) * Math.sin(a * 5 + u * 3))); if (Math.abs(u - 0.72) < 0.06) c.set('#b98540'); return [Math.sin(a) * r, 0.05 + y * Math.cos(t) - z * Math.sin(t) * 0.6, z * Math.cos(t) + y * Math.sin(t) * 0.8, c, [0, 0, 0, 0]]; });
  s.grid(6, 4, (u, v) => { const a = u * Math.PI, b = v * Math.PI * 2, r = 0.035, t = 0.011; return [Math.cos(a) * (r + Math.cos(b) * t), 0.385 + Math.sin(a) * (r + Math.cos(b) * t), -0.17 + Math.sin(b) * t, '#d9a552', [0, 0, 0, 0]]; });
  // Body and stalked eyes.
  s.grid(5, 8, (u, v) => { const a = v * Math.PI * 2, r = 0.085 * Math.sin(u * Math.PI); return [Math.sin(a) * r * 1.15, 0.1 + Math.cos(a) * r * 0.65, 0.05 + u * 0.17, c.copy(red).lerp(bone, 0.3 + 0.3 * Math.cos(a)), [0, 0, 0, 0]]; });
  for (const x of [-1, 1]) { s.grid(4, 4, (u, v) => { const b = v * Math.PI * 2, r = u > 0.7 ? 0.02 : 0.008; return [x * (0.025 + u * 0.025) + Math.sin(b) * r, 0.13 + u * 0.1, 0.18 + u * 0.03 + Math.cos(b) * r, u > 0.7 ? '#0c0d12' : bone, [0, 0, 0, 0]]; }); // claw: one big, one small
    const K = x > 0 ? 1.35 : 0.85; s.grid(5, 5, (u, v) => { const b = v * Math.PI * 2, r = 0.034 * K * Math.sin(Math.PI * (0.12 + u * 0.88)) ** 0.7; return [x * (0.1 + 0.03 * Math.sin(u * 3)) + Math.sin(b) * r * 0.7, 0.075 + Math.cos(b) * r, 0.17 + u * 0.16 * K, c.copy(red).lerp(bone, u > 0.75 ? 0.8 : 0.1), [2, x, 0, 0]]; });
    for (let i = 0; i < 3; i++) for (const seg of [0, 1]) s.grid(1, 3, (u, v) => { const b = v * Math.PI * 2, t = 0.014 * (1 - (u + seg) * 0.4), z = 0.1 - i * 0.06, x0 = [0.06, 0.17, 0.235][seg], x1 = [0.06, 0.17, 0.235][seg + 1], y0 = [0.09, 0.14, 0][seg], y1 = [0.09, 0.14, 0][seg + 1]; return [x * (x0 + (x1 - x0) * u), y0 + (y1 - y0) * u + Math.cos(b) * t, z + Math.sin(b) * t - (seg + u) * 0.03 * (i - 1), c.copy(red).lerp(bone, (seg + u) * 0.4), [1, i * 2.1 + (x > 0 ? 0 : 3.14), (seg + u) / 2, 0]]; }); }
  const spots: [number, number, number, number][] = [[24, -8, 9, 10], [40, 20, 8, 12], [66, 22, 7, 12], [72, -40, 8, 14], [110, -90, 12, 12], [150, -10, 10, 16], [206, 236, 20, 16], [-140, 30, 14, 14]], per = hi ? 6 : 3, n = spots.length * per, g = s.geometry(), run = new InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('iRun', run);
  const m = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { key: 'crab', vDecl: 'attribute vec4 aL; attribute float iRun;', vertex: `if (aL.x > 1.5) transformed.y += 0.02 * sin(vtTime * 1.7 + aL.y + 1.0) + 0.05 * iRun; else if (aL.x > 0.5) { float w = vtTime * 24.0 + aL.y; transformed.z += cos(w) * 0.045 * aL.z * iRun; transformed.y += max(sin(w), 0.0) * 0.05 * aL.z * iRun; } else transformed.y += 0.012 * iRun * abs(sin(vtTime * 24.0));` });
  const im = new InstancedMesh(g, m, n); im.name = 'crabs'; im.frustumCulled = false; im.userData.noCollide = true; ctx.add(im); const M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0), S = new Vector3(), V = new Vector3(), P = ctx.player;
  const cr = Array.from({ length: n }, (_, i) => { const [x, z, r] = spots[Math.floor(i / per)]; let px = 0, pz = 0; for (let t = 0; t < 12; t++) { px = x + (R() * 2 - 1) * r; pz = z + (R() * 2 - 1) * r; if (!nearTrack([px, height(px, pz), pz], 5)) break; } return { x: px, z: pz, y: height(px, pz), hx: px, hz: pz, a: R() * 6.28, run: 0, t: R() * 5, tx: px, tz: pz, s: 0.75 + R() * 0.75, chime: 0 }; });
  const put = (i: number, at = i) => { const c = cr[i]; im.setMatrixAt(at, M.compose(V.set(c.x, c.y + 0.01, c.z), Q.setFromAxisAngle(UP, c.a), S.setScalar(c.s * 0.82))); }; cr.forEach((_, i) => put(i)); let last = 0;
  return { update(dt) {
    let any = 0; last -= dt; for (let i = 0; i < n; i++) {
      const c = cr[i], dx = c.x - P.position.x, dz = c.z - P.position.z, d = Math.hypot(dx, dz); if (P.aboard || d > 45 || Math.abs(c.y - P.position.y) > 14) continue; c.t -= dt; const scared = d < 3.4 && Math.abs(c.y - P.position.y) < 2;
      if (scared) { c.tx = c.x + (dx / d) * 4 + Math.sin(i) * 1.5; c.tz = c.z + (dz / d) * 4 + Math.cos(i) * 1.5; c.t = 1; if (last < 0) { last = 0.16; const v = 0.05 * (1 - d / 5); ctx.audio.fm(midi([86, 89, 93, 98, 91][i % 5]), { ratio: 2.76, index: 1.2, dur: 0.7, gain: v, reverb: 0.3, to: ctx.audio.sfx }); } } else if (c.t < 0) { c.t = 2 + (i % 5); const a = Math.sin(ctx.time * 7 + i * 3) * 3.14; c.tx = c.hx + Math.sin(a) * 2.6; c.tz = c.hz + Math.cos(a) * 2.6; }
      const ex = c.tx - c.x, ez = c.tz - c.z, e = Math.hypot(ex, ez), want = e > 0.1 ? (scared || c.run > 0.8 && d < 6 ? 1 : 0.28) : 0; c.run += (want - c.run) * Math.min(1, dt * 9); if (e > 0.1) { const v = c.run * 3.6 * dt, nx = c.x + (ex / e) * v, nz = c.z + (ez / e) * v, h = height(nx, nz); if (Math.abs(h - c.y) < 0.25) { c.x = nx; c.z = nz; c.y = h; } else { c.tx = c.x; c.tz = c.z; } const w = Math.atan2(ex, ez) + 1.2; c.a += Math.atan2(Math.sin(w - c.a), Math.cos(w - c.a)) * Math.min(1, dt * 8); }
      run.setX(any, c.run); put(i, any++);
    }
    if (any) { im.instanceMatrix.needsUpdate = true; run.needsUpdate = true; } im.count = any; im.visible = any > 0 || ctx.time < 1;
  } };
}

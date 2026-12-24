// Water you can go through: a rolling sea whose two sides each have their own light, a waterline that climbs
// the windows, shafts of sun, bursts of spray and shoals that part around the train. Used by the-dive and the-breach.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, Scene, ShaderMaterial, Sphere, Vector3 } from 'three';
import { clamp, lerp, motes, rng, smooth, Space } from '../../kit';
import { Sky, SkyKey } from '../../kit/sky';

const WAVE = /* glsl */ `
float wH(vec2 p, float t){ return 0.30*sin(dot(p,vec2(0.08,0.06))+t*1.0) + 0.20*sin(dot(p,vec2(-0.09,0.17))+t*1.45) + 0.11*sin(dot(p,vec2(0.41,0.22))-t*2.1+sin(p.y*0.2)) + 0.06*sin(dot(p,vec2(-0.5,0.83))+t*2.9); }`;
const AURORA = /* glsl */ `uniform float uAur; vec3 aur(vec3 d){ vec2 p = d.xz / (d.y + 0.25); float n = kn(vec3(p * 1.4, kTime * 0.03)); float b = pow(1.0 - abs(kn(vec3(p.x * 0.9 + n, p.y * 0.35, kTime * 0.02 + 4.0)) * 2.0 - 1.0), 9.0); return mix(vec3(0.1, 0.95, 0.55), vec3(0.6, 0.25, 0.95), smoothstep(0.2, 0.75, d.y)) * b * uAur * smoothstep(0.02, 0.2, d.y); }`;
const wave = (x: number, z: number, t: number) => 0.3 * Math.sin(x * 0.08 + z * 0.06 + t) + 0.2 * Math.sin(-0.09 * x + 0.17 * z + t * 1.45) + 0.11 * Math.sin(0.41 * x + 0.22 * z - t * 2.1 + Math.sin(z * 0.2)) + 0.06 * Math.sin(-0.5 * x + 0.83 * z + t * 2.9);

export interface Water { y: number; under: boolean; below: Sky }
/**
 * The sea at height y. `below` are the sky keys used whenever the eye is under it; the place's own keys are for above.
 * [a, b] is the stretch of track (straight in plan) on which the train crosses the surface; cross is where the eyes go through.
 */
export function water(sp: Space, o: { y: number; below: SkyKey[]; a: number; b: number; cross: number; amp?: number; deep?: string; shallow?: string; foam?: number; reach?: [number, number]; bubbles?: number; veil?: (u: number) => number }): Water {
  const below = new Sky(new Scene(), o.below), w: Water = { y: o.y, under: false, below }, amp = o.amp ?? 1, tr = sp.track, sky = sp.sky;
  const U = {
    uY: { value: o.y }, uAmp: { value: amp }, uUnder: { value: 0 }, uIn: { value: 0 }, uNose: { value: new Vector3() }, uFwd: { value: new Vector3() }, uS: { value: 0 }, uBub: { value: 0 },
    uAT: { value: new Color() }, uAH: { value: new Color() }, uWT: { value: new Color() }, uWH: { value: new Color() }, uWB: { value: new Color() }, uSunC: { value: new Color() },
    uDeep: { value: new Color(o.deep ?? '#0b3a4a') }, uShallow: { value: new Color(o.shallow ?? '#2f8f96') }, uFoam: { value: o.foam ?? 0.5 }, uAur: { value: 0 }, uVeil: { value: 0 }, uLift: { value: 0 }, uAG: { value: new Color() }, uAD: { value: new Vector3(0, 1, 0) },
  };
  const head = `uniform vec3 uAG,uAD,uNose,uFwd,uAT,uAH,uWT,uWH,uWB,uSunC,uDeep,uShallow; uniform float uY,uAmp,uUnder,uIn,uS,uBub,uFoam,uVeil,uLift; ${WAVE} ${AURORA}`;
  // The surface: rings around the eye, fine near and coarse far.
  const SEG = 72, pos: number[] = [0, 0, 0], idx: number[] = []; let rad = 0.7, rings = 0;
  while (rad < 6500) { for (let i = 0; i < SEG; i++) { const a = (i / SEG) * Math.PI * 2; pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); } rad *= 1.1; rings++; }
  for (let i = 0; i < SEG; i++) idx.push(0, 1 + ((i + 1) % SEG), 1 + i);
  for (let r = 0; r < rings - 1; r++) for (let i = 0; i < SEG; i++) { const a = 1 + r * SEG + i, b = 1 + r * SEG + ((i + 1) % SEG); idx.push(a, b, a + SEG, b, b + SEG, a + SEG); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m = sky.shader({
    side: 2, uniforms: U, head: head + 'varying float vH;',
    vertex: `float rr = length(position.xz); vH = wH(wp.xz, kTime) * uAmp * (1.0 - smoothstep(120.0, 420.0, rr)); wp.y += vH + uLift * exp(-rr * rr / 160.0);`,
    fragment: `
      vec3 V = normalize(vKRay); float dist = length(vKRay);
      if (uIn > 0.5) { vec2 q = vW.xz - uNose.xz, f = normalize(uFwd.xz); float al = dot(q, f), la = abs(q.x * f.y - q.y * f.x); if (la < 1.76 && al < 0.5) discard; }
      vec2 p = vW.xz; float t = kTime; vec2 g = vec2(0.0);
      { float e = 0.6, h0 = wH(p, t); g += vec2(wH(p + vec2(e, 0.0), t) - h0, wH(p + vec2(0.0, e), t) - h0) / e * 1.6 * uAmp * exp(-dist * 0.004); }
      float a = 0.5, fr = 0.28; for (int i = 0; i < 5; i++) { if (i == 4 && dist > 25.0) break; float fade = exp(-dist * 0.012 * fr); vec3 q = vec3(p * fr + vec2(t, -t * 0.7) * (0.25 + 0.2 * float(i)), t * 0.3 + float(i) * 9.0); float n0 = kn(q);
        g += vec2(kn(q + vec3(0.15, 0, 0)) - n0, kn(q + vec3(0, 0.15, 0)) - n0) * a * fade * 3.2; a *= 0.72; fr *= 2.2; }
      vec2 dT = p - uNose.xz; float rT = length(dT); float near = exp(-rT * 0.035) * exp(-abs(uNose.y + 2.0 - uY) * 0.12);
      g += normalize(dT + 0.001) * sin(rT * 0.9 - t * 6.0) * near * 0.35;
      vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
      if (uUnder < 0.5) {
        vec3 R = reflect(V, N); R.y = abs(R.y) + 0.02; R = normalize(R); float F = 0.03 + 0.97 * pow(1.0 - max(dot(N, -V), 0.0), 5.0);
        vec3 body = mix(uShallow, uDeep, clamp(-V.y * 1.5 - vH * 0.5, 0.0, 1.0)) * (0.25 + 0.75 * kHorizon);
        body += uShallow * kSunColor * pow(max(dot(V, kSunDir) * 0.5 + 0.5, 0.0), 4.0) * max(0.0, g.x * kSunDir.x + g.y * kSunDir.z + 0.15) * 0.8;
        vec3 sk = kSky(R);
        if (kGlowAmount > -1.0) { float n = kfbm(vec3(R.xz / (R.y + 0.12) * vec2(1.1, 2.4), 2.0)); sk = mix(sk, kHorizon * 1.02, smoothstep(0.44, 0.72, n) * 0.3 * step(uAur, 0.01)); if (uAur > 0.01) sk += aur(R); }
        col.rgb = mix(body, sk, F);
        float s = max(dot(R, kSunDir), 0.0); col.rgb += kSunColor * (pow(s, 520.0) * 6.0 + pow(s, 60.0) * 0.22);
        float f = kfbm(vec3(p * vec2(0.07, 0.11), t * 0.06)) + vH * 0.18 / max(uAmp, 0.2) + length(g) * 0.10; f = smoothstep(0.80 - uFoam * 0.12, 0.92, f + 0.12 * kn(vec3(p * 1.7, t * 0.4))) * uFoam * exp(-dist * 0.003);
        { // the wake: froth along the walls and two arms of lace that open behind the nose, over clear water
          vec2 q = p - uNose.xz, fw = normalize(uFwd.xz); float bh = -dot(q, fw), la = abs(q.x * fw.y - q.y * fw.x), on = exp(-abs(uNose.y + 2.0 - uY) * 0.35) * smoothstep(-3.0, 5.0, bh);
          float w1 = kn(vec3(p * 0.9, t * 0.5)), w2 = kn(vec3(p * 2.3 + 7.0, t * 0.7)); float lace = pow(1.0 - abs(w1 * 2.0 - 1.0), 3.0) * 0.8 + pow(1.0 - abs(w2 * 2.0 - 1.0), 4.0) * 0.6;
          float arm = exp(-pow((la - 2.4 - bh * 0.20) / (0.9 + bh * 0.045), 2.0)) * exp(-bh * 0.012), hull = exp(-max(0.0, la - 1.8) * 0.55) * exp(-bh * 0.006);
          f += smoothstep(0.25, 0.75, lace * (arm + hull)) * on; }
        col.rgb = mix(col.rgb, (kHorizon * 0.7 + kSunColor * 0.35), clamp(f, 0.0, 0.9)); if (uAur > 0.01) col.rgb += uShallow * 0.12 * uAur * clamp(vH + 0.3, 0.0, 1.0) * exp(-dist * 0.004);
      } else {
        float win = smoothstep(0.60, 0.80, V.y + (g.x + g.y) * 0.22); vec3 R = reflect(V, -N);
        vec3 mir = mix(uWH, uWT, 0.35 + 0.9 * clamp((g.x - g.y) * 0.9 + 0.3, 0.0, 1.0));
        vec3 air = mix(uAH, uAT, smoothstep(0.7, 1.0, V.y)) * 1.15 + uSunC * pow(max(dot(normalize(V + vec3(g.x, 0.0, g.y) * 0.45), kSunDir), 0.0), 24.0) * 2.2; if (uAur > 0.01) air += aur(normalize(vec3(V.x + g.x * 0.5, V.y, V.z + g.y * 0.5))) * 1.6;
        col.rgb = mix(mir, air, win);
        float c = pow(1.0 - abs(kn(vec3(p * 0.35, t * 0.5)) * 2.0 - 1.0), 6.0) + pow(1.0 - abs(kn(vec3(p * 0.9 + 4.0, t * 0.7)) * 2.0 - 1.0), 8.0) * 0.6;
        col.rgb += (uWT * 0.6 + uSunC * 0.25) * c * 0.6 * (0.15 + exp(-dist * 0.018)); 
      }
      col.rgb = mix(col.rgb, kSky(V), uVeil);`,
  });
  const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 1; sp.add(me, o.reach, 0);
  // The skin of water on the glass: a ribbon either side of the train. Below the waterline it shows the sea, above it the air.
  const cp: number[] = [], cs: number[] = [], ci: number[] = [], n = Math.ceil((o.b - o.a) / 4);
  for (const k of [-1, 1]) for (let i = 0; i <= n; i++) { const s = lerp(o.a, o.b, i / n), b = cp.length / 3; for (const y of [0, 4.6]) { const q = tr.off(s, k * 1.75, y); cp.push(q.x, q.y, q.z); cs.push(s, y); } if (i < n) ci.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const cg = new BufferGeometry(); cg.setAttribute('position', new BufferAttribute(new Float32Array(cp), 3)); cg.setAttribute('aS', new BufferAttribute(new Float32Array(cs), 2)); cg.setIndex(ci);
  const cm = sky.shader({
    side: 2, transparent: true, depthWrite: false, uniforms: U, fog: 'none', head: head + 'attribute vec2 aS; varying vec2 vS;', vertex: 'vS = aS;',
    fragment: `
      if (vS.x > uS) discard; vec3 V = normalize(vKRay); float t = kTime; vec2 p = vW.xz; float back = uS - vS.x;
      float slosh = 0.13 * sin(vS.x * 1.3 + t * 7.0) * sin(vS.x * 0.37 - t * 3.0) + 0.09 * (kn(vec3(vS.x * 2.2 + t * 9.0, 1.0, t * 2.0)) - 0.5) * 2.0;
      vec2 ce = p - cameraPosition.xz; float e = vW.y - (uY + wH(p, t) * uAmp + slosh + uLift * exp(-dot(ce, ce) / 160.0)); float wob = 0.05 + 0.10 * kn(vec3(vS.x * 3.0 + t * 14.0, vS.y * 3.0, t));
      // bubbles torn off the hull, streaming back along the glass and up
      float bub = 0.0; vec2 q = vec2((back - t * 9.0) * 0.55 + vS.y * 0.5, vS.y - t * 1.4);
      for (int i = 0; i < 4; i++) { float sc = 2.2 * pow(1.9, float(i)); vec2 qq = q * sc * 1.5 + float(i) * 7.3, id = floor(qq), f = fract(qq) - 0.5; float r1 = kh(vec3(id, float(i))), r2 = kh(vec3(id, float(i) + 9.0)); vec2 of = (vec2(r2, fract(r1 * 7.0)) - 0.5) * 0.5; float rad = 0.12 + 0.24 * r2, d = length(f - of);
        float on = step(1.0 - 0.75 * uBub, r1); bub += on * (smoothstep(rad, rad - 0.1, d) * (0.10 + 0.5 * smoothstep(0.2, 1.0, d / rad) * smoothstep(-0.2, 0.5, (f.y - of.y) / rad)) + smoothstep(0.08, 0.0, length(f - of - rad * 0.4)) * 0.8) * (i == 0 ? 0.5 : 1.0); }
      float sheetN = kn(vec3(q * vec2(0.5, 1.4), t * 0.8)) * 0.6 + kn(vec3(q * vec2(1.6, 4.0), t)) * 0.4;
      vec3 white = mix(uWT, vec3(1.0), 0.35) * 0.9 + uSunC * 0.15;
      vec3 wat = V.y > 0.0 ? mix(uWH, uWT, 1.0 - pow(1.0 - V.y, 2.0)) : mix(uWH, uWB, 1.0 - pow(1.0 + V.y, 2.5));
      float line = smoothstep(wob, 0.0, abs(e));
      if (uUnder < 0.5) {
        if (e > wob) { // droplets left on the wet glass
          discard; }
        float d = max(0.0, -e); vec3 c = wat * 0.9 + uWT * exp(-d * 1.6) * 0.55; float ray = kn(vec3(vS.x * 1.1 + vS.y * 0.7, 3.0, t * 0.7)); c += uWT * pow(ray, 3.0) * 0.5 * exp(-d * 0.5);
        col = vec4(c, 0.80); col.rgb = mix(col.rgb, white, clamp(bub * 0.9 + smoothstep(0.55, 0.95, sheetN) * uBub * 0.6, 0.0, 0.9)); col.rgb = mix(col.rgb, white * 1.15, line * 0.9); col.a = mix(col.a, 1.0, line);
      } else if (e > 0.0) {
        vec3 air = V.y > 0.0 ? mix(uAH, uAT, V.y) : mix(uAH, uDeep, 0.3); { float s = max(dot(V, uAD), 0.0); air += uAG * (pow(s, 7.0) * 0.75 + pow(s, 1.5) * 0.3) + uSunC * smoothstep(0.9985, 0.9995, s) * 3.0; float cl = V.y > 0.0 ? smoothstep(0.42, 0.7, kfbm(vec3(V.xz / (V.y + 0.12) * vec2(1.1, 2.4) + t * 0.004, 2.0))) : 0.0; air = mix(air, uAH * 1.1, cl * 0.6); if (uAur > 0.01) air += aur(V) * step(0.0, V.y); else air = max(vec3(0.0), mix(vec3(dot(air, vec3(0.3, 0.5, 0.2))), air, 1.32) - vec3(0.0, 0.02, 0.0)); } col = vec4(mix(air, white * 1.15, line), 0.82);
      } else {
        float sh = smoothstep(0.62 - 0.35 * uBub, 1.0, sheetN + bub * 0.25) * uBub; float a = clamp(bub * 0.75 * smoothstep(0.0, 0.15, uBub) + sh * 0.85, 0.0, 0.94); a = max(a, line);
        col = vec4(white, a); if (a < 0.01) discard;
      }`,
  });
  const cu = new Mesh(cg, cm); cu.frustumCulled = false; cu.renderOrder = 30; sp.add(cu, [o.a, o.b + 60], 0);
  const f = new Vector3();
  sp.onTick((dt, t) => {
    me.position.set(t.eye.x, o.y, t.eye.z);
    below.update(dt, t.u); const A = sky.now, B = below.now, T = sky.uniforms.kTime.value as number;
    const fr = tr.at(clamp(t.s, 0, sp.length)); U.uNose.value.copy(fr.p); U.uFwd.value.copy(fr.fwd); U.uS.value = t.s;
    // Is the eye inside the train? Then the sea stops at the walls.
    let ins = 0; if (t.s > o.a && t.s < o.b + 60) { for (let k = 0; k <= 26; k++) { const q = tr.at(Math.max(0, t.s - k * 5)); f.copy(t.eye).sub(q.p); const al = f.dot(q.fwd); if (Math.abs(al) <= 3 && Math.abs(f.dot(q.right)) < 1.6 && f.dot(q.up) > 0 && f.dot(q.up) < 4.4) { ins = 1; break; } } }
    U.uIn.value = ins; cu.visible = cu.visible && ins > 0;
    // Aboard, the eye crosses once, where the track does; the swell next to it gives way so it never laps back and forth.
    const lap = wave(t.eye.x, t.eye.z, T) * amp, raw = t.eye.y - o.y; w.under = raw < (ins ? 0 : lap); U.uUnder.value = w.under ? 1 : 0;
    U.uLift.value = w.under ? Math.max(0, raw - lap + 0.24) : Math.min(0, raw - lap - 0.24);
    U.uBub.value = (o.bubbles ?? 1) * smooth(o.cross - 70, o.cross + 10, t.s) * (1 - smooth(o.cross + 60, o.cross + 230, t.s));
    U.uAur.value = A.aurora; U.uVeil.value = o.veil?.(t.u) ?? 0; U.uAG.value.copy(A.glow).multiplyScalar(A.glowAmount); U.uAD.value.copy(A.sun).normalize(); U.uAT.value.copy(A.top); U.uAH.value.copy(A.horizon); U.uSunC.value.copy(A.sunColor); U.uWT.value.copy(B.top); U.uWH.value.copy(B.horizon); U.uWB.value.copy(B.bottom);
    if (w.under) {
      for (const k of ['top', 'horizon', 'bottom', 'glow', 'sunColor', 'hemiSky', 'hemiGround'] as const) A[k].copy(B[k]);
      for (const k of Object.keys(below.uniforms)) { const v = below.uniforms[k].value; if (k === 'kTime' || k === 'kU') continue; if (typeof v === 'number') sky.uniforms[k].value = v; else if (v instanceof Vector3) (sky.uniforms[k].value as Vector3).copy(v); }
      sky.sun.color.copy(B.sunColor); sky.sun.intensity = B.sunLight; sky.sun.position.copy(below.uniforms.kSunDir.value).multiplyScalar(100);
      sky.hemi.color.copy(B.hemiSky); sky.hemi.groundColor.copy(B.hemiGround); sky.hemi.intensity = B.hemi; sky.light.sunIntensity = B.sunLight; sky.light.ambient = B.hemi;
    }
    sky.uniforms.kClouds.value = w.under ? 0 : A.clouds;
  });
  return w;
}

/** Slanting shafts of light that hang in the water and breathe. a: strength. */
export function shafts(sp: Space, w: Water, list: { p: Vector3; len: number; wide: number; a?: number }[], o: { dir: [number, number, number]; color: string; opacity(u: number): number; s?: [number, number] }) {
  const g = new InstancedBufferGeometry(), P: number[] = [], I: number[] = [], N = 6;
  for (let i = 0; i <= N; i++) for (const x of [-1, 1]) P.push(x, -i / N, 0); for (let i = 0; i < N; i++) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
  g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.p.x, l.p.y, l.p.z, l.len])), 4)); g.setAttribute('aQ', new InstancedBufferAttribute(new Float32Array(list.flatMap((l, i) => [l.wide, l.a ?? 1, (i * 0.618) % 1])), 3));
  g.instanceCount = list.length; g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const op = { value: 1 }, m = sp.sky.shader({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, fog: 'fade', uniforms: { uD: { value: new Vector3(...o.dir).normalize() }, uC: { value: new Color(o.color) }, uOp: op },
    head: 'attribute vec4 aP; attribute vec3 aQ; uniform vec3 uD, uC; uniform float uOp; varying vec3 vQ; varying float vN, vTop;',
    vertex: `vTop = aP.y < ${(w.y - 2).toFixed(1)} ? 1.0 : 0.0; vec3 c = aP.xyz - uD * position.y * aP.w; vec3 side = normalize(cross(uD, c - cameraPosition)); wp = c + side * position.x * aQ.x * (1.0 - position.y * 0.5); vQ = vec3(position.x, -position.y, aQ.z); float d = length(cross(uD, cameraPosition - aP.xyz)); vN = aQ.y * smoothstep(4.0, 26.0, d);`,
    fragment: `float n = kn(vec3(vQ.x * 2.4 + vQ.z * 50.0, vQ.z * 9.0, kTime * 0.35)) * 0.7 + kn(vec3(vQ.x * 7.0 + vQ.z * 90.0, 2.0, kTime * 0.5)) * 0.3; float a = smoothstep(1.0, 0.2, abs(vQ.x)) * smoothstep(0.25, 0.8, n) * smoothstep(0.0, 0.05 + 0.2 * vTop, vQ.y) * pow(1.0 - vQ.y, 1.1); col = vec4(uC, a * vN * uOp);`,
  });
  const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 12; sp.add(me, o.s, 0);
  sp.onTick((_, t) => { op.value = o.opacity(t.u); me.visible = me.visible && w.under && op.value > 0.01; });
  return me;
}

/** Spray thrown up from a point: every drop on its own arc. clock() gives seconds since the splash. */
export function burst(sp: Space, o: { p: Vector3; count: number; up: [number, number]; out: [number, number]; ring?: number; size?: number; color?: string; seed?: number; lean?: Vector3; last?: number; g?: number; spread?: number; floor?: number; clock(t: { s: number; u: number; time: number }): number; emit?(r: () => number, p: Vector3, v: Vector3): number }) {
  const r = rng(o.seed ?? 3), n = o.count, P = new Float32Array(n * 3), V = new Float32Array(n * 4), g = new BufferGeometry(), ln = o.lean ?? new Vector3(), D = new Float32Array(n), ep = new Vector3(), ev = new Vector3();
  for (let i = 0; i < n; i++) { const a = r() * 6.283, d = (o.ring ?? 3) * Math.sqrt(r()), k = Math.pow(r(), 1.6), sp0 = r.range(...o.out) * (1.15 - k * 0.7); if (o.emit) { D[i] = o.emit(r, ep, ev); P.set([ep.x - o.p.x, ep.y - o.p.y, ep.z - o.p.z], i * 3); V.set([ev.x, ev.y, ev.z, r()], i * 4); continue; } P.set([Math.cos(a) * d, 0, Math.sin(a) * d], i * 3); D[i] = r() * (o.spread ?? 0.5); V.set([Math.cos(a) * sp0 + ln.x * (0.6 + 0.4 * k), lerp(o.up[0], o.up[1], k), Math.sin(a) * sp0 + ln.z * (0.6 + 0.4 * k), r()], i * 4); }
  g.setAttribute('aD', new BufferAttribute(D, 1));
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('aV', new BufferAttribute(V, 4)); g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m: ShaderMaterial = sp.sky.shader({ vertex: '', fragment: '', transparent: true, depthWrite: false, uniforms: { uT: { value: -1 }, uO: { value: o.p.clone() }, uC: { value: new Color(o.color ?? '#ffffff') } } });
  m.vertexShader = `attribute vec4 aV; attribute float aD; uniform float uT; uniform vec3 uO; varying float vA, vR; varying vec3 vKRay; void main(){ float t = uT - aD; float drag = 1.0 / (1.0 + max(t, 0.0) * 0.12); vec3 w = uO + position + vec3(aV.x, aV.y, aV.z) * t * drag - vec3(0.0, ${((o.g ?? 9.8) / 2).toFixed(2)} * t * t, 0.0);
    vA = step(0.0, t) * smoothstep(-1.0, 1.0, w.y - ${(o.floor ?? o.p.y).toFixed(1)}) * smoothstep(${(o.last ?? 6).toFixed(1)}, ${((o.last ?? 6) * 0.45).toFixed(1)}, t); vR = aV.w; vKRay = w - cameraPosition; vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; vA *= smoothstep(1.5, 9.0, -mv.z);
    gl_PointSize = clamp(${(o.size ?? 1).toFixed(2)} * (0.3 + aV.w * aV.w * 1.6 + t * 0.12) * projectionMatrix[1][1] * 300.0 / max(0.5, -mv.z), 1.0, 90.0); }`;
  m.fragmentShader = `varying float vA, vR; varying vec3 vKRay; uniform vec3 uC; ${/* sky */''}void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vA * mix(0.75, 0.22, vR); if (a < 0.01) discard; gl_FragColor = vec4(uC, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
  const pts = new Points(g, m); pts.frustumCulled = false; pts.renderOrder = 15; sp.add(pts);
  sp.onTick((_, t) => { const T = o.clock(t); m.uniforms.uT.value = T; pts.visible = T > 0 && T < (o.last ?? 6) + (o.emit ? 8 : 1); });
  return pts;
}

/** Points on the train for things that avoid it: nose, middle, tail. */
export const trainUniforms = (sp: Space) => {
  const u = { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uE: { value: new Vector3() } };
  sp.onTick((_, t) => { u.uA.value.copy(sp.track.off(t.s, 0, 2)); u.uB.value.copy(sp.track.off(Math.max(0, t.s - 55), 0, 2)); u.uE.value.copy(sp.track.off(Math.max(0, t.s - 110), 0, 2)); });
  return u;
};
export const AVOID = /* glsl */ `uniform vec3 uA, uB, uE;
vec3 segNear(vec3 a, vec3 b, vec3 p){ vec3 d = b - a; return a + d * clamp(dot(p - a, d) / max(dot(d, d), 0.01), 0.0, 1.0); }
vec3 avoid(vec3 p, float R){ vec3 q = segNear(uA, uB, p), r = segNear(uB, uE, p); vec3 n = distance(p, q) < distance(p, r) ? q : r; vec3 d = p - n; float l = max(length(d), 0.01); return d / l * R * exp(-l * l / (R * R * 1.6)); }`;

/** A shoal wheeling around each centre; it opens like a curtain as the train goes through. geo faces -Z. */
export function shoals(sp: Space, o: { geo: BufferGeometry; schools: { p: Vector3; r: number; h: number; n: number; dir?: number; size?: number }[]; a: string; b: string; s: [number, number]; glow?: number; speed?: number; /** above 0 the shoals swing wide and leave a hollow heart */ open?: { value: number } }) {
  const g = new InstancedBufferGeometry(); g.index = o.geo.index; for (const k of Object.keys(o.geo.attributes)) g.setAttribute(k, o.geo.attributes[k]);
  const C: number[] = [], F: number[] = [], G: number[] = [], r = rng(9);
  for (const c of o.schools) for (let i = 0; i < c.n; i++) { const ring = 0.45 + 0.55 * Math.sqrt(r()); C.push(c.p.x, c.p.y, c.p.z); F.push(r() * 6.283, ring * c.r, (r() * 2 - 1) * c.h * (1.1 - ring * 0.5), r()); G.push(c.dir ?? 1, (c.size ?? 1) * r.range(0.7, 1.25)); }
  g.setAttribute('aC', new InstancedBufferAttribute(new Float32Array(C), 3)); g.setAttribute('aF', new InstancedBufferAttribute(new Float32Array(F), 4)); g.setAttribute('aG', new InstancedBufferAttribute(new Float32Array(G), 2)); g.instanceCount = C.length / 3; g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m = sp.sky.shader({
    side: 2, uniforms: { ...trainUniforms(sp), u1: { value: new Color(o.a) }, u2: { value: new Color(o.b) }, uOpen: o.open ?? { value: 0 } }, head: `uniform float uOpen; attribute vec3 aC; attribute vec4 aF; attribute vec2 aG; varying vec3 vN; varying float vY; uniform vec3 u1, u2; ${AVOID}
      vec3 spot(float a, vec3 C, vec4 F, float T){ float rr = (F.y + uOpen) * (1.0 + 0.22 * sin(a * 3.0 + C.x) + 0.1 * sin(T * 0.3 + C.z)); return C + vec3(cos(a) * rr * 1.5, F.z + 0.16 * F.y * sin(a * 2.0 + C.x + T * 0.2), sin(a) * rr); }`,
    vertex: `float w = ${(o.speed ?? 6).toFixed(1)} / max(aF.y, 4.0) * aG.x, an = aF.x + kTime * w * (0.85 + 0.3 * aF.w); vec3 c = spot(an, aC, aF, kTime), c2 = spot(an + sign(aG.x) * 0.06, aC, aF, kTime); vec3 pu = avoid(c, 13.0); c2 += avoid(c2, 13.0); c += pu;
      vec3 f = normalize(c2 - c), rt = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(rt, f); vec3 q = position * aG.y; q.x += sin(kTime * 9.0 + aF.w * 30.0 + position.z * 1.6) * 0.16 * (0.5 + position.z) * aG.y;
      wp = c + rt * q.x + up * q.y - f * q.z; vN = rt * normal.x + up * normal.y - f * normal.z; vY = position.y;`,
    fragment: `vec3 N = normalize(vN); vec3 V = normalize(vKRay); if (dot(N, V) > 0.0) N = -N; float l = 0.5 + 0.5 * dot(N, kSunDir); vec3 H = normalize(kSunDir - V); float sp = pow(max(dot(N, H), 0.0), 18.0);
      col.rgb = mix(u2, u1, l) * (0.35 + kHorizon * 0.9 + kSunColor * 0.25) + kSunColor * sp * 1.1 + u1 * ${(o.glow ?? 0).toFixed(2)};`,
  });
  const me = new Mesh(g, m); me.frustumCulled = false; return sp.add(me, o.s, 0);
}
/** GLSL: a net of light on things below a sunlit surface. Use as a matte `fragment`. */
export const caustic = (y: number, k = 1, reach = 90) => `{ vec3 q = vKW; float dn = max(0.0, ${y.toFixed(1)} - q.y); float c1 = kn(vec3(q.xz * 0.16 + q.y * 0.05, kTime * 0.35)), c2 = kn(vec3(q.zx * 0.23 - q.y * 0.04 + 9.0, kTime * 0.45)); float c = pow(1.0 - abs(c1 - c2) * 1.3, 9.0);
  gl_FragColor.rgb += kSunColor * vec3(0.55, 1.0, 0.85) * c * ${k.toFixed(2)} * exp(-dn / ${reach.toFixed(1)}) * step(q.y, ${y.toFixed(1)}) * smoothstep(-0.2, 0.7, dot(normalize(cross(dFdx(vKW), dFdy(vKW))) * sign(dot(cross(dFdx(vKW), dFdy(vKW)), -vKRay)), vec3(0.0, 1.0, 0.0)) + 0.35); }`;

/** Real bubbles: thin bright rims, a glint and a clear middle. Options as for motes. */
export function bubbles(sp: Space, o: Parameters<typeof motes>[1]) {
  const p = motes(sp, o); (p.material as ShaderMaterial).fragmentShader = `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard;
    float rim = smoothstep(0.55, 0.92, d) * smoothstep(1.0, 0.94, d), gl = smoothstep(0.26, 0.0, length(q - vec2(-0.38, -0.42))), low = smoothstep(0.35, 0.8, d) * smoothstep(0.95, 0.8, d) * smoothstep(0.1, 0.9, dot(q, vec2(0.6, 0.75)));
    gl_FragColor = vec4(vC.rgb * (0.9 + gl), vC.a * (rim * 0.55 + gl + low * 0.5 + 0.05));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
  return p;
}

/** Soft round glows around lamps. Unlike added puffs they vanish in fog instead of whitening it. */
export function glows(sp: Space, list: { p: Vector3; size: number; a: number; color: string }[], s: [number, number], power: { value: number } = { value: 1 }) {
  const g = new InstancedBufferGeometry(), c = new Color(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.p.x, l.p.y, l.p.z, l.size])), 4)); g.setAttribute('aC', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => { c.set(l.color); return [c.r, c.g, c.b, l.a]; })), 4)); g.instanceCount = list.length; g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m = sp.sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'fade', uniforms: { uPow: power }, head: 'attribute vec4 aP, aC; varying vec2 vP; varying vec4 vC; uniform float uPow;',
    vertex: 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); wp = aP.xyz + (rt * position.x + up * position.y) * aP.w; vP = position.xy; vC = aC; vC.a *= uPow * (0.9 + 0.1 * sin(kTime * 2.0 + aP.x)) * smoothstep(aP.w * 0.2, aP.w, distance(aP.xyz, cameraPosition));',
    fragment: 'float d = length(vP); col = vec4(vC.rgb, vC.a * (pow(max(0.0, 1.0 - d), 2.4) + 0.4 * pow(max(0.0, 1.0 - d * 2.4), 2.0)));' });
  const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 12; return sp.add(me, s, 0);
}

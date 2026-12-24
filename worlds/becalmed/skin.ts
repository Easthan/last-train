/** The two grounds, drawn and solid. The skin gives way where a pool has melted it. */
import { CircleGeometry, Color, Mesh, ShaderMaterial, Vector3 } from 'three';
import { clamp, fbm2, noise2, smooth, styleUniforms, type WorldContext } from '../../src/core';
import type { Mats } from './glass';
import { alive, CROWN, floor, HUB, SKIN, SLIP, slipDist, surface } from './layout';
import type { State } from './state';

/** Height of the skin as it is now, melted places included. */
export function skinNow(st: State, x: number, z: number): number {
  let h = surface(x, z); for (const p of st.pools) { const d = Math.hypot(x - p.p.x, z - p.p.z); if (d < p.r * 1.9) h = p.p.y + (h - p.p.y) * smooth(p.r, p.r * 1.9, d); }
  const s = slipDist(x, z); return s < SLIP.r * 1.8 ? SLIP.level + (h - SLIP.level) * smooth(SLIP.r, SLIP.r * 1.8, s) : h;
}
/** Melted here? Then there is no ground, only water. */
export const melted = (st: State, x: number, z: number, m = 0) => st.pools.some((p) => p.r > 0.5 && Math.hypot(x - p.p.x, z - p.p.z) < p.r - m) || slipDist(x, z) < SLIP.r - m;
const inShaft = (x: number, z: number) => Math.hypot(x - CROWN.x, z - CROWN.z) < 25;

export function buildGrounds(ctx: WorldContext, mats: Mats, st: State) {
  const real = ctx.physics.addHeight, high = ctx.quality === 'high'; ctx.physics.addHeight = () => () => {};
  ctx.stream.terrain({
    height: surface, tile: 170, cell: high ? 2.5 : 4, view: high ? 1000 : 900, minX: -1080, maxX: 1080, minZ: -1200, maxZ: 1200, material: mats.skin,
    hole: (x, z) => Math.hypot(x - CROWN.x, z - CROWN.z) < 24,
    color: (x, z, h, _s, c) => {
      const e = 5, lap = surface(x + e, z) + surface(x - e, z) + surface(x, z + e) + surface(x, z - e) - 4 * h, a = alive(x, z);
      const foam = clamp(-lap * 0.10 - 0.12 + 0.35 * fbm2(x / 13, z / 13, 3, 31)) * 0.9 + 0.35 * smooth(24, 50, h) + 0.25 * smooth(0.25, 0.6, noise2(x / 47, z / 47, 33)) * smooth(0, 4, h);
      c.setRGB(clamp(foam), clamp(0.28 + h * 0.055 - lap * 0.04 + 0.4 * smooth(20, 52, h)), a);
    },
  });
  ctx.stream.terrain({
    height: floor, tile: 170, cell: high ? 3 : 4, view: high ? 420 : 300, minX: -840, maxX: 840, minZ: -840, maxZ: 760, material: mats.ship, hole: () => false,
    color: (x, z, h, slope, c) => { const n = fbm2(x / 34, z / 34, 3, 14); c.set('#8d9a80').lerp(_b.set('#566a62'), clamp(slope * 1.8 + 0.3 * n)).lerp(_b.set('#c7c09c'), 0.5 * smooth(0.1, 0.5, n)); const rc = Math.hypot(x - CROWN.x, z - CROWN.z); c.lerp(_b.set('#2b2a2c'), 0.75 * smooth(52, 30, rc)); void h; },
  });
  ctx.physics.addHeight = real;
  const P = ctx.player.position;
  /** Which ground counts depends on which side of the skin the player is. */
  ctx.physics.addHeight((x, z) => {
    if (Math.abs(x) > 1080 || Math.abs(z) > 1200) return null;
    const py = P.y, s = skinNow(st, x, z);
    if (py > s - SKIN * 0.55) { if (melted(st, x, z) || inShaft(x, z)) return null; return s; }
    return floor(x, z);
  });
  ctx.physics.water = (p) => {
    if (st.dry?.(p)) return null;
    for (const q of st.pools) if (q.r > 0.5 && Math.hypot(p.x - q.p.x, p.z - q.p.z) < q.r + 0.4) return p.y < q.p.y + 2 ? q.p.y : null;
    if (slipDist(p.x, p.z) < SLIP.r + 0.4 && p.y > SLIP.level - 16 && p.y < 1) return SLIP.level;
    const a = alive(p.x, p.z); if (a > 0.25 && p.y > -20) return -1.2 + Math.sin(ctx.time * 0.9 + p.x * 0.05) * a; return null;
  };
  // The streamer gives near tiles a shadow; clear glass should not have one. The bed is only drawn where it can be seen.
  // Under clear glass there must be depth, not sky: a dark green nothing, where the bed itself is not drawn.
  const abyss = new Mesh(new CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: { ltHorizon: styleUniforms.ltHorizon, ltZenith: styleUniforms.ltZenith }, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 vW; uniform vec3 ltHorizon, ltZenith; void main(){ if (distance(vW.xz, vec2(-60., -430.)) < 40. || length(vec2(vW.x, vW.z - clamp(vW.z, -165., -98.))) < 15.) discard; float d = distance(vW, cameraPosition); vec3 far = mix(ltHorizon, ltZenith, .55) * vec3(.10, .34, .32); gl_FragColor = vec4(mix(vec3(.006, .06, .062), far, smoothstep(40., 620., d)), 1.); }' }));
  abyss.position.y = -24; abyss.name = 'abyss'; ctx.add(abyss);
  let n = 0; const tiles = ctx.scene.children;
  ctx.onTick(() => {
    const cam = ctx.camera.position, below = st.under > 0.5, look = below || Math.hypot(cam.x - CROWN.x, cam.z - CROWN.z) < 95 || slipDist(cam.x, cam.z) < 45;
    abyss.visible = !below; abyss.position.x = cam.x; abyss.position.z = cam.z; if (++n % 5) return; for (const o of tiles) if (o.name === 'terrain') { const m = o as Mesh; m.castShadow = false; if (m.material === mats.ship) { m.receiveShadow = below; m.visible = look; } else { m.renderOrder = 5; if (below) m.visible = Math.hypot(m.position.x + 85 - cam.x, m.position.z + 85 - cam.z) < 420; else m.visible = true; } }
  });
  /** Hold the swimmer inside the well while passing through the thickness of the glass, and carry them with a moving pool. */
  const v = new Vector3();
  ctx.onTick((dt) => {
    if (ctx.player.aboard) return;
    for (const q of st.pools) {
      const dx = P.x - q.p.x, dz = P.z - q.p.z, d = Math.hypot(dx, dz); if (q.r < 0.5 || d > q.r + 1.5) continue;
      if (q.moving && ctx.player.mode === 'swim') P.add(v.copy(q.vel).multiplyScalar(dt));
      if (P.y < q.p.y - 1.9 && P.y > q.p.y - SKIN - 1.5 && d > q.r - 0.9 && d > 0.01) { const k = (q.r - 0.9) / d; P.x = q.p.x + dx * k; P.z = q.p.z + dz * k; }
    }
    const s = slipDist(P.x, P.z); if (s < SLIP.r + 1.5 && s > SLIP.r - 0.9 && P.y < SLIP.level - 1.9 && P.y > SLIP.level - SKIN - 1.5) { const cz = clamp(P.z, SLIP.bz, SLIP.az), dx = P.x, dz = P.z - cz, k = (SLIP.r - 0.9) / Math.max(0.01, Math.hypot(dx, dz)); P.x = dx * k; P.z = cz + dz * k; }
    // Far out the living sea turns you gently back.
    const r = Math.hypot(P.x - HUB.x, P.z - HUB.z); if (r > 745) { const k = 745 / r; P.x = HUB.x + (P.x - HUB.x) * k; P.z = HUB.z + (P.z - HUB.z) * k; }
  });
}
const _b = new Color();

// Shared by volcano-throat, the-geode and root-road: a track laid through hand-placed points, and lamp halos. Not a place itself.
import { AdditiveBlending, CatmullRomCurve3, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Sphere, Vector3 } from 'three';
import { Space, Track } from '../kit';

const STEP = 4;
/** First and last two gaps should be straight. `lean` scales how far the train banks into its curves, up to `max` degrees. */
export function lay(ctrl: Vector3[], o: { smooth?: number; lean?: number; max?: number } = {}): Track {
  const curve = new CatmullRomCurve3(ctrl, false, 'centripetal'); curve.arcLengthDivisions = 1200;
  const even = (P: Vector3[]) => { let L = 0; const D = P.map((p, i) => (L += i ? p.distanceTo(P[i - 1]) : 0)), n = Math.round(L / STEP), out: Vector3[] = []; let k = 0; for (let i = 0; i <= n; i++) { const d = (L * i) / n; while (k < P.length - 2 && D[k + 1] < d) k++; out.push(P[k].clone().lerp(P[k + 1], Math.min(1, (d - D[k]) / (D[k + 1] - D[k])))); } return out; };
  const relax = (A: number[], k: number) => { let a = A; for (let j = 0; j < k; j++) { const b = a.slice(); for (let i = 1; i < a.length - 1; i++) b[i] = a[i] * 0.5 + (a[i - 1] + a[i + 1]) * 0.25; a = b; } return a; };
  let P = even(curve.getSpacedPoints(Math.round(curve.getLength() / STEP)));
  const k = o.smooth ?? 70, X = relax(P.map((p) => p.x), k), Y = relax(P.map((p) => p.y), k), Z = relax(P.map((p) => p.z), k);
  P = even(P.map((_, i) => new Vector3(X[i], Y[i], Z[i])));
  const n = P.length, H = P.map((_, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  let bank = H.map((_, i) => { const a = H[Math.max(0, i - 2)], b = H[Math.min(n - 1, i + 2)], turn = Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z); return Math.max(-(o.max ?? 22), Math.min(o.max ?? 22, (turn / (4 * STEP)) * (o.lean ?? 3000))) * Math.min(1, i / 30, (n - 1 - i) / 30); });
  bank = relax(bank, 40); bank[0] = bank[n - 1] = 0;
  const tr = new Track(); tr.points = P;
  tr.ups = H.map((f, i) => new Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize().applyAxisAngle(f, (-bank[i] * Math.PI) / 180));
  tr.length = 0; for (let i = 1; i < n; i++) tr.length += P[i].distanceTo(P[i - 1]);
  return tr;
}

/** Clean round halos for lamps and glowing things: small near the eye, no texture, one draw call. */
export function halos(sp: Space, list: { p: Vector3; size: number; color?: string; a?: number; beat?: number }[], o: { s?: number | [number, number]; reach?: number; core?: number; gain?: { value: number } } = {}) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
  const a = new Float32Array(list.length * 4), c = new Float32Array(list.length * 4), C = new Color();
  list.forEach((l, i) => { a.set([l.p.x, l.p.y, l.p.z, l.size], i * 4); C.set(l.color ?? '#ffffff'); c.set([C.r, C.g, C.b, (l.a ?? 1) + (l.beat ? 10 : 0)], i * 4); });
  g.setAttribute('aP', new InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new InstancedBufferAttribute(c, 4)); g.instanceCount = list.length; g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m = sp.sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'fade', uniforms: { uGain: o.gain ?? { value: 1 } }, head: 'attribute vec4 aP, aC; varying vec2 vU; varying vec4 vC; uniform float uGain;',
    vertex: 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float bt = step(5.0, aC.a); vC = vec4(aC.rgb, (aC.a - bt * 10.0) * mix(1.0, 0.65 + 0.35 * sin(kTime * 1.7 + aP.x + aP.z), bt) * uGain * smoothstep(0.6, 6.0, distance(aP.xyz, cameraPosition))); vU = position.xy; wp = aP.xyz + (rt * position.x + up * position.y) * aP.w;',
    fragment: `float d = length(vU); float h = max(0.0, 1.0 - d); col = vec4(vC.rgb * (h * h * 0.8 + smoothstep(${(o.core ?? 0.16).toFixed(2)}, 0.0, d) * 2.5), vC.a);` });
  const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 11; return sp.add(me, o.s, o.reach);
}

/** GLSL that melts scenery into the sky colour close to the two ends of a place, so nothing is left standing at a doorway. `far`: metres where it starts. */
export const endFade = (tr: Track, far = 95) => { const e = tr.end, v = (x: number, y: number, z: number) => `vec3(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`; return `{ float ef = min(distance(vKW, vec3(0.0)), distance(vKW, ${v(e.x, e.y, e.z)})); gl_FragColor.rgb = mix(kSky(normalize(vKRay)), gl_FragColor.rgb, smoothstep(${(far * 0.45).toFixed(1)}, ${far.toFixed(1)}, ef)); }`; };

/** GLSL (needs the noise functions): painted relief, brightness of a bumpy surface lit from above. p in metres, s = size of the bumps, k = depth. Stretch p first for bark or strata. */
export const RELIEF = /* glsl */ `
float rkH(vec3 p){ return kn(p) * 0.58 + kn(p * 2.7 + 3.1) * 0.28 + kn(p * 7.1 + 8.2) * 0.14; }
float relief(vec3 p, float s, float k){ vec3 q = p / s; return clamp(1.0 + (rkH(q) - rkH(q + vec3(0.09, 0.2, 0.07))) * k, 0.3, 1.9); }
`;

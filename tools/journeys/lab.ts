// A test bench for journeys: opens one place, puts a stand-in train on its path and photographs the ride.
import { CustomToneMapping, ShaderChunk, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { PLACES } from 'the-places';
import { Shape } from '../../src/journeys/kit/geo';
import { dress } from '../../src/journeys/dress';
import type { Space } from '../../src/journeys/kit/space';

// The same curve as the game's final pass (src/core/post.ts), without its bloom.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 x ) { x = max(x, 0.0) * .82; return clamp((x*(2.35*x+.08))/(x*(2.2*x+.62)+.12),0.,1.); }');
const R = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.toneMapping = CustomToneMapping; R.toneMappingExposure = 1; R.info.autoReset = false;
document.body.append(R.domElement);
const LEN = 20, CARS = 5;
function carriage() {
  const s = new Shape(), body = '#24443f', trim = '#c9a565', wood = '#6b4630';
  s.box(3, 0.2, LEN - 0.8, { p: [0, 1.1, 0] }, wood).box(3.1, 0.18, LEN - 0.7, { p: [0, 3.9, 0] }, body).box(1.6, 0.3, LEN - 1, { p: [0, 4.05, 0] }, body);
  for (const x of [-1.48, 1.48]) {
    s.box(0.08, 0.8, LEN - 0.8, { p: [x, 1.6, 0] }, body).box(0.1, 0.06, LEN - 0.8, { p: [x, 2.02, 0] }, trim).box(0.08, 0.35, LEN - 0.8, { p: [x, 3.7, 0] }, body);
    for (let i = 0; i <= 6; i++) s.box(0.1, 1.7, 0.22, { p: [x, 2.8, -LEN / 2 + 0.5 + (i * (LEN - 1)) / 6] }, body);
  }
  for (const z of [-1, 1]) s.box(2.4, 0.5, 3, { p: [0, 0.6, z * 6.5] }, '#1b1b1e');
  return s.build();
}
const cg = carriage(), cm = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
let sp: Space | null = null, train = new Group(), cam = new PerspectiveCamera(68, 16 / 9, 0.1, 7000), tt = 0;
const V = new Vector3();

const api = {
  ids: () => PLACES.map((p) => ({ id: p.id, title: p.title, from: p.from, to: p.to, seconds: p.seconds })),
  async open(id: string, seed = 1, quality: 'low' | 'high' = 'high', enter?: string, exit?: string) {
    const def = PLACES.find((p) => p.id === id); if (!def) throw new Error('no place ' + id);
    const t0 = performance.now(); let slice = performance.now(), worst = 0;
    sp = (await def.build({ seed, quality, breathe: async () => { worst = Math.max(worst, performance.now() - slice); await new Promise((r) => setTimeout(r)); slice = performance.now(); } }, { enter: (enter as never) ?? def.from[0], exit: (exit as never) ?? def.to[0] })) as Space;
    dress(sp, { enter: (enter as never) ?? def.from[0], exit: (exit as never) ?? def.to[0] });
    worst = Math.max(worst, performance.now() - slice);
    train = new Group(); for (let i = 0; i < CARS; i++) train.add(new Mesh(cg, cm)); sp.scene.add(train);
    tt = 0;
    let secs = 0; const P = sp.path; for (let i = 1; i < P.length; i++) secs += Math.hypot(P[i].p[0] - P[i - 1].p[0], P[i].p[1] - P[i - 1].p[1], P[i].p[2] - P[i - 1].p[2]) / (P[i].speed ?? 40);
    let turn = 0; for (let i = 4; i < sp.track.points.length; i++) { const a = V.subVectors(sp.track.points[i - 3], sp.track.points[i - 4]).normalize().clone(), b = V.subVectors(sp.track.points[i], sp.track.points[i - 1]).normalize(); turn = Math.max(turn, a.angleTo(b) / sp.track.points[i].distanceTo(sp.track.points[i - 3])); }
    return { length: Math.round(sp.length), seconds: Math.round(secs), tightestRadius: Math.round(1 / Math.max(1e-6, turn)), buildMs: Math.round(performance.now() - t0), worstSliceMs: Math.round(worst) };
  },
  /** view: L R left/right window, F front, B back, X outside, XL XR outside left/right, T from above */
  shot(u: number, view: string, w = 640, h = 360, yaw = 0, pitch = 0) {
    if (!sp) return null;
    const S = sp, len = S.length, s = u * len, dt = 0.05;
    const f = S.track.at(s);
    for (let i = 0; i < CARS; i++) { const c = train.children[i], g = S.track.at(Math.max(0, s - (i + 0.5) * LEN)); c.position.copy(g.p); c.quaternion.copy(g.quat); c.visible = s - (i + 0.5) * LEN > -5 }
    R.setSize(w, h, false); cam.aspect = w / h; cam.fov = h > w ? 80 : 68; cam.updateProjectionMatrix();
    const cs = Math.max(4, s - 30), g = S.track.at(cs);
    if (view === 'L' || view === 'R') { const k = view === 'L' ? -1 : 1; cam.position.copy(S.track.off(cs, k * 0.35, 2.75, 0)); cam.quaternion.copy(g.quat); cam.rotateY(-k * (Math.PI / 2 - 0.45) + yaw); cam.rotateX(pitch); }
    else if (view === 'F' || view === 'B') { const e = view === 'F' ? S.track.at(s) : S.track.at(Math.max(0, s - LEN * CARS)); cam.position.copy(e.p).addScaledVector(e.up, 2.9).addScaledVector(e.fwd, view === 'F' ? 1 : -1); cam.quaternion.copy(e.quat); if (view === 'B') cam.rotateY(Math.PI); cam.rotateY(yaw); cam.rotateX(pitch); }
    else { const k = view === 'XL' ? -1 : 1, T = view === 'T'; const e = S.track.at(Math.max(0, s - 40)); cam.position.copy(e.p).addScaledVector(e.right, T ? 0 : k * 45).add(new Vector3(0, T ? 160 : 14, 0)).addScaledVector(e.fwd, T ? -60 : -65); cam.up.set(0, 1, 0); cam.lookAt(f.p.clone().add(new Vector3(0, 6, 0))); }
    cam.updateMatrixWorld();
    const n = S.path, node = n[Math.min(n.length - 1, Math.floor(u * n.length))];
    for (let i = 0; i < 2; i++) { tt += dt; S.update(dt, { s, length: len, u, speed: node.speed ?? 40, seconds: tt, trainPos: f.p, trainQuat: f.quat }, cam); }
    R.info.reset(); R.render(S.scene, cam);
    return { calls: R.info.render.calls, tris: R.info.render.triangles };
  },
  jpeg: (q = 0.85) => R.domElement.toDataURL('image/jpeg', q),
  close() { if (sp) { sp.scene.remove(train); sp.dispose(); sp = null; } R.renderLists.dispose(); return { geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs?.length }; },
};
void MeshBasicMaterial; void Color;
(window as unknown as { lab: typeof api }).lab = api;

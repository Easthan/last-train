/** Five chains that hold the moon, and the unused sixth that the train comes down. */
import { InstancedMesh, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { merge, paint } from '../../src/core';
import type { Kit } from './kit';
import { MOON_R, MOORINGS, railIn, type MooringId } from './layout';

const X = new Vector3(1, 0, 0), T = new Vector3(), P = new Vector3(), q = new Quaternion(), r = new Quaternion(), M = new Matrix4(), S = new Vector3(1, 1, 1);
export const LINK = 6.4;
export class Chains {
  private runs: { id: MooringId; mesh: InstancedMesh; foot: Vector3 }[] = []; private stamp = '';
  constructor(private k: Kit) {
    const hi = k.ctx.quality === 'high', link = k.ctx.stream.share(merge([paint(new TorusGeometry(1.75, 0.55, hi ? 7 : 5, hi ? 14 : 9).scale(1.95, 1, 1), '#4a4650')]));
    for (const id of Object.keys(MOORINGS) as MooringId[]) { const w = MOORINGS[id].winch, n = id === 'spindle' ? 14 : 100, mesh = new InstancedMesh(link, k.mat.rock, n); mesh.userData.noCollide = true; mesh.frustumCulled = false; mesh.castShadow = false; mesh.name = 'chain ' + id; k.ctx.add(mesh); this.runs.push({ id, mesh, foot: new Vector3(w[0], w[1] + 5.5, w[2]) }); }
    // the sixth: straight out of the gate, under the rails, to its anchor in the Ashbed
    const L = railIn.nodeS[6], n = Math.floor(L / LINK), six = new InstancedMesh(link, k.mat.rock, n), m = new Matrix4(), off = new Matrix4().makeTranslation(0, -2.6, 0), turn = new Matrix4().makeRotationY(Math.PI / 2); six.frustumCulled = false; six.name = 'sixth chain';
    for (let i = 0; i < n; i++) { railIn.pose(i * LINK, m); m.multiply(off).multiply(turn); if (i % 2) m.multiply(new Matrix4().makeRotationX(Math.PI / 2)); six.setMatrixAt(i, m); } k.ctx.add(six);
    this.update();
  }
  /** Point on a chain: t 0 at the winch, 1 at the moon. */
  point(id: MooringId, t: number, out = new Vector3()) {
    const f = this.runs.find((x) => x.id === id)!.foot, m = this.k.tide.moon; T.copy(f).sub(m).normalize(); P.copy(m).addScaledVector(T, MOON_R - 1); const d = f.distanceTo(P), taut = this.k.tide.at === id && !this.k.tide.slackGoal ? 0.02 : 0.13, sag = d * taut;
    return out.lerpVectors(f, P, t).setY(f.y + (P.y - f.y) * t - sag * 4 * t * (1 - t));
  }
  update() {
    const m = this.k.tide.moon, key = `${m.x.toFixed(2)},${m.y.toFixed(2)},${m.z.toFixed(2)},${this.k.tide.at}`; if (key === this.stamp) return; this.stamp = key;
    const a = new Vector3(), b = new Vector3();
    for (const c of this.runs) { this.point(c.id, 0, a); let len = 0; for (let i = 1; i <= 12; i++) { this.point(c.id, i / 12, b); len += a.distanceTo(b); a.copy(b); } const cap = c.mesh.instanceMatrix.count, n = Math.max(2, Math.min(cap, Math.round(len / LINK))), s = len / n / LINK; c.mesh.count = this.k.tide.slackGoal ? 0 : n;
      for (let i = 0; i < n; i++) { this.point(c.id, i / n, a); this.point(c.id, (i + 1) / n, b); T.copy(b).sub(a).normalize(); q.setFromUnitVectors(X, T); if (i % 2) q.multiply(r.setFromAxisAngle(X, Math.PI / 2)); a.add(b).multiplyScalar(0.5); c.mesh.setMatrixAt(i, M.compose(a, q, S.set(s, 1, 1))); } c.mesh.instanceMatrix.needsUpdate = true; }
  }
}

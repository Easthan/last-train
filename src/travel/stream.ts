/**
 * Building and freeing spaces while the train is moving, without a dropped frame.
 *
 * Builders call `await breathe()` between chunks. Work runs only until the
 * frame's budget is spent, then waits for the next `tick`.
 */
import {
  Material,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  Texture,
  WebGLRenderTarget,
} from 'three';
import type { Camera, Object3D, WebGLRenderer } from 'three';

export class Slicer {
  private deadline = 0;
  private waiting: (() => void)[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastTick = 0;

  /** Call once per frame, after the frame's own work. */
  tick(budgetMs: number): void {
    this.lastTick = performance.now();
    this.deadline = this.lastTick + budgetMs;
    this.release();
  }

  private release() {
    const w = this.waiting;
    if (!w.length) return;
    // One at a time: each continues in a microtask and may use up the budget.
    w.shift()!();
    if (w.length) queueMicrotask(() => performance.now() < this.deadline && this.release());
  }

  readonly breathe = (): Promise<void> => {
    if (performance.now() < this.deadline) return Promise.resolve();
    // A hidden tab stops animation frames; keep building slowly regardless.
    this.timer ??= setInterval(() => {
      if (performance.now() - this.lastTick > 400) this.tick(12);
    }, 200);
    return new Promise((r) => this.waiting.push(r));
  };

  dispose() {
    if (this.timer) clearInterval(this.timer);
  }
}

function materialsOf(o: Object3D): Material[] {
  const m = (o as Mesh).material as Material | Material[] | undefined;
  return !m ? [] : Array.isArray(m) ? m : [m];
}

function texturesOf(m: Material, out: Set<Texture>): void {
  for (const v of Object.values(m)) if (v instanceof Texture) out.add(v);
  const u = (m as { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (u)
    for (const k in u) {
      const v = u[k]?.value;
      if (v instanceof Texture) out.add(v);
      else if (Array.isArray(v)) for (const x of v) if (x instanceof Texture) out.add(x);
    }
}

/**
 * Compile every shader, upload every texture and every vertex buffer of `scene`
 * ahead of its first appearance. `scene` must already hold the train, so that
 * light counts match the real frames. `target` is the buffer the game draws to.
 */
export async function warm(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  breathe: () => Promise<void>,
  target: WebGLRenderTarget | null = null,
  cancelled: () => boolean = () => false,
  /** Warm only this, lit as if it stood in `scene`. */
  root: Object3D = scene,
): Promise<void> {
  const drawables: Object3D[] = [];
  const textures = new Set<Texture>();
  const seen = new Set<string>();
  const shaders: Object3D[] = [];
  root.updateMatrixWorld();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.geometry || !m.material) return;
    drawables.push(o);
    for (const mat of materialsOf(o)) {
      const x = o as unknown as Record<string, unknown>;
      const key = [
        mat.id,
        x.isInstancedMesh,
        !!x.instanceColor,
        x.isSkinnedMesh,
        x.isPoints,
        o.receiveShadow,
        !!m.geometry.morphAttributes?.position,
        !!m.geometry.attributes.color,
        !!m.geometry.attributes.tangent,
      ].join();
      if (!seen.has(key)) {
        seen.add(key);
        shaders.push(o);
        texturesOf(mat, textures);
      }
    }
  });

  const pending: Promise<unknown>[] = [];
  for (const o of shaders) {
    await breathe();
    if (cancelled()) return;
    // A stand-in that holds just this one mesh, so one breath compiles one shader.
    const only = {
      traverse: (f: (x: Object3D) => void) => f(o),
      traverseVisible: () => {},
    } as unknown as Object3D;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    pending.push(renderer.compileAsync(only, camera, scene).catch(() => {}));
    renderer.setRenderTarget(was);
  }
  for (const t of textures) {
    if (!t.image) continue;
    await breathe();
    if (cancelled()) return;
    renderer.initTexture(t);
  }
  await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 15000))]);

  // Vertex buffers: draw each mesh once into a tiny target with a trivial shader.
  const tiny = new WebGLRenderTarget(4, 4);
  const plain = new MeshBasicMaterial({ colorWrite: false });
  const box = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const stage = new Scene();
  stage.matrixWorldAutoUpdate = false;
  stage.overrideMaterial = plain;
  const done = new Set<number>();
  for (const o of drawables) {
    const g = (o as Mesh).geometry;
    if (done.has(g.id)) continue;
    done.add(g.id);
    await breathe();
    if (cancelled()) break;
    const cull = o.frustumCulled;
    const vis = o.visible;
    const kids = o.children;
    const hooks = [o.onBeforeRender, o.onAfterRender] as const;
    o.frustumCulled = false;
    o.visible = true;
    o.children = [];
    o.onBeforeRender = o.onAfterRender = () => {};
    stage.children = [o];
    const was = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(tiny);
    renderer.render(stage, box);
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows;
    o.frustumCulled = cull;
    o.visible = vis;
    o.children = kids;
    [o.onBeforeRender, o.onAfterRender] = hooks;
  }
  stage.children = [];
  tiny.dispose();
  plain.dispose();
}

/** Free everything under a scene, a few objects per breath. `keep` is never touched. */
export async function free(
  scene: Object3D,
  breathe: () => Promise<void>,
  keep?: Object3D,
): Promise<void> {
  const geo = new Set<{ dispose(): void }>();
  const mats = new Set<Material>();
  const tex = new Set<Texture>();
  const other = new Set<{ dispose(): void }>();
  const walk = (o: Object3D) => {
    if (o === keep) return;
    const m = o as Mesh;
    if (m.geometry) geo.add(m.geometry);
    for (const mat of materialsOf(o)) {
      mats.add(mat);
      texturesOf(mat, tex);
    }
    const x = o as unknown as { isInstancedMesh?: boolean; isLight?: boolean; isBatchedMesh?: boolean; dispose?: () => void };
    if ((x.isInstancedMesh || x.isLight || x.isBatchedMesh) && x.dispose)
      other.add(x as { dispose(): void });
    for (const c of o.children) walk(c);
  };
  walk(scene);
  if (scene instanceof Scene) {
    if (scene.background instanceof Texture) tex.add(scene.background);
    if (scene.environment) tex.add(scene.environment);
  }
  if (keep) {
    const spare = (o: Object3D) => {
      geo.delete((o as Mesh).geometry);
      for (const mat of materialsOf(o)) {
        mats.delete(mat);
        const t = new Set<Texture>();
        texturesOf(mat, t);
        t.forEach((x) => tex.delete(x));
      }
    };
    keep.traverse(spare);
  }
  for (const set of [other, geo, tex, mats])
    for (const d of set) {
      // Core's cached materials and textures are marked shared and outlive a space.
      if ((d as { userData?: { shared?: boolean } }).userData?.shared) continue;
      await breathe();
      d.dispose();
    }
}

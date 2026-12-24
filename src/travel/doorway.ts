/**
 * Draws other spaces live through doorways, in one buffer and without stencil.
 * The masks are slipped into the scenes themselves, so a doorway costs exactly
 * one extra scene render and the multisampled target is resolved only once more.
 *
 *  1. For each doorway: depth is filled "solid" over its rectangle, the opening
 *     is punched back to "far", and the other space is drawn. Only pixels in the
 *     opening can pass the depth test. The camera is cropped to the rectangle, so
 *     culling is tight, and its near plane is tilted onto the doorway, so nothing
 *     on our side of the doorway leaks in.
 *  2. Depth is cleared and the opening's own depth is laid down, no colour.
 *  3. The space we are in is drawn normally. Whatever is nearer than the doorway
 *     covers it (glass blends over it properly), whatever is behind it is hidden.
 *
 * Skies must depth-test, or they would paint over the opening.
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  AlwaysDepth,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { Object3D, WebGLRenderer, WebGLRenderTarget } from 'three';

/** Draw a space: all of it, or in two goes, the world first and then the train alone. */
type DrawPart = (camera: PerspectiveCamera, part?: 'world' | 'train') => void;

export interface Doorway {
  /** Doorway frame in the active space: origin on the rail, -Z along travel, +Y up. */
  frame: Matrix4;
  /** Opening centre above the rail. */
  centerY: number;
  /** Opening radius right now, in metres. 0 is shut. */
  radius: number;
  /** Metres above the rail where the opening stops at the bottom; -Infinity for a full circle. */
  sill: number;
  /** Scene seen through it. */
  scene: Scene;
  /** Active space -> that scene. */
  toOther: Matrix4;
  /** Draw that scene with this camera into the bound target, without clearing. */
  draw: DrawPart;
}

const CUT = 'varying float vS;void main(){if(vS<0.0)discard;gl_FragColor=vec4(0.0);}';
const SIDES = 48;

/** Unit disc at z=0 (index group 0) with a tube reaching to z=1, capped. */
function openingGeometry(): BufferGeometry {
  const p: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k < 2; k++) {
    p.push(0, 0, k);
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2;
      p.push(Math.cos(a), Math.sin(a), k);
    }
  }
  const o = SIDES + 1;
  for (let i = 0; i < SIDES; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % SIDES);
    idx.push(0, a, b, o, o + a, o + b, a, b, o + a, b, o + b, o + a);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}

const _v = new Vector3();
const _n = new Vector3();
const _c = new Vector3();
const _eye = new Vector3();
const _m = new Matrix4();
const _crop = new Matrix4();
const _q = new Vector4();
const _pl = new Vector4();
const _size = new Vector2();

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class DoorwayRenderer {
  /** Doorways actually drawn last frame, for stats and tests. */
  drawn = 0;
  /** Fills depth, punches the opening, paints a flat background if the scene has one. */
  private solid: Mesh;
  private punch: Mesh;
  private fill: Mesh;
  /** One per doorway: the opening's own depth, for the space we are in. */
  private plugs: Mesh[] = [];
  private fillColor = { value: new Color() };
  private cam = new PerspectiveCamera();
  private crop = { value: new Matrix4() };

  constructor() {
    const tri = new BufferGeometry();
    tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const prep = (m: Mesh, order: number) => {
      m.frustumCulled = false;
      m.layers.enableAll();
      m.matrixAutoUpdate = false;
      m.renderOrder = order;
      m.name = 'doorway-mask';
      return m;
    };
    this.solid = prep(
      new Mesh(
        tri,
        new ShaderMaterial({
          vertexShader: 'void main(){gl_Position=vec4(position.xy,-1.0,1.0);}',
          fragmentShader: 'void main(){gl_FragColor=vec4(0.0);}',
          colorWrite: false,
          depthFunc: AlwaysDepth,
        }),
      ),
      -3e9,
    );
    // Placed with the eye's untilted projection, and pushed to the far plane.
    this.punch = prep(
      new Mesh(
        openingGeometry(),
        new ShaderMaterial({
          uniforms: { crop: this.crop, sill: { value: -9 } },
          vertexShader:
            'uniform mat4 crop;uniform float sill;varying float vS;void main(){vS=position.y-sill;gl_Position=crop*modelMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w;}',
          fragmentShader: CUT,
          colorWrite: false,
          depthFunc: AlwaysDepth,
          side: DoubleSide,
        }),
      ),
      -2e9,
    );
    this.fill = prep(
      new Mesh(
        tri,
        new ShaderMaterial({
          uniforms: { c: this.fillColor },
          vertexShader: 'void main(){gl_Position=vec4(position.xy,0.99999,1.0);}',
          fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}',
          depthWrite: false,
        }),
      ),
      -1e9,
    );
    for (let i = 0; i < 2; i++) {
      const mat = new ShaderMaterial({
        uniforms: { sill: { value: -9 } },
        vertexShader:
          'uniform float sill;varying float vS;void main(){vS=position.y-sill;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: CUT,
        colorWrite: false,
        side: DoubleSide,
      });
      this.plugs.push(prep(new Mesh(this.punch.geometry, mat), -3e9));
    }
    this.cam.matrixAutoUpdate = false;
    this.cam.matrixWorldAutoUpdate = false;
  }

  /**
   * Compile the masks for a scene before a doorway there first opens. Shaders are
   * keyed by the scene's lights, so this is needed for each.
   */
  warm(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, target: WebGLRenderTarget | null) {
    const masks = [this.solid, this.punch, this.plugs[0]];
    const only = {
      traverse: (f: (o: Object3D) => void) => masks.forEach(f),
      traverseVisible: () => {},
    } as unknown as Object3D;
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.compile(only, camera, scene);
    renderer.setRenderTarget(was);
  }

  /**
   * `target` must already be bound and cleared. `draw` draws the space we are in.
   */
  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    doors: Doorway[],
    target: WebGLRenderTarget | null,
    draw: (part?: 'world' | 'train') => void,
    /** Draw the train by itself after everything else, so nothing outside can cut into it. */
    apart = false,
  ): void {
    if (target) _size.set(target.width, target.height);
    else renderer.getSize(_size);

    const live: { d: Doorway; r: Rect; dist: number }[] = [];
    _eye.setFromMatrixPosition(camera.matrixWorld);
    for (const d of doors) {
      if (d.radius < 0.05) continue;
      const r = this.rect(d, camera);
      if (r) {
        _c.set(0, d.centerY, 0).applyMatrix4(d.frame);
        live.push({ d, r, dist: _c.distanceTo(_eye) });
      }
    }
    this.drawn = live.length;
    if (!live.length) {
      if (!apart) return draw();
      draw('world');
      renderer.clear(false, true, true);
      return this.paint(scene, [], () => draw('train'), false);
    }
    live.sort((a, b) => b.dist - a.dist);

    for (const { d, r } of live) {
      this.setRect(renderer, target, r);
      const cam = this.cam;
      cam.near = camera.near;
      cam.far = camera.far;
      cam.fov = camera.fov;
      cam.aspect = camera.aspect;
      // Crop the projection to the rectangle.
      const nx = ((r.x + r.w / 2) / _size.x) * 2 - 1;
      const ny = ((r.y + r.h / 2) / _size.y) * 2 - 1;
      const sx = _size.x / r.w;
      const sy = _size.y / r.h;
      _crop.set(sx, 0, 0, -nx * sx, 0, sy, 0, -ny * sy, 0, 0, 1, 0, 0, 0, 0, 1);
      cam.projectionMatrix.multiplyMatrices(_crop, camera.projectionMatrix);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // The opening is placed from our own side.
      this.crop.value.multiplyMatrices(cam.projectionMatrix, camera.matrixWorldInverse);
      this.placeOpening(this.punch, d);
      this.punch.matrixWorld.copy(this.punch.matrix);

      cam.matrixWorld.multiplyMatrices(d.toOther, camera.matrixWorld);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.matrix.copy(cam.matrixWorld);
      cam.matrix.decompose(cam.position, cam.quaternion, cam.scale);
      this.tiltNear(cam, d);
      const masks = [this.solid, this.punch];
      this.paint(d.scene, masks, () => d.draw(cam, apart ? 'world' : undefined));
      if (apart) this.paint(d.scene, masks, () => d.draw(cam, 'train'), false);
    }

    this.setRect(renderer, target, null);
    renderer.clear(false, true, true);
    const plugs = live.map(({ d }, i) => {
      this.placeOpening(this.plugs[i], d);
      return this.plugs[i];
    });
    this.paint(scene, plugs, () => draw(apart ? 'world' : undefined));
    if (apart) {
      renderer.clear(false, true, true);
      this.paint(scene, plugs, () => draw('train'), false);
    }
  }

  /** Draw with the masks standing in the scene, and any flat background painted under depth. */
  private paint(scene: Scene, masks: Mesh[], draw: () => void, flat = true) {
    const bg = scene.background;
    const extra = [...masks];
    if (flat && bg instanceof Color) {
      this.fillColor.value.copy(bg);
      extra.push(this.fill);
    }
    scene.background = null;
    // Straight into the list: no events, no reparenting cost.
    for (const m of extra) {
      m.parent = scene;
      m.matrixWorldNeedsUpdate = true;
      scene.children.push(m);
    }
    draw();
    scene.children.length -= extra.length;
    for (const m of extra) m.parent = null;
    scene.background = bg;
  }

  /** Depth of tube behind the disc: only needed when the near plane would cut the disc. */
  private placeOpening(m: Mesh, d: Doorway) {
    _n.setFromMatrixColumn(d.frame, 2);
    _c.set(0, d.centerY, 0).applyMatrix4(d.frame);
    const side = _v.subVectors(_eye, _c).dot(_n);
    const deep = Math.abs(side) < 2 ? 1.5 : 0.001;
    (m.material as ShaderMaterial).uniforms.sill.value = (d.sill - d.centerY) / d.radius;
    m.matrix
      .makeScale(d.radius, d.radius, side > 0 ? -deep : deep)
      .premultiply(_m.makeTranslation(0, d.centerY, 0))
      .premultiply(d.frame);
  }

  private rect(d: Doorway, camera: PerspectiveCamera): Rect | null {
    _n.setFromMatrixColumn(d.frame, 2);
    _c.set(0, d.centerY, 0).applyMatrix4(d.frame);
    const side = _v.subVectors(_eye, _c).dot(_n);
    const near = Math.abs(side) < 2;
    let x0 = 1;
    let x1 = -1;
    let y0 = 1;
    let y1 = -1;
    let front = 0;
    let behind = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const k = d.radius * 1.01;
      _v.set(Math.cos(a) * k, d.centerY + Math.sin(a) * k, 0).applyMatrix4(d.frame);
      _v.applyMatrix4(camera.matrixWorldInverse);
      if (_v.z > -camera.near) {
        behind++;
        continue;
      }
      front++;
      _v.applyMatrix4(camera.projectionMatrix);
      x0 = Math.min(x0, _v.x);
      x1 = Math.max(x1, _v.x);
      y0 = Math.min(y0, _v.y);
      y1 = Math.max(y1, _v.y);
    }
    if (near || (front && behind)) {
      // Straddling the eye: use the whole view unless we plainly look away.
      if (!near && !front) return null;
      x0 = y0 = -1;
      x1 = y1 = 1;
      if (near) {
        // Looking squarely away, nothing of the plane is in view.
        const fwd = _v.setFromMatrixColumn(camera.matrixWorld, 2).negate();
        const half = Math.atan(
          Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect),
        );
        if (fwd.dot(_n) * Math.sign(side || 1) > Math.sin(half) + 0.02) return null;
      }
    } else if (!front) return null;
    x0 = Math.max(-1, x0);
    y0 = Math.max(-1, y0);
    x1 = Math.min(1, x1);
    y1 = Math.min(1, y1);
    const px0 = Math.floor(((x0 + 1) / 2) * _size.x);
    const py0 = Math.floor(((y0 + 1) / 2) * _size.y);
    const w = Math.ceil(((x1 + 1) / 2) * _size.x) - px0;
    const h = Math.ceil(((y1 + 1) / 2) * _size.y) - py0;
    if (w < 2 || h < 2) return null;
    return { x: px0, y: py0, w, h };
  }

  private setRect(renderer: WebGLRenderer, target: WebGLRenderTarget | null, r: Rect | null) {
    const x = r ? r.x : 0;
    const y = r ? r.y : 0;
    const w = r ? r.w : _size.x;
    const h = r ? r.h : _size.y;
    if (target) {
      target.viewport.set(x, y, w, h);
      target.scissor.set(x, y, w, h);
      target.scissorTest = !!r;
      renderer.setRenderTarget(target);
    } else {
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(!!r);
    }
  }

  /** Lengyel's oblique near plane, set a hair in front of the doorway. */
  private tiltNear(cam: PerspectiveCamera, d: Doorway) {
    _m.multiplyMatrices(d.toOther, d.frame);
    _c.set(0, 0, 0).applyMatrix4(_m).applyMatrix4(cam.matrixWorldInverse);
    _n.setFromMatrixColumn(_m, 2).transformDirection(cam.matrixWorldInverse);
    // Keep the side away from the eye (the origin of view space).
    if (_n.dot(_c) < 0) _n.negate();
    const dist = _n.dot(_c) - 0.05;
    if (dist < 0.5) return;
    _pl.set(_n.x, _n.y, _n.z, -dist);
    const e = cam.projectionMatrix.elements;
    // Corner of the clip volume opposite the plane.
    _q.copy(_pl).applyMatrix4(_m.copy(cam.projectionMatrixInverse).transpose());
    _q.set(Math.sign(_q.x) || 1, Math.sign(_q.y) || 1, 1, 1).applyMatrix4(cam.projectionMatrixInverse);
    const k = 2 / _pl.dot(_q);
    e[2] = _pl.x * k - e[3];
    e[6] = _pl.y * k - e[7];
    e[10] = _pl.z * k - e[11];
    e[14] = _pl.w * k - e[15];
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
}

/**
 * Draws other spaces live through doorways, in one buffer and without stencil.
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
  LessEqualDepth,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { WebGLRenderer, WebGLRenderTarget } from 'three';

export interface Doorway {
  /** Doorway frame in the active space: origin on the rail, -Z along travel, +Y up. */
  frame: Matrix4;
  /** Opening centre above the rail. */
  centerY: number;
  /** Opening radius right now, in metres. 0 is shut. */
  radius: number;
  /** Scene seen through it. */
  scene: Scene;
  /** Active space -> that scene. */
  toOther: Matrix4;
  /** Called with the camera placed in the other scene, just before it is drawn. */
  before?: (camera: PerspectiveCamera) => void;
  after?: () => void;
}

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
  private maskScene = new Scene();
  private solid: Mesh;
  private opening: Mesh;
  private openingFar: ShaderMaterial;
  private openingDepth: ShaderMaterial;
  private fill: Mesh;
  private fillColor = { value: new Color() };
  private cam = new PerspectiveCamera();
  private black = new Color(0);

  constructor() {
    const tri = new BufferGeometry();
    tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.solid = new Mesh(
      tri,
      new ShaderMaterial({
        vertexShader: 'void main(){gl_Position=vec4(position.xy,-1.0,1.0);}',
        fragmentShader: 'void main(){gl_FragColor=vec4(0.0);}',
        colorWrite: false,
        depthFunc: AlwaysDepth,
      }),
    );
    this.fill = new Mesh(
      tri,
      new ShaderMaterial({
        uniforms: { c: this.fillColor },
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.99999,1.0);}',
        fragmentShader:
          'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
        depthWrite: false,
      }),
    );
    const open = (far: boolean) =>
      new ShaderMaterial({
        vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);${
          far ? 'gl_Position.z=gl_Position.w*0.999999;' : ''
        }}`,
        fragmentShader: 'void main(){gl_FragColor=vec4(0.0);}',
        colorWrite: false,
        depthFunc: far ? AlwaysDepth : LessEqualDepth,
        side: DoubleSide,
      });
    this.openingFar = open(true);
    this.openingDepth = open(false);
    this.opening = new Mesh(openingGeometry(), this.openingFar);
    this.opening.matrixAutoUpdate = false;
    for (const m of [this.solid, this.fill, this.opening]) {
      m.frustumCulled = false;
      this.maskScene.add(m);
    }
    this.cam.matrixAutoUpdate = false;
    this.cam.matrixWorldAutoUpdate = false;
  }

  /** Compile the masking shaders before the first doorway opens. */
  warm(renderer: WebGLRenderer, camera: PerspectiveCamera, target: WebGLRenderTarget | null) {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    for (const m of [this.openingFar, this.openingDepth]) {
      this.opening.material = m;
      renderer.compile(this.maskScene, camera);
    }
    renderer.setRenderTarget(was);
  }

  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    doors: Doorway[],
    target: WebGLRenderTarget | null = null,
  ): void {
    const autoClear = renderer.autoClear;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    const infoReset = renderer.info.autoReset;
    camera.updateMatrixWorld();
    renderer.setRenderTarget(target);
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
      renderer.autoClear = true;
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
      return;
    }
    live.sort((a, b) => b.dist - a.dist);

    if (infoReset) renderer.info.reset();
    renderer.info.autoReset = false;
    renderer.autoClear = false;
    renderer.setClearColor(this.black, 1);
    renderer.clear(true, true, true);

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
      cam.matrixWorld.copy(camera.matrixWorld);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

      this.placeOpening(d);
      this.pass(renderer, cam, this.solid);
      this.opening.material = this.openingFar;
      this.pass(renderer, cam, this.opening);

      const bg = d.scene.background;
      if (bg instanceof Color) {
        this.fillColor.value.copy(bg);
        this.pass(renderer, cam, this.fill);
      }

      cam.matrixWorld.multiplyMatrices(d.toOther, camera.matrixWorld);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.matrix.copy(cam.matrixWorld);
      cam.matrix.decompose(cam.position, cam.quaternion, cam.scale);
      this.tiltNear(cam, d);
      d.before?.(cam);
      d.scene.background = null;
      renderer.render(d.scene, cam);
      d.scene.background = bg;
      d.after?.();
    }

    this.setRect(renderer, target, null);
    renderer.clear(false, true, true);
    const bg = scene.background;
    this.opening.material = this.openingDepth;
    for (const { d } of live) {
      this.placeOpening(d);
      this.pass(renderer, camera, this.opening);
    }
    if (bg instanceof Color) {
      this.fillColor.value.copy(bg);
      this.pass(renderer, camera, this.fill);
    }
    scene.background = null;
    renderer.render(scene, camera);
    scene.background = bg;

    renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadowAuto;
    renderer.info.autoReset = infoReset;
  }

  private pass(renderer: WebGLRenderer, cam: PerspectiveCamera, m: Mesh) {
    for (const o of this.maskScene.children) o.visible = o === m;
    renderer.render(this.maskScene, cam);
  }

  /** Depth of tube behind the disc: only needed when the near plane would cut the disc. */
  private placeOpening(d: Doorway) {
    _n.setFromMatrixColumn(d.frame, 2);
    _c.set(0, d.centerY, 0).applyMatrix4(d.frame);
    const side = _v.subVectors(_eye, _c).dot(_n);
    const deep = Math.abs(side) < 2 ? 1.5 : 0.001;
    this.opening.matrix
      .makeScale(d.radius, d.radius, side > 0 ? -deep : deep)
      .premultiply(_m.makeTranslation(0, d.centerY, 0))
      .premultiply(d.frame);
    this.opening.matrixWorld.copy(this.opening.matrix);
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
        const fwd = _v.setFromMatrixColumn(camera.matrixWorld, 2).negate();
        const away = fwd.dot(_n) * Math.sign(side || 1);
        const cone = Math.cos((camera.fov * Math.PI) / 360) / Math.hypot(1, camera.aspect);
        if (away > 0.98 && cone > 0) return null;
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

/**
 * The track itself, drawn along any RailPath, in chunks so culling works.
 *
 *  rails  steel on sleepers with a ballast bed
 *  water  steel and sleepers just awash, no bed
 *  light  two threads of light that knit together ahead of the engine and
 *         come apart behind the last carriage
 *  none   nothing: the train is flying. Neighbouring rails curl away to a tip.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { ColorRepresentation } from 'three';
import type { RailKind, RailPath } from './path';

const GAUGE = 1.5;
const CHUNK = 120;

export interface TrackStyle {
  steel?: ColorRepresentation;
  sleeper?: ColorRepresentation;
  ballast?: ColorRepresentation;
  light?: ColorRepresentation;
  /** false: no ballast bed under 'rails'. */
  bed?: boolean;
}

const LIGHT_VERT = /* glsl */ `
attribute vec2 along; varying vec2 vS;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vS=along; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
 #include <logdepthbuf_vertex>
}`;
/** One ribbon, both rails and the rungs between them drawn in light. vS = metres along, metres across. */
const LIGHT_FRAG = /* glsl */ `
uniform float nose, tail, time; uniform vec3 tint; varying vec2 vS;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
 #include <logdepthbuf_fragment>
 float s=vS.x, x=abs(vS.y);
 float ahead=1.-smoothstep(120.,520.,s-nose);
 float behind=1.-smoothstep(10.,320.,tail-s);
 float live=ahead*behind;
 if(live<.003) discard;
 // Not yet knit: broken threads that drift sideways into place.
 float loose=1.-live;
 float drift=loose*(sin(s*.13+time)*1.1+sin(s*.41-time*1.7)*.5);
 float cell=fract(sin(floor(s*.35)*12.99)*43758.5);
 float knit=smoothstep(cell-.12,cell+.05,live*1.15);
 float d=abs(x-.75+drift*.6);
 float w=fwidth(vS.y);
 float core=smoothstep(.07+w,.02,d);
 float glow=exp(-d*5.)*.55;
 float run=pow(.5+.5*sin(s*.16-time*9.),6.);
 float rung=smoothstep(.09+fwidth(s),.0,abs(fract(s/1.5)-.5)*1.5)*step(x,.72)*.22*smoothstep(.3,.9,live);
 rung*=1.-smoothstep(.4,1.2,fwidth(s));
 float a=(core*(1.+run*1.2)+glow*(.7+run)+rung)*knit;
 a*=smoothstep(1.6,1.,x);
 gl_FragColor=vec4(mix(tint,vec3(1.),core*.6)*a,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

const _p = new Vector3();
const _t = new Vector3();
const _u = new Vector3();
const _x = new Vector3();
const _m = new Matrix4();

export class Track {
  readonly group = new Group();
  private uniforms = {
    nose: { value: -1e6 },
    tail: { value: 1e6 },
    time: { value: 0 },
    tint: { value: new Color() },
  };
  private owned: { dispose(): void }[] = [];
  private steel: MeshStandardMaterial;
  private wood: MeshStandardMaterial;
  private stone: MeshStandardMaterial;
  private glow: ShaderMaterial;
  private sleeperGeo = new BoxGeometry(2.6, 0.16, 0.26);

  private constructor(style: TrackStyle) {
    this.group.name = 'track';
    this.steel = new MeshStandardMaterial({
      color: style.steel ?? 0x9a938c,
      metalness: 0.9,
      roughness: 0.32,
    });
    this.wood = new MeshStandardMaterial({ color: style.sleeper ?? 0x4a3a2e, roughness: 0.95 });
    this.stone = new MeshStandardMaterial({
      color: style.ballast ?? 0x6d665f,
      roughness: 1,
      flatShading: true,
    });
    this.uniforms.tint.value.set(style.light ?? 0xffd9a0);
    this.glow = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: LIGHT_VERT,
      fragmentShader: LIGHT_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    this.owned.push(this.steel, this.wood, this.stone, this.glow, this.sleeperGeo);
  }

  /** Build along path[from..to]. Awaits `breathe` between chunks. */
  static async create(
    path: RailPath,
    style: TrackStyle = {},
    breathe: () => Promise<void> = async () => {},
    from = 0,
    to = path.length,
  ): Promise<Track> {
    const t = new Track(style);
    let s = from;
    while (s < to - 0.5) {
      const kind = path.rail(s + 0.01);
      let end = Math.min(to, s + CHUNK);
      for (let x = s + 4; x < end; x += 4)
        if (path.rail(x) !== kind) {
          end = x;
          break;
        }
      if (kind !== 'none') {
        const tipA = s > from && path.rail(s - 4) === 'none';
        const tipB = end < to && path.rail(end + 4) === 'none';
        t.chunk(path, s, end, kind, style, tipA, tipB);
        await breathe();
      }
      s = end;
    }
    return t;
  }

  private chunk(
    path: RailPath,
    a: number,
    b: number,
    kind: RailKind,
    style: TrackStyle,
    tipA: boolean,
    tipB: boolean,
  ) {
    if (kind === 'light') return this.ribbon(path, a, b);
    const taper = (s: number) => {
      let k = 1;
      if (tipA) k = Math.min(k, (s - a) / 30);
      if (tipB) k = Math.min(k, (b - s) / 30);
      return Math.max(0, k);
    };
    const n = Math.max(2, Math.ceil((b - a) / 3));
    // Rail cross-section, clockwise from the outer foot: foot, web, head.
    const prof: [number, number][] = [
      [-0.09, -0.17],
      [-0.04, -0.06],
      [-0.045, 0],
      [0.045, 0],
      [0.04, -0.06],
      [0.09, -0.17],
    ];
    const pos: number[] = [];
    const idx: number[] = [];
    const P = prof.length;
    for (let r = 0; r < 2; r++) {
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const s = a + ((b - a) * i) / n;
        path.point(s, _p);
        path.tangent(s, _t);
        path.up(s, _u);
        _x.crossVectors(_t, _u);
        // Loose ends curl outwards and up instead of stopping dead.
        const k = taper(s);
        const curl = (1 - k) * (1 - k);
        const off = (r ? 1 : -1) * (GAUGE / 2 + curl * 1.6);
        for (const [px, py] of prof) {
          const w = 0.15 + 0.85 * k;
          pos.push(
            _p.x + _x.x * (off + px * w) + _u.x * (py * w + curl * 1.2),
            _p.y + _x.y * (off + px * w) + _u.y * (py * w + curl * 1.2),
            _p.z + _x.z * (off + px * w) + _u.z * (py * w + curl * 1.2),
          );
        }
        if (i < n)
          for (let j = 0; j < P - 1; j++) {
            const o = base + i * P + j;
            idx.push(o, o + 1, o + P, o + 1, o + P + 1, o + P);
          }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.owned.push(g);
    const rails = new Mesh(g, this.steel);
    rails.receiveShadow = true;
    this.group.add(rails);

    const count = Math.max(1, Math.floor((b - a) / 0.75));
    const ties = new InstancedMesh(this.sleeperGeo, this.wood, count);
    let c = 0;
    for (let i = 0; i < count; i++) {
      const s = a + ((i + 0.5) / count) * (b - a);
      if (taper(s) < 0.7) continue;
      path.pose(s, _m);
      _m.multiply(_off);
      ties.setMatrixAt(c++, _m);
    }
    ties.count = c;
    ties.receiveShadow = true;
    ties.computeBoundingSphere();
    this.owned.push(ties);
    this.group.add(ties);

    if (kind === 'rails' && style.bed !== false) {
      const bp: number[] = [];
      const bi: number[] = [];
      const bed: [number, number][] = [
        [-2.6, -0.95],
        [-1.75, -0.24],
        [1.75, -0.24],
        [2.6, -0.95],
        [0, -1.05],
      ];
      for (let i = 0; i <= n; i++) {
        const s = a + ((b - a) * i) / n;
        const k = taper(s);
        path.point(s, _p);
        path.tangent(s, _t);
        path.up(s, _u);
        _x.crossVectors(_t, _u);
        bed.forEach(([x, y], j) => {
          const jag = (((Math.sin((i + a) * 91.7 + j * 37.1) * 4375.5) % 1) - 0) * 0.08;
          const X = x * k + jag;
          const Y = -0.24 + (y + 0.24) * k + (j === 1 || j === 2 ? jag * 0.4 : 0);
          bp.push(_p.x + _x.x * X + _u.x * Y, _p.y + _x.y * X + _u.y * Y, _p.z + _x.z * X + _u.z * Y);
        });
        if (i < n)
          for (let j = 0; j < 5; j++) {
            const o = i * 5 + j;
            const q = i * 5 + ((j + 1) % 5);
            bi.push(o, q, o + 5, q, q + 5, o + 5);
          }
      }
      const bg = new BufferGeometry();
      bg.setAttribute('position', new Float32BufferAttribute(bp, 3));
      bg.setIndex(bi);
      bg.computeVertexNormals();
      this.owned.push(bg);
      const mesh = new Mesh(bg, this.stone);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private ribbon(path: RailPath, a: number, b: number) {
    const n = Math.max(2, Math.ceil((b - a) / 3));
    const pos: number[] = [];
    const along: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const s = a + ((b - a) * i) / n;
      path.point(s, _p);
      path.tangent(s, _t);
      path.up(s, _u);
      _x.crossVectors(_t, _u);
      for (const x of [-1.6, 1.6]) {
        pos.push(_p.x + _x.x * x, _p.y + _x.y * x, _p.z + _x.z * x);
        along.push(s, x);
      }
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('along', new Float32BufferAttribute(along, 2));
    g.setIndex(idx);
    this.owned.push(g);
    this.group.add(new Mesh(g, this.glow));
  }

  /** nose and tail of the train in metres along this path. */
  update(time: number, nose: number, tail: number): void {
    this.uniforms.time.value = time;
    this.uniforms.nose.value = nose;
    this.uniforms.tail.value = tail;
  }

  dispose() {
    this.group.removeFromParent();
    for (const d of this.owned) d.dispose();
  }
}
const _off = new Matrix4().makeTranslation(0, -0.24, 0);

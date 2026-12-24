// The Paper Theatre: a pop-up book on somebody's desk, read by lamplight at forty metres a second.
import { AdditiveBlending, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, Path, PlaneGeometry, Shape as Shape2, ShapeGeometry, TorusGeometry, Vector3 } from 'three';
import { bump, clamp, lerp, motes, PassageDef, Puff, puffs, rng, Score, seam, Shape, sheet, smooth, Space, Track } from '../kit';

const PG = -1.05; // the paper
const N = 4, FIRST = 190, STEP = 480, LONG = 462, WIDE = 185, HINGE = 8.5;
type P2 = [number, number];
interface Part { p: P2[]; c: string | Color; holes?: P2[][]; rim?: number; z?: number; hi?: string }

// ---- cutting shapes out of paper ----
const LIT = new Color(2.1, 1.0, 0.3), rimC = '#fff4dc';
const circ = (x: number, y: number, r: number, n = 14, sy = 1): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r * sy]);
const rect = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
const archW = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h * 0.7], [x + w * 0.3, y + h * 0.92], [x, y + h], [x - w * 0.3, y + h * 0.92], [x - w / 2, y + h * 0.7]];
const move = (p: P2[], x: number, y: number, s = 1, fx = 1): P2[] => p.map(([a, b]) => [x + a * s * fx, y + b * s]);
const area = (p: P2[]) => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0);
/** The same outline a little larger: the white edge the scissors left. */
function grow(p: P2[], d: number): P2[] {
  const s = area(p) > 0 ? 1 : -1, n = p.length;
  return p.map((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n]; let ux = b[1] - a[1], uy = a[0] - b[0], vx = c[1] - b[1], vy = b[0] - c[0]; const l = Math.hypot(ux, uy) || 1, m = Math.hypot(vx, vy) || 1; ux /= l; uy /= l; vx /= m; vy /= m; const k = Math.min(1.8, 1 / Math.max(0.35, (1 + ux * vx + uy * vy) / 2)); return [b[0] + ((ux + vx) / 2) * k * d * s, b[1] + ((uy + vy) / 2) * k * d * s] as P2; });
}
const toShape = (p: P2[], holes: P2[][] = []) => { const s = new Shape2(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); for (const h of holes) { const q = new Path(); h.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); s.holes.push(q); } return s; };

const def: PassageDef = {
  id: 'paper-theatre', title: 'The Paper Theatre', from: ['land', 'void', 'sea', 'sky'], to: ['land', 'sky', 'sea'], seconds: 62,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 61), A = r.sign(), B = -A, low = ctx.quality === 'low';
    const tr = new Track().go(300).go(420, { yaw: 22 * A, bank: 3 * A }).go(480, { yaw: -40 * A, bank: -4 * A }).go(480, { yaw: 38 * A, bank: 4 * A }).go(420, { yaw: -20 * A, bank: -3 * A }).go(500);
    const L = tr.length, S = (k: number) => FIRST + k * STEP;
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.06, top: '#11143a', horizon: '#5b3a5e', bottom: '#2a1a2e', glow: '#ff9d4d', glowSize: 5, glowAmount: 0.4, sun: [A * 0.62, 0.55, -0.3], sunColor: '#ffc987', sunLight: 2.9, disc: 0, hemi: 1.05, hemiSky: '#7d8fe0', hemiGround: '#c0775a', fog: 0.0013, stars: 0 },
        { u: 0.3, top: '#0f1440', horizon: '#4d3a6a', bottom: '#241a34' },
        { u: 0.55, top: '#0c1a48', horizon: '#3b4a7e', bottom: '#1c2038', hemiGround: '#7f78a8' },
        { u: 0.76, top: '#141a52', horizon: '#6a4a80', bottom: '#2a2040', glowAmount: 0.5, hemi: 1.25 },
        { u: 0.88, top: '#4a4a86', horizon: '#d9a58c', bottom: '#6b5668', hemi: 1.5, fog: 0.0024 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 42], [0.1, 38], [0.7, 39], [0.82, 38], [1, 46]],
      gate: { kind: 'none', radius: 9, color: '#fff3dc' },
    });
    const sky = sp.sky, uS = { value: 0 };

    // ---- the popping-up ----
    // Every card is built standing. While it is closed it lies along the page; the train's coming lifts it.
    const POP = /* glsl */ `attribute vec4 aT; attribute vec2 aA; uniform float uS, uEnd; varying float vG;`;
    const cardM = sky.matte({ side: DoubleSide }, {
      rim: 0, uniforms: { uS, uEnd: { value: L } }, head: POP,
      vertex: /* glsl */ `{ float op = smoothstep(aT.x - 175.0, aT.x - 45.0, uS) * (1.0 - smoothstep(uEnd - 330.0, uEnd - 215.0, uS)), y = transformed.y - (${PG.toFixed(2)}); vec2 X = vec2(-aA.y, aA.x); vec3 n = normal;
        if (aT.y > 0.0) { float a = 1.5708 * (op + 0.16 * sin(op * 3.1416 * 2.0) * op * op), s = sin(a), c = cos(a); y *= smoothstep(0.0, 0.12, op);
          transformed = vec3(transformed.x + aA.x * y * c, ${PG.toFixed(2)} + 0.12 + aT.w * 0.25 * (1.0 - op) + y * s, transformed.z + aA.y * y * c); float f = -dot(n.xz, aA); n = normalize(vec3(n.x * s, n.y + f * c, n.z * s) + 1e-4);
          float w = sin(kTime * 1.1 + aT.w * 40.0) * aT.z; transformed.xz += X * w; transformed.y += abs(aT.z) * 0.35 * cos(kTime * 1.1 + aT.w * 40.0); vG = y / aT.y; }
        else { float up = aT.y < -1.5 ? op : 1.0 - op; transformed.y += up * 170.0; float w = sin(kTime * 0.8 + aT.w * 40.0) * 1.2 * aT.z * op; transformed.xz += X * w; vG = 0.45; }
        vNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz); }`,
      fragment: /* glsl */ `if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb * (0.85 + 0.15 * sin(kTime * 3.0 + vKW.x)); else {
        gl_FragColor.rgb += vColor.rgb * mix(vec3(0.62, 0.36, 0.2), vec3(0.1, 0.12, 0.26), smoothstep(0.0, 0.8, vG)); // footlights below, blue room above
        float g = kn(vKW * 1.6) * 0.5 + kn(vKW * 6.0) * 0.5; gl_FragColor.rgb *= 0.9 + 0.2 * g; gl_FragColor.rgb *= 1.0 - 0.1 * step(0.985, fract(vG * 2.0)); }`,
    });
    class Pile {
      pos: number[] = []; nor: number[] = []; cl: number[] = []; tt: number[] = []; aa: number[] = [];
      /** side: which window; s, x: place on the page. face: 'side' looks at the window, 'line' looks back down the line. mode: stand | drop (on strings) | lift (a curtain) */
      card(parts: Part[], o: { s: number; x: number; y?: number; k?: number; flip?: number; trig?: number; sway?: number; h?: number; face?: 'side' | 'line'; mode?: 'stand' | 'drop' | 'lift'; turn?: number; thick?: number }) {
        const f = tr.at(clamp(o.s, 0, L)), k = o.k ?? 1, sd = Math.sign(o.x) || 1, fw = new Vector3(f.fwd.x, 0, f.fwd.z).normalize(), rt = new Vector3(-fw.z, 0, fw.x);
        const Zc = (o.face === 'line' ? fw.clone().negate() : rt.clone().multiplyScalar(-sd)); if (o.turn) Zc.applyAxisAngle(new Vector3(0, 1, 0), o.turn);
        const Xc = new Vector3(0, 1, 0).cross(Zc), O = tr.offFlat(o.s, o.x, 0), seed = (o.s * 0.618 + o.x * 0.37) % 1; O.y = f.p.y;
        let H = 1; for (const p of parts) for (const q of p.p) H = Math.max(H, q[1] * k); H = o.h ?? H;
        const md = o.mode === 'drop' ? -1 : o.mode === 'lift' ? -2 : H, trig = o.trig ?? o.s, v = new Vector3(), n = new Vector3(), c = new Color();
        const put = (g: BufferGeometry, z: number, color: string | Color, side?: string, hi?: string) => {
          const hiC = hi ? new Color(hi) : null, G = g.index ? g.toNonIndexed() : g, P = G.getAttribute('position'), M = G.getAttribute('normal');
          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i); n.fromBufferAttribute(M, i); const front = Math.abs(n.z) > 0.5; c.set(front ? color : side ?? color); if (hiC && front) c.lerp(hiC, clamp((v.y * k) / H));
            const lx = v.x * k * (o.flip ?? 1), ly = v.y * k + (o.y ?? 0), lz = v.z + z;
            this.pos.push(O.x + Xc.x * lx + Zc.x * lz, PG + ly, O.z + Xc.z * lx + Zc.z * lz); const nx = n.x * (o.flip ?? 1);
            this.nor.push(Xc.x * nx + Zc.x * n.z, n.y, Xc.z * nx + Zc.z * n.z); this.cl.push(c.r, c.g, c.b); this.tt.push(trig, md, o.sway ?? 0, seed); this.aa.push(-Zc.x, -Zc.z);
          }
        };
        const th = o.thick ?? 0.35;
        parts.forEach((p, i) => {
          const z = p.z ?? i * 0.12, rim = (p.rim ?? 0.45) / k;
          if (rim > 0) put(new ExtrudeGeometry(toShape(grow(p.p, rim), p.holes?.map((h) => grow(h, -rim * 0.5))), { depth: th, bevelEnabled: false, curveSegments: 1 }), z - th, rimC, '#e3bf94');
          put(new ShapeGeometry(toShape(p.p, p.holes)), z + 0.05 + i * 0.02, p.c, undefined, p.hi);
        });
        // the glued tab that shows along the foot
        if (md > 0 && !o.y && o.face !== 'line') { let x0 = 1e9, x1 = -1e9; for (const q of parts[0].p) if (q[1] < 2) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); } if (x1 > x0) for (const c0 of [0.2, 0.8]) put(new ShapeGeometry(toShape([[lerp(x0, x1, c0) - 1.2 / k, 0], [lerp(x0, x1, c0) + 1.2 / k, 0], [lerp(x0, x1, c0) + 0.8 / k, 0.9 / k], [lerp(x0, x1, c0) - 0.8 / k, 0.9 / k]])), parts.length * 0.14 + 0.1, '#f4dfb8'); }
      }
      strings(s: number, x: number, y: number, xs: number[], trig = s) { for (const d of xs) this.card([{ p: rect(d, 0, 0.16, 200), c: '#e8cf9c', rim: 0 }], { s, x, y, mode: 'drop', trig }); }
      mesh(s: [number, number]) { const g = new BufferGeometry(); for (const [n, a, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.cl, 3], ['aT', this.tt, 4], ['aA', this.aa, 2]] as [string, number[], number][]) g.setAttribute(n, new Float32BufferAttribute(a, k)); const m = sp.mesh(g, cardM, {}, s, 620); m.frustumCulled = false; return m; }
    }

    // ---- the cast ----
    const INK = '#231a3c';
    const house = (w: number, h: number, c: string, roof: string, q: () => number, tall = 1): Part[] => {
      const wins: P2[][] = [], cols = Math.max(1, Math.floor(w / 3.6)), rows = Math.max(1, Math.floor((h - 2) / 4.6)); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (j || i !== 0) if (q() < 0.78) wins.push(archW(-w / 2 + (w * (i + 0.5)) / cols, 2.2 + j * 4.5, 1.5, 2.5));
      const rh = w * (0.55 + 0.5 * q()) * tall, st = q(), top: P2[] = st < 0.4 ? [[-w / 2 - 1, h], [w / 2 + 1, h], [0, h + rh]] : st < 0.7 ? [[-w / 2 - 1, h], [w / 2 + 1, h], [w * 0.3, h + rh * 0.65], [-w * 0.3, h + rh * 0.65]] : [[-w / 2 - 0.4, h], [w / 2 + 0.4, h], [w / 2 + 0.4, h + 2], [w * 0.3, h + 2], [w * 0.3, h + 4.2], [w * 0.12, h + 4.2], [w * 0.12, h + 6.4], [-w * 0.12, h + 6.4], [-w * 0.12, h + 4.2], [-w * 0.3, h + 4.2], [-w * 0.3, h + 2], [-w / 2 - 0.4, h + 2]];
      const out: Part[] = [{ p: rect(0, 0.2, w * 0.96, h - 0.4), c: LIT, rim: 0, z: -0.75 }, { p: rect(w * 0.26, h, w * 0.13, rh * 0.62 + 3), c: roof, z: -0.5 }, { p: rect(0, 0, w, h), c, holes: wins }, { p: top, c: roof, z: 0.4 }];
      if (wins.length && cols > 1) out.push({ p: archW(-w / 2 + (w * 0.5) / cols, 0, 2, 3.6), c: roof, z: 0.4, rim: 0.2 }); return out;
    };
    const pine = (h: number, c: string, hi?: string): Part[] => { const n = 5, w = h * 0.24, l: P2[] = [], rr: P2[] = []; for (let i = 0; i < n; i++) { const y = h * (0.13 + (0.87 * i) / n), t = 1 - i / n; rr.push([w * t, y], [w * t * 0.45, y + (h * 0.87) / n * 0.92]); l.unshift([-w * t, y]); l.unshift([-w * t * 0.45, y + (h * 0.87) / n * 0.92]); } return [{ p: rect(0, 0, h * 0.05, h * 0.2), c: '#5a3a3c' }, { p: [...rr.slice(0, -1), [0, h], ...l.slice(1)], c, hi }]; };
    const crown = (h: number, c: string, leaf: string, q: () => number): Part[] => { const n = 26, a0 = q() * 6, R = h * 0.3, pts: P2[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832, k = 1 + 0.13 * Math.sin(a * 6 + a0) + 0.07 * Math.sin(a * 11); return [Math.cos(a) * R * k * 1.05, h * 0.68 + Math.sin(a) * R * k] as P2; });
      const lv = Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + a0, d = R * (0.34 + 0.26 * q()); return move([[0, -1], [0.5, 0], [0, 1], [-0.5, 0]], Math.cos(a) * d, h * 0.68 + Math.sin(a) * d, h * 0.045); });
      return [{ p: [[-h * 0.045, 0], [h * 0.045, 0], [h * 0.025, h * 0.6], [h * 0.14, h * 0.76], [h * 0.1, h * 0.78], [0, h * 0.66], [-h * 0.12, h * 0.75], [-h * 0.15, h * 0.72], [-h * 0.025, h * 0.55]], c: '#5b3140', z: 0.3, rim: 0.25 }, { p: circ(0, h * 0.68, R * 0.8), c: leaf, z: -0.5, rim: 0 }, { p: pts, c, holes: lv, z: 0 }]; };
    const mountain = (w: number, h: number, c: string, hi: string, snow: string, q: () => number): Part[] => { const n = 5, L0: P2[] = [], R0: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (q() - 0.5) * 0.12 : 0; L0.push([-(w / 2) * (1 - t) ** 1.15 * (1 + j), h * t]); R0.push([(w / 2) * (1 - t) ** 1.15 * (1 + j), h * (t + j * 0.3)]); }
      const at = (t: number) => (w / 2) * (1 - t) ** 1.15; const s0 = 0.66, cap: P2[] = [[-at(s0), h * s0], [-at(s0) * 0.55, h * (s0 + 0.09)], [-at(s0) * 0.25, h * (s0 - 0.07)], [at(s0) * 0.12, h * (s0 + 0.06)], [at(s0) * 0.5, h * (s0 - 0.05)], [at(s0) * 0.97, h * (s0 + 0.03)], [0, h * 0.995]];
      const face: P2[] = [[w * 0.03, h * 0.97], [at(0.05) * 0.95, h * 0.05], [w * 0.12, h * 0.05], [w * 0.17, h * 0.3], [w * 0.05, h * 0.45], [w * 0.09, h * 0.66]];
      return [{ p: [...R0.slice(0, -1), [0, h], ...L0.slice(0, -1).reverse()], c, hi }, { p: face, c: new Color(c).multiplyScalar(0.55), rim: 0, z: 0.15 }, { p: cap, c: snow, rim: 0.2, z: 0.35 }]; };
    const girl = (coat = '#e23b2e'): Part[] => [{ p: [[-0.55, 0], [-0.2, 0], [-0.15, 1], [0.2, 1], [0.3, 0], [0.65, 0], [0.5, 1.4], [-0.45, 1.4]], c: INK, rim: 0.2 }, { p: [[-1.25, 0.95], [1.2, 0.85], [0.62, 2.5], [0.3, 3.15], [-0.3, 3.15], [-0.6, 2.5]], c: coat, rim: 0.2 }, { p: [[0.3, 2.7], [1.55, 2.95], [1.6, 2.7], [0.5, 2.1]], c: coat, rim: 0.15 }, { p: circ(0.06, 3.7, 0.62, 14), c: '#ffd9b5', rim: 0.2 }, { p: [[-0.75, 3.25], [-0.2, 3.9], [0.7, 4.05], [0.55, 4.5], [-0.3, 5.3], [-0.95, 4.7], [-0.85, 3.9]], c: coat, rim: 0.2 }, { p: rect(1.58, 2.1, 0.06, 0.7), c: INK, rim: 0 }, { p: [[1.2, 1.2], [1.95, 1.2], [1.85, 2], [1.3, 2]], c: LIT, rim: 0.15 }];
    const folk = (c: string, hat: number, lean = 0, fat = 1): Part[] => { const sk = (p: P2[]): P2[] => p.map(([x, y]) => [x * fat + y * lean, y]); return [{ p: sk([[-0.6, 0], [0.6, 0], [0.45, 1.2], [-0.45, 1.2]]), c: INK, rim: 0.2 }, { p: sk([[-1, 0.8], [1, 0.8], [0.7, 3], [-0.6, 3]]), c, rim: 0.2 }, { p: sk([[0.2, 2.8], [1.9, 2.75], [1.9, 2.4], [0.4, 2.1]]), c, rim: 0.15 }, { p: sk(circ(0.1, 3.6, 0.6, 12)), c: '#f3c49c', rim: 0.18 }, { p: sk(hat === 0 ? [[-0.9, 3.9], [1, 3.9], [0.55, 4.05], [0.5, 5.1], [-0.4, 5.1], [-0.45, 4.05]] : hat === 1 ? [[-0.7, 3.8], [0.8, 3.8], [0.1, 5.2]] : [[-0.75, 3.4], [-0.5, 4.3], [0.2, 4.6], [0.8, 4.2], [0.7, 3.9]]), c: INK, rim: 0.18 }]; };
    const fox: Part[] = [{ p: [[-3.4, 1.6], [-2.6, 0.9], [-1.7, 1.2], [-1.6, 0], [-1.2, 0], [-1, 1.1], [0.6, 1.1], [0.8, 0], [1.2, 0], [1.3, 1.5], [1.9, 2], [2.7, 1.9], [2.2, 2.7], [2.05, 3.3], [1.7, 2.85], [1.3, 3.3], [1.2, 2.5], [0.4, 2.1], [-1.2, 2.1], [-2.2, 2.6], [-3.2, 2.5]], c: '#e8742c', rim: 0.2 }, { p: [[-3.4, 1.6], [-3.2, 2.5], [-2.7, 2.2], [-2.9, 1.5]], c: '#fff4dc', rim: 0 }, { p: circ(1.75, 2.35, 0.12, 6), c: INK, rim: 0 }];
    const deer: Part[] = [{ p: [[-2.2, 0], [-1.8, 0], [-1.6, 2.4], [0.8, 2.5], [1, 0], [1.4, 0], [1.5, 3.2], [2.2, 4.6], [3.1, 4.7], [3, 5.2], [2.2, 5.7], [2.6, 6.4], [3.5, 6.8], [2.5, 6.8], [2.4, 7.8], [2.1, 6.7], [1.9, 5.9], [1.5, 6.6], [1.5, 7.7], [1.2, 6.7], [0.4, 6.7], [1.3, 6.2], [1.7, 5.5], [1.4, 4.6], [0.7, 3.9], [-1.8, 3.9], [-2.5, 3.2]], c: '#a8583c', rim: 0.22 }, { p: circ(2.3, 5.2, 0.13, 6), c: INK, rim: 0 }];
    const owl: Part[] = [{ p: [[-1, 0], [1, 0], [1.3, 1.6], [1, 3], [1.1, 3.6], [0.5, 3.2], [-0.5, 3.2], [-1.1, 3.6], [-1, 3], [-1.3, 1.6]], c: '#7d5a8c', rim: 0.2 }, { p: circ(-0.45, 2.4, 0.42, 10), c: LIT, rim: 0 }, { p: circ(0.45, 2.4, 0.42, 10), c: LIT, rim: 0 }, { p: circ(-0.45, 2.4, 0.18, 8), c: INK, rim: 0, z: 0.5 }, { p: circ(0.45, 2.4, 0.18, 8), c: INK, rim: 0, z: 0.5 }];
    const hare: Part[] = [{ p: [[-1.2, 0], [1, 0], [1.1, 1.4], [1.7, 2], [1.5, 2.7], [1.1, 2.8], [1.5, 4.3], [1, 4.3], [0.8, 2.9], [0.5, 4.2], [0.1, 4.1], [0.5, 2.6], [0.2, 1.9], [-0.9, 1.7], [-1.5, 0.9]], c: '#f0dcc0', rim: 0.2 }];
    const cat: Part[] = [{ p: [[-1, 0], [0.9, 0], [0.9, 1.6], [1.2, 2.4], [1.1, 3.3], [0.7, 2.9], [0.2, 2.9], [-0.1, 3.3], [-0.2, 2.4], [-0.9, 1.4], [-1.6, 1.8], [-1.9, 3], [-2.2, 2.9], [-2, 1.3]], c: INK, rim: 0.18 }];
    const wave = (w: number, h: number, c: string, q: () => number): Part[] => { const p: P2[] = [[w / 2, 0]], n = Math.round(w / 9); for (let i = n; i > 0; i--) { const x = -w / 2 + (w * i) / n, d = w / n, y = h * (0.72 + 0.28 * q()); p.push([x, h * 0.45], [x - d * 0.12, y * 0.8], [x - d * 0.4, y * 1.12], [x - d * 0.72, y * 1.08], [x - d * 0.86, y * 0.86], [x - d * 0.62, y * 0.9], [x - d * 0.55, y * 0.66], [x - d * 0.8, y * 0.5]); } p.push([-w / 2, h * 0.45], [-w / 2, 0]); return [{ p, c }]; };
    const cloud = (w: number, c: string): Part[] => { const p: P2[] = [[-w / 2, 0], [w / 2, 0]]; const bumps: [number, number][] = [[0.42, 0.14], [0.2, 0.22], [-0.1, 0.26], [-0.38, 0.15]]; for (const [x, rr] of bumps) for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; p.push([w * (x + Math.cos(a) * rr * 0.85), w * (0.06 + Math.sin(a) * rr)]); } return [{ p, c }]; };
    const star = (R: number, c: string | Color): Part[] => [{ p: Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.2832 + Math.PI / 2, q = i % 2 ? R * 0.45 : R; return [Math.cos(a) * q, Math.sin(a) * q] as P2; }), c, rim: 0.25 }];
    const whale: Part[] = [{ p: [[-16, 9], [-12.5, 8], [-9, 4], [-3, 0], [8, 0], [13, 3], [14.5, 7], [12, 10.5], [5, 12.5], [-3, 11], [-9, 7.5], [-12, 11.5], [-15, 14], [-17.5, 13]], c: '#2f5f9e', hi: '#5d9ccc', rim: 0.45 }, { p: [[13.9, 4.6], [6, 4.4], [0, 2.4], [2, 0.3], [8, 0.3], [12.7, 2.9]], c: '#e9eef2', rim: 0 }, { p: circ(9.5, 6.3, 0.5, 8), c: INK, rim: 0 }, { p: [[5.5, 12.4], [6.4, 12.3], [6.8, 17], [9.5, 19], [8, 20], [6, 18], [4, 20], [2.4, 19], [5.2, 17]], c: '#bfe6f5', rim: 0.25, z: -0.3 }];
    const ship: Part[] = [{ p: rect(0, 4, 0.7, 22), c: '#6a3f34', rim: 0.2 }, { p: [[0.8, 9], [9, 10], [7, 18], [0.8, 24]], c: '#fff0d2', hi: '#ffb58a' }, { p: [[-0.8, 9], [-7, 10], [-5.5, 17], [-0.8, 22]], c: '#f7d3a6', hi: '#ff9d7a' }, { p: [[-9, 6], [-7, 0], [8, 0], [11, 7], [6, 6], [-5, 5.6]], c: '#a33b3b', rim: 0.4 }, { p: circ(-3, 3, 0.7, 8), c: LIT, rim: 0.15 }, { p: circ(1, 3, 0.7, 8), c: LIT, rim: 0.15 }, { p: circ(5, 3.2, 0.7, 8), c: LIT, rim: 0.15 }, { p: [[0, 26], [5, 27.5], [0, 29]], c: '#e23b2e', rim: 0.2 }];
    await ctx.breathe();

    // ---- the pages ----
    const inks: [string, string][] = [['#e6cfa8', '#c98f6a'], ['#b9c79a', '#5f8f6f'], ['#8fb9d6', '#3f77b0'], ['#ded3ea', '#a890c8'], ['#fff1d8', '#ffe0b8']];
    const turns: { u: { value: number }; a: number; b: number }[] = [];
    const page = (k: number, moving: boolean, s0 = S(k), long = LONG) => {
      const ns = 40, nr = moving ? 16 : 4, pos: number[] = [], ax: number[] = [], dir: number[] = [], idx: number[] = [], nor: number[] = [], cl: number[] = [];
      for (let i = 0; i <= ns; i++) { const s = clamp(s0 + (long * i) / ns, 0, L), f = tr.at(s), rx = -f.fwd.z, rz = f.fwd.x, l = Math.hypot(rx, rz); for (let j = 0; j <= nr; j++) { pos.push(HINGE + (WIDE - HINGE) * (j / nr), s, 0); nor.push(0, 1, 0); cl.push(1, 1, 1); ax.push(f.p.x, f.p.y + PG, f.p.z); dir.push(rx / l, rz / l); if (i && j) { const a = (i - 1) * (nr + 1) + j - 1, b = a + nr + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } } }
      const g = new BufferGeometry(); for (const [n, a, c] of [['position', pos, 3], ['normal', nor, 3], ['color', cl, 3], ['aX', ax, 3], ['aR', dir, 2]] as [string, number[], number][]) g.setAttribute(n, new BufferAttribute(new Float32Array(a), c)); g.setIndex(idx);
      const uT = { value: 0 }, front = new Color(inks[k][0]), back = new Color(inks[k][1]);
      const m = sky.matte({ side: DoubleSide }, {
        rim: 0, uniforms: { uT, uPa: { value: front }, uPb: { value: back }, uSide: { value: A } }, head: 'attribute vec3 aX; attribute vec2 aR; uniform float uT, uSide; uniform vec3 uPa, uPb; varying vec2 vQ;',
        vertex: `{ float th = uT * 3.14159, rr = position.x - ${HINGE.toFixed(1)}, k = sin(th) * 0.0062 + 1e-4, a = th - k * rr * 1.0; vec2 h = vec2(cos(th), sin(th)) * ${HINGE.toFixed(1)}; h.y = max(h.y, 0.0) * 1.0;
          vec2 q = h + vec2((sin(th) - sin(a)) / k, (cos(a) - cos(th)) / k); q.y = max(q.y, 0.0) + sin(position.y * 0.05) * 1.2 * sin(th) * rr * 0.02; transformed = aX + vec3(aR.x * q.x * uSide, q.y, aR.y * q.x * uSide); vec3 n = vec3(-sin(a) * aR.x * uSide, cos(a), -sin(a) * aR.y * uSide); vNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz); vQ = position.xy; }`,
        fragment: `{ float g = kn(vec3(vQ * 1.3, 1.0)) * 0.5 + kn(vec3(vQ * 5.0, 2.0)) * 0.5; vec2 e = vec2(vQ.x, vQ.y - ${s0.toFixed(1)}); vec3 ink = uPb; float pat = 0.0;
          ${['pat = 0.6 * step(0.92, fract(e.x / 9.0)) + 0.6 * step(0.94, fract(e.y / 9.0 + 0.5 * mod(floor(e.x / 9.0), 2.0)));', 'pat = 0.55 * smoothstep(0.5, 0.56, kn(vec3(e * 0.09, 3.0))) + 0.4 * step(0.93, fract(e.x / 14.0 + 0.3 * sin(e.y * 0.05)));', 'pat = 0.8 * smoothstep(0.82, 0.9, sin(e.x * 0.55 + 2.2 * sin(e.y * 0.07 + kTime * 0.8)));', 'pat = 0.55 * smoothstep(0.94, 0.97, fract(kn(vec3(e * 0.018, 9.0)) * 9.0)) + 0.25 * smoothstep(0.4, 0.7, kn(vec3(e * 0.03, 4.0)));', 'pat = 0.0;'][k]}
          pat = max(pat, step(${(WIDE - 7).toFixed(1)}, e.x) * step(e.x, ${(WIDE - 5.6).toFixed(1)})); pat = max(pat, step(4.0, e.y) * step(e.y, 5.2) + step(${(long - 5.2).toFixed(1)}, e.y) * step(e.y, ${(long - 4).toFixed(1)}));
          float gut = smoothstep(${HINGE.toFixed(1)}, ${(HINGE + 26).toFixed(1)}, e.x); vec3 base = mix(uPa, ink, clamp(pat, 0.0, 1.0) * 0.75); gl_FragColor.rgb *= base * (0.9 + 0.2 * g) * mix(0.55, 1.0, gut); gl_FragColor.rgb += base * vec3(${k === 4 ? '0.62, 0.5, 0.42' : '0.34, 0.24, 0.2'}) * mix(0.5, 1.0, gut); }`,
      });
      const o = sp.mesh(g, m, {}, [s0, s0 + long], 700); o.frustumCulled = false; if (moving) turns.push({ u: uT, a: s0 - 330, b: s0 - 105 });
    };
    for (let k = 0; k < N; k++) { page(k, false); page(k, true); }
    const E0 = S(N), EL = L - 120 - E0; page(4, false, E0, EL); page(4, true, E0, EL); page(4, true, E0 + 60, EL - 60); turns[turns.length - 1].a = L - 330; turns[turns.length - 1].b = L - 70; // the last page turns while the train is inside it
    await ctx.breathe();

    // ---- the story ----
    const T0 = (s: number, k: number) => Math.max(s, S(k) + 85);
    const pile: Pile[] = [];
    const lamps: Puff[] = [], lamp = (s: number, x: number, y: number, size: number, c = '#ff9a45', a = 0.55) => lamps.push({ p: tr.offFlat(s, x, PG + y), size, a, color: c });
    { // I. The town, and the moon on its strings
      const p = new Pile(), q = rng(ctx.seed + 1), s0 = S(0); pile.push(p);
      const near = ['#c8503f', '#d98a3d', '#4f7f8f', '#b9486a', '#e0b050'], mid = ['#8d4a78', '#5a5f9e', '#a8586a', '#4a6c94'], far = ['#4b4588', '#5b4a92', '#3f5590'], roofs = ['#3a2a55', '#7a2f4a', '#2f4468', '#55305e'];
      for (const sd of [-1, 1]) {
        await ctx.breathe(); const rows: [number, number, number, string[]][] = [[27, 11, 0.9, near], [56, 14, 1.35, mid], [96, 19, 2, far]];
        for (const [j, [x, gap, k, cs]] of rows.entries()) { await ctx.breathe(); for (let s = s0 + 18 + q() * 8; s < s0 + LONG - 14; s += gap * q.range(0.85, 1.35)) { if (j === 0 && Math.floor((s - s0) / 62) % 3 === 2) continue; if (sd === A && j < 2 && s > s0 + (j ? 190 : 200) && s < s0 + (j ? 262 : 252)) continue; if (low && q() < 0.25) continue; const w = q.range(8, 13), h = q.range(9, 17); p.card(house(w, h, q.pick(cs), q.pick(roofs), q), { s, x: sd * (x + q.range(-3, 3)), k: k * 0.95, trig: T0(s, 0) + j * 16 }); } }
        for (let i = 0; i < 6; i++) lamp(s0 + 40 + i * 76, sd * 44, 5, 15), lamp(s0 + 60 + i * 76, sd * 76, 8, 22, '#ff7f4a', 0.4);
        for (let i = 0; i < 17; i++) { const s = s0 + 22 + i * 26; p.card([{ p: [[-0.9, 0], [0.9, 0], [0.3, 0.9], [0.22, 7], [-0.22, 7], [-0.3, 0.9]], c: INK, rim: 0.2 }, { p: [[-0.6, 7], [0.6, 7], [1, 9], [-1, 9]], c: LIT, rim: 0.2 }, { p: [[-1.3, 9], [1.3, 9], [0, 10.4]], c: INK, rim: 0.2 }], { s, x: sd * 13.5 }); lamp(s, sd * 13.3, 8, 4.5, '#ffb050', 0.8); if (i % 3 === 1) p.card([{ p: Array.from({ length: 15 }, (_, j) => [7 - j, j === 0 || j === 14 ? 0 : 1.7 + 0.6 * Math.abs(Math.sin(j * 1.3))] as P2), c: '#3f7f5a', hi: '#8fbf6a', rim: 0.25 }], { s: s + 13, x: sd * 14.5 }); }
      await ctx.breathe();
        // steeples and a clock
        const S1 = s0 + 250 - sd * 60, tw: Part[] = [{ p: rect(0, 0, 9, 42), c: '#6a4a90', holes: [archW(0, 6, 3, 7), archW(0, 18, 3, 7)] }, { p: rect(0, 1, 8, 38), c: LIT, rim: 0, z: -0.7 }, { p: circ(0, 34, 3.4, 16), c: '#fff4dc', rim: 0.3, z: 0.4 }, { p: [[-0.2, 34], [0.2, 34], [0.2, 36.6], [-0.2, 36.6]], c: INK, rim: 0, z: 0.7 }, { p: [[0, 33.8], [1.8, 34.6], [1.7, 35], [0, 34.2]], c: INK, rim: 0, z: 0.7 }, { p: [[-6, 42], [6, 42], [0, 62]], c: '#c8503f', z: 0.3 }, { p: star(1.6, LIT)[0].p.map(([a, b]) => [a, b + 64] as P2), c: LIT, rim: 0.2 }];
        p.card(tw, { s: S1, x: sd * 78, k: 1.15, trig: T0(S1, 0) + 20 });
      }
      for (const [s, x, f] of [[s0 + 214, A * 19, 1], [s0 + 221, A * 21, 1]] as [number, number, number][]) p.card(s === s0 + 214 ? girl() : cat, { s, x, k: s === s0 + 214 ? 1.5 : 0.9, flip: f }); lamp(s0 + 215, A * 18.6, 2.6, 4, '#ffb65a', 0.9);
      ['#4f7f8f', '#b9486a', '#d98a3d', '#6a4a90', '#c8503f'].forEach((c, i) => p.card(folk(c, i % 3), { s: s0 + 176 + i * 5.6 + (i > 2 ? 9 : 0), x: B * (17 + (i % 2) * 2.5), k: 1.35 + (i % 3) * 0.15 }));
      p.card([{ p: [[-0.3, 0], [0.1, 0], [0.4, 3], [1.4, 0], [1.8, 0], [0.7, 3.6], [-0.6, 3.6], [-1.6, 0], [-1.2, 0], [-0.2, 3]], c: INK, rim: 0.15 }, { p: [[-3, 2.6], [2.8, 6], [2.3, 7], [-3.3, 3.4]], c: '#e0b050', rim: 0.2 }], { s: s0 + 193, x: B * 17, k: 1.3 });
      for (const [i, c] of [[0, '#8f7fc0'], [1, '#6f78b8'], [2, '#a58ac4']] as [number, string][]) for (const sd of [-1, 1]) { const s = s0 + 90 + i * 130 + sd * 25, x = sd * (66 + i * 12), y = 62 + i * 7; p.card(cloud(34 + i * 6, c), { s, x, y, mode: 'drop', trig: T0(s, 0), sway: 1 }); p.strings(s, x, y + 6, [-9, 9], T0(s, 0)); }
      await ctx.breathe();
      // the curtain and its frame, across the line
      const fr: Part[] = [{ p: [[-120, 0], [120, 0], [120, 84], [70, 96], [0, 108], [-70, 96], [-120, 84]], c: '#8e2338', holes: [[[-46, 0.2], [46, 0.2], [46, 44], [34, 60], [16, 69], [0, 72], [-16, 69], [-34, 60], [-46, 44]]] }, { p: circ(0, 88, 9, 18), c: LIT, rim: 0.8, z: 0.5 }];
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) fr.push({ p: [[x * (52 + i * 17), 1], [x * (62 + i * 17), 1], [x * (58 + i * 17), 40], [x * (63 + i * 17), 78 - i * 3], [x * (53 + i * 17), 78 - i * 3], [x * (55 + i * 17), 40]], c: i % 2 ? '#c23a44' : '#e0b050', rim: 0.4, z: 0.4 });
      p.card(fr, { s: 168, x: 0, face: 'line', trig: 120, thick: 1.2, h: 150 });
      for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const cx = x * (11.5 + i * 11.6); p.card([{ p: [[cx - 6.2, 70], [cx - 6, 7], [cx - 3, 5], [cx, 7], [cx + 3, 5], [cx + 6, 7], [cx + 6.2, 70]], c: i % 2 ? '#b52a3c' : '#d23c46', rim: 0.35 }], { s: 172 + (i % 2) * 1.5, x: 0, face: 'line', mode: 'lift', trig: 150 + i * 12, sway: 0.2 }); }
      await ctx.breathe(); p.mesh([150, s0 + LONG]);
    }
    await ctx.breathe();
    { // II. The forest: something bright is caught in the branches
      const p = new Pile(), q = rng(ctx.seed + 2), s0 = S(1); pile.push(p);
      for (const sd of [-1, 1]) {
        await ctx.breathe(); const rows: [number, number, number, string[], string][] = [[27, 15, 24, ['#1f5a52', '#2f7358', '#8a4a3a'], '#ffcf6a'], [62, 19, 38, ['#2f6f7a', '#3f8a78', '#a8604a'], '#ffb45a'], [100, 26, 58, ['#46508f', '#3f6a94', '#5a5a9e'], '#9fb8f0']];
        for (const [j, [x, gap, h, cs, leaf]] of rows.entries()) { await ctx.breathe(); for (let s = s0 + 14 + q() * 9; s < s0 + LONG - 10; s += gap * q.range(0.7, 1.3) * (low ? 1.4 : 1)) { if (j < 2 && sd === A && Math.abs(s - (s0 + 262)) < 34) continue; const H = h * q.range(0.75, 1.25); p.card(q() < 0.5 ? pine(H, q.pick(cs), j ? '#8fc0c8' : '#7fb87a') : crown(H, q.pick(cs), leaf, q), { s, x: sd * (x + q.range(-6, 6)), trig: T0(s, 1) + j * 14 }); } }
        for (let i = 0; i < 6; i++) lamp(s0 + 44 + i * 74, sd * 48, 4, 17, '#ffa04a', 0.45), lamp(s0 + 30 + i * 74, sd * 82, 9, 26, '#4fb0a8', 0.35);
        for (let i = 0; i < 9; i++) { const s = s0 + 20 + i * 50 + q() * 20; p.card([{ p: [[-3, 0], [3, 0], [3.6, 3.2], [2, 1.6], [1.4, 4.6], [0.2, 1.8], [-1, 4], [-1.6, 1.6], [-3.4, 3]], c: q.pick(['#e0963a', '#c84f3c', '#4f8f5a']), rim: 0.3 }], { s, x: sd * q.range(13, 22), k: q.range(0.8, 1.3) }); }
      }
      p.card(crown(40, '#8a4a3a', '#ffd27a', q), { s: s0 + 238, x: A * 48, trig: T0(s0 + 240, 1) }); p.card(crown(46, '#a8604a', '#ffd27a', q), { s: s0 + 290, x: A * 50, trig: T0(s0 + 280, 1) });
      p.card(girl(), { s: s0 + 232, x: A * 18, k: 1.5, flip: -1 }); lamp(s0 + 230, A * 17.5, 2.6, 4, '#ffb65a', 0.9); p.card(fox, { s: s0 + 240, x: A * 19, k: 1.05, flip: -1 }); p.card(hare, { s: s0 + 250, x: A * 17, k: 0.9 }); p.card(owl, { s: s0 + 222, x: A * 26, y: 0, k: 1.2 });
      // the animals who follow with lanterns
      const par: [Part[], number][] = [[deer, 1.5], [fox, 1.1], [hare, 1], [owl, 1.1], [deer, 1.15], [hare, 0.8], [fox, 0.9]]; let ps = s0 + 150; for (const [a, k] of par) { p.card(a, { s: ps, x: B * 18, k, flip: B > 0 ? -1 : 1 }); p.card([{ p: rect(0, 0, 0.18, 6), c: INK, rim: 0.08 }, { p: [[-0.6, 6], [0.6, 6], [0.5, 7.4], [-0.5, 7.4]], c: LIT, rim: 0.15 }], { s: ps + 5, x: B * 18.4 }); lamp(ps + 5, B * 18, 6.6, 3.4, '#ffb65a', 0.85); ps += 13.5; }
      await ctx.breathe(); p.mesh([s0, s0 + LONG]);
    }
    await ctx.breathe();
    { // III. The sea, rowed with the moon in tow
      const p = new Pile(), q = rng(ctx.seed + 3), s0 = S(2); pile.push(p);
      const rows: [number, number, string[]][] = [[13, 2.4, ['#1d4f8a', '#25659c']], [27, 4.6, ['#2a78ac', '#2f8ab4']], [64, 9, ['#3b7fb8', '#4c93c2']], [88, 13, ['#5a78b8', '#6d8cc6']], [122, 20, ['#5a5fa6', '#6f70b4']]];
      for (const sd of [-1, 1]) {
        await ctx.breathe(); for (const [j, [x, h, cs]] of rows.entries()) { await ctx.breathe(); for (let i = 0; i < 4; i++) { const s = s0 + 60 + i * 114; p.card(wave(121, h, cs[i % 2], q), { s, x: sd * (x + (i % 2) * 1.6), trig: T0(s, 2) + j * 10, sway: 1.6 + j * 0.5, h: h * 1.4 }); } }
        for (let i = 0; i < 6; i++) lamp(s0 + 40 + i * 76, sd * 24, 3, 11, '#4fd0e0', 0.45), lamp(s0 + 60 + i * 76, sd * 76, 7, 22, '#ff9a6a', 0.4);
        for (let i = 0; i < 7; i++) { const s = s0 + 40 + i * 62, x = sd * q.range(70, 115), y = q.range(44, 74); p.card(star(q.range(1.6, 3), LIT), { s, x, y, mode: 'drop', trig: T0(s, 2), sway: 1 }); p.strings(s, x, y + 2, [0], T0(s, 2)); }
      }
      p.card(whale, { s: s0 + 200, x: B * 48, k: 1.7, trig: s0 + 215, sway: 1.5, flip: B }); p.card(ship, { s: s0 + 320, x: B * 74, k: 1.6, sway: 1.4, trig: s0 + 330 }); p.card(ship, { s: s0 + 90, x: B * 100, k: 1.3, sway: 1.4 }); p.card(ship, { s: s0 + 380, x: A * 100, k: 1.4, sway: 1.4, flip: -1 });
      await ctx.breathe(); p.mesh([s0, s0 + LONG]);
    }
    await ctx.breathe();
    const HOIST = S(3) + 245; // where the moon goes home
    { // IV. The mountains, and everybody on the rope
      const p = new Pile(), q = rng(ctx.seed + 4), s0 = S(3); pile.push(p);
      for (const sd of [-1, 1]) {
        await ctx.breathe(); const rows: [number, number, number, string[], string][] = [[46, 40, 26, ['#3f6a72', '#5a5a8e'], '#8fb8b0'], [84, 62, 58, ['#5a5aa0', '#7a5a9a'], '#c99ac8'], [135, 84, 98, ['#6a6ab4', '#5a78b8'], '#e8b8c8']];
        for (const [j, [x, gap, h, cs, hi]] of rows.entries()) { await ctx.breathe(); for (let s = s0 + 20; s < s0 + LONG; s += gap * q.range(0.75, 1.1)) { if (sd === A && s > HOIST - 165 && s < HOIST + 75 && j < 2) continue; p.card(mountain(gap * q.range(1.3, 1.8), h * q.range(0.75, 1.2) * (sd === A && s > HOIST && j < 2 ? 0.42 : 1), q.pick(cs), hi, '#fff6ea', q), { s, x: sd * (x + q.range(-6, 6)), trig: T0(s, 3) + j * 16 }); } }
        for (let i = 0; i < 16; i++) { const s = s0 + 14 + i * 28 + q() * 10; if (Math.abs(s - HOIST) < 60) continue; p.card(pine(q.range(8, 15), q.pick(['#2f6a62', '#3f7f6a']), '#cfe6da'), { s, x: sd * q.range(19, 32) }); }
        for (let i = 0; i < 11; i++) { const s = s0 + 24 + i * 41, w = q.range(26, 40); p.card([{ p: [[-w / 2, 0], [w / 2, 0], [w * 0.4, 1.8], [w * 0.22, 3.4], [w * 0.02, 2.5], [-w * 0.16, 4.3], [-w * 0.36, 2.4]], c: '#e9e2f6', hi: '#ffd9c8', rim: 0.3 }], { s, x: sd * (13.5 + (i % 2) * 3) }); if (i % 2) { p.card([{ p: rect(0, 0, 0.3, 7), c: '#8a4f38', rim: 0.12 }, { p: [[-0.8, 7], [0.8, 7], [0.65, 8.8], [-0.65, 8.8]], c: LIT, rim: 0.2 }], { s: s + 16, x: sd * 12.5 }); lamp(s + 16, sd * 12.3, 8, 4.5, '#ffb050', 0.8); }
          if (i % 3 === 0) p.card(house(9, 7, q.pick(['#a8503f', '#8a5f3c']), '#f4ecf6', q, 1.1), { s: s + 8, x: sd * 34, k: 1.1, trig: T0(s, 3) }); }
        for (let i = 0; i < 6; i++) lamp(s0 + 40 + i * 76, sd * 64, 8, 24, '#ff9a6a', 0.45);
        for (let i = 0; i < 10; i++) { const s = s0 + 20 + i * 46, x = sd * q.range(60, 125), y = q.range(60, 100); p.card(star(q.range(1.8, 3.6), LIT), { s, x, y, mode: 'drop', trig: Math.max(HOIST - 40, s), sway: 1 }); p.strings(s, x, y + 2, [0], Math.max(HOIST - 40, s)); }
      }
      // the crane: posts either side of the line, one long arm
      const wood = '#c98a4a', dk = '#8a4f38', post = (x: number): Part[] => [{ p: [[x - 3.4, 0], [x - 2, 0], [x - 0.8, 118], [x - 1.8, 118]], c: wood }, { p: [[x + 3.4, 0], [x + 2, 0], [x + 0.8, 118], [x + 1.8, 118]], c: wood }, ...Array.from({ length: 9 }, (_, i) => ({ p: [[x - 2.8 + i * 0.14, 6 + i * 12], [x + 2.6 - i * 0.14, 14 + i * 12], [x + 2.6 - i * 0.14, 15.4 + i * 12], [x - 2.8 + i * 0.14, 7.4 + i * 12]] as P2[], c: dk, rim: 0.25 }))];
      p.card([...post(-15), ...post(15), { p: [[-A * 0 - 34, 117], [104, 117], [104, 120], [15, 128], [-34, 121]].map(([x, y]) => [x * A, y] as P2), c: wood }, { p: circ(A * 86, 116, 4.4, 16), c: '#e23b2e', z: 0.6 }, { p: circ(A * 86, 116, 1.6, 10), c: rimC, rim: 0, z: 0.9 }, { p: circ(-A * 28, 116, 4.4, 16), c: '#e23b2e', z: 0.6 }, { p: circ(-A * 28, 116, 1.6, 10), c: rimC, rim: 0, z: 0.9 }], { s: HOIST, x: 0, face: 'line', trig: HOIST - 20, thick: 0.8 });
      // the rope, and the whole town and half the forest pulling on it
      const cs = ['#4f7f8f', '#b9486a', '#d98a3d', '#6a4a90', '#c8503f', '#5a8f5a'];
      for (let i = 0; i < 13; i++) { const s = HOIST - 14 - i * 5.4; if (i % 5 === 3) p.card(i > 5 ? deer : fox, { s, x: B * 28, k: i > 5 ? 1.1 : 1.25, flip: -B, sway: 0.5 }); else p.card(folk(cs[i % 6], i % 3, -0.24, 1), { s, x: B * 28, k: 1.45, flip: -B, sway: 0.5 }); }
      p.card([{ p: [[8, 114], [8.5, 114], [70, 4.6], [90, 3.9], [90, 3.5], [70, 4.1]].map(([x, y]) => [x * B, y] as P2), c: '#ffe2a0', rim: 0.12 }], { s: HOIST - 6, x: B * 28, trig: HOIST - 10, h: 120 });
      await ctx.breathe(); p.mesh([s0, s0 + LONG + 60]);
    }
    { // V. The last spread: a blank page, a paper train, and everyone who came to see it off
      const p = new Pile(), s0 = S(N), cs = ['#4f7f8f', '#b9486a', '#d98a3d', '#6a4a90', '#c8503f', '#5a8f5a']; pile.push(p);
      const hill = (w: number, h: number, c: string): Part[] => [{ p: [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: 13 }, (_, i) => [w / 2 - (w * i) / 12, h * (0.5 + 0.5 * Math.sin(i * 0.9 + w))] as P2)], c }];
      for (const sd of [-1, 1]) { [[118, 34, '#d98aa0'], [92, 22, '#e8a878'], [66, 12, '#8fb8a8']].forEach(([x, h, c], j) => { for (let i = 0; i < 2; i++) p.card(hill(130, h as number, c as string), { s: s0 + 70 + i * 120 + j * 9, x: sd * (x as number), trig: s0 + 90 + j * 14 }); });
        // the train itself, cut from red card, lamps lit
        for (let i = 0; i < 5; i++) { const s = s0 + 172 - i * 21, w: P2[][] = [0, 1, 2, 3].map((j) => archW(-6.6 + j * 4.4, 3.6, 2.6, 3)); p.card([{ p: rect(0, 3, 17, 4), c: LIT, rim: 0, z: -0.6 }, { p: i ? [[-9.5, 1.2], [9.5, 1.2], [9.5, 7.6], [8, 8.8], [-8, 8.8], [-9.5, 7.6]] : [[-9.5, 1.2], [11, 1.2], [13, 3], [11.5, 6], [8, 8.8], [-8, 8.8], [-9.5, 7.6]].map(([x, y]) => [x * -sd, y] as P2), c: '#1f6a5e', holes: w }, ...[-6, -3.4, 3.4, 6].map((x) => ({ p: circ(x, 1.1, 1.1, 12), c: INK, rim: 0.2, z: 0.4 }))], { s, x: sd * 40, k: 1.25, trig: s0 + 100, sway: 0.4 }); }
        for (let i = 0; i < 9; i++) p.card(folk(cs[(i + (sd > 0 ? 3 : 0)) % 6], i % 3, 0.05), { s: s0 + 60 + i * 13 + (i % 3) * 3, x: sd * (18 + (i % 2) * 3), k: 1.4, flip: i % 2 ? 1 : -1, sway: 0.35 }); p.card(cat, { s: s0 + 112, x: sd * 15.5, k: 0.9 }); }
      await ctx.breathe(); p.mesh([s0, L]);
    }
    glow(sp, lamps);
    await ctx.breathe();

    // ---- the moon ----
    {
      const g = new Group(), s = new Shape();
      const flatP = (p: P2[], z: number, c: string | Color, d = 0) => s.add(d ? new ExtrudeGeometry(toShape(p), { depth: d, bevelEnabled: false }) : new ShapeGeometry(toShape(p)), { p: [0, 0, z] }, typeof c === 'string' ? c : () => c);
      flatP(circ(0, 0, 1.03, 40), -0.03, '#fff8e6', 0.05); flatP(circ(0, 0, 0.985, 40), 0.03, new Color(2.0, 1.62, 0.95)); for (const [x, y, q] of [[-0.55, 0.45, 0.17], [0.5, 0.58, 0.12], [0.66, -0.3, 0.15], [-0.35, -0.68, 0.12], [0.1, 0.8, 0.07], [-0.78, -0.1, 0.08]]) flatP(circ(x, y, q, 14), 0.035, new Color(1.6, 1.12, 0.56));
      const lid = (x: number) => { const o: P2[] = []; for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI; o.push([x + Math.cos(a) * 0.16, 0.12 + Math.sin(a) * 0.1]); } for (let i = 8; i >= 0; i--) { const a = Math.PI + (i / 8) * Math.PI; o.push([x + Math.cos(a) * 0.13, 0.12 + Math.sin(a) * 0.065]); } return o; }; for (const x of [-0.3, 0.3]) flatP(lid(x), 0.04, '#6a3a3c'); flatP(move(lid(0), 0, -0.4, 0.9), 0.04, '#6a3a3c'); flatP(circ(-0.5, -0.12, 0.09, 12), 0.04, new Color(2.2, 1.0, 0.65)); flatP(circ(0.5, -0.12, 0.09, 12), 0.04, new Color(2.2, 1.0, 0.65));
      const mm = sky.matte({ side: DoubleSide }, { rim: 0, fogScale: 0.5, fragment: 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb * (0.62 + 0.1 * kn(vKPos * 6.0));' }), disc = new Mesh(s.build(), mm); g.add(disc);
      const halo = new Mesh(new PlaneGeometry(6, 6), sky.shader({ transparent: true, depthWrite: false, fog: 'none', side: DoubleSide, blending: 2, head: 'varying vec2 vP;', vertex: 'vP = position.xy;', fragment: 'float d = length(vP); col = vec4(1.0, 0.72, 0.38, 0.5 * exp(-max(0.0, d - 0.9) * 2.2) * smoothstep(3.0, 1.6, d));' })); halo.position.z = -0.08; g.add(halo);
      const line = new Mesh(new Shape().box(0.02, 1, 0.02, { p: [0, 0.5, 0] }, '#ffe2a0').build(), cardLess()); sp.add(line); function cardLess() { return sky.matte({}, { glowVertex: 0.5 }); }
      sp.add(g);
      // her, small, in a boat and then on top of the moon
      const boat = flatCard([{ p: [[-5, 3], [-3.4, 0], [3.4, 0], [5.4, 3.4], [0, 2.4]], c: '#fff0d2', rim: 0.25 }, { p: [[0, 2.4], [5.4, 3.4], [3.4, 0], [1, 0]], c: '#e8c79a', rim: 0 }], 1.7), her = flatCard(girl(), 1.7); sp.add(boat); sp.add(her);
      function flatCard(parts: Part[], k: number) { const t = new Shape(); parts.forEach((p, i) => { if (p.rim !== 0) t.add(new ExtrudeGeometry(toShape(grow(p.p, p.rim ?? 0.3)), { depth: 0.2, bevelEnabled: false }), { p: [0, 0, i * 0.08 - 0.2] }, rimC); const c = p.c; t.add(new ShapeGeometry(toShape(p.p)), { p: [0, 0, i * 0.08 + 0.04] }, typeof c === 'string' ? c : () => c); }); const gg = t.build(); gg.scale(k, k, k); return new Mesh(gg, sky.matte({ side: DoubleSide }, { rim: 0, glowVertex: 0.35, fragment: 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb;' })); }
      const v = new Vector3(), up = new Vector3(0, 1, 0), look = (o: { quaternion: { setFromAxisAngle(a: Vector3, b: number): unknown } }, s1: number) => { const f = tr.at(s1); o.quaternion.setFromAxisAngle(up, Math.atan2(-A * -f.fwd.z, -A * f.fwd.x)); };
      sp.onTick((_, t) => {
        const n = t.s; let ms = 0, mx = 0, my = 0, mr = 20, tilt = 0.12 * Math.sin(t.time * 0.7), stringTop = 200, show = true;
        if (n < S(1) - 60) { const fall = smooth(S(0) + 238, S(0) + 330, n); ms = S(0) + 235; mx = 80; my = lerp(35, -26, fall * fall) + (1 - smooth(S(0) - 90, S(0) + 70, n)) * 150; mr = 17; tilt += fall * 1.4; stringTop = fall > 0.02 ? 0 : 200; }
        else if (n < S(2) - 90) { ms = S(1) + 263; mx = 58; my = lerp(-24, 25, smooth(S(1) - 20, S(1) + 110, n)) + Math.sin(t.time) * 0.6; mr = 15; tilt = 0.35 + 0.06 * Math.sin(t.time * 1.3); stringTop = 0; if (n > S(1) + 340) my -= smooth(S(1) + 340, S(2) - 95, n) * 60; }
        else if (n < S(3) - 60) { ms = lerp(S(2) + 85, S(2) + 385, clamp((n - S(2) - 60) / 330)); mx = 50; my = lerp(-26, 9, smooth(S(2) + 10, S(2) + 120, n)) + Math.sin(t.time * 1.1) * 1.4 - 50 * smooth(S(2) + 365, S(3) - 65, n); mr = 15; tilt = 0.1 * Math.sin(t.time * 1.1 + 1); stringTop = 0; }
        else { const k = smooth(HOIST - 160, HOIST - 5, n), free = smooth(HOIST + 5, HOIST + 160, n); ms = HOIST + Math.max(0, n - HOIST - 12) * smooth(HOIST + 12, HOIST + 40, n) + 36 * free; mx = lerp(86, 124, free); my = lerp(-6, 41, k) + 9 * free + 26 * (smooth(S(3) - 20, S(3) + 90, n) - 1); mr = lerp(20, 27, k); stringTop = n < HOIST + 10 ? 116 : 0; }
        show = n > S(0) - 100; g.visible = show; const f = tr.offFlat(ms, A * mx, 0); g.position.set(f.x, f.y + PG + my, f.z); look(g, ms); g.rotateZ(tilt); g.scale.setScalar(mr);
        line.visible = show && stringTop > 0; if (line.visible) { line.position.set(f.x, f.y + PG + my + mr * 0.98, f.z); line.scale.set(14, Math.max(0.1, stringTop - my - mr), 14); }
        const sea2 = n > S(2) - 40 && n < S(3) - 60, top = n >= S(3) - 60; boat.visible = sea2; her.visible = sea2 || top;
        if (sea2) { const bs = ms + 24; v.copy(tr.offFlat(bs, A * 40, 0)); const rise = -14 * (1 - smooth(S(2) + 10, S(2) + 110, n)) - 30 * smooth(S(2) + 365, S(3) - 65, n); boat.position.set(v.x, v.y + PG + 3.4 + rise + Math.sin(t.time * 1.1 + 0.6) * 0.9, v.z); look(boat, bs); boat.rotateZ(0.07 * Math.sin(t.time * 1.3)); her.position.copy(boat.position); her.position.y += 2.4; her.quaternion.copy(boat.quaternion); her.scale.setScalar(1); }
        else if (top) { her.quaternion.copy(g.quaternion); her.position.copy(g.position).add(v.set(0, mr * 0.99, 0.2).applyQuaternion(g.quaternion)); her.scale.setScalar(1.25); }
      });
    }

    // ---- the desk the book lies on ----
    {
      const wood = sky.matte({}, { rim: 0.1, fragment: '{ float n = kn(vec3(vKW.x * 0.004, 1.0, vKW.z * 0.09)) * 0.6 + kn(vec3(vKW.x * 0.02, 1.0, vKW.z * 0.5)) * 0.4; gl_FragColor.rgb *= 0.55 + 0.9 * n; }' }), desk = sp.mesh(new Shape().add(new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), {}, '#4a2a24').build(), wood); desk.frustumCulled = false; sp.onTick((_, t) => desk.position.set(t.eye.x, tr.points[0].y - 9, t.eye.z));
      const big = sky.matte({ side: DoubleSide }, { rim: 0.35, grain: 0.25, grainSize: 14, fragment: 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb;' });
      const at = (s: number, x: number) => { const p = tr.offFlat(s, x, 0); p.y = -9; return p; };
      // the lamp that is the sun here
      const l = new Shape(); l.cyl(62, 70, 14, { p: [0, 7, 0] }, '#1f5a52', 28).beam(new Vector3(0, 10, 0), new Vector3(70, 210, 0), 8, '#d9a94e').beam(new Vector3(70, 210, 0), new Vector3(-60, 330, 0), 8, '#d9a94e').ball(11, { p: [70, 210, 0] }, '#a87a34', 2);
      l.add(sheet(28, 6, (u, w, o) => { const a = u * 6.2832, q = 16 + w ** 1.4 * 74; o.set(Math.cos(a) * q, -w * 74, Math.sin(a) * q); }), { p: [-66, 336, 0], r: [0, 0, -0.35] }, '#2f7a6a').ball(24, { p: [-86, 284, 0] }, () => new Color(4, 2.9, 1.5), 2);
      sp.mesh(l.build(), big, { p: at(S(1) + 200, A * 470), r: [0, A > 0 ? 0 : Math.PI, 0] }, S(1), 1500);
      const cone: Puff[] = [{ p: at(S(1) + 200, A * 390).add(new Vector3(0, 270, 0)), size: 230, a: 0.5, color: '#ffb260' }]; glow(sp, cone);
      // a cup of tea as big as a hill, and books like cliffs
      const cup = new Shape(); cup.lathe([[0.001, 0], [44, 0], [48, 6], [66, 40], [72, 108], [68, 108], [62, 44], [0.001, 90]], {}, (p) => (p.y > 60 && p.y < 72 ? '#e2492f' : '#f2e6da'), 36).torus(30, 7, { p: [B * 84, 60, 0], s: [1, 1.1, 1] }, '#f2e6da', 28).lathe([[0.001, -2], [96, 2], [104, 9], [92, 5], [0.001, 3]], {}, '#dfcfe0', 36);
      const cp = at(S(1) + 120, B * 420); sp.mesh(cup.build(), big, { p: cp, r: [0, 0.6, 0] }, S(1), 1300); const st: Puff[] = []; for (let i = 0; i < 7; i++) st.push({ p: cp.clone().add(new Vector3(Math.sin(i * 1.3) * 16, 120 + i * 34, Math.cos(i * 1.7) * 14)), size: 30 + i * 7, a: 0.3 - i * 0.03, color: '#b9a8d0' }); puffs(sp, st, { shade: '#6a5a90', drift: 14 });
      const bk = new Shape(), q = rng(ctx.seed + 9); let y = 0; for (let i = 0; i < 5; i++) { const h = q.range(26, 46), w = q.range(250, 330), c = q.pick(['#7a2f3a', '#2f4a7a', '#c99a4a', '#3f6a52', '#5a3a72']), ry = q.range(-0.2, 0.2); bk.box(w, 5, 200, { p: [0, y + 2.5, 0], r: [0, ry, 0] }, c).box(w - 14, h - 10, 186, { p: [4, y + h / 2, 0], r: [0, ry, 0] }, '#e8d6b4').box(w, 5, 200, { p: [0, y + h - 2.5, 0], r: [0, ry, 0] }, c).box(6, h, 200, { p: [-w / 2 * Math.cos(ry), y + h / 2, (w / 2) * Math.sin(ry)], r: [0, ry, 0] }, c); y += h; }
      const bg = bk.build(); sp.mesh(bg, big, { p: at(S(2) + 180, B * 460), r: [0, 1.2, 0] }, S(2), 1400); sp.mesh(bg, big, { p: at(S(0) + 100, A * 520), r: [0, -0.5, 0] }, S(0), 1200);
      const pc = new Shape(); pc.cyl(11, 11, 330, { r: [Math.PI / 2, 0, 0] }, '#e0a030', 6).cyl(11, 2, 34, { p: [0, 0, 182], r: [-Math.PI / 2, 0, 0] }, '#f0d0a0', 6).cyl(11.4, 11.4, 24, { p: [0, 0, -172], r: [Math.PI / 2, 0, 0] }, '#e88a90', 10); sp.mesh(pc.build(), big, { p: at(S(3) + 240, B * 300).add(new Vector3(0, 11, 0)), r: [0, 0.3, 0] }, S(3), 900);
      // Someone else is reading over your shoulder.
      const ct = new Shape(), fur = '#3a2a3e'; ct.lathe([[0.001, 0], [92, 2], [104, 40], [84, 110], [52, 165], [0.001, 180]], { s: [1, 1, 0.8] }, fur, 24).ball(58, { p: [0, 208, 26], s: [1.12, 0.92, 0.95] }, (p) => (p.y < 196 && p.z > 60 ? '#8a6a78' : fur), 3); for (const k of [-1, 1]) ct.cone(22, 46, { p: [k * 38, 262, 20], r: [0, 0, -k * 0.3] }, fur, 4).ball(24, { p: [k * 46, 8, 74], s: [1, 0.6, 1.4] }, '#8a6a78', 2);
      ct.tube([new Vector3(80, 10, -30), new Vector3(150, 12, 10), new Vector3(150, 14, 90), new Vector3(70, 14, 120)], (k) => 17 * (1 - k * 0.45), { seg: 20, ring: 8, color: fur });
      const cg = new Group(), body = new Mesh(ct.build(), big); cg.add(body); const eg = new Shape(); for (const k of [-1, 1]) eg.ball(12.5, { p: [k * 24, 214, 74], s: [1, 0.95, 0.5] }, () => new Color(1.7, 1.5, 0.35), 2); const eyes = new Mesh(eg.build(), big), pg2 = new Shape(); for (const k of [-1, 1]) pg2.ball(4.6, { p: [k * 24, 214, 81], s: [0.7, 1.9, 0.5] }, '#0c0814', 1); const pup = new Mesh(pg2.build(), big); cg.add(eyes, pup); cg.position.copy(at(S(2) + 330, A * 400)); sp.add(cg, S(2) + 330, 1200);
      sp.onTick((_, t) => { const d = t.pos.clone().sub(cg.position); cg.rotation.y += (clamp(Math.atan2(d.x, d.z), -9, 9) - cg.rotation.y) * 1; const blink = Math.sin(t.time * 0.9) > 0.985 ? 0.1 : 1; eyes.scale.y = blink; eyes.position.y = 214 * (1 - blink); pup.scale.y = blink; pup.position.y = 214 * (1 - blink); });
    }
    { const sN = 200, pos: number[] = [], idx: number[] = [], nor: number[] = [], cl: number[] = []; for (let i = 0; i <= sN; i++) { const s = 176 + ((L - 290) * i) / sN, f = tr.at(s); for (const [j, x] of [-HINGE - 1.5, -3, 3, HINGE + 1.5].entries()) { const q = tr.offFlat(s, x, 0); pos.push(q.x, f.p.y + PG - (j % 3 ? 0.1 : 0.5), q.z); nor.push(0, 1, 0); const c = new Color(j % 3 ? '#2f6a6a' : '#173a46'); cl.push(c.r, c.g, c.b); if (i && j) { const a = (i - 1) * 4 + j - 1; idx.push(a, a + 1, a + 4, a + 4, a + 1, a + 5); } } }
      const g = new BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', cl]] as [string, number[]][]) g.setAttribute(n, new Float32BufferAttribute(a, 3)); g.setIndex(idx); sp.mesh(g, sky.matte({ side: DoubleSide }, { rim: 0, grain: 0.7, grainSize: 0.5, glowVertex: 0.25 })); }
    { const th = new Shape().box(5.2, 0.14, 0.42, {}, '#e9c98a').build(), l = []; for (let s = 180; s < L - 120; s += 5) { const f = tr.at(s); l.push({ p: f.p.clone().add(new Vector3(0, PG - 0.06, 0)), q: f.quat, at: s }); } sp.scatter(th, sky.matte({}, { rim: 0, glowVertex: 0.2 }), l, { reach: 420, group: 500 }); }
    // the binding rings
    { const g = new Shape().add(new TorusGeometry(HINGE, 0.24, 7, 24, Math.PI), {}, '#e8b95a').build(), m = sky.matte({}, { rim: 0.6, glowVertex: 0.25 }), l = []; for (let s = 200; s < L - 130; s += 96) for (const d of [0, 5]) { const f = tr.at(s + d); l.push({ p: f.p.clone().add(new Vector3(0, PG, 0)), q: f.quat, at: s }); } sp.scatter(g, m, l, { reach: 420, group: 400 }); }
    sp.onTick((_, t) => { uS.value = t.s; for (const x of turns) x.u.value = smooth(x.a, x.b, t.s); });
    motes(sp, { count: low ? 130 : 260, size: 0.05, color: '#ffdca0', color2: '#fff4dc', box: 60, twinkle: 0.4, opacity: (u) => 0.7 * bump(0.06, 0.12, 0.88, 0.95, u), drift: [0.2, 0.12, 0.1] });
    Score.for(sp, { root: 55, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 3, 4, 0, 2, 3, 4], tempo: 108, beats: 3, echo: 0.4, tune: [[4, 1], [7, 1], [9, 1], [8, 2], [7, 1], [5, 2], [4, 1], [2, 3], [3, 1], [5, 1], [7, 1], [6, 2], [4, 1], [7, 3]],
      keys: [{ u: 0, pad: 0.3, bright: 0.3 }, { u: 0.07, bell: 0.8, pluck: 0.7, bright: 0.8 }, { u: 0.27, bell: 0.7, pluck: 0.8, lead: 0.6, bass: 0.4, bright: 0.8 }, { u: 0.47, pad: 0.8, lead: 0.7, bell: 0.5, water: 0.4, bright: 0.6 }, { u: 0.66, pluck: 0.9, bass: 0.7, drum: 0.6, bright: 0.8 }, { u: 0.75, lead: 1, choir: 0.8, pluck: 0.8, bell: 0.8, bass: 0.7, drum: 0.5, bright: 1 }, { u: 0.9, pad: 0.7, bell: 0.7, bright: 0.7 }, { u: 1, pad: 0.4, bright: 0.4 }] });
    return sp;
  },
};
/** Clean pools of lamplight. */
function glow(sp: Space, list: Puff[]) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2), P = new Float32Array(list.length * 4), C = new Float32Array(list.length * 3), c = new Color(); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
  list.forEach((l, i) => { P.set([l.p.x, l.p.y, l.p.z, l.size], i * 4); c.set(l.color ?? '#fff').multiplyScalar(l.a ?? 0.5).toArray(C, i * 3); }); g.setAttribute('aP', new InstancedBufferAttribute(P, 4)); g.setAttribute('aC', new InstancedBufferAttribute(C, 3)); g.instanceCount = list.length;
  const m = sp.sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'fade', head: 'attribute vec4 aP; attribute vec3 aC; varying vec2 vP; varying vec3 vC;', vertex: 'vP = position.xy; vC = aC * (0.92 + 0.08 * sin(kTime * 4.0 + aP.x)); wp = aP.xyz + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y) * aP.w; vC *= smoothstep(aP.w * 0.2, aP.w * 0.9, length(aP.xyz - cameraPosition));', fragment: 'float d = length(vP); col = vec4(vC, pow(max(0.0, 1.0 - d), 2.2));' });
  const o = sp.add(new Mesh(g, m)); o.frustumCulled = false; o.renderOrder = 8; return o;
}
export default def;

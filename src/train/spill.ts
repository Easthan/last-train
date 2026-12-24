/**
 * The train lights the world it passes through: warm window-shapes sliding over platforms, snow and trees, and the
 * great lamp ahead. Added to every built-in material as plain arithmetic, so there are no extra lights to pay for.
 */
import { AdditiveBlending, ConeGeometry, DoubleSide, Mesh, ShaderChunk, ShaderMaterial, Vector3, Vector4, type Group } from 'three';
import { styleUniforms } from '../core/style';
import { CAR } from '../core';
import type { Game } from '../core/types';
export const spill = {
  /** Middles of the car ends nearest the camera, w: 1 where that stretch exists. */
  ltCarA: { value: [new Vector4(), new Vector4(), new Vector4()] }, ltCarB: { value: [new Vector4(), new Vector4(), new Vector4()] },
  /** x: window light, y: lamp ahead */ ltSpill: { value: new Vector4() }, ltHead: { value: new Vector3() }, ltAhead: { value: new Vector3(0, 0, -1) },
};
Object.assign(styleUniforms, spill);
(ShaderChunk as unknown as Record<string, string>).fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n uniform vec4 ltCarA[3], ltCarB[3], ltSpill; uniform vec3 ltHead, ltAhead;');
(ShaderChunk as unknown as Record<string, string>).lights_fragment_end += `
#if defined( USE_FOG ) && defined( RE_IndirectDiffuse )
if (ltSpill.x + ltSpill.y > 0.01) {
  vec3 ltW = cameraPosition + vLtRel, ltNw = normalize(transpose(mat3(viewMatrix)) * geometryNormal), ltSum = vec3(0.0);
  for (int i = 0; i < 3; i++) { if (ltCarA[i].w < 0.5) continue; vec3 ab = ltCarB[i].xyz - ltCarA[i].xyz, ap = ltW - ltCarA[i].xyz; float len = length(ab), t = dot(ap, ab) / len; if (t < -4.0 || t > len + 4.0) continue; vec3 q = ltCarA[i].xyz + ab * clamp(t / len, 0.0, 1.0) - ltW; float d2 = dot(q, q); if (d2 > 320.0) continue; float d = sqrt(d2);
    float z = t - 10.0, pane = 0.5 + 0.5 * cos((abs(z) - 2.72) * 2.26); pane = mix(smoothstep(0.15, 0.6, pane), 0.6, smoothstep(2.0, 9.0, d)); pane *= smoothstep(1.35, 1.9, d);
    ltSum += vec3(1.0, 0.62, 0.30) * (pane * max(0.0, dot(ltNw, q / d) * 0.75 + 0.25) * 2.6 / (1.0 + d2 * 0.16) * smoothstep(320.0, 150.0, d2)); }
  vec3 h = ltW - ltHead; float hd = length(h); vec3 hv = h / max(hd, 0.01); float cone = smoothstep(0.90, 0.985, dot(hv, ltAhead)); ltSum *= ltSpill.x; if (cone > 0.0 && hd < 160.0) ltSum += vec3(1.0, 0.80, 0.52) * (ltSpill.y * cone * (0.25 + 0.75 * max(0.0, -dot(ltNw, hv))) * 7.0 / (1.0 + hd * hd * 0.004) * smoothstep(160.0, 60.0, hd));
  reflectedLight.directDiffuse += diffuseColor.rgb * ltSum;
}
#endif`;
export class Spill {
  private beam: Mesh; private bu = { uK: { value: 0 }, uT: { value: 0 } }; private want = new Vector4();
  constructor(private game: Game, private root: Group, private cars: Group[]) {
    const g = new ConeGeometry(4.6, 26, 28, 6, true); g.rotateX(Math.PI / 2); g.translate(0, 0.27, -23.4);
    this.beam = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, clipping: true, uniforms: this.bu, vertexShader: `#include <clipping_planes_pars_vertex>\nvarying vec3 vP,vN,vV; void main(){ vP=position; vec4 mvPosition=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mvPosition.xyz; gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n }`, fragmentShader: `#include <clipping_planes_pars_fragment>\nuniform float uK,uT; varying vec3 vP,vN,vV; void main(){\n#include <clipping_planes_fragment>\n float e=abs(dot(normalize(vN),normalize(vV))),l=(-vP.z-10.4)/26.; float a=pow(e,2.2)*exp(-l*3.2)*smoothstep(0.,.03,l)*(1.-l); a*=.8+.2*sin(vP.y*3.+vP.z*.7+uT)*sin(vP.x*2.4-uT*.6); gl_FragColor=vec4(vec3(1.,.8,.52)*a*uK,1.); }` })); this.beam.name = 'beam'; this.beam.renderOrder = 7; cars[0].add(this.beam);
    // Only the space the train is in feels its light: other spaces are drawn with it off.
    const draw = game.renderSpace.bind(game); game.renderSpace = (space, camera, o) => { if (this.root.parent === space.scene) spill.ltSpill.value.copy(this.want); else spill.ltSpill.value.set(0, 0, 0, 0); draw(space, camera, o); spill.ltSpill.value.copy(this.want); };
  }
  update(lamp: number, mist: number, t: number) {
    const night = Math.max(0, lamp - 0.12); this.want.set(night, night, 0, 0); const cam = this.game.camera.position; let k = 0, best = 1e9; const v = new Vector3(); this.cars.forEach((c, i) => { const d = v.setFromMatrixPosition(c.matrixWorld).distanceToSquared(cam); if (d < best) { best = d; k = i; } }); if (best > 90 * 90 && !this.game.player.aboard) this.want.x = 0;
    for (let j = 0; j < 3; j++) { const i = k + j - 1, a = spill.ltCarA.value[j], b = spill.ltCarB.value[j]; if (i < 0 || i >= CAR.count) { a.w = 0; continue; } v.set(0, 1.35, -10).applyMatrix4(this.cars[i].matrixWorld); a.set(v.x, v.y, v.z, 1); v.set(0, 1.35, 10).applyMatrix4(this.cars[i].matrixWorld); b.set(v.x, v.y, v.z, 1); }
    spill.ltHead.value.set(0, 0.27, -10.3).applyMatrix4(this.cars[0].matrixWorld); spill.ltAhead.value.set(0, -0.045, -1).transformDirection(this.cars[0].matrixWorld); this.bu.uK.value = night * (0.10 + 0.5 * mist); this.bu.uT.value = t; this.beam.visible = this.bu.uK.value > 0.01;
  }
}

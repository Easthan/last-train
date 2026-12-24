/** The Held Hour. See CONCEPT.md for what it is, DECISIONS.md for why. */
import { MeshLambertMaterial, Vector3 } from 'three';
import { buildPlatform, clamp, defineWorld, lerp, smooth, type TourStop } from '../../src/core';
import { arrival, arrivalNodes, BOWL, departure, departureNodes, GAP_S, ground, groundColor, HELD, sandAt } from './layout';
import { Bars, Hours, skyAt } from './hours';
import { built, buildLine } from './track';
import { buildLandmarks, HELD_ANGLE, ROD } from './landmarks';
import { buildSand } from './sand';
import { buildMusic } from './music';
import { buildFinale } from './finale';
import { buildTown } from './town';
import { buildFolk } from './folk';
import { buildGarden } from './garden';
import { buildMovement } from './movement';
import { buildGlass } from './glass';
import { buildGnomon } from './gnomon';
import { type HH, SOLO, type StayId } from './kit';

export default defineWorld({
  async create(ctx) {
    const H = new Hours(), bars = new Bars(ctx, H);
    // ---------------------------------------------------------------- the three stays, and letting go
    const loose = new Set<StayId>(ctx.save.get<StayId[]>('stays', [])), watchers: ((instant: boolean) => void)[] = []; let free = ctx.save.get('released', false), swingT = 0, swing = HELD_ANGLE, leaving = -1;
    const w: HH = {
      ctx, H, bars, released: () => free, loosened: (id) => loose.has(id),
      loosen(id) { if (loose.has(id)) return; loose.add(id); ctx.save.set('stays', [...loose]); const left = 3 - loose.size; if (left) ctx.hud.note(left === 2 ? 'A stay lets go. The pendulum shivers. Two still hold it.' : 'Another stay lets go. One still holds the pendulum.', 6); else release(); },
      onRelease(fn) { watchers.push(fn); }, swing: () => swing, bob: (o) => o.set(BOWL.x + Math.sin(swing) * ROD, BOWL.pivotY - Math.cos(swing) * ROD, BOWL.z),
    };
    const release = () => { free = true; swingT = 0; ctx.save.set('released', true); H.runTo(21.6, 0.075); H.free = 0.05; ctx.hud.note('The pendulum is free. Nobody here has ever seen what comes next.', 9); watchers.forEach((f) => f(false)); };

    // ---------------------------------------------------------------- ground
    const rockMat = new MeshLambertMaterial({ vertexColors: true });
    const lampH = { value: 0 };
    rockMat.onBeforeCompile = (s) => { s.uniforms.uLampH = lampH;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHw; varying float vHs;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHw = (modelMatrix * vec4(position,1.)).xyz; vHs = 1. - normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vHw; varying float vHs; uniform float uLampH; float hhH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float hhN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hhH(i),hhH(i+vec2(1,0)),f.x),mix(hhH(i+vec2(0,1)),hhH(i+vec2(1,1)),f.x),f.y); }
        float hhL(float x, float w){ float d = abs(fract(x)-.5), a = fwidth(x); return smoothstep(w + a, w, d) * smoothstep(1.2, .25, a); }`).replace('#include <color_fragment>', `#include <color_fragment>
        if (vHw.z < -752. && length(vHw.xy - vec2(-170., 22.6)) < 7.4) discard;
        { vec3 q = vHw; float steep = smoothstep(.12,.42,vHs), n = hhN(q.xz*.09)+.5*hhN(q.xz*.31), g = hhN(q.xz*1.7+q.y*1.3);
          float y = q.y + n*3.2; diffuseColor.rgb *= mix(1., mix(.72,1.12, hhN(vec2(y*1.9, dot(q.xz,vec2(.03,.04))))), steep);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.66,.38), .5*steep*hhL(y/7.75, .035)); diffuseColor.rgb *= 1. - .34*steep*hhL(y/2.6+.3, .07);
          vec2 b = q.xz - vec2(${BOWL.x.toFixed(1)},${BOWL.z.toFixed(1)}); float r = length(b), a = atan(b.y,b.x), k = acos(clamp(r/178.,0.,1.))*12.;
          float in1 = smoothstep(180.,174.,r), ros = max(max(hhL((a*12.+k)/3.14159,.05),hhL((a*12.-k)/3.14159,.05)), .7*max(hhL((a*36.+k*3.)/3.14159,.05),hhL((a*36.-k*3.)/3.14159,.05)));
          ros = max(ros, hhL(r/29.7,.02)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.8,.5), .6*in1*ros); diffuseColor.rgb *= .9 + .2*g; }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 q = vHw; float r = length(q.xz-vec2(${BOWL.x.toFixed(1)},${BOWL.z.toFixed(1)})), al = r < 270. ? atan(q.z-(${BOWL.z.toFixed(1)}), q.x-(${BOWL.x.toFixed(1)}))*216. : q.z; vec2 c = vec2(al/7., q.y/6.4), id = floor(c), f = (fract(c)-.5)*vec2(7.,6.4);
          float pick = step(.66, hhH(id*1.7+3.)*.6 + .55*hhN(id*.23)) * step(6., q.y) * step(q.y, 84.) * smoothstep(.45,.6,vHs)  * max(step(r, 270.), step(-250., -abs(q.z+130.))); f.x += (hhH(id)-.5)*2.6;
          float w = step(abs(f.x), .62) * step(-.9, f.y) * step(f.y + f.x*f.x*1.4, 1.); float frame = step(abs(f.x), .95) * step(-1.2, f.y) * step(f.y + f.x*f.x*.9, 1.45);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.72,.55), pick*(frame-w)*.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.05,.08), pick*w); totalEmissiveRadiance += vec3(.95,.5,.2)*pick*w*uLampH*(.6+.6*hhH(id+9.)); }`);
    }; rockMat.customProgramCacheKey = () => 'hh-rock';
    ctx.stream.terrain({ height: ground, color: groundColor, minX: -800, maxX: 480, minZ: -960, maxZ: 800, tile: 160, cell: ctx.quality === 'high' ? 2.5 : 4, view: 1000, material: rockMat });
    await ctx.breathe(); await buildLine(w); buildPlatform(ctx as never, arrival, 'left', { color: '#d59a75', edge: '#efe4cc', width: 7.4 });
    const sand = buildSand(w), marks = await buildLandmarks(w), music = buildMusic(w), end = buildFinale(w, marks), parts: import('./town').Part[] = [end];
    w.onRelease(() => { music.toll(5); music.ripple(); });
    for (const [name, build] of Object.entries({ town: buildTown, folk: buildFolk, garden: buildGarden, movement: buildMovement, glass: buildGlass, gnomon: buildGnomon })) if (!SOLO || SOLO.includes(name)) { parts.push(await build(w)); await ctx.breathe(); }

    // ---------------------------------------------------------------- hour, sky, line
    const pts: { s: number; p: Vector3 }[] = []; for (let s = 0; s <= arrival.length; s += 6) pts.push({ s, p: arrival.point(s) }); for (let s = 0; s <= departure.length; s += 6) pts.push({ s: s + arrival.length, p: departure.point(s) });
    let wasRiding = false, lineS = arrival.length, docked = false, lastH = -1, cursor = 0; const L = arrival.length;
    /** Where the train is on the line, from where the riders are. The line crosses itself, so search near the last answer first. */
    const locate = (f: Vector3) => { let b = -1, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = pts[i].p.distanceToSquared(f) + Math.min(9e4, Math.abs(pts[i].s - cursor)) * 0.02; if (d < bd) { bd = d; b = i; } } cursor = pts[b].s; return { s: pts[b].s, d: Math.sqrt(bd) }; };
    /** The day the arriving train runs through: night at the gate, dawn at the canyon, noon over it, held at the stop. */
    const dayAt = (s: number) => { const f = clamp(s / (L - 70)); return f < 0.18 ? lerp(1.5, 4.6, f / 0.18) : f < 0.5 ? lerp(4.6, 9.5, (f - 0.18) / 0.32) : lerp(9.5, HELD, smooth(0.5, 1, f) * 0.6 + ((f - 0.5) / 0.5) * 0.4); };
    const outAt = (s: number) => lerp(HELD, 24, smooth(0.02, 0.62, s / departure.length));
    const sky = () => { if (Math.abs(H.h - lastH) > 0.004) { lastH = H.h; ctx.env.set(skyAt(lastH)); lampH.value = Math.max(smooth(17.8, 19.4, lastH), 1 - smooth(5, 6.4, lastH)); } };
    H.set(1.5); sky(); ctx.player.killY = -140;
    const update = (dt: number, time: number) => {
      const away = ctx.focus.distanceTo(ctx.player.position) > 25 || ctx.player.aboard, riding = away && !(docked && ctx.game.travel.state === 'docked' && ctx.focus.distanceTo(ctx.player.position) < 25);
      if (riding) {
        const at = locate(ctx.focus); if (at.d < 60) lineS = at.s + 12;
        if (lineS < L) { H.set(dayAt(lineS)); built.arrival.value = lineS + 260; } else { const s = lineS - L; H.set(outAt(s)); }
      } else { built.arrival.value = 1e5; if (wasRiding && leaving < 0) H.set(HELD); }
      wasRiding = riding;
      if (leaving >= 0 || (riding && lineS > L)) { const s = lineS - L; swing = HELD_ANGLE * Math.cos(((s - 45 - GAP_S) / 560) * Math.PI * 2); marks.doors(smooth(GAP_S - 60, GAP_S + 90, s)); }
      else if (free) { swingT += dt; const k = smooth(0, 6, swingT); swing = HELD_ANGLE * Math.cos((swingT / 38) * Math.PI * 2 * k); } else swing = HELD_ANGLE;
      bars.update(); H.update(dt); music.frame(); sky(); sand.update(time); marks.update(); for (const p of parts) p.update?.(dt, time); bars.settle(); if (!riding && leaving < 0) marks.doors(0);
    };
    (ctx as unknown as { hh: HH }).hh = w; // for shoot.mjs and critics
    const g = (x: number, z: number, up = 0.1): [number, number, number] => [x, ground(x, z) + up, z];
    const tour: TourStop[] = [
      { name: 'promenade', at: [-20, 1.3, 30], look: [-170, 60, -588] }, { name: 'garden', at: g(-50, -60), look: [-170, 80, -588] },
      { name: 'ledge', at: g(-2, -300), look: [-6, 12, -360], path: [g(-30, -140), g(-26, -230)] }, { name: 'bowl', at: [-60, Math.max(ground(-60, -330), sandAt(-60, -330, HELD) ?? -99) + 0.2, -330], look: [-170, 80, -588], via: 'jump' },
      { name: 'noon', at: g(-60, -120), look: [-170, 80, -588], via: 'jump', before: () => H.set(12) }, { name: 'night', at: g(-60, -120), look: [-170, 80, -588], via: 'jump', before: () => H.set(23) },
    ];
    if (SOLO) tour.length = 1; for (const p of parts) if (p.tour) tour.push(...p.tour);
    return {
      track: { arrival: arrivalNodes, departure: departureNodes, platform: 'left' }, tour, update, music,
      onArrive() { docked = true; leaving = -1; lineS = L; if (!free) H.set(HELD); else { H.set(HELD); H.free = 0.05; } built.arrival.value = 1e5; },
      onDepart() { docked = false; leaving = 0; H.free = 0; if (H.held) bars.toggle(H.held); },
    };
  },
});

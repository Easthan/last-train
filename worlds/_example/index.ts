/** A working reference for the world interface. Far too small to pass as a real world. */
import { ConeGeometry, CylinderGeometry, Mesh, Vector3 } from 'three';
import { at, buildPlatform, buildTrack, defineWorld, fbm2, glow, matte, merge, midi, paint, painted, Rail, rng, scatter, SCALES, smooth, type TourStop } from '../../src/core';

export default defineWorld({
  async create(ctx) {
    const seed = 11;
    // 1. Track first: everything else is shaped round it. The stop is at 0,0,0, heading -Z.
    const track = {
      platform: 'left' as const,
      arrival: [{ p: [-260, 26, 620], speed: 32 }, { p: [-220, 22, 520] }, { p: [-90, 6, 330], speed: 24 }, { p: [0, 0, 190] }, { p: [0, 0, 135], speed: 16 }, { p: [0, 0, 60] }, { p: [0, 0, 0], speed: 8 }] as { p: [number, number, number]; speed?: number }[],
      departure: [{ p: [0, 0, 0], speed: 8 }, { p: [0, 0, -60] }, { p: [30, 4, -220], speed: 26 }, { p: [160, 24, -420], speed: 36 }, { p: [200, 28, -520] }] as { p: [number, number, number]; speed?: number }[],
    };
    const inn = new Rail(track.arrival), out = new Rail(track.departure);

    // 2. Ground: a pure function. Flatten it near the track.
    const line: Vector3[] = []; for (const r of [inn, out]) for (let s = 0; s <= r.length; s += 8) line.push(r.point(s));
    const height = (x: number, z: number) => {
      let d = 1e9, y = 0; for (const p of line) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; } } d = Math.sqrt(d);
      const hills = 34 * Math.max(0, fbm2(x / 260, z / 260, 5, seed) + 0.25) + 2 * fbm2(x / 30, z / 30, 3, seed + 9);
      return y - 0.75 + (hills - y) * smooth(9, 90, d);
    };
    ctx.stream.terrain({ height, minX: -700, maxX: 700, minZ: -700, maxZ: 800, color: (x, z, h, slope, c) => { c.set(slope > 0.24 ? '#8d8168' : '#8a9c58').offsetHSL(0, 0, 0.09 * fbm2(x / 40, z / 40, 3, 5)); } });
    await ctx.breathe();

    // 3. Track and platform.
    ctx.add(buildTrack(inn), buildTrack(out)); buildPlatform(ctx as never, inn, 'left');

    // 4. Sky, light, weather: a base, and a zone that takes over near the tower.
    ctx.env.set({ zenith: '#4a78b0', horizon: '#f3d9b0', ground: '#8b7f6a', sunAzimuth: 300, sunElevation: 16, sunColor: '#ffd9a0', sunIntensity: 3.4, fog: 0.0012, clouds: 0.45 });
    ctx.env.zone([-150, 40, -90], 120, 80, { zenith: '#2a3166', horizon: '#c98aa8', sunElevation: 4, stars: 0.6, fog: 0.003 });

    // 5. A landmark you can see and climb round.
    const towerY = height(-150, -90), tower = new Mesh(merge([paint(at(new CylinderGeometry(9, 13, 60, 10), 0, 28, 0), '#c9b28c'), paint(at(new ConeGeometry(13, 20, 10), 0, 68, 0), '#a5503c')]), painted({ flatShading: true })); tower.position.set(-150, towerY, -90); tower.castShadow = true; ctx.solid(tower, { tag: 'stone' });
    const lamp = new Mesh(new CylinderGeometry(1.5, 1.5, 3, 8), glow('#ffca70', 3)); lamp.position.set(-150, towerY + 60, -76); ctx.add(lamp);

    // 6. Small things in chunks, freed when far away. Fewer on phones (ctx.density).
    const tree = ctx.stream.share(merge([paint(at(new CylinderGeometry(0.18, 0.3, 2.4, 6), 0, 1.2, 0), '#6b4a32'), paint(at(new ConeGeometry(1.9, 5, 7), 0, 4.4, 0), '#55703f'), paint(at(new ConeGeometry(1.4, 3.6, 7), 0, 6.4, 0), '#6b8a4a')])), bark = ctx.stream.share(painted({ flatShading: true }));
    for (let cx = -3; cx <= 3; cx++) for (let cz = -3; cz <= 3; cz++) ctx.stream.region([cx * 120, 0, cz * 120], 260, (c) => {
      const r = rng(`${cx},${cz}`), places = []; for (let i = 0; i < 40 * ctx.density; i++) { const x = cx * 120 + r.range(-60, 60), z = cz * 120 + r.range(-60, 60); if (line.some((p) => Math.hypot(p.x - x, p.z - z) < 14) || Math.hypot(x + 150, z + 90) < 24) continue; places.push({ p: [x, height(x, z) - 0.1, z] as [number, number, number], ry: r() * 6, s: r.range(0.7, 1.5) }); }
      c.solid(scatter(tree, bark, places), { tag: 'wood' });
    }, { ignoreHeight: true });

    // 7. Something to use, something that changes, a secret.
    let lit = ctx.save.get('lit', false); const set = () => { lamp.scale.setScalar(lit ? 1.6 : 0.6); }; set();
    ctx.interact({ at: [-150, towerY + 1.4, -74], radius: 4, label: () => (lit ? 'Put out the lamp' : 'Light the lamp'), use() { lit = !lit; ctx.save.set('lit', lit); set(); if (lit) ctx.secret('lamp', 'The lamp is lit'); } });

    // 8. Music that knows where you are, and a tune for leaving.
    let closeness = 0; const S = SCALES.lydian;
    const music = {
      start() { ctx.audio.clock(72, 2, (step, t) => { if (step % 16 === 0) ctx.audio.pad([50, 57, 62, 66].map(midi), { at: t, dur: 9, gain: 0.12 }); if (ctx.rng() < 0.35 + closeness * 0.4) ctx.audio.pluck(midi(62 + S[ctx.rng.int(0, 6)] + (closeness > 0.5 ? 12 : 0)), { at: t, gain: 0.16, reverb: 0.5 }); }); ctx.audio.bed({ cutoff: 380, gain: 0.05 }); },
      update(_dt: number, p: Vector3) { closeness = 1 - smooth(20, 160, p.distanceTo(lamp.position)); },
      departure() { [62, 66, 69, 74, 73, 69].forEach((n, i) => ctx.audio.pluck(midi(n), { at: ctx.audio.now + i * 0.32, gain: 0.3, reverb: 0.7, dur: 3 })); },
    };
    const g = (x: number, z: number, up = 0.1): [number, number, number] => [x, height(x, z) + up, z];
    const tour: TourStop[] = [
      { name: 'platform', at: [-5, 1.3, 40], look: [-150, towerY + 40, -90] }, { name: 'meadow', at: g(-60, 20), path: [[-5, 1.3, -4], g(-6, -14)], look: [-150, towerY + 40, -90] },
      { name: 'tower foot', at: g(-150, -70), look: [-150, towerY + 60, -90] }, { name: 'far hill', at: g(-260, -160), look: [0, 0, 0] }, { name: 'valley', at: g(120, -120), look: [0, 6, 0], via: 'jump' },
    ];
    return { track, tour, music, update(_dt, t) { lamp.rotation.y = t; } };
  },
});

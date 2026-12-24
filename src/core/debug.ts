/** window.__LT: how the check script and critics drive the game. Works in any build; time only moves when stepped if ?check is set. */
import { Vector3 } from 'three';
import type { Game } from './game';
import { placeTrain, worldLine, carZ, dockMatrix, TRAIN_LENGTH } from './trainspace';
import type { V3, TourStop } from './types';
import type { WorldSpace } from './space';
export function installDebug(g: Game) {
  const DT = 1 / 30, v3 = (a: Vector3): V3 => [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)], tick = () => new Promise((r) => setTimeout(r, 0));
  const world = () => g.travel.space as WorldSpace;
  const api = {
    game: g, ready: false, errors: [] as string[],
    /** Run the game forward without drawing. */
    async step(seconds: number, script?: Game['input']['script']) { if (script !== undefined) g.input.script = script; const n = Math.max(1, Math.round(seconds / DT)); for (let i = 0; i < n; i++) { g.update(DT); if (i % 10 === 9) await tick(); } },
    render() { g.camera.updateMatrixWorld(); g.render(); return api.stats(); },
    /** Load what is near, settle, then draw. */
    async shot(seconds = 0.4) { const w = world(); if (w.stream) await w.stream.settle(g.focus); await api.step(seconds, null); return api.render(); },
    stats() { const m = g.renderer.info.memory; return { ...g.stats, geometries: m.geometries, textures: m.textures, programs: g.renderer.info.programs?.length ?? 0, colliders: world()?.physics.colliders.size ?? 0 }; },
    state() { const p = g.player; return { travel: g.travel.state, space: g.travel.space.id, destination: g.travel.destination, pos: v3(p.position), world: v3(g.focus), yaw: p.yaw, pitch: p.pitch, grounded: p.grounded, mode: p.mode, inTrain: g.inTrain, prompt: g.nearest ? (typeof g.nearest.label === 'function' ? g.nearest.label() : g.nearest.label) : null, secrets: g.save.data.secrets[g.travel.space.id] ?? [], items: g.save.data.items, canSkip: g.travel.canSkip }; },
    look(at: V3) { const t = new Vector3(...at); g.player.lookAt(t); g.placeCamera(0); },
    teleport(p: V3, look?: V3) { g.player.teleport(p, look); g.placeCamera(0); },
    use() { g.nearest?.use(); return !!g.nearest; },
    /** Walk there with real movement: steers, jumps when stuck, gives up after a while. */
    async walkTo(at: V3, near = 2.2, limit = 0) {
      const p = g.player, goal = new Vector3(...at), d0 = goal.distanceTo(p.position), max = limit || 12 + d0 / 3; let t = 0, best = 1e9, stuck = 0, side = 1; const flat = () => Math.hypot(goal.x - p.position.x, goal.z - p.position.z);
      while (t < max) { const d = flat(), dy = Math.abs(goal.y - p.position.y); if (d < near && dy < 4) { g.input.script = null; return { ok: true, seconds: t, pos: v3(p.position) }; } if (d < best - 0.25) { best = d; stuck = 0; } else stuck += DT;
        const f = new Vector3(goal.x - p.position.x, 0, goal.z - p.position.z), off = stuck > 1.2 ? side * 0.9 : 0; if (stuck > 3.2) { stuck = 0.4; side = -side; } p.yaw = Math.atan2(-f.x, -f.z) + off; p.pitch = 0; g.input.script = { y: 1, sprint: d > 6, jump: stuck > 0.6 && Math.floor(t * 2) % 2 === 0 }; g.update(DT); t += DT; if (Math.round(t / DT) % 12 === 0) { await tick(); if (Math.round(t / DT) % 36 === 0) await world().stream.settle(g.focus); } }
      g.input.script = null; return { ok: false, seconds: t, pos: v3(p.position), left: +flat().toFixed(1), dy: +(goal.y - p.position.y).toFixed(1) };
    },
    async load(id: string) { const w = await g.loadWorld(id); return { id: w.id }; },
    async dock(id: string) { const w = await g.loadWorld(id); g.travel.dockAt(w); g.boardTrain(new Vector3(0, 0.02, carZ(1))); g.attachDock(w, dockMatrix(worldLine(w.arrival, w.departure), w.arrival.length)); g.player.yaw += w.instance.track.platform === 'left' ? Math.PI / 2 : -Math.PI / 2; await api.step(2.5, null); },
    tour(): Omit<TourStop, 'before'>[] { return world().instance.tour.map(({ before: _b, ...t }) => t); },
    before(i: number) { world().instance.tour[i].before?.(); },
    track() { const w = world(), L = w.arrival.length, side = w.instance.track.platform === 'left' ? -1 : 1, m = dockMatrix(worldLine(w.arrival, w.departure), L), pt = (x: number, y: number, z: number) => v3(new Vector3(x, y, z).applyMatrix4(m)); return { arrival: L, departure: w.departure.length, trainLength: TRAIN_LENGTH, doorOut: pt(side * 3.4, 0.1, carZ(1)), doorIn: pt(0, 0.1, carZ(1)), board: pt(side * 3.4, 0.1, carZ(1)), problems: checkTrack(w) }; },
    /** Put the train on the world's line at distance s, with the camera at a window. side: -1 left, 1 right, 0 ahead. */
    async ride(s: number, side = 0) { const w = world(), line = worldLine(w.arrival, w.departure); placeTrain(g.train.cars, line, s); g.train.root.updateMatrixWorld(true); const c = g.camera, m = line.pose(s + (side ? -carZ(1) : 6)); c.position.set(side ? side * 1.9 : 0, side ? 2.9 : 5.5, 0).applyMatrix4(m); const q = new Vector3(side * 100, side ? 6 : -4, side ? -60 : -100).applyMatrix4(m); c.up.setFromMatrixColumn(m, 1); c.lookAt(q); c.up.set(0, 1, 0); c.updateMatrixWorld(); g.focus.copy(c.position); w.env.update(0.01, g.focus); await w.stream.settle(g.focus); for (let i = 0; i < 6; i++) w.update(DT, g.focus); g.render(); return api.stats(); },
    endRide() { const w = world(), line = worldLine(w.arrival, w.departure); placeTrain(g.train.cars, line, line.stop); g.train.root.updateMatrixWorld(true); g.placeCamera(0); },
    /** Free the current world, leaving only the train, to measure what is left behind. */
    unload() { const w = world(); w.scene.remove(g.train.root); w.physics.unmount(g.train.physics); g.unloadWorld(w); return g.renderer.info.memory; },
  };
  (window as unknown as { __LT: typeof api }).__LT = api; addEventListener('error', (e) => api.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => api.errors.push(String(e.reason?.stack ?? e.reason))); return api;
}
function checkTrack(w: WorldSpace): string[] {
  const out: string[] = [], a = w.arrival, d = w.departure, L = a.length, p = new Vector3(), q = new Vector3(); if (L < 400) out.push(`arrival is ${L.toFixed(0)} m, needs at least 400`); if (d.length < 400) out.push(`departure is ${d.length.toFixed(0)} m, needs at least 400`);
  if (a.point(L).distanceTo(d.point(0)) > 0.05) out.push('departure must start exactly where arrival ends'); a.tangent(L, p); if (p.dot(d.tangent(0, q)) < 0.9995) out.push('departure must leave in the same direction the train stopped in'); if (Math.abs(p.y) > 0.01 || a.up(L).y < 0.999) out.push('the stop must be level');
  for (let s = 0; s <= 130; s += 10) { const r = a.point(L).addScaledVector(p, -s).distanceTo(a.point(L - s)); if (r > 0.12) { out.push(`track must be straight for 130 m before the stop (off by ${r.toFixed(2)} m at ${s} m)`); break; } }
  for (const [n, path, x, y] of [['arrival', a, 0, 40], ['departure', d, d.length - 40, d.length]] as const) if (path.tangent(x, p).dot(path.tangent(y, q)) < 0.995) out.push(`the 40 m at the ${n} gate must be straight`); return out;
}

/** window.__LT: how the check script and critics drive the game. Works in any build; time only moves when stepped if ?check is set. */
import { Matrix4, Vector3, type Object3D } from 'three';
import type { Game } from './game';
import { placeTrain, worldLine, carZ, dockMatrix, TRAIN_LENGTH } from './trainspace';
import type { V3, TourStop } from './types';
import type { WorldSpace } from './space';
export function installDebug(g: Game) {
  const DT = 1 / 30, v3 = (a: Vector3): V3 => [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)], tick = () => new Promise((r) => setTimeout(r, 0));
  const world = () => g.travel.space as WorldSpace;
  // Count what a world leaves running (only while checking).
  const running = new Set<unknown>(); if (g.checking) { const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window); window.setInterval = ((f: () => void, t?: number, ...a: unknown[]) => { const id = si(f, t, ...a); running.add(id); return id; }) as typeof window.setInterval; window.clearInterval = ((id?: number) => { running.delete(id); ci(id); }) as typeof window.clearInterval; }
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
      while (t < max) { const d = flat(), dy = Math.abs(goal.y - p.position.y); if (d < near && dy < 1.6) { g.input.script = null; return { ok: true, seconds: t, pos: v3(p.position) }; } if (d < best - 0.25) { best = d; stuck = 0; } else stuck += DT;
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
    /** Is anything solid where the train will pass? */
    async sweep() {
      const w = world(), out: string[] = [], line = worldLine(w.arrival, w.departure), m = new Matrix4(), o = new Vector3(), d = new Vector3(), seen = new Set<unknown>(); w.physics.unmount(g.train.physics);
      for (let s = 2; s < line.length - 4; s += 4) { line.pose(s, m); o.setFromMatrixPosition(m); if ((s - 2) % 60 === 0) await w.stream.settle(o.clone()); d.set(0, 0, -1).transformDirection(m); const where = s <= line.stop ? `${s} m along the arrival` : `${Math.round(s - line.stop)} m along the departure`; if (out.length > 5) break;
        for (const [x, y] of [[0, 0.7], [-1.45, 1.6], [1.45, 1.6], [-1.3, 3.9], [1.3, 3.9], [0, 2.6]]) { const h = w.physics.raycast(o.set(x, y, 0).applyMatrix4(m), d, 4.2); if (h && h.collider && !seen.has(h.collider) && !h.collider.object && h.collider.tag !== 'train' && !(s > line.stop - 1 && s < line.stop + 1)) { seen.add(h.collider); out.push(`something solid (${h.collider.tag ?? 'untagged'}) stands in the train's way ${where}, near ${v3(o)}`); break; } }
        o.setFromMatrixPosition(m); const up = d.setFromMatrixColumn(m, 1).y; if (up > 0.7 && w.physics.levels(o.x, o.z).some((y) => y > o.y + 0.35 && y < o.y + 3.6)) { out.push(`the ground covers the track ${where}, near ${v3(o)}`); s += 60; } }
      w.physics.mount(g.train.physics, dockMatrix(line, line.stop)); await w.stream.settle(g.focus); return out;
    },
    /** Go in and out of every chunk's reach a few times; anything that keeps growing is a leak. */
    async churn() {
      const w = world(), here = w.focus.clone(), far = here.clone().add(new Vector3(1e5, 9000, 1e5)), n: number[][] = [], S = w.stream as unknown as { pump(f: Vector3, n: number): void }, reg = w.stream.places, spots = [...w.instance.tour.slice(0, 2).map((t) => new Vector3(...t.at)), ...reg.filter((_, i) => i % Math.ceil(reg.length / 7) === 0)], c = g.renderer.info.memory;
      for (let k = 0; k < 4; k++) { for (const p of spots) { await w.stream.settle(p); w.env.update(0, p); g.camera.position.copy(p).y += 60; g.camera.lookAt(p.x + 1, p.y, p.z); g.camera.updateMatrixWorld(); g.renderSpace(w, g.camera, { clear: true, shadows: false }); S.pump(far, 0); } n.push([c.geometries, c.textures, w.physics.colliders.size, count(w.scene)]); }
      await w.stream.settle(here); g.placeCamera(0); const [a, b] = [n[1], n[3]]; return ['geometries', 'textures', 'colliders', 'objects'].map((x, i) => [x, b[i] - a[i]] as const).filter(([, d]) => d >= 2).map(([x, d]) => `${d} more ${x}`);
    },
    /** Use every prompt and action once, as a player eventually will. */
    async useAll() { const w = world(), bad: string[] = []; let n = 0; for (const i of [...w.interactables]) { if (i.enabled && !i.enabled()) continue; const l = typeof i.label === 'function' ? i.label() : i.label; try { i.use(); n++; await api.step(0.2, null); } catch (e) { bad.push(`"${l}": ${String((e as Error).message)}`); } if (world() !== w) break; } return { n, bad }; },
    /** Everything a world is called back for, at least once; and what its update costs. */
    async callbacks() {
      const w = world(), bad: string[] = [], I = w.instance, m = I.music, go = (n: string, f?: () => void) => { try { f?.(); } catch (e) { bad.push(`${n}: ${String((e as Error).message)}`); } };
      if (!m) bad.push('no music'); else { if (!w.musicOn) go('music.start', () => { m.start(); w.musicOn = true; }); go('music.update', () => m.update?.(0.1, g.focus)); go('music.departure', () => m.departure()); } await tick(); go('onDepart', () => I.onDepart?.()); await api.step(0.5, null); go('onArrive', () => I.onArrive?.()); await api.step(0.2, null);
      const mem = () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0; (window as unknown as { gc?: () => void }).gc?.(); const h0 = mem(), t0 = performance.now(), N = 240; for (let i = 0; i < N; i++) I.update(1 / 60, w.time + i / 60); return { bad, ms: (performance.now() - t0) / N, kb: Math.max(0, mem() - h0) / 1024 / N, slice: g.buildSlice };
    },
    running() { return running.size; },
    /** Free the current world, leaving only the train, to measure what is left behind. */
    unload() { const w = world(); w.scene.remove(g.train.root); w.physics.unmount(g.train.physics); g.unloadWorld(w); return g.renderer.info.memory; },
  };
  (window as unknown as { __LT: typeof api }).__LT = api; addEventListener('error', (e) => api.errors.push(String(e.message))); addEventListener('unhandledrejection', (e) => api.errors.push(String(e.reason?.stack ?? e.reason))); return api;
}
const count = (o: Object3D) => { let n = 0; o.traverse(() => n++); return n; };
function checkTrack(w: WorldSpace): string[] {
  const out: string[] = [], a = w.arrival, d = w.departure, L = a.length, p = new Vector3(), q = new Vector3(); if (L < 400) out.push(`arrival is ${L.toFixed(0)} m, needs at least 400`); if (d.length < 400) out.push(`departure is ${d.length.toFixed(0)} m, needs at least 400`);
  if (a.point(L).distanceTo(d.point(0)) > 0.05) out.push('departure must start exactly where arrival ends'); a.tangent(L, p); if (p.dot(d.tangent(0, q)) < 0.9995) out.push('departure must leave in the same direction the train stopped in'); if (Math.abs(p.y) > 0.01 || a.up(L).y < 0.999) out.push('the stop must be level');
  for (let s = 0; s <= 130; s += 10) { const r = a.point(L).addScaledVector(p, -s).distanceTo(a.point(L - s)); if (r > 0.5) { out.push(`track must be straight for 130 m before the stop (off by ${r.toFixed(2)} m at ${s} m). A curve bows between far-apart nodes: end arrival with ...straightIn(stop, heading) from core`); break; } }
  for (const [n, path, x, y] of [['arrival', a, 0, 40], ['departure', d, d.length - 40, d.length]] as const) if (path.tangent(x, p).dot(path.tangent(y, q)) < 0.995) out.push(`the 40 m at the ${n} gate must be straight`); return out;
}

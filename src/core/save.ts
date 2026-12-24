/** Progress on this device. Small, versioned, and never lost to a half-written value. */
export interface SaveData {
  v: 1; world: string | null; visited: Record<string, number>; journeys: Record<string, number>; secrets: Record<string, string[]>;
  items: string[]; flags: Record<string, unknown>; worlds: Record<string, Record<string, unknown>>; km: number; seconds: number;
  settings: { quality: 'auto' | 'low' | 'high'; volume: number; music: number; sensitivity: number; invertY: boolean };
}
const KEY = 'last-train-save';
const fresh = (): SaveData => ({ v: 1, world: null, visited: {}, journeys: {}, secrets: {}, items: [], flags: {}, worlds: {}, km: 0, seconds: 0, settings: { quality: 'auto', volume: 0.85, music: 0.7, sensitivity: 1, invertY: false } });
export class Save {
  /** Is the stored copy sound, so it may replace the backup? */
  private good = false;
  data: SaveData; private timer = 0; memoryOnly = false; private subs = new Set<() => void>();
  constructor(memoryOnly = false) {
    this.memoryOnly = memoryOnly; const f = fresh(); this.data = f;
    if (!memoryOnly) for (const k of [KEY, KEY + '-old']) try { const s = localStorage.getItem(k); if (!s) continue; const d = JSON.parse(s) as SaveData; if (d.v === 1) { this.data = { ...f, ...d, settings: { ...f.settings, ...d.settings } }; this.good = k === KEY; break; } } catch { /* damaged: try the one before it */ }
    addEventListener('pagehide', () => this.flush()); document.addEventListener('visibilitychange', () => document.hidden && this.flush());
  }
  onChange(fn: () => void) { this.subs.add(fn); return () => this.subs.delete(fn); }
  touch() { this.subs.forEach((f) => f()); if (!this.timer) this.timer = window.setTimeout(() => this.flush(), 1200); }
  flush() { clearTimeout(this.timer); this.timer = 0; if (this.memoryOnly) return; try { const old = this.good && localStorage.getItem(KEY); if (old) localStorage.setItem(KEY + '-old', old); this.good = true; localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ } }
  reset() { const s = this.data.settings; this.data = { ...fresh(), settings: s }; this.touch(); }
  /** Game-wide flags, shared between worlds and the train. */
  get<T>(k: string, d: T): T { return (this.data.flags[k] as T) ?? d; }
  set(k: string, v: unknown) { this.data.flags[k] = v; this.touch(); }
  /** One world's own drawer. */
  drawer(id: string) { const all = this.data.worlds; return { get: <T>(k: string, d: T): T => (all[id]?.[k] as T) ?? d, set: (k: string, v: unknown) => { (this.data.worlds[id] ??= {})[k] = v; this.touch(); } }; }
  hasItem(id: string) { return this.data.items.includes(id); }
  giveItem(id: string) { if (!this.hasItem(id)) { this.data.items.push(id); this.touch(); } }
  takeItem(id: string) { const i = this.data.items.indexOf(id); if (i < 0) return false; this.data.items.splice(i, 1); this.touch(); return true; }
}

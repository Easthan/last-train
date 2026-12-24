/** Finds every world by its folder. Nobody edits a list. */
import type { WorldMeta, WorldModule } from './types';
const metas = import.meta.glob<{ default: WorldMeta }>('../../worlds/*/meta.ts', { eager: true });
const mods = import.meta.glob<{ default: WorldModule }>('../../worlds/*/index.ts');
const sounds = import.meta.glob<string>('../../worlds/*/audio/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?url', import: 'default' });
const idOf = (p: string) => p.split('/worlds/')[1].split('/')[0];
const all = new Map<string, WorldMeta>();
for (const [p, m] of Object.entries(metas)) if (m.default && mods[p.replace('meta.ts', 'index.ts')]) all.set(idOf(p), { ...m.default, id: idOf(p) });
/** Worlds on the map. Folders starting with _ are for development and only show if there is nothing else. */
export function worldList(): WorldMeta[] { const v = [...all.values()].sort((a, b) => a.id.localeCompare(b.id)); const real = v.filter((m) => !m.id.startsWith('_')); return demo(real.length > 1 ? real : v); }
export const worldMeta = (id: string) => all.get(id);
export async function worldModule(id: string): Promise<WorldModule> { const k = Object.keys(mods).find((p) => idOf(p) === id); if (!k) throw new Error(`No world called "${id}"`); const m = await mods[k](); if (!m.default?.create) throw new Error(`worlds/${id}/index.ts must export default defineWorld({ create })`); return m.default; }
/** worlds/<id>/audio/music.mp3 or departure.mp3 replaces the generated sound. */
export function userSound(id: string, name: string): string | undefined { const k = Object.keys(sounds).find((p) => idOf(p) === id && p.split('/').pop()!.replace(/\.\w+$/, '') === name); return k && sounds[k]; }
/** ?stations=40 pads the map with made-up names, to see how it holds up. */
function demo(v: WorldMeta[]): WorldMeta[] { const n = Number(new URLSearchParams(location.search).get('stations') ?? 0), h = (i: number, k: number) => `hsl(${(i * 47 + k * 90) % 360} ${38 + k * 14}% ${22 + k * 24}%)`; return n > v.length ? [...v, ...Array.from({ length: n - v.length }, (_, i) => ({ ...v[0], id: 'demo' + i, name: ['The Long Example', 'Placeholder', 'A Station With Quite a Long Name'][i % 3] + ' ' + i, colors: [h(i, 0), h(i, 1), h(i, 2)] as [string, string, string] }))] : v; }

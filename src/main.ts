import './core/style';
import { Vector3 } from 'three';
import { Game } from './core/game';
import { carZ } from './core/trainspace';
import { installDebug } from './core/debug';
import { createTrain } from './train';
import { createTravel } from './travel';
import { hash } from './core/rng';

async function boot() {
  const g = new Game(document.getElementById('app')!); g.train = createTrain(g); g.travel = createTravel(g); const dbg = installDebug(g);
  const lift = () => document.getElementById('boot')?.remove(); if (g.checking) { lift(); dbg.ready = true; return; }
  const worlds = g.worlds, last = g.save.data.world, again = !!last; const seed = Math.floor(Math.random() * 1e6);
  const want = [g.params.get('world'), last, worlds.filter((w) => !w.hidden)[hash('first' + seed) % Math.max(1, worlds.filter((w) => !w.hidden).length)]?.id, ...worlds.map((w) => w.id)];
  // A broken world must never stop the game from starting: try the next.
  for (const id of want) { if (!id) continue; try { const w = await g.loadWorld(id); if (g.params.has('dock')) { await dbg.dock(id); g.input.script = null; } else { g.travel.arriveAt(w); g.boardTrain(new Vector3(-0.1, 0.02, carZ(1) + 1.2)); g.player.yaw = w.instance.track.platform === 'left' ? 1 : -1; if (innerWidth < innerHeight) { const k = Math.sign(g.player.yaw); g.player.teleport([k * 0.75, 0.02, carZ(1)]); g.player.yaw = (k * Math.PI) / 2; } } break; } catch (e) { console.error(`World ${id} did not open`, e); } }
  if (!g.travel.space) throw new Error('No world could be opened'); dbg.ready = true; g.start(); if (g.params.has('dock')) lift(); else await g.hud.showTitle(again);
}
boot().catch((e) => { console.error(e); document.getElementById('boot')?.remove(); const d = document.createElement('p'); d.style.cssText = 'position:fixed;inset:auto 24px 24px;font:18px/1.4 Georgia,serif;color:#f6ead2'; d.textContent = 'The train could not leave the depot. This game needs WebGL 2; try an up-to-date browser, or reload.'; document.body.appendChild(d); });

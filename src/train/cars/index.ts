/** The five rooms: what each is finished in, what stands in it, and where its lamps are. */
import type { Vector4 } from 'three';
import type { Geo } from '../geo';
import type { Trim } from '../shell';
import { lantern } from './lantern';
import { saloon } from './saloon';
import { dining } from './dining';
import { sleeper } from './sleeper';
import { garden } from './garden';
export interface RoomPlan { trim: Trim; /** carpet or tile: ground, figure, line; then wallpaper figure */ pal: string[]; wall: string; ceil: string; lamps: Vector4[]; furnish(g: Geo, glass: Geo): void }
export const ROOMS: RoomPlan[] = [lantern, saloon, dining, sleeper, garden];

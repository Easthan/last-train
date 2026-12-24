import { Group } from 'three';
import type { House, Part } from './kit';
export async function build(H: House): Promise<Part> { void H; return { group: new Group() }; }

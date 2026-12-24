/** Where everything is. One unit is one metre to the player; the house is built for somebody about forty times larger. */
import type { RailNode, V3 } from '../../src/core';

/** Every ordinary floor in the house. The rail at the stop is y = 0. */
export const F = -0.8;
export interface Room { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export const PARLOUR: Room = { x0: -300, x1: 330, z0: -320, z1: 320, y0: F, y1: 230 };
export const KITCHEN: Room = { x0: 342, x1: 720, z0: -60, z1: 380, y0: F, y1: 170 };
export const HALL: Room = { x0: -520, x1: -312, z0: -320, z1: 460, y0: F, y1: 250 };
/** Below the floorboards of the hall and the west of the parlour. */
export const UNDER: Room = { x0: -500, x1: -100, z0: -100, z1: 320, y0: -44, y1: -6 };
/** Openings in walls: [from, to] along the wall and [bottom, top]. */
export const ARCH = { z0: -265, z1: -165, y0: F, y1: 175 };           // wall x -312..-300, hall to parlour
export const KDOOR = { z0: 170, z1: 260, y0: F, y1: 150 };            // wall x 330..342, parlour to kitchen
export const LETTERBOX = { x0: -428, x1: -384, y0: 54, y1: 82 };      // wall z 460..472, hall to garden
export const MOUSEDOOR = { x0: -346, x1: -334, y0: F, y1: 9 };        // same wall, at the floor
export const HEARTH = { x0: -50, x1: 50, y0: F, y1: 66 };             // wall z -332..-320
export const PWINDOW = { x0: -200, x1: -60, y0: 48, y1: 200 };        // parlour south wall z 320..332
export const KWINDOW = { x0: 440, x1: 640, y0: 74, y1: 152 };         // kitchen south wall z 380..392
/** Holes in floors: x0, x1, z0, z1. */
export const KNOTHOLE = { x: -372, z: 52, r: 9 };                     // hall floor, the beam goes down here
export const STAIRHOLE = { x0: -290, x1: -250, z0: 226, z1: 238 };    // parlour floor by the west wall: a way down on foot

/** Beam mirrors (centre of the glass). */
export const M = {
  window: [-130, 157, 318] as V3,
  hand: [-48, 14, 70] as V3,        // parlour rug, beside the platform
  frame: [-90, 92, -300] as V3,     // silver frame on the mantelpiece
  kettle: [548, 72, 295] as V3,     // copper kettle in the kitchen
  locket: [-432, 120, -166] as V3,  // open gold locket hanging in the hall
  coin: [-352, -36, 128] as V3,     // polished coin under the floor
};
/** Where beams can end up, besides mirrors. */
export const T = {
  dolls: [172, 40, -138] as V3,       // the doll's house balcony, parlour east floor
  bookcase: [305, 152, -40] as V3,    // top of the bookcase
  shoulder: [-138, 92, -62] as V3,    // the keeper's shoulder
  dresser: [560, 122, -36] as V3,     // top shelf of the kitchen dresser
  sill: [470, 80, 368] as V3,         // kitchen window sill, over the sink
  hatshelf: [-486, 176, 236] as V3,   // hat shelf, top of the hall
  nest: [-168, -22, 224] as V3,       // the ledge under the floor where the ticket lies
};
/** The things that are missed, and where each red tag hangs (standing height; the tag is reached on foot from here). */
export const TAGS = {
  mitten: [318, F, 214] as V3,        // fills the kitchen door
  umbrella: [-290, F, -214] as V3,    // open umbrella fills the hall arch
  cup: [560, 122, -36] as V3,         // its saucer's tag is kept on the dresser top
  letter: [-486, 176, 236] as V3,     // on the hat shelf
  ticket: [-168, -22, 224] as V3,     // under the floor
};
export const DOLLHOUSE = { x: 190, z: -165, w: 46, d: 30, h: 40 };    // footprint centre; front faces +Z (towards the player), balcony at T.dolls
export const CHAIR = { x: -150, z: -70 };                             // the keeper's armchair; she faces east-north-east towards the hearth
export const HANDPALM: V3 = [-98, 47, -38];                           // her open palm on the arm of the chair

const n = (x: number, y: number, z: number, speed?: number, o: Partial<RailNode> = {}): RailNode => ({ p: [x, y, z], ...(speed ? { speed } : {}), ...o });
export const ARRIVAL: RailNode[] = [
  n(-406, 72, 1060, 34), n(-406, 72, 1010), n(-406, 68, 860, 34), n(-406, 64, 660, 32), n(-406, 62, 480, 30), n(-406, 62, 380, 28), n(-406, 63, 200, 28), n(-406, 66, 20),
  n(-402, 69, -90), n(-372, 71, -172), n(-306, 73, -220, 24), n(-225, 75, -268), n(-130, 76, -293, 22), n(0, 76, -297, 22), n(130, 76, -293, 24), n(215, 75, -262), n(262, 71, -190, 28), n(274, 60, -100),
  n(275, 42, 20, 32), n(271, 24, 130), n(250, 13, 205, 26), n(205, 8, 262), n(135, 4.6, 288), n(66, 2, 265, 20), n(20, 0.4, 212), n(3, 0, 165), n(0, 0, 132, 15), n(0, 0, 60, 11), n(0, 0, 0, 6),
];
export const DEPARTURE: RailNode[] = [
  n(0, 0, 0, 6), n(0, 0, -50, 12), n(0, 0.6, -150, 20), n(0, 3, -250, 22), n(0, 6, -300, 22), n(0, 14, -340, 22, { up: [0, 1, 0.25] }), n(0, 36, -366, 24, { up: [0, 0.4, 1] }), n(0, 70, -374, 28, { up: [0, 0, 1] }),
  n(0, 180, -374, 34, { up: [0, 0, 1] }), n(0, 330, -374, 38, { up: [0, 0, 1] }), n(0, 385, -384, 38, { up: [0, 0.35, 1], rail: 'none' }), n(0, 425, -425, 38, { up: [0, 1, 0.5] }), n(0, 440, -500, 40, { up: [0, 1, 0] }), n(0, 440, -640, 42, { up: [0, 1, 0] }), n(0, 440, -760, 44, { up: [0, 1, 0] }), n(0, 440, -820, 44, { up: [0, 1, 0] }),
];
/** The house's colours. Red is only ever for what is missed. */
export const C = {
  gold: '#e8b765', honey: '#c98f45', walnut: '#5a3a26', dark: '#33211a', teal: '#2f5d5f', pale: '#9db8ae', cream: '#f1e4c8', paper: '#e6d3ac', red: '#c8402f',
  copper: '#c9743f', brass: '#c79a4b', soot: '#2a2422', snow: '#e9f0f7', ink: '#26313a', moss: '#76804e', rose: '#c79084', plum: '#5c3f57',
};

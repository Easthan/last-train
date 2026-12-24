/** Where everything is. Every region reads its own numbers from here, so the parts meet. Metres, Y up, train stops at 0,0,0 heading -Z. */
import type { RailNode, V3 } from '../../../src/core';

export const TREE: V3 = [-230, 22, -40]; // trunk centre at the flagship's deck
export const HUB: V3 = [-20, 460, -10]; // middle of the Mirror
export const QUAY = { y: 1.2, x0: -36, x1: -1.75, z0: -16, z1: 118 };
/** The flagship: long axis east-west (x). Broken: a 40 m gap at x -345..-305 lets the arriving train through. */
export const SHIP = { x0: -305, x1: -80, z: -40, half: 34, deck: 22, keel: -30, sternX0: -405, sternX1: -345 };
/** The Barrow: hull from stern to bow, floor inside at y 4. */
export const BARROW = { stern: [-80, 4, -95] as V3, bow: [-130, 8, -300] as V3, r: 17 };
export const FURNACE = { at: [-325, -14, -300] as V3, r: 62 };
/** The Drum: hollow cylinder, axis along x. Walk on the inside. Doors are at the lowest point of each end. */
export const DRUM = { x0: -330, x1: -150, cy: 5, cz: 235, r: 45 };
export const ORCHARD = { at: [-500, -60, 130] as V3, r: 52 };

/** Walkable vines. Ends sit exactly on a deck edge of the region named. */
export const ENDS = {
  quayNorth: [-36, 1.2, -6] as V3, quaySouth: [-36, 1.2, 104] as V3,
  barrowStern: [-78, 4, -88] as V3, barrowBow: [-132, 8, -305] as V3, barrowMid: [-122, 10, -165] as V3,
  shipEast: [-140, 22, -74] as V3, shipNorth: [-285, 22, -74] as V3, shipStern: [-385, 22, -8] as V3,
  furnaceEast: [-268, -14, -306] as V3, furnaceSouth: [-318, -14, -240] as V3,
  orchardNorth: [-470, -60, 90] as V3, orchardEast: [-452, -60, 150] as V3,
  drumEast: [-146, -40, 235] as V3, drumWest: [-334, -40, 235] as V3,
};

type N = RailNode;
export const ARRIVAL: N[] = [
  { p: [-760, -196, 372], speed: 34, rail: 'none' }, { p: [-700, -192, 354] }, { p: [-640, -187, 336] }, { p: [-520, -162, 292], speed: 32 },
  { p: [-410, -108, 208], rail: 'rails' }, { p: [-348, -42, 92] }, { p: [-325, 14, -40], speed: 27 }, { p: [-288, 60, -146], roll: 0.2 },
  { p: [-200, 96, -178], roll: 0.32 }, { p: [-122, 111, -92], roll: 0.3 }, { p: [-122, 107, 34], roll: 0.05 }, { p: [-142, 88, 170], speed: 30 },
  { p: [-122, 60, 296], roll: -0.3 }, { p: [-62, 34, 366], roll: -0.4 }, { p: [-10, 14, 310], roll: -0.25 }, { p: [0, 3.5, 215], speed: 22 }, { p: [0, 0, 145], speed: 15 },
  { p: [0, 0, 135] }, { p: [0, 0, 70] }, { p: [0, 0, 0], speed: 7 },
];
export const DEPARTURE: N[] = [
  { p: [0, 0, 0], speed: 7 }, { p: [0, 0, -55], speed: 13 }, { p: [10, 8, -175], speed: 24 }, { p: [-24, 40, -302], roll: -0.25 }, { p: [-134, 95, -392], roll: -0.35, speed: 34 },
  { p: [-272, 160, -352], roll: -0.35 }, { p: [-372, 225, -204], roll: -0.35 }, { p: [-362, 290, -24], roll: -0.35 }, { p: [-262, 352, 92], roll: -0.35 },
  { p: [-130, 410, 70], roll: -0.2, speed: 42 }, { p: [-20, 460, -10], rail: 'none' }, { p: [74, 502, -78] }, { p: [150, 536, -133] }, { p: [190, 554, -162], speed: 46 },
];

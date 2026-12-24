/** The line in and the line out. */
import type { RailNode, WorldTrack } from '../../src/core';
const N = (x: number, y: number, z: number, o: Partial<RailNode> = {}): RailNode => ({ p: [x, y, z], ...o });
export const track: WorldTrack = {
  platform: 'left',
  // Skims the open sea on one track, swings to face the storm, runs the barrel of the Held Wave, and comes out beside the farm.
  arrival: [N(620, 16, 1020, { speed: 38 }), N(560, 11, 965), N(500, 6, 910), N(330, 1.2, 760, { speed: 34 }), N(130, 0, 610, { speed: 30 }), N(22, 0, 480, { speed: 26 }), N(0, 0, 400, { speed: 21 }), N(0, 0, 300, { speed: 19 }), N(0, 0, 200, { speed: 17 }), N(0, 0, 140), N(0, 0, 70, { speed: 12 }), N(0, 0, 0, { speed: 7 })],
  // Struck: the rails turn to light and climb the bolt, kinking through the cloud and out into the evening above it.
  departure: [N(0, 0, 0, { speed: 7 }), N(0, 0, -60, { speed: 14 }), N(0, 1, -110, { speed: 20, rail: 'light' }), N(34, 20, -185, { speed: 30 }), N(26, 62, -262, { speed: 36 }), N(96, 104, -318, { speed: 38 }), N(98, 160, -388, { speed: 40 }), N(190, 222, -420, { speed: 42 }), N(214, 292, -505, { speed: 42 }), N(330, 334, -600, { speed: 44 }), N(430, 346, -690), N(480, 350, -735)],
};

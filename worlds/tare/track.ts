/** In over the morning clouds, over the edge, down into night, up under the beam. Out by falling. */
import { Rail, type WorldTrack } from '../../src/core';
import { L } from './shared';
const y = L.railY, z = L.trackZ, x = L.stopX;
export const track: WorldTrack = {
  platform: 'right',
  arrival: [
    { p: [980, 392, -330], speed: 40, rail: 'light' }, { p: [900, 392, -285] }, { p: [820, 384, -240], speed: 34 }, { p: [735, 338, -192], speed: 40 },
    { p: [672, 232, -128], speed: 56, rail: 'rails' }, { p: [628, 96, -36], speed: 62 }, { p: [578, -34, 72], speed: 60 }, { p: [500, -92, 160], speed: 52, roll: -0.12 },
    { p: [390, -86, 188], speed: 42, roll: -0.3 }, { p: [290, -50, 150], speed: 34, roll: -0.25 }, { p: [215, -14, 84], speed: 26 }, { p: [165, y - 0.8, z + 3], speed: 23 }, { p: [128, y, z], speed: 21 }, { p: [90, y, z], speed: 18 }, { p: [60, y, z] }, { p: [0, y, z], speed: 10 }, { p: [x, y, z], speed: 7 },
  ],
  departure: [
    { p: [x, y, z], speed: 7 }, { p: [x - 60, y, z], speed: 14 }, { p: [-190, y + 1, z + 6], speed: 22 }, { p: [-290, y + 3, 84], speed: 26 }, { p: [-385, y - 1, 104], speed: 26, rail: 'none' },
    { p: [-452, -44, 112], speed: 44 }, { p: [-498, -140, 112], speed: 58 }, { p: [-548, -262, 104], speed: 62 }, { p: [-625, -352, 84], speed: 56 }, { p: [-730, -388, 60], speed: 50 }, { p: [-830, -394, 38] }, { p: [-920, -394, 18] },
  ],
};
export const inn = new Rail(track.arrival), out = new Rail(track.departure);

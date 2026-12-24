/** Everything a world, the train or travel needs: import { ... } from '@core' or '../../src/core'. */
export * from './types'; export * from './rng'; export * from './kit'; export * from './trainspace';
export { Env, DEFAULT_ENV, type EnvPreset, type EnvZone } from './env'; export { SKY_GLSL, styleUniforms } from './style';
export { AudioEngine, AudioScope, midi, SCALES, type NoteOpts } from './audio'; export { Physics, type Collider, type GroundHit } from './physics';
export { Player, DEFAULT_TUNING, type PlayerTuning } from './player'; export { Streamer, type Chunk, type TerrainOpts } from './stream'; export { freeObject, type Interactable } from './space';
export { RailPath as Rail, frame } from '../travel/path';

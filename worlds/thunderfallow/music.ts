import type { WorldMusic } from '../../src/core';
import type { TfKit } from './shared'; import type { Circuit } from './circuit'; import type { Weather } from './weather';
export function buildMusic(_k: TfKit, _c: Circuit, _w: Weather): WorldMusic { return { start() {}, departure() {} }; }

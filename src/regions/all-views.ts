import type { RegionScene } from './contract.ts';
import { scene as stadt } from './stadt/build.ts';

/** Gebaute Regionen, Schlüssel ist der Ordner */
export const scenes: Readonly<Record<string, RegionScene>> = { stadt };

import type { RegionLife } from '../contract.ts';
import { life as hafen, repair } from './hafen/life.ts';
import { life as kante } from './kante/life.ts';
import { life as leuchtturm } from './leuchtturm/life.ts';

/** Bewohner des Harzmeers. Solange keine Boote fahren, bleiben Hafen und Leuchtturm unter sich und winken einander zu. */
export const life: RegionLife = { key: 'harzmeer', repair, districts: { 'harzmeer/hafen': hafen, 'harzmeer/kante': kante, 'harzmeer/leuchtturm': leuchtturm } };

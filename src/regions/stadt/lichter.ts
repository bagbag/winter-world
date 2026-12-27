import type { Lights } from '../../view/lightmap.ts';
import type { Site } from '../contract.ts';

/** Für Klub, Markt und Werkstatt, deren Ansichten ihr Stromviertel selbst nennen */
export const lights = (site: Site): Lights => ({ add: (x, z, r, color, q, power = 1, on) => site.lamp({ x, z, r, color, q, power, on }) });

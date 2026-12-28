import { wollrand } from '../../../world/table/naehte.ts';
import type { Block } from '../../contract.ts';

/** Hier geht der Bach über die Kante. */
export const BACH = { z: 172.8, halb: 2.9 } as const;
const kante = (z: number): number => { let x = -130; while (wollrand(x, z) < 0) x -= 0.05; return x; };
/** Sitzplatz am Rand der Decke, Blick aufs Meer */
export const SITZ = { x: kante(184) - 0.6, z: 184 } as const;
/** Die Angel ist eine Stricknadel. Ihre Spitze steht über dem Wasser. */
export const SPITZE = { x: SITZ.x + 18, hoch: 6.4 } as const;
/** Wäscheleine für den Fang */
export const LEINE = { x: SITZ.x - 2.6, z0: 187.2, z1: 193.4, hoch: 2.5 } as const;
export const TAFEL = { x: SITZ.x - 3, z: 180.2, ry: 0.7 } as const;
export const LATERNE = { x: SITZ.x - 1.4, z: 186.2, ry: 0.2 } as const;
export const blocks: readonly Block[] = [
  { x: SITZ.x - 0.1, z: SITZ.z, ry: 0, w: 1.3, d: 1.3, top: 0.6, solid: true },
  { x: TAFEL.x, z: TAFEL.z, ry: TAFEL.ry, w: 3.6, d: 0.5, top: 2.2, solid: true },
  { x: LATERNE.x, z: LATERNE.z, ry: LATERNE.ry, w: 0.5, d: 0.5, top: 3, solid: true },
  ...[LEINE.z0, LEINE.z1].map((z): Block => ({ x: LEINE.x, z, ry: 0, w: 0.4, d: 0.4, top: LEINE.hoch, solid: true })),
];

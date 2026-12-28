import { glutrand } from '../../../world/table/naehte.ts';
import type { Block } from '../../contract.ts';

/** Schritt nach Westen, bis es `d` Einheiten vor der Asche ist */
const vor = (z: number, d: number): number => { let x = 214; while (glutrand(x, z) > -d) x -= 0.1; return x; };
/** Der Schneemann steht gerade noch im Schnee und wärmt sich die Hände. Schauseite ist Osten, die Asche. */
export const MANN = { x: vor(-93, 1.4), z: -93 } as const;
export const KIND = { x: MANN.x - 1.9, z: MANN.z + 0.9 } as const;
export const HELFER = { x: MANN.x - 1.2, z: MANN.z - 2 } as const;
export const TAFEL = { x: MANN.x - 3.4, z: MANN.z + 4.2, ry: 0.35 } as const;
export const LATERNE = { x: MANN.x - 4.2, z: MANN.z - 3, ry: 0.4 } as const;
export const blocks: readonly Block[] = [
  { x: MANN.x, z: MANN.z, ry: 0, w: 1.6, d: 1.6, top: 3, solid: true },
  { x: TAFEL.x, z: TAFEL.z, ry: TAFEL.ry, w: 3.6, d: 0.5, top: 2.2, solid: true },
  { x: LATERNE.x, z: LATERNE.z, ry: LATERNE.ry, w: 0.5, d: 0.5, top: 3, solid: true },
];

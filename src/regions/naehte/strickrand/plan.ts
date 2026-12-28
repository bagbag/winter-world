import type { Block } from '../../contract.ts';
import { KNÄUEL, LATERNE, TAFELN } from './lage.ts';

/** Grundflächen des Strickrands für Kontaktschatten, Kamera und Abstandsprüfung. Schlitten und Nadeln wandern, ihr Feld hält nur der Wald frei. */
export const blocks: readonly Block[] = [
  { x: KNÄUEL.x, z: KNÄUEL.z, ry: 0, w: KNÄUEL.r * 1.8, d: KNÄUEL.r * 1.8, top: KNÄUEL.r * 1.9, solid: true },
  { x: LATERNE.x, z: LATERNE.z, ry: LATERNE.ry, w: 0.5, d: 0.5, top: 3, solid: true },
  ...TAFELN.map((t): Block => ({ x: t.x, z: t.z, ry: t.ry, w: 3.6, d: 0.5, top: 2.2, solid: true })),
];

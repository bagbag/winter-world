import type { Model, V3 } from '../../model.ts';
import { bibliothek, type BibliothekState } from './bibliothek.ts';
import { insWelt, type FlugPlan } from './flieger.ts';
import { ABWURF, fliegerrampe, type RampenState } from './rampe.ts';
import { schule, type SchulState } from './schule.ts';

/** Areal bibliothek (Bücherkuppen): Modelle und Lagevorschlag. Höhe y kommt aus dem Gelände der Terrassen. */
export { FALTUNGEN, TEMPO, flieger, planeFlug, wunschbild, type Faltung, type Flug, type FlugPlan, type Wunsch } from './flieger.ts';
export { ABWURF, bibliothek, fliegerrampe, schule };
export type { BibliothekState, RampenState, SchulState };

export type Lage<S> = { readonly model: Model<S>; readonly x: number; readonly z: number; readonly ry: number };
/** Tischkoordinaten. Die Rampe zeigt zur Stadt, Bibliothek und Schule teilen sich eine Terrasse und schauen nach Süden. */
export const lagen = {
  bibliothek: { model: bibliothek, x: -281, z: -141, ry: 0.12 } satisfies Lage<BibliothekState>,
  schule: { model: schule, x: -298.5, z: -136, ry: 0.3 } satisfies Lage<SchulState>,
  fliegerrampe: { model: fliegerrampe, x: -245, z: -185, ry: -0.62 } satisfies Lage<RampenState>,
} as const;

/** Startpunkt und Richtung für `planeFlug`, `boden` ist die Höhe des Stapels. */
export const abwurf = (boden: number): Pick<FlugPlan, 'von' | 'kurs'> => {
  const { x, z, ry } = lagen.fliegerrampe, ort: V3 = ABWURF.ort;
  return insWelt(ort, ABWURF.kurs, x, boden, z, ry);
};

import type { Model, V3 } from '../../model.ts';
import type { Stand } from '../ort.ts';
import { bibliothek, saal, saalNah, type BibliothekState } from './bibliothek.ts';
import { insWelt, type FlugPlan } from './flieger.ts';
import { raumplan } from './lesesaal.ts';
import { STAND } from './masse.ts';
import { ABWURF, fliegerrampe, type RampenState } from './rampe.ts';
import { schule, type SchulState } from './schule.ts';

/** Areal bibliothek (Bücherkuppen): Modelle mit ihrem Platz am Tisch */
export { FALTUNGEN, TEMPO, flieger, planeFlug, wunschbild, type Faltung, type Flug, type FlugPlan, type Wunsch } from './flieger.ts';
export { ABWURF, bibliothek, fliegerrampe, raumplan, saal, saalNah, schule };
export type { BibliothekState, RampenState, SchulState };

export const lagen = {
  bibliothek: { model: bibliothek, at: STAND.bibliothek },
  /** Innenraum der Bibliothek, getrennt, weil er nur von vorn zu sehen ist */
  saal: { model: saal, at: STAND.bibliothek },
  schule: { model: schule, at: STAND.schule },
  fliegerrampe: { model: fliegerrampe, at: STAND.fliegerrampe },
} as const satisfies Record<string, { model: Model<never>; at: Stand }>;

/** Startpunkt und Richtung für `planeFlug`, in Tischkoordinaten */
export const abwurf = (): Pick<FlugPlan, 'von' | 'kurs'> => {
  const { x, y, z, ry } = STAND.fliegerrampe, ort: V3 = ABWURF.ort;
  return insWelt(ort, ABWURF.kurs, x, y, z, ry);
};

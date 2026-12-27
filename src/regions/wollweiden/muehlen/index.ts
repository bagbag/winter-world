import type { Model, V3 } from '../../model.ts';
import { knaeuelHoch, knaeuelMittel, knaeuelRot } from './knaeuel.ts';
import { sackkarren, windtafel } from './hof.ts';
import { mehlsteg } from './mehlsteg.ts';
import { nadelbruecke } from './nadelbruecke.ts';
import { ratsch } from './ratsch.ts';
import { ritsch } from './ritsch.ts';
import { rutsch } from './rutsch.ts';
import type { MuehlenState } from './zustand.ts';

export { KARREN } from './hof.ts';
export { FADEN, faden } from './knaeuel.ts';
export { BERTH, DECK, LAND, loadPath } from './mehlsteg.ts';
export { walkY } from './nadelbruecke.ts';
export { KURBEL } from './ratsch.ts';
export { slidePath } from './rutsch.ts';
export { RUHE, advance, pace, type MuehlenState } from './zustand.ts';
export { sackkarren };

/** Lagevorschlag in Tischkoordinaten: x, z, Drehung. `y` fehlt, wo das Modell auf dem Gelände steht. */
export type Site = { readonly model: Model<MuehlenState>; readonly x: number; readonly z: number; readonly ry: number; /** feste Höhe statt Gelände */ readonly y?: number };
const sites: Record<'muehlen' | 'region', readonly Site[]> = {
  muehlen: [
    { model: ritsch, x: -190, z: 122, ry: 0.22 },
    { model: ratsch, x: -175, z: 126, ry: 0.04 },
    { model: rutsch, x: -158, z: 124, ry: -0.16 },
    { model: windtafel, x: -182.6, z: 131, ry: 0.15 },
    // Wasserspiegel −6; +z des Modells zeigt nach Osten aufs Meer
    { model: mehlsteg, x: -133, z: 140, ry: Math.PI / 2, y: -6 },
  ],
  region: [
    { model: knaeuelHoch, x: -325, z: 184, ry: 0.2 },
    { model: knaeuelMittel, x: -305, z: 192, ry: -0.3 },
    { model: knaeuelRot, x: -289.5, z: 186, ry: 0.35 },
    { model: nadelbruecke, x: -200, z: 170, ry: 0.1 },
  ],
};
export default sites;

/** Hier staubt es, solange die Mühle läuft: Ort im Modell, für `Sky.puff` */
export const STAUB: Readonly<Record<string, readonly V3[]>> = { Ritsch: [[1.05, 1.1, 1.0]], Ratsch: [[1.0, 2.2, 2.9], [0.9, 3.2, 0.9]], Rutsch: [[1.2, 1.2, 0.5], [2.4, 1.0, 6.6]], Mehlsteg: [[-4.0, 1.4, 6.6]] };

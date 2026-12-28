import type { Model, V3 } from '../../model.ts';
import { knaeuelHoch, knaeuelMittel, knaeuelRot } from './knaeuel.ts';
import { sackkarren, windtafel } from './hof.ts';
import { BRÜCKE, STEG } from './masse.ts';
import { mehlsteg } from './mehlsteg.ts';
import { nadelbruecke } from './nadelbruecke.ts';
import type { Raum } from '../raum.ts';
import { ratsch, ratschRaum } from './ratsch.ts';
import { ritsch, ritschRaum } from './ritsch.ts';
import { rutsch, rutschRaum } from './rutsch.ts';
import type { MuehlenState } from './zustand.ts';

export { KARREN } from './hof.ts';
export { FADEN, faden } from './knaeuel.ts';
export { BERTH, loadPath } from './mehlsteg.ts';
export { KURBEL } from './ratsch.ts';
export { slidePath } from './rutsch.ts';
export { RUHE, advance, tempo, type MuehlenState } from './zustand.ts';
export { sackkarren };

/** Lage in Tischkoordinaten: x, z, Drehung. `y` fehlt, wo das Modell auf dem Gelände steht. */
export type Site = { readonly model: Model<MuehlenState>; /** Was man durch die offene Front sieht */ readonly raum?: Raum; readonly x: number; readonly z: number; readonly ry: number; /** Haus, das seine Fenster schaltet */ readonly lit?: string; /** feste Höhe statt Gelände */ readonly y?: number };
export const muehlen: readonly Site[] = [
  { model: ritsch, raum: ritschRaum, x: -190, z: 122, ry: 0.22 },
  { model: ratsch, raum: ratschRaum, x: -175, z: 126, ry: 0.04 },
  { model: rutsch, raum: rutschRaum, x: -158, z: 124, ry: -0.16, lit: 'rutsch' },
  { model: windtafel, x: -182.6, z: 131, ry: 0.15 },
  { model: mehlsteg, x: STEG.x, z: STEG.z, ry: STEG.ry, y: STEG.y },
];
/** Wahrzeichen der Landschaft, die zur Region zählen */
export const landschaft: readonly Site[] = [
  { model: knaeuelHoch, x: -325, z: 184, ry: 0.2 },
  { model: knaeuelMittel, x: -305, z: 192, ry: -0.3 },
  { model: knaeuelRot, x: -289.5, z: 186, ry: 0.35 },
  { model: nadelbruecke, x: BRÜCKE.x, z: BRÜCKE.z, ry: BRÜCKE.ry, y: BRÜCKE.y },
];

/** Hier staubt es, solange die Mühle läuft: Ort im Modell, für `Sky.puff` */
export const STAUB: Readonly<Record<string, readonly V3[]>> = { Ritsch: [[1.05, 1.1, 1.0]], Ratsch: [[1.0, 2.2, 2.9], [0.9, 3.2, 0.9]], Rutsch: [[1.2, 1.2, 0.5], [2.4, 1.0, 6.6]], Mehlsteg: [[-4.0, 1.4, 6.6]] };

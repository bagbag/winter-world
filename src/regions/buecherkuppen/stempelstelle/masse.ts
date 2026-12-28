import type { XZ } from '../../../core/path.ts';
import { BODEN, punkt } from '../ort.ts';

/** Datumstempel westlich der Straße „nordwest“, die Front schräg zu ihr. Die Haltestelle Eselsohr liegt östlich davor. */
export const LAGE = { x: -207.5, y: BODEN, z: -92, ry: 0.35 } as const;
export const P = (u: number, v: number): XZ => punkt(LAGE, u, v);
/** Amtsstube im Fuß des Stempels: Breite, Tiefe, Höhe, Wandstärke, Boden */
export const W = 4.6, D = 3.2, H = 2.8, DICK = 0.16, STUFE = 0.18;
export const TISCH: XZ = [0.4, 0.35], KISSEN: XZ = [-4.2, 0.5], BANK: XZ = [-2.95, 2.6], BANK_H = 0.36, TAFEL: XZ = [-4.5, 2.5], NUMMERN: XZ = [2.75, 1.95];
/** Formularblock im Schnee: Mitte, Breite, Tiefe, Höhe über dem Boden, der hier zur Straße ansteigt. Der Handstempel hängt an MAST und ARM_H darüber. */
export const FORMULAR: XZ = [1.7, 4.75], FORM_W = 3.4, FORM_D = 2.6, FORM_H = 0.24, MAST: XZ = [3.95, 2.9], ARM_H = 4.5;
/** Stempelfeld auf dem Formular und Höhe des hängenden Stempels */
export const FELD: XZ = [FORMULAR[0], FORMULAR[1] + 0.45], HANG = 1.5;

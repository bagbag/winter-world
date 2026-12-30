/** Takt der Geräte am Ofen. Wer sie bedient, bewegt sich danach, deshalb ohne three. */
import { TAU, smooth } from '../../../core/math.ts';

/** Sekunden für einen Zug am Seil, eine Fahrt des Wagens und einen Hammerschlag */
export const ZUG = 5, FAHRT = 40, SCHLAG = 2.4;
/** Ruhelage des Balgs: So hängt der Griff am Seil in Reichweite. */
const RUHE = 0.6, HUB = 0.25;
export const zug = (u: number): number => RUHE + HUB * (0.5 - 0.5 * Math.cos(u * TAU));
/** Ein Stoß von fremder Hand dauert so lange, in Sekunden: schnell zugedrückt, langsam wieder voll. */
export const STOSS = 1.2;
export const stoß = (t: number): number => smooth(0, 0.18, t) * (1 - smooth(0.35, STOSS, t));
/** Weg des Wagens: 0 unter dem Trichter … 1 vor dem Ofen */
export const fahrt = (u: number): number => smooth(0.1, 0.35, u) * (1 - smooth(0.6, 0.85, u));
/** Hammer: 0 liegt auf, 1 gehoben */
export const schlag = (u: number): number => smooth(0, 0.75, u) * (1 - smooth(0.88, 0.96, u));
/** Sekunden für einen Schlag von fremder Hand */
export const HAUT = 0.8;
/** Sandbunker und Gleis, lokal zum Ofen: Mitte des Trichters und Länge der Fahrt */
export const BUNKER = { x: 13.6, z: 21.8 }, HAUL = 9.6;

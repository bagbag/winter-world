import { smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Haltung } from './schaf.ts';

/* Lage von Weide und Herde, ohne three: Die Ansicht stellt die Schafe hin, Zwirns Runde führt um sie herum. */

/** Mitte des Areals am Tisch */
export const MITTE: XZ = [-262, 171];
/** Großes Gatter vorn, Türchen im Westen */
export const TOR = { x: 4, z: 12 } as const, TÜRCHEN = { x: -17, z: 1 } as const;

/** Wo die Schafe stehen, lokal zu MITTE, in der Reihenfolge von HERDE. Paare beim Kuscheln berühren sich. */
export type Platz = { readonly at: XZ; readonly ry: number; readonly haltung: Haltung; readonly seite?: 1 | -1 };
export const TAGSÜBER: readonly Platz[] = [
  { at: [4.6, 8.4], ry: 0.2, haltung: 'schauen' }, { at: [-2.4, 2.9], ry: 2.2, haltung: 'grasen' }, { at: [0.4, -3.2], ry: -0.6, haltung: 'schauen' }, { at: [-8.0, 2.0], ry: 2.9, haltung: 'grasen' },
  { at: [1.6, 3.4], ry: 0.9, haltung: 'hüpfen' }, { at: [5.6, -2.3], ry: 0.1, haltung: 'grasen' }, { at: [-11.6, -1], ry: 0.8, haltung: 'gehen' }, { at: [11.5, 6.6], ry: -0.4, haltung: 'schlafen', seite: 1 },
  { at: [-5.2, 7.6], ry: 0.5, haltung: 'schlafen', seite: 1 }, { at: [7.4, -3.75], ry: Math.PI, haltung: 'grasen' }, { at: [-13.4, 4.4], ry: 0.4, haltung: 'kuscheln', seite: 1 }, { at: [-12.45, 4.5], ry: 0.15, haltung: 'kuscheln', seite: -1 },
  { at: [-0.8, 6.8], ry: -0.5, haltung: 'schauen' }, { at: [6.9, 10.2], ry: 0.6, haltung: 'schauen' },
];
/** Krümel in dieser Liste */
export const KRÜMEL = 13;
/** Sekunden je Sprung. Bild und Verhalten lesen sie, damit nichts rutscht. */
export const HÜPFER = 0.95;
/** Die Herde schläft: 1 von abends bis morgens, dazwischen weich */
export const nachts = (h: number): number => 1 - smooth(6.6, 7, h) * smooth(20, 19.6, h);

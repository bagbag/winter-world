import type { XZ } from '../../../core/path.ts';
import type { V3 } from '../../model.ts';
import { OPEN_BOOK } from '../../../world/table/shapes.ts';
import { punkt, type Stand } from '../ort.ts';

/* Maße ohne three, gemeinsam für Plan, Tagesläufe und Modelle. */

/** Lage wie `OPEN_BOOK`, Höhen ab Tischhöhe 0. u läuft über die Zeilen, v nach vorn. Das Gelände darunter liegt überall tiefer als die Seiten. */
export const BUCH: Stand = { x: OPEN_BOOK.x, y: 0, z: OPEN_BOOK.z, ry: OPEN_BOOK.ry };
export const HALB = { w: OPEN_BOOK.w / 2, d: OPEN_BOOK.d / 2 } as const;
/** Oberseite des Deckels, auf dem die Seiten liegen */
export const DECKEL = 1.1;
/** Höhe der Seiten: Zum Falz fallen sie steil ab. */
export const seite = (u: number): number => 1.75 + 1.6 * Math.sin((Math.min(Math.abs(u), HALB.w) / HALB.w) * 2.3) ** 0.8;
/** Das Eselsohr: Hier ist die linke Seite umgeknickt, dicht dahinter fährt der Ring. */
export const OHR = { u: -26, v: -8.5 } as const;
/** Hinterkante der Seiten an der Stelle u */
export const hinten = (u: number): number => (u < OHR.u ? -HALB.d + ((OHR.u - u) / (OHR.u + HALB.w)) * (OHR.v + HALB.d) : -HALB.d);

/** Zeilen zum Hüpfen, auf der rechten Seite vorn. Zwischen den ersten liegen die Kissen, die letzte bleibt frei. */
export const ZEILEN = [1.5, 5, 8.5, 12] as const;
/** Sprünge je Zeile: Anfang und Weite. Nach den Sprüngen in `punkte` steht ein Punkt. */
export const SPRUNG = { von: 9.5, weit: 1.9, zahl: 12, punkte: [6, 12] as readonly number[] } as const;
export const ZEILENENDE = SPRUNG.von + SPRUNG.weit * SPRUNG.zahl;

/** Aufklappbilder und ihre Mitte. Reihenfolge wie die Zeilen: Wer Zeile i schafft, klappt Bild i auf. */
export const BILDER = [{ name: 'schiff', u: 11.6 }, { name: 'burg', u: 20.4 }, { name: 'drache', u: 30 }] as const;

/** Kennung zum Antippen, dieselbe Reihenfolge */
export const BILD_DING = ['ding:papierschiff', 'ding:papierburg', 'ding:papierdrache'] as const;
/** So lange hält ein Tipp ein Bild wach. */
export const BILD_WACH = 8;

/** Die Treppe endet am rechten Rand auf Höhe der ersten Zeile. */
export const TREPPE = { v: 1.5, b: 2.2, auf: 0.55, fuss: 0.5, stufen: 7 } as const;
export const TREPPENLAUF = TREPPE.stufen * TREPPE.auf;
export const RAND = HALB.w - 1.6;

/** Hier steht, wer vorliest: auf einem Buch vor der Burg. */
export const VORLESER = { u: 20.4, v: -1.35, h: 0.35 } as const;
export const KISSEN: readonly XZ[] = [[14.5, 3.25], [17.6, 3.25], [20.7, 3.25], [23.8, 3.25], [16, 6.75], [19.1, 6.75], [22.2, 6.75], [25.3, 6.75]];
export const KISSENHOEHE = 0.3;
/** Klemmleselampe an der Hinterkante der linken Seite; der Schirm hängt über dem Falz und leuchtet nach rechts. */
export const LAMPE = { fuss: [-9, -16.2], schirm: [3.5, 14.5, 1.5] } as const;
/** Ihr Arm vom Fuß bis zum Schirm, Gelenk für Gelenk */
export const LAMPENARM: readonly V3[] = (([u, v], [x, y, z]) => [[u, seite(u) + 0.6, v], [u - 2.5, 10.5, v - 1], [u + 3, 17.8, v + 6], [x - 1, y + 3, z]] as const)(LAMPE.fuss, LAMPE.schirm);
/** Stelle im Buch auf dem Tisch */
export const stelle = (u: number, v: number): XZ => punkt(BUCH, u, v);

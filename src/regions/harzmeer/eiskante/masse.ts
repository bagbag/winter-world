import type { XZ } from '../../../core/path.ts';
import { SEA } from '../../../world/table/shapes.ts';
import type { V3 } from '../../model.ts';

/** Das große Eis am Stiel: Mitte auf dem Wasserspiegel, der Stiel zeigt nach +x und mit `ry` ein wenig zum Betrachter. */
export const BERG = { at: [-62, SEA.level, 205] as V3, ry: -0.3 } as const;
/** Punkt am Eisberg in Tischkoordinaten */
export const amBerg = (x: number, z: number): XZ => { const c = Math.cos(BERG.ry), s = Math.sin(BERG.ry); return [BERG.at[0] + x * c + z * s, BERG.at[2] - x * s + z * c]; };
/** So weit um den Eisberg wird geschwommen und geplumpst, die Mitte liegt etwas vor ihm. */
export const BECKEN = { at: amBerg(2, 2.5), r: 13.5 } as const;

/** Das Eis: Länge vom runden Ende zum Stiel, Breite, Dicke. Das runde Ende taucht ein, der Stiel ragt hinaus: So kommt man hinauf und hinunter. */
export const EIS = { lang: 13, breit: 6.4, dick: 2.7, neigung: 0.2, /** hier taucht die Oberseite auf */ ufer: 1.2, /** Mitte des Eises liegt so weit hinter dem runden Ende */ mitte: 6.5 } as const;
/** Der Stiel: wo er im Eis beginnt und wo er endet, wie tief er unter der Oberseite sitzt */
export const STIEL = { von: 11.4, bis: 19, tief: 0.5, breit: 1.7 } as const;

/** Eine Scholle: Ort, Größe quer, Form und Drehung */
export type Scholle = { readonly x: number; readonly z: number; readonly r: number; readonly form: number; readonly ry: number };
export const FORMEN = 4;
/**
 * Lose Gruppen am Südrand, zur Tischkante hin dichter. Die ersten beiden liegen neben den Halten von Eisschieber Knut: Er misst sie.
 * Kein Boot, kein Wal und kein Schwimmer kommt ihnen nahe (`test/eiskante.test.ts`). Sie treiben nicht, sonst wären sie irgendwann im Weg.
 */
export const SCHOLLEN: readonly Scholle[] = ([
  [10.3, 206.8, 1.7], [-27.6, 207.8, 1.5], [-20.5, 211.0, 1.2], [89.1, 231.3, 2.7], [34.5, 232.1, 3.1], [-14.9, 233.9, 2.7], [133.1, 219.0, 3.5],
  [-22.1, 229.6, 3.2], [158.8, 219.8, 3.3], [151.7, 231.4, 3.5], [-38.6, 232.1, 2.8], [-2.3, 221.7, 2.7], [-4.1, 230.4, 1.9], [-78.4, 229.0, 2.0],
  [13.1, 226.2, 2.3], [12.6, 215.1, 1.7], [7.5, 228.7, 1.9], [81.7, 221.2, 1.8], [75.8, 231.6, 2.2], [-73.1, 230.2, 1.8], [166.2, 227.4, 1.9],
  [34.5, 222.7, 1.7], [121.7, 224.5, 1.6], [106.9, 229.0, 1.8], [-94.8, 221.4, 0.9], [-71.5, 225.3, 0.9], [4.4, 235.6, 1.0], [1.5, 229.3, 1.2],
  [-61.5, 223.2, 1.2], [79.1, 234.5, 0.9], [82.5, 229.3, 1.0], [-45.0, 211.5, 0.8], [-18.6, 214.1, 1.0], [124.3, 219.7, 1.1], [-74.8, 218.5, 1.0],
  [-77.8, 214.2, 1.1],
] as const).map(([x, z, r], i) => ({ x, z, r, form: i % FORMEN, ry: i * 2.4 }));

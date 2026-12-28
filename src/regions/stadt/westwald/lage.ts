import type { XZ } from '../../../core/path.ts';

/* Lagen in Tischkoordinaten. Reine Zahlen, weil auch plan.ts sie liest. */
export type Lage = { readonly x: number; readonly z: number; readonly ry: number };

export const BAU: Lage = { x: -71, z: -27.4, ry: 0 };
/** Wie `CRIB` in sim/wild.ts, dorthin laufen die Rehe. */
export const KRIPPE: Lage = { x: -69.6, z: 33, ry: 0.5 };
export const HOCHSITZ: Lage = { x: -91.4, z: -19.6, ry: 0 };
export const STOSS: Lage = { x: -82, z: -16.3, ry: 0 };
export const KLOTZ: Lage = { x: -84, z: -16, ry: 0.4 };
export const FLASCHE: Lage = { x: -84.75, z: -23.2, ry: 0 };
export const STEG: Lage = { x: -89.6, z: -16.97, ry: 0 };
export const DURCHLASS: Lage = { x: -106.2, z: -15.2, ry: 0 };
/** Warntafel auf der Insel der Wendeschleife */
export const TAFEL: Lage = { x: -87.6, z: -6.2, ry: 0.1 };
/** Strichliste neben dem Platz, an dem Tann zählt */
export const LISTE: Lage = { x: -74.6, z: -7.5, ry: 0.3 };

/** Bachlauf von der Quelle bis zum Durchlass unter der Bahn */
export const BACH: readonly XZ[] = [[-86.3, -22.75], [-86.25, -20.9], [-86.9, -18.8], [-88.6, -17.3], [-91, -16.9], [-93.6, -17.1], [-96.2, -16.7], [-98.3, -16.6], [-100.5, -16.9], [-102.65, -15.8], [-104.5, -15.3], [-106, -15.2]];

/**
 * Wo die wandernde Tanne steht, jeden Tag woanders, und ihr Weg von dort zum nächsten Platz.
 * Bei -93,6/-12,9 und -86,9/-14,2 parken nachts Wagen (`PARKING` in sim/traffic.ts), daran geht sie am Ufer entlang vorbei.
 */
export const WEGE: readonly (readonly XZ[])[] = [
  [[-82.4, -18.5], [-84.8, -18.3], [-85.7, -17.4], [-86.3, -16.2]],
  [[-86.3, -16.2], [-88.35, -15.75], [-89.7, -14.9], [-91.2, -15.3], [-93.3, -15.7], [-95.6, -15]],
  [[-95.6, -15], [-93.3, -15.7], [-91.2, -15.3], [-89.7, -14.9], [-88.35, -15.75], [-86.3, -16.2], [-85.7, -17.4], [-84.8, -18.3], [-82.4, -18.5], [-80, -18.4], [-78.6, -17.6], [-78, -15.6]],
  [[-78, -15.6], [-78.6, -17.6], [-80, -18.4], [-82.4, -18.5]],
];
/** Streichhölzer, die als Keimlinge aus dem Nachbarwald herüberkommen; `h` ist die Höhe */
export const KEIMLINGE: readonly { readonly x: number; readonly z: number; readonly h: number }[] = [{ x: -113.4, z: 6.2, h: 2.1 }, { x: -112.9, z: 7.5, h: 1.3 }, { x: -113.9, z: 7.4, h: 0.7 }];

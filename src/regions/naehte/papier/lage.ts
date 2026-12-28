import type { XZ } from '../../../core/path.ts';
/** Lesezeichen: aus dem Bücherstapel im Westen hinüber in den Gips */
export const BAND: readonly XZ[] = [[-131.5, -98.5], [-126, -97.6], [-120, -98.2], [-114, -96.4], [-108, -96.8], [-104.5, -94.6]];
/** Hier endet die Quaste. */
export const QUASTE: XZ = [-100.5, -92.4];
/** Reißzwecken nahe der Papierkante, wo Straße und Grundstücke Platz lassen */
export const ZWECKEN: readonly XZ[] = [[203, 83.4], [246, 83.2], [259, 82], [299, 81.8], [312, 84.2], [374, 84.2], [201.4, 131], [203.8, 190], [203.8, 235]];
/** Kiesel auf dem Papierrand zur See: x, z, Halbmesser */
export const STEINE: readonly (readonly [number, number, number])[] = [[200.6, 97, 0.9], [201, 98.6, 0.55], [200.7, 113, 0.75], [198.8, 172, 0.85], [199.4, 173.7, 0.5], [201.3, 205, 0.95], [201.6, 221, 0.7], [202.2, 222.5, 0.45]];

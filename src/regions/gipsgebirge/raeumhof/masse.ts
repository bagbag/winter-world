import type { XZ } from '../../../core/path.ts';
import { at, type Lage } from '../ort.ts';

/** Räumhof mit Rasthaus an der Straße „nord“. Er liegt längs zur Straße, deren Mitte 11 vor dem Ursprung verläuft. */
export const LAGE: Lage = [-11.2, 2.9, -117.7, 0.11];
export const P = (u: number, v: number): XZ => at(LAGE, u, v);
/** Kanne: Halbmesser, halber Winkel der offenen Front, deren Höhe, Fußboden, Deckel */
export const R = 2.8, AUF = 0.86, TOR = 3.3, BODEN = 0.17, DECKEL = 11.35;
/** Becher mit dem Streusalz: Er liegt auf der Seite und schaut zur Straße. */
export const BECHER = { u: 7.7, y: 2.2, v: -2.5, ry: 0.16 } as const;
/** Bucht des Schneepflugs. Er kommt von Osten und fährt nach Westen hinaus. */
export const BUCHT = { u: 0.6, v: 6.8, w: 5, d: 2.5 } as const;
export const MAST: XZ = [-5.9, 3.7], TAFEL: XZ = [3.5, 2.75], BANK: XZ = [-3.45, 2.65], BANK_RY = -0.75;
/** Kiste hinter der Theke: Die Wirtin ist kleiner als ihr Topf. */
export const KISTE = 0.42;
/** Sitzflächen über dem Boden davor. Figuren sitzen auf 0,3, `lift` hebt sie um den Rest. */
export const HOCKER_H = 0.4, BANK_H = 0.32;
export const HOCKER: readonly XZ[] = [[0.3, 1.25], [1.85, 0.05]], TISCH: XZ = [1.15, 0.85];

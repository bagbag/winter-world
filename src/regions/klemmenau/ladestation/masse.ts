import type { XZ } from '../../../core/path.ts';
import { PLATINE, punkt } from '../lage.ts';

/** Blockbatterie an der Straße „ost“. Sie steht östlich der Kupferbahnen (x 144 bis 156), damit die Funken frei an ihr vorbeilaufen. */
export const LAGE = { x: 163, y: PLATINE, z: -5, ry: 0.07 } as const;
export const P = (u: number, v: number): XZ => punkt(LAGE, u, v);
/** Batterie: Breite, Tiefe, Höhe, Wandstärke. Tor: halbe Breite, Höhe. Boden der Stube */
export const W = 6.4, D = 3.7, H = 5.4, DICK = 0.3, TOR = 1.85, TOR_H = 3, BODEN = 0.14;
/** Liegestühle für Müde, Blick zur Straße. Die Säule steht jeweils links dahinter. */
export const STUEHLE: readonly XZ[] = [[4.5, 2.7], [6, 2.7], [7.5, 2.7]];
/** Auto an der Säule */
export const WAGEN = { u: -4.55, v: 2.7, ry: 0.12 } as const;
/** Ladesäulen: erst die der Stühle, dann die des Wagens */
export const SAEULEN: readonly XZ[] = [...STUEHLE.map(([u, v]): XZ => [u - 0.72, v - 0.75]), [-3.2, 2.5]];
/** Roller in der rechten Parkbucht vor dem Haus */
export const ROLLER = { u: 4.5, v: 5.9, ry: 0.21 } as const;
export const HEBEL: XZ = [2.55, D / 2 + 0.1], HEBEL_H = 1.25, TAFEL: XZ = [-1.95, 3.7];
/** In der Stube: Tresen mit Kakaokanne, Etagenbett der kleinen Batterien */
export const TRESEN: XZ = [0.75, 0.75], BETT: XZ = [-1.7, -0.95];
/** Tritt hinter dem Tresen: So hoch steht die Tankwartin, sonst sähe man nur ihre Mütze. */
export const TRITT = 0.28;

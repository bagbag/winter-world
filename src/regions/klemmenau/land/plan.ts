import { clamp } from '../../../core/math.ts';
import type { Block, Deck } from '../../contract.ts';
import { klotz, punkt, rechteck } from '../lage.ts';
import { BAUTEILE, BEIN, BRIEFKÄSTEN, CHIPDACH, FESTBAUM, HALTSCHILDER, HOCH, KANTE, QUARZ, RAMPE, STEIGE, TOR, TORWEITE, UHR, UNTERSTAND, type Steig } from './lage.ts';

/** Abstand eines Tischpunkts vom Ende mit der Rampe, entlang des Bahnsteigs */
const vomEnde = (s: Steig, x: number, z: number): number => s.w / 2 - s.rampe * ((x - s.x) * Math.cos(s.ry) - (z - s.z) * Math.sin(s.ry));

export const decks: readonly Deck[] = STEIGE.map((s) => ({ area: rechteck(s, 0, 0, s.w, s.d), height: (x, z) => KANTE * clamp(0.2 + (0.8 * vomEnde(s, x, z)) / RAMPE) }));
export const blocks: readonly Block[] = [
  klotz(UNTERSTAND, 0, -0.25, 3.8, 1, 3.6), ...HALTSCHILDER.map((o) => klotz(o, 0, 0, 3, 0.3, 2.9)), klotz(UHR, 0, 0, 15.4, 1.1, CHIPDACH + 6.6),
  ...[-1, 1].map((k) => { const [x, z] = punkt(TOR, k * TORWEITE, 0); return klotz({ x, z, ry: 0 }, 0, 0, 0.4, 0.4, 3.4); }),
  klotz(BRIEFKÄSTEN, 0, 0, 1.7, 0.4, 1.6), klotz(FESTBAUM, 0, 0, 2.2, 2.2, 5.8),
  ...BAUTEILE.map((o) => klotz(o, 0, 0, 4.4, 2.1, 1.5)), klotz(QUARZ, 0, 0, 7, 3, BEIN + HOCH + 2),
];

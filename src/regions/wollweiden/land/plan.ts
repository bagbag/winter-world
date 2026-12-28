import { clamp } from '../../../core/math.ts';
import type { Block, Deck, Walk } from '../../contract.ts';
import { blocks as naht } from '../../naehte/meer/lage.ts';
import { BALLEN, BEUTEL, BLICKBANK, DACH, HALTSCHILD, HÜGEL, HALS, KANTE, NACHTLICHT, RAMPE, STEIG, SÄCKE, TAFEL, punkt, type Fuß } from './lage.ts';

const klotz = (f: Fuß, w: number, d: number, top: number, x = 0, z = 0): Block => { const [a, b] = punkt(f, x, z); return { x: a, z: b, ry: f.ry, w, d, top, solid: true }; };
/** Bahnsteig mit Schräge nach Süden */
export const decks: readonly Deck[] = [
  { area: { x: STEIG.x, z: STEIG.z + RAMPE / 2, ry: 0, w: STEIG.w, d: STEIG.d + RAMPE }, height: (_x, z) => KANTE * clamp(1 - (z - STEIG.z - STEIG.d / 2) / (RAMPE * 1.25)) },
];
export const blocks: readonly Block[] = [
  ...naht,
  klotz(HÜGEL, HÜGEL.rx * 1.9, HÜGEL.rz * 1.8, 10.5), klotz(HÜGEL, 5.4, 5.6, 5.5, 0, HALS + 2),
  ...[-1.25, 1.25].flatMap((x) => [-1.25, 1.25].map((z) => klotz(BEUTEL, 0.4, 0.4, 7.4, x, z))),
  klotz(DACH, 2.6, 0.7, 1), klotz(HALTSCHILD, 0.3, 0.3, 3), klotz(SÄCKE, 2.4, 1.5, 1.4),
  klotz(BLICKBANK, 2.4, 0.8, 1.1), klotz(NACHTLICHT, 1.6, 1.6, 3), klotz(TAFEL, 1.9, 0.3, 1.9), ...BALLEN.map((b) => klotz(b, 2.1, 1.5, 1.5)),
];
export const walk: Walk = {
  nodes: { steig: [-208.6, 116.2], hügelblick: [-254, 205.4] },
  links: [
    // Über die Straße zum Bahnsteig. Der Rest bis zur Bank gehört dem langen Schal.
    { a: 'halt', b: 'steig', mid: [[-211.4, 119.6], [-208.6, 118]] },
    // Bleibt auf der Seite des Hügels: Der rote Faden liegt daneben, nicht darauf.
    { a: 'weidetor', b: 'hügelblick', mid: [[-234.6, 189], [-241.5, 193.4], [-249.4, 199.4]] },
  ],
};

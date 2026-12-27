import { BODEN, type Stand } from '../ort.ts';
import { HOCHSTAPEL, STAND as MUEHLE } from '../papiermuehle/masse.ts';

/**
 * Lagen am Tisch. Bibliothek und Schule teilen sich eine Terrasse und schauen nach Süden, zwischen ihnen bleibt eine Gasse.
 * Die Rampe zeigt zur Stadt und steht auf dem Hochstapel, also auf dem Grund der Papiermühle.
 */
export const STAND = {
  bibliothek: { x: -281, y: BODEN, z: -141, ry: 0.12 },
  schule: { x: -302.5, y: BODEN, z: -141.5, ry: 0.3 },
  fliegerrampe: { ...MUEHLE.hochstapel, y: MUEHLE.hochstapel.y + HOCHSTAPEL.h },
} as const satisfies Record<string, Stand>;

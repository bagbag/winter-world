import { BODEN, type Stand } from '../ort.ts';
import { HOCHSTAPEL, STAND as MUEHLE } from '../papiermuehle/masse.ts';

/** Die Schulglocke lässt sich antippen, siehe zustand.ts. */
export const SCHULGLOCKE = 'ding:dorfschulglocke';
/** Rampe, Sekunden nach dem Auslösen: von wann bis wann die Winde den Schlitten zurückholt. */
export const SPANNEN = [3, 10] as const;
/** Starthebel neben dem Lineal, im System der Rampe */
export const STARTHEBEL = { x: -3.3, y: 0.3, z: 3.3 } as const;
/** Schulhof, im System der Schule: Drehpunkte von Wippe und Schaukel, halbe Brettlänge bis zum Sitz, Ausschlag bei `wippe` 1, Seillänge bis zur Sitzfläche */
export const WIPPE = [4.6, 0.5, 8.9] as const, SCHAUKEL = [-4.7, 2.5, 8.4] as const;
export const WIPPSITZ = 1.5, WIPPWINKEL = 0.24, SCHAUKELSEIL = 1.955;
/**
 * Lagen am Tisch. Bibliothek und Schule teilen sich eine Terrasse und schauen nach Süden, zwischen ihnen bleibt eine Gasse.
 * Die Rampe zeigt zur Stadt und steht auf dem Hochstapel, also auf dem Grund der Papiermühle.
 */
export const STAND = {
  bibliothek: { x: -281, y: BODEN, z: -141, ry: 0.12 },
  schule: { x: -302.5, y: BODEN, z: -141.5, ry: 0.3 },
  fliegerrampe: { ...MUEHLE.hochstapel, y: MUEHLE.hochstapel.y + HOCHSTAPEL.h },
} as const satisfies Record<string, Stand>;

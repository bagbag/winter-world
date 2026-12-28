import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

/*
 * Maße des Klubs wie in masse.ts. Dort kommen sie aus dem Haus, das ein Plan noch nicht kennt; test/modellbauklub.test.ts vergleicht sie.
 */
export const DIELEN = { x: 9.615, z: 20.572, ry: 0.8415, w: 5.32, d: 4.92, y: 2.85 } as const;
/** Knapp vor der Mitte des Hauses, über der Anlage */
const mitte = [9.769, 3.75, 20.549] as const;
export const plan: Content = {
  // Steil über die Mauer, dann liegt die Anlage richtig herum und füllt das Bild.
  places: [{ ...place('klub', 'Modellbauklub', 'Sie bauen einen Tisch nach, auf dem jemand einen Tisch nachbaut.', 'haus', mitte, 2), framing: { yaw: DIELEN.ry, pitch: 0.95, height: 3.4 }, scharf: true }],
  // Das offene Obergeschoss. Die Kamera zielt immer knapp über den Boden, hier also auf die Anlage und nicht unter das Haus.
  decks: [{ area: DIELEN, height: () => DIELEN.y }],
};

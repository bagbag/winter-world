import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

/** Blick von Südosten steil über die Mauer, dann liegt die Anlage richtig herum. */
const blick = { yaw: 0.84, pitch: 0.82, height: 6.6 } as const;
export const plan: Content = {
  // Die Kamera zielt auf Bodenhöhe. Der Punkt liegt dort, wo ihr Strahl durch die Mitte der Anlage den Boden trifft.
  places: [{ ...place('klub', 'Modellbauklub', 'Sie bauen einen Tisch nach, auf dem jemand einen Tisch nachbaut.', 'haus', [7.8, 3.4, 19], 2), framing: blick }],
};

import type { Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { ort } from '../ort.ts';
import { ganz } from '../../umriss.ts';

/** Mitte der Bahnsteiginsel: links läuft der Ring bei x = -119,78, rechts das Stadtgleis. */
export const HALLE: V3 = [-114.93, 0, 15];
const [X, , Z] = HALLE;
/** Freie Gasse auf der Stadtseite zwischen Waren und Bahnsteigkante */
const GASSE = X + 2.3;

export const plan: Content = {
  blocks: [
    { x: X, z: Z - 6.2, ry: 0, w: 2.7, d: 2.2, top: 2.8, solid: true }, // Stapels Bude
    { x: X, z: Z - 0.5, ry: 0, w: 1.4, d: 5.7, top: 2.65, solid: true }, // Waren nach Farben
    ...[-1.5, 1.5].flatMap((u) => [-1.5, 1.5].map((v) => ({ x: X + u, z: Z + v, ry: 0, w: 1.1, d: 1.1, top: 5, solid: true }))), // Fadenbündel
    { x: X, z: Z, ry: 0, w: 11.6, d: 11.6, base: 4.3, top: 1, solid: false }, // Der Knopf selbst: Die Kamera muss darunter schauen.
  ],
  decks: [{ area: { x: X, z: Z, ry: 0, w: 7, d: 16.4 }, height: () => 0.3 }],
  // Nur so breit wie die Tür links in der Front: Der Kern setzt sie in die Mitte, die ganze Bude steht oben als Grundfläche.
  houses: [{ key: 'bude', name: 'Stapels Bude', x: X - 0.6, z: Z - 6.2, ry: 0, w: 1.1, d: 1.8, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' }],
  walk: {
    // `bahnsteig` ist der Anschluss für regions/network.ts, am Nordende ebenerdig zur Waldstraße hin.
    nodes: { bahnsteig: [GASSE, Z - 8.8], bude: [GASSE, Z - 4.6], waren: [X + 2.5, Z], bank: [X, Z + 5.7] },
    links: [{ a: 'bahnsteig', b: 'bude' }, { a: 'bude', b: 'waren' }, { a: 'waren', b: 'bank', mid: [[X + 2.5, Z + 3.4]] }, { a: 'bude', b: 'tür:bude' }],
  },
  places: [ganz(ort('kragenknopf', 'Umladehalle Kragenknopf', 'Hier wird nach Farben gestapelt. Die Ziele ergeben sich.', 'knopf', [X, 4, Z], 1, 26), [-121.4, -108.4], [0, 5.6], [6.8, 23.2])],
};

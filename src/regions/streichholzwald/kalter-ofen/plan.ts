import type { Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { ort } from '../ort.ts';
import { ganz } from '../../umriss.ts';

export const GASTHOF: V3 = [-216.3, 0.6, 25.8];
const [X, Y, Z] = GASTHOF;

export const plan: Content = {
  blocks: [
    { x: X, z: Z, ry: 0, w: 7.9, d: 6.1, top: 8.2, solid: true }, // Blockhaus
    { x: X + 6.35, z: Z + 0.6, ry: 0, w: 4.2, d: 3.6, top: 9, solid: true }, // der Ofen
  ],
  decks: [{ area: { x: X - 0.4, z: Z + 5.1, ry: 0, w: 8.6, d: 4.3 }, height: () => Y + 0.2 }],
  houses: [{ key: 'gasthof', name: 'Zum Kalten Ofen, Kammern', x: X, z: Z, ry: 0, w: 7.9, d: 6.1, floors: 2, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' }],
  walk: {
    // Zwischen Tischen und Schneemann kommt niemand durch: Der Weg führt vorn um die Terrasse und am Ofen vorbei zur Tür.
    nodes: { ofenplatz: [X + 5.9, Z + 5.3], tür: [X, Z + 3.9], terrasse: [X - 0.6, Z + 4.2] },
    links: [{ a: 'ofen', b: 'ofenplatz', mid: [[X + 6.3, Z + 7.75]] }, { a: 'ofenplatz', b: 'tür', mid: [[X + 5.2, Z + 4.28], [X + 2.2, Z + 4.28], [X + 1.2, Z + 4]] }, { a: 'tür', b: 'terrasse' }, { a: 'tür', b: 'tür:gasthof' }],
  },
  places: [ganz(ort('kalter-ofen', 'Gasthof Zum Kalten Ofen', 'Eistee, kalte Suppe, warme Decken. Der Ofen war noch nie an.', 'eis', [X + 1, 4, Z], 1, 26), [-221, -207.9], [0.4, 9.9], [22.1, 33])],
};

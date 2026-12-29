import type { Content, Deck, HousePlan } from '../../contract.ts';
import { KEKS } from '../../../world/fundstuecke.ts';
import { KEKSKRÜMEL } from './keks.ts';
import { HAHN, MAUS } from './zustand.ts';
import { place } from '../ort.ts';
import { BRETTER, CASE, CASE_SIZE, FACE, FLOOR, HOUSE, LAGER, LAGERTÜR, LANDING, LOCH, NEST, POUR_X, REEL, REEL_TOP, STECKER, TAPE, WHEEL } from './masse.ts';
import { ganz } from '../../umriss.ts';

const flat = (x0: number, x1: number, z0: number, z1: number): Deck => ({ area: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: 0, w: x1 - x0, d: z1 - z0 }, height: () => FLOOR });
const home = (key: string, name: string, x: number, z: number, w: number, d: number): HousePlan => ({ key, name, x, z, ry: 0, w, d, floors: 2, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' });
const Z = TAPE.z, W = 77.2;

export const plan: Content = {
  houses: [
    home('duebel', 'Dübels im Feld', HOUSE.x, FACE + 0.15, HOUSE.w, 0.5),
    home('kapsel', 'Maßbandkapsel', CASE[0], CASE[2], CASE_SIZE.w, CASE_SIZE.d),
    home('lager', 'Tür am Ersatzlager', LAGERTÜR, FACE + 0.15, 3.6, 0.5),
  ],
  decks: [flat(BRETTER.x0, BRETTER.x1, BRETTER.z0, BRETTER.z1), flat(TAPE.x0, TAPE.x1, Z - TAPE.w / 2 - 0.2, Z + TAPE.w / 2 + 0.15), flat(LANDING.x0, LANDING.x1, LANDING.z0, LANDING.z1)],
  blocks: [{ x: REEL[0], z: REEL[1], ry: 0, w: 0.56, d: 0.56, top: REEL_TOP, solid: false, base: FLOOR }],
  walk: {
    // Alles auf einer Linie: Das Maßband hat keine Abzweigung.
    nodes: {
      anfang: [20.8, Z], feld: [HOUSE.x, Z], papier: [51, Z], nest: [NEST[0], Z], rolle: [69.2, Z], rad: [WHEEL[0], Z], ende: [91.4, Z], absatz: [92.6, 79],
      west: [-20.6, W], stecker: [STECKER[0], W], stube: [LAGERTÜR, W], lager: [LAGER[0], W],
    },
    links: [
      { a: 'anfang', b: 'feld' }, { a: 'feld', b: 'tür:duebel' }, { a: 'feld', b: 'papier' }, { a: 'papier', b: 'nest' }, { a: 'nest', b: 'rolle' },
      { a: 'rolle', b: 'rad' }, { a: 'rad', b: 'ende' }, { a: 'ende', b: 'absatz', mid: [[92.6, Z]] }, { a: 'absatz', b: 'tür:kapsel' },
      { a: 'west', b: 'stecker' }, { a: 'stecker', b: 'stube' }, { a: 'stube', b: 'tür:lager' }, { a: 'stube', b: 'lager' },
    ],
  },
  things: [
    { kind: 'griff', id: MAUS, place: 'ort:nest', name: 'Die Nachbarin', verb: 'Maus kitzeln', sign: 'haus', at: { x: NEST[0] - 1.8, y: NEST[1] + 1.2, z: 76.3 }, reach: 2.2, brass: false, blick: { at: { x: NEST[0] - 0.8, y: NEST[1] + 1, z: 76 }, height: 7.5, width: 7, pitch: 0.22 } },
    { kind: 'griff', id: HAHN, place: 'ort:kante', name: 'Hahn am Stadtsee', verb: 'Hahn aufdrehen', sign: 'kurbel', at: { x: POUR_X - 0.42, y: -1.83, z: 76.95 }, reach: 1.5, brass: true },
    // Er liegt weit weg auf dem vorderen Rahmen, aber wer die Krümel holt, wohnt im Nest.
    { kind: 'griff', id: KEKSKRÜMEL, place: 'ort:nest', name: 'Keks', verb: 'Einen Krümel abbrechen', sign: 'brot', at: { x: KEKS.x + 0.8, y: KEKS.y + 0.6, z: KEKS.z + 1 }, also: [{ x: KEKS.x - 1.6, y: KEKS.y + 0.6, z: KEKS.z - 1 }], reach: 4, brass: false },
  ],
  places: [
    ganz(place('kante', 'Die Alte Kante', 'Hier sieht man, woraus die Welt gemacht ist. Sie nimmt es einem nicht übel.', 'kurbel', [WHEEL[0], -2.5, 76.5], 2, 20), [71, 87], [-7.2, 1], [73.5, 79.5]),
    ganz(place('nest', 'Nest der Nachbarin', 'Hier wohnt jemand Größeres. Sie war zuerst da.', 'haus', [NEST[0], -3.4, 76], 2, 14), [51.5, 66], [-7.2, 0], [72, 78]),
    ganz(place('maßbandkapsel', 'Maßbandkapsel', 'Ausgezogen wurde es einmal. Eingerollt nie wieder.', 'uhr', [CASE[0], -2.6, 78], 3, 14), [88, 103], [-7.3, 0], [74, 80]),
    ganz(place('ersatzlager', 'Ersatzlager der Welt', 'Von allem noch eins. Der Mond ist nur für Notfälle.', 'laterne', [LAGER[0], -3, 76], 2, 16), [-64, -49], [-7, -1], [72, 78]),
    ganz(place('stecker', 'Der Stecker', 'Wer ihn zieht, hat Sommer. Bisher traut sich keiner.', 'laterne', [STECKER[0], STECKER[1], 76.6], 3, 13), [-40, -32], [-7, 0], [75, 78]),
    ganz(place('mauseloch', 'Hintereingang', 'Klein, warm und ohne Klingel.', 'haus', [LOCH[0], LOCH[1] + 1.2, 76.2], 3, 12), [142.6, 150], [-7.2, -1], [74, 78]),
  ],
};

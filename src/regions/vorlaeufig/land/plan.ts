import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { FELD } from './bild.ts';
import { BAEUME, BANK, BAUMWEG, EINSTIEG, GUMMI, RAD, RADBLICK, STEIG, TEICH, ZIRKEL, steigFloor } from './lage.ts';
import { ganz } from '../../umriss.ts';

const { x0, x1, z0, z1 } = STEIG;
/** Das Land zwischen Rathaus und Bauplätzen: noch Plan, aber einer, an dem gearbeitet wird. */
export const plan: Content = {
  places: [
    ganz(place('grosser-zirkel', 'Der große Zirkel', 'Tags zieht er einen Kreis, abends radiert er ihn wieder aus. Er war nicht rund.', 'zwinge', [ZIRKEL.x, 6, ZIRKEL.z], 1), [299.7, 328.3], [0, 23], [93.7, 122.3], { yaw: 0.7 }),
    // Diese Kennung fährt der Ring an.
    ganz(place('vorläufig', 'Halt Vorläufig', 'Der halbe Bahnsteig steht. Aussteigen bitte hinten.', 'bahnhof', [(x0 + x1) / 2, 0.5, (z0 + z1) / 2], 2), [258, 273.6], [0, 3.8], [151.9, 155]),
    ganz(place('klebebandrad', 'Das Klebebandrad', 'Es dreht sich Tag und Nacht. Den Schalter hat noch keiner gefunden.', 'kurbel', [RAD.x, RAD.y, RAD.z], 1), [298, 319], [-0.2, 19.4], [131, 141], { yaw: RADBLICK.yaw, pitch: RADBLICK.pitch, height: 24 }),
    ganz(place('zeichenstift', 'Der Zeichenstift', 'Zweimal am Tag malt er ein neues Bild. Dann fällt ihm etwas Besseres ein.', 'schild', [FELD.x, 3, FELD.z], 1), [300, 337], [0, 14], [212.9, 232]),
    ganz(place('teich', 'Teich', 'Hier stand einmal eine Tasse. Seitdem ist es ein Teich.', 'schild', [TEICH.x, 0.5, TEICH.z], 3), [351.8, 364.2], [0, 1.8], [216, 228]),
  ],
  blocks: [
    // Die Beine des Klebebandrads. Das Rad darüber kennt nur die Kamera, siehe koerper.ts.
    ...[-1, 1].flatMap((s) => [-5.6, 5.6].map((x) => ({ x: RAD.x + x, z: RAD.z + s * 3.2, ry: 0, w: 1.9, d: 1.9, top: 3, solid: true }))),
    { ...GUMMI, top: GUMMI.h, solid: true },
    { x: BANK.x, z: BANK.z, ry: 0, w: BANK.w, d: BANK.d, top: STEIG.y + BANK.h, solid: true },
    ...BAEUME.filter(([, , k]) => k > 1).map(([x, z, k]) => ({ x, z, ry: 0, w: 1.9, d: k > 4 ? 1.9 : 0.5, top: 3.4, solid: true })),
  ],
  decks: [{ area: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: 0, w: x1 - x0, d: z1 - z0 }, height: steigFloor }],
  walk: {
    nodes: { halt: [271.2, 153.3], steigkopf: [261, 153.3], bank: [BANK.x, 153.3], festtor: BAUMWEG[0]!, zirkel: BAUMWEG.at(-1)!, rad: [EINSTIEG[0], EINSTIEG[1] + 1.9], zeichnung: [FELD.x + 0.5, 208.6] },
    links: [
      { a: 'nordtor', b: 'steigkopf', mid: [[250.4, 156.4], [256, 156.4], [257.4, 153.4]] }, { a: 'steigkopf', b: 'bank' }, { a: 'bank', b: 'halt' },
      { a: 'festtor', b: 'zirkel', mid: BAUMWEG.slice(1, -1) }, { a: 'festtor', b: 'rad', mid: [[292, 142.2]] }, { a: 'zwinge', b: 'zeichnung' },
    ],
  },
};

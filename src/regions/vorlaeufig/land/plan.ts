import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ABSTELL, FELD, ZEICHENSTIFT } from './bild.ts';
import { BAEUME, BANK, BAUMWEG, EINSTIEG, GUMMI, KLEBEBANDRAD, RAD, RADBLICK, STEIG, TEICH, ZIRKEL, ZIRKELGRIFF, steigFloor } from './lage.ts';
import { ganz } from '../../umriss.ts';

const { x0, x1, z0, z1 } = STEIG;
/** Das Land zwischen Rathaus und Bauplätzen: noch Plan, aber einer, an dem gearbeitet wird. */
export const plan: Content = {
  places: [
    ganz(place('grosser-zirkel', 'Der große Zirkel', 'Tags zieht er einen Kreis, abends radiert er ihn wieder aus. Er war nicht rund.', 'zwinge', [ZIRKEL.x, 6, ZIRKEL.z], 1), [299.7, 328.3], [0, 23], [93.7, 122.3], { yaw: 0.7 }),
    // Diese Kennung fährt der Ring an.
    ganz(place('vorläufig', 'Halt Vorläufig', 'Der halbe Bahnsteig steht. Aussteigen bitte hinten.', 'bahnhof', [(x0 + x1) / 2, 0.5, (z0 + z1) / 2], 2), [258, 273.6], [0, 3.8], [151.9, 155]),
    ganz(place('klebebandrad', 'Das Klebebandrad', 'Es dreht sich Tag und Nacht. Den Schalter hat noch keiner gefunden.', 'kurbel', [RAD.x, RAD.y, RAD.z], 1), [298, 319], [-0.2, 19.4], [131, 141], { yaw: RADBLICK.yaw, pitch: RADBLICK.pitch, height: 24 }),
    ganz(place('zeichenstift', 'Der Zeichenstift', 'Tipp ihn an, und er malt sofort! Sonst malt er nur zweimal am Tag.', 'schild', [FELD.x, 3, FELD.z], 1), [286, 351.5], [0, 14], [212, 233.2], {}, [301, 322.5]),
    ganz(place('teich', 'Teich', 'Hier stand einmal eine Tasse. Seitdem ist es ein Teich.', 'schild', [TEICH.x, 0.5, TEICH.z], 3), [351.8, 364.2], [0, 1.8], [216, 228]),
  ],
  // Der ganze Bogen und das Schild. Wo der Stift gerade steht, sagt griffe.ts.
  things: [{
    kind: 'griff', id: ZEICHENSTIFT, place: 'ort:zeichenstift', name: 'Der Zeichenstift', verb: 'Ein Bild malen lassen', sign: 'schild', brass: true, reach: 4.2,
    at: { x: FELD.x, y: 0.3, z: FELD.z },
    also: [
      ...[-16, -8, 0, 8, 16].flatMap((x) => [-7, 0, 7].filter((z) => x || z).map((z) => ({ x: FELD.x + x, y: 0.3, z: FELD.z + z }))),
      { x: ABSTELL[0] + 0.4, y: 2.7, z: ABSTELL[1] + 3.4 },
    ],
  }, {
    // Nabe und zwei Ringe von Stellen auf dem Rad, dazu seine Beine
    kind: 'griff', id: KLEBEBANDRAD, place: 'ort:klebebandrad', name: 'Das Klebebandrad', verb: 'Das Rad anschubsen', sign: 'kurbel', brass: false, reach: 2.6,
    at: { x: RAD.x, y: RAD.y, z: RAD.z + 0.6 },
    also: [
      ...[4, 7.7].flatMap((r, k) => Array.from({ length: k ? 12 : 6 }, (_, i) => { const a = (i * Math.PI) / (k ? 6 : 3); return { x: RAD.x + Math.sin(a) * r, y: RAD.y - Math.cos(a) * r, z: RAD.z + 0.6 }; })),
      ...[-4.4, 4.4].map((x) => ({ x: RAD.x + x, y: 3, z: RAD.z + 3.2 })),
    ],
  }, {
    // Der Kreis am Boden mit der Nadel. Wo die Schenkel gerade stehen, sagt griffe.ts.
    kind: 'griff', id: ZIRKELGRIFF, place: 'ort:grosser-zirkel', name: 'Der große Zirkel', verb: 'Den Zirkel drehen', sign: 'zwinge', brass: false, reach: 2.6,
    at: { x: ZIRKEL.x, y: 1.4, z: ZIRKEL.z },
    also: Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return { x: ZIRKEL.x + Math.cos(a) * ZIRKEL.r, y: 0.1, z: ZIRKEL.z + Math.sin(a) * ZIRKEL.r }; }),
  }],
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

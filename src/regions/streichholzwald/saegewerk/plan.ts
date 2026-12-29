import type { Content } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { ort } from '../ort.ts';
import { GATTER } from './gatter.ts';
import { KISTE, MAST, PROBE, STAPEL, TAUCHTOPF, TOPF } from './tauchen.ts';

/** Füße der beiden Bauten. Die Lade zeigt nach vorn, die Hölzchen fallen links daneben aus dem Werk. */
export const WERK: V3 = [-246.4, 0.6, 5], LAGER: V3 = [-228.9, 0.6, -11.5];
/** Rampe neben der Lade: Mitte in x, Anfang und Ende der Treppe auf Höhe ihrer Stufen, Ende der Plattform, Höhe über dem Boden */
const RAMPE = { x: LAGER[0] + 5.9, fuss: LAGER[2] + 5.28, oben: LAGER[2] + 8.87, ende: LAGER[2] + 12.8, hoch: 3.16 } as const;

export const plan: Content = {
  blocks: [
    { x: WERK[0], z: WERK[2], ry: 0, w: 9.9, d: 8, top: 6.3, solid: false }, // Halle, vorn offen
    { x: WERK[0], z: WERK[2], ry: 0, w: 9.2, d: 1.3, top: 2.4, solid: true }, // Rollentisch mit Gatter
    { x: WERK[0] - 6.4, z: WERK[2] - 0.05, ry: 0, w: 4.1, d: 2.1, top: 4.2, solid: true }, // Häuschen
    { x: WERK[0] - 6.2, z: WERK[2] + 3.5, ry: 0, w: 3.6, d: 5.4, top: 2, solid: true }, // Zweige auf der Kette
    { x: WERK[0] - 6.2, z: WERK[2] + 7.15, ry: 0, w: 3.8, d: 2.2, top: 1.5, solid: true }, // Zweigkasten
    { x: WERK[0] + 6.5, z: WERK[2], ry: 0, w: 3.6, d: 1.7, top: 2.8, solid: true }, // Holzkasten für die Hölzchen
    { x: MAST[0] + TOPF.x, z: MAST[2] + TOPF.z, ry: 0, w: 2 * TOPF.r, d: 2 * TOPF.r, top: 1.1, solid: true }, // Tauchtopf
    { x: MAST[0] + KISTE.x, z: MAST[2] + KISTE.z, ry: 0, w: KISTE.breit, d: KISTE.breit, top: 1.4, solid: true }, // Hölzchen vor dem Topf
    { x: MAST[0], z: MAST[2], ry: 0, w: 0.5, d: 0.5, top: 6.5, solid: true }, // sein Kran
    { x: WERK[0] - 6.9, z: WERK[2] - 2.75, ry: 0, w: 4.2, d: 2.4, top: 1.5, solid: true }, // wartendes Holz
    { x: WERK[0] + 0.4, z: 12.6, ry: 0, w: 7, d: 2.7, top: 1.59, solid: true }, // Stammlager
    { x: STAPEL[0], z: STAPEL[1], ry: 0, w: 3.5, d: 1.6, top: 1.4, solid: true }, // Holzstapel
    { x: LAGER[0], z: LAGER[2], ry: 0, w: 9, d: 13, top: 6.2, solid: true }, // Hülse
    { x: LAGER[0], z: LAGER[2] + 10.9, ry: 0, w: 8.7, d: 8.8, top: 6, solid: true }, // Laufrost und offene Lade
  ],
  decks: [
    { area: { x: WERK[0], z: WERK[2], ry: 0, w: 9.5, d: 7.6 }, height: () => WERK[1] + 0.32 },
    {
      area: { x: RAMPE.x, z: (RAMPE.fuss + RAMPE.ende) / 2, ry: 0, w: 1.5, d: RAMPE.ende - RAMPE.fuss },
      height: (_, z) => LAGER[1] + RAMPE.hoch * Math.min(1, Math.max(0, (z - RAMPE.fuss) / (RAMPE.oben - RAMPE.fuss))),
    },
  ],
  walk: {
    nodes: { halle: [WERK[0] + 1.6, WERK[2] + 2.6], treppe: [RAMPE.x, RAMPE.fuss - 0.6], rampe: [RAMPE.x, RAMPE.oben + 1.6] },
    links: [
      { a: 'sägehof', b: 'halle', mid: [[WERK[0] + 1.6, 9.8]] },
      // Vorn um die offene Lade herum
      { a: 'sägehof', b: 'treppe', mid: [[-236, 10], [-233.5, 6.8], [-221.8, 6.4], [-221.5, 1], [-221.5, RAMPE.fuss - 0.6]] },
      { a: 'treppe', b: 'rampe' },
    ],
  },
  things: [{
    kind: 'griff', id: TAUCHTOPF, place: 'ort:span', name: 'Tauchtopf', verb: 'Hölzchen eintauchen', sign: 'streichholz', brass: false, reach: 1.3,
    at: { x: MAST[0] + TOPF.x, y: MAST[1] + 0.6, z: MAST[2] + TOPF.z + TOPF.r + 0.15 },
    also: [{ x: MAST[0] + TOPF.x, y: MAST[1] + 1.2, z: MAST[2] + TOPF.z }, { x: MAST[0] + PROBE.x, y: MAST[1] + 1.8, z: MAST[2] + PROBE.z }],
  }, {
    // Vorn an der Säge; von fern trifft man eher das große Sägerad auf dem Dach.
    kind: 'griff', id: GATTER, place: 'ort:span', name: 'Große Säge', verb: 'Die Säge schnurren lassen', sign: 'säge', brass: false, reach: 1.5,
    at: { x: WERK[0], y: WERK[1] + 2.2, z: WERK[2] + 0.7 },
    also: [{ x: WERK[0] - 1.9, y: WERK[1] + 2, z: WERK[2] + 0.4 }, { x: WERK[0] + 1.9, y: WERK[1] + 2, z: WERK[2] + 0.4 }, { x: WERK[0], y: WERK[1] + 1, z: WERK[2] + 0.9 }, { x: WERK[0], y: WERK[1] + 8.05, z: WERK[2] }],
  }],
  places: [
    // Etwas links der Mitte: Auf dem Handy soll der Anfang der Kette ganz ins Bild.
    ort('span', 'Sägewerk Span', 'Dicke Zweige rein, dünne Hölzchen raus. Jedes ist angeblich zu kurz.', 'säge', [WERK[0] - 2, 4, WERK[2]], 1),
    ort('schublade', 'Holzlager Schublade', 'Eine Schachtel voll Hölzer, die Lade steht tagsüber offen. Bitte nicht an der Seite reiben.', 'streichholz', [LAGER[0], 4.6, LAGER[2] + 4], 2, 30),
  ],
};

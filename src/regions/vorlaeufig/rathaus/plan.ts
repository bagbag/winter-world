import type { Rect } from '../../../world/layout.ts';
import type { Block, Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { BETT, HALL, LAKE, PIER, PORTAL, SAND, STAGE, STAND, STEG, VISE, from, pierFloor, portalFloor } from './lage.ts';
import { ganz } from '../../umriss.ts';
import { BRUNNEN } from './brunnen.ts';

type Spot = { readonly x: number; readonly z: number; readonly ry: number };
/** Rechteck in einem Bauwerk, lokal angegeben */
const part = (s: Spot, x: number, z: number, w: number, d: number): Rect => {
  const [u, v] = from(s, x, z);
  return { x: u, z: v, ry: s.ry, w, d };
};
const solid = (r: Rect, top: number): Block => ({ ...r, top, solid: true });
const hall: Spot = { ...HALL, ry: 0 }, vise: Spot = { ...VISE, ry: 0 }, pier: Spot = { ...PIER, ry: 0 };
/** Podest und Treppe der Bühne, lokal */
const stairs = { x: 4.06, z: 0.3, w: 1.16, d: 1.2 } as const, inStage = (x: number, z: number): number => (x - STAGE.x) * Math.cos(STAGE.ry) - (z - STAGE.z) * Math.sin(STAGE.ry);
const west = STEG.float[0] - 0.4;

export const plan: Content = {
  // Fassade und Stube baut fassade.ts. Der Umriss ist der einzige Teil, in dem man verschwinden kann: das Bett.
  houses: [{ key: 'amtsstube', name: 'Amtsstube', shell: 'eigen', role: 'wohn', x: HALL.x + BETT.x, z: HALL.z + BETT.z, ry: -Math.PI / 2, w: BETT.d, d: BETT.w, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true }],
  blocks: [
    solid(part(hall, -4.4, 0.1, 6, 0.6), 11.3), solid(part(hall, 4.4, 0.1, 6, 0.6), 7.8), // Fassade links und rechts vom Portal
    solid(part(STAGE, 0, 0, 7, 4.2), 0.8), solid(part(STAGE, 0, -2.2, 7, 0.4), 4.7),
    solid(part(STAND, 0, -0.7, 7, 3.2), 2.2),
    solid(part(vise, 3, 0, 7.6, 9.4), 3.4), solid(part(vise, -3.6, 0, 2.8, 1.4), 17.6), solid(part(vise, -7.85, 0, 2.5, 5.8), 15.9),
    solid({ x: 292.6, z: 204.6, ry: 0.75, w: 3.2, d: 7 }, 8.2), // Stiefel
    solid({ x: LAKE.x - 19.1, z: LAKE.z + 0.2, ry: 0, w: 8, d: 3.8 }, 3.8), // Leimflasche
    // Wartehäuschen: drei Wände, vorn offen
    solid(part(pier, 0.5, -2.25, 3.2, 0.15), 2.6), solid(part(pier, -1, -1.5, 0.15, 1.5), 2.6), solid(part(pier, 2, -1.5, 0.15, 1.5), 2.6), solid({ ...SAND, w: 4.5, d: 3.7 }, 1.7),
  ],
  decks: [
    { area: part(hall, 0, (PORTAL.front + PORTAL.back) / 2, 2.2, PORTAL.front - PORTAL.back), height: (_x, z) => portalFloor(z - HALL.z) },
    { area: part(hall, 4.55, -2.9, 4.7, 5), height: () => 0.14 },
    { area: part(STAGE, 0, 0, 7, 4.2), height: () => 0.8 },
    { area: part(STAGE, stairs.x, stairs.z, stairs.w, stairs.d), height: (x, z) => 0.6 - 0.2 * Math.min(2, Math.max(0, Math.floor((inStage(x, z) - 3.61) / 0.34))) },
    { area: part(pier, 0.3, 0, 6.6, 5.4), height: () => STEG.deck },
    // Lineal und Floß in einem Stück, so breit wie das Floß; neben dem schmalen Lineal ist nur Wasser.
    { area: part(pier, (west + STEG.head) / 2, 0, STEG.head - west, 4.9), height: (x) => pierFloor(x - PIER.x) },
  ],
  walk: {
    nodes: {
      band: [270, 137.2], brunnen: [266.3, 142.6], portal: [270, 133.5], stube: [272.5, 127.6], tribuene: [275.4, 141.6], pult: from(STAGE, 1.7, -0.3), aufgang: from(STAGE, 5.3, 0.3),
      seeufer: [287, 195.3], antritt: [336.5, 203.6], aufzug: [342.6, 205.2],
      warten: [199.2, 160.3], faehranleger: [180.6, 161],
    },
    links: [
      { a: 'festplatz', b: 'brunnen', mid: [[258, 145]] }, { a: 'brunnen', b: 'band', mid: [[267.2, 139.4]] }, { a: 'band', b: 'tribuene' }, { a: 'tribuene', b: 'festtor', mid: [[277.4, 143.3]] },
      { a: 'band', b: 'aufgang' }, { a: 'aufgang', b: 'pult' },
      // Am Band vorbei, durch das Portal und hinten herum in die Amtsstube
      { a: 'band', b: 'portal', mid: [[266.7, 136.2], [267, 134.2]] }, { a: 'portal', b: 'stube', mid: [[270, 127.7]] }, { a: 'stube', b: 'tür:amtsstube', mid: [[274.2, 128.4]] },
      { a: 'see', b: 'seeufer' }, { a: 'zwinge', b: 'antritt' }, { a: 'antritt', b: 'aufzug', mid: [[338.5, 205.2]] },
      { a: 'ufer', b: 'warten', mid: [[203, 160]] }, { a: 'warten', b: 'faehranleger', mid: [[195, 160.2], [182.6, 160.2]] },
    ],
  },
  places: [
    ganz(place('rathaus', 'Rathaus (vorläufig)', 'Vorn Prunk, hinten Pappe. Die Bürgermeisterin wohnt dazwischen.', 'haus', [HALL.x, 6, HALL.z], 1), [262, 278], [0, 16.3], [123.8, 133.1]),
    ganz(place('schraubzwinge', 'Schraubzwinge', 'Hält alles zusammen. Bitte nicht drehen.', 'zwinge', [VISE.x, 9, VISE.z], 1), [335.8, 352], [0, 19.2], [195, 205]),
    ganz(place('leimsee', 'Leimsee', 'Betreten verboten. Ein Stiefel hat es nicht gelesen.', 'schild', [LAKE.x, 2, LAKE.z], 2), [275.9, 304], [0, 7.5], [196, 214]),
    ganz(place('fähranleger', 'Fähranleger', 'Abfahrt: wenn sie da ist. Ankunft: ebenso.', 'boot', [PIER.x, 1, PIER.z], 2), [195, 201.6], [0, 3.3], [157, 163]),
  ],
  // Oben der Griff mit seinem Messingring, unten das Schild, das es verbietet
  things: [{
    // Mitte und Rand der Zeichnung
    kind: 'griff', id: 'ding:badebrunnen', place: 'ort:rathaus', name: 'Der gezeichnete Brunnen', verb: 'Den Brunnen sprudeln lassen', sign: 'schild', brass: false, reach: 1.3,
    at: { x: BRUNNEN.x, y: 0.5, z: BRUNNEN.z }, also: Array.from({ length: 6 }, (_, i) => ({ x: BRUNNEN.x + 1.5 * Math.cos((i * Math.PI) / 3), y: 0.15, z: BRUNNEN.z + 1.5 * Math.sin((i * Math.PI) / 3) })),
  }, {
    kind: 'griff', id: 'ding:papprathaus', place: 'ort:rathaus', name: 'Kuckuck im Rathaus', verb: 'Ans Rathaus klopfen', sign: 'uhr', brass: false, reach: 3.2,
    at: { x: HALL.x, y: 7, z: HALL.z + 2.4 }, also: [[-5, 3], [-5, 7], [5, 3], [0, 3.4], [-5.4, 11], [0, 10]].map(([x, y]) => ({ x: HALL.x + x!, y: y!, z: HALL.z + 2.4 })),
  }, { kind: 'griff', id: 'ding:schraubzwinge', place: 'ort:schraubzwinge', name: 'Schraubzwinge', verb: 'An der Zwinge drehen', sign: 'zwinge', at: { x: VISE.x + 3.2, y: 13.4, z: VISE.z + 1.2 }, also: [{ x: VISE.x + 4.7, y: 3, z: VISE.z + 5.3 }], reach: 2.2, brass: true }],
};

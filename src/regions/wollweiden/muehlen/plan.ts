import { clamp } from '../../../core/math.ts';
import type { Content, Deck } from '../../contract.ts';
import type { Rect } from '../../../world/layout.ts';
import { place, von, wohnung } from '../ort.ts';
import { MÜHLEN } from './zustand.ts';
import { DECK, LAND, STEG, X0, X1, Z1 } from './masse.ts';
import { ganz } from '../../umriss.ts';

/** Fläche im Modell des Mehlstegs auf den Tisch gelegt; `height` bekommt den Abstand von der Kaikante. */
const pier = (x0: number, x1: number, z0: number, z1: number, height: (out: number) => number): Deck =>
  ({ area: { x: STEG.x + (z0 + z1) / 2, z: STEG.z - (x0 + x1) / 2, ry: STEG.ry, w: x1 - x0, d: z1 - z0 }, height: (x) => STEG.y + height(x - STEG.x) });

/** Die drei Mühlen auf ihren Fundamenten; `y` ist das Gelände darunter */
const RITSCH = [-190, 122, 0.22] as const, RATSCH = [-175, 126, 0.04] as const, RUTSCH = [-158, 124, -0.16] as const;
const inRitsch = von(...RITSCH), inRatsch = von(...RATSCH), inRutsch = von(...RUTSCH);
const area = (p: ReturnType<typeof von>, ry: number, x: number, z: number, w: number, d: number): Rect => { const [cx, cz] = p(x, z); return { x: cx, z: cz, ry, w, d }; };
/** Ratschs Stiege: sieben Stufen von vorn nach hinten hinauf zum Mahlboden */
const stiege = (x: number, z: number): number => {
  const lz = (x - RATSCH[0]) * Math.sin(RATSCH[2]) + (z - RATSCH[1]) * Math.cos(RATSCH[2]);
  return 1.62 + 0.265 * clamp(Math.floor((4.99 - lz) / 0.38), 0, 6);
};
/** Rutschs Knopf: Boden im Fingerhut, Mulde, Rand, davor zwei Stufen und die Wiese */
const knopf = (x: number, z: number): number => { const r = Math.hypot(x - RUTSCH[0], z - RUTSCH[1]); return 1 + (r < 3.75 ? 0.42 : r < 4.85 ? 0.3 : r < 5.45 ? 0.44 : r < 6 ? 0.28 : r < 6.6 ? 0.14 : 0); };

/** Grundflächen zu den Bauwerken in index.ts */
export const plan: Content = {
  blocks: [
    { x: -190, z: 122, ry: 0.22, w: 7.2, d: 7.2, top: 13.6, solid: true },
    { x: -175, z: 126.4, ry: 0.04, w: 7.6, d: 7.8, top: 11.3, solid: true },
    { x: -157.2, z: 124.4, ry: -0.16, w: 9.2, d: 11.6, top: 11.9, solid: true },
    { x: -182.5, z: 131.2, ry: 0.15, w: 2.8, d: 0.9, top: 4.7, solid: true },
    { x: -136.75, z: 141.35, ry: STEG.ry, w: 5.5, d: 3.4, top: 4.1, solid: true },
  ],
  // Treppe vor Steg: Wo sich Flächen überdecken, gilt die erste.
  decks: [
    pier(0.94, 2.3, 0.05, 5.7, (out) => LAND + (DECK - LAND) * clamp(out / 5.65)),
    pier(X0, X1, 0.05, Z1, () => DECK),
    pier(-4.7, 3.9, -6.3, 0.05, () => LAND),
    { area: area(inRitsch, RITSCH[2], 0, 1.1, 3, 4.6), height: () => 1.187 },
    { area: area(inRatsch, RATSCH[2], -1.36, 3.66, 1, 2.66), height: stiege },
    { area: area(inRatsch, RATSCH[2], 0, 0.1, 4.6, 4.46), height: () => 3.39 },
    { area: area(inRutsch, RUTSCH[2], -0.6, 6.05, 1.8, 1.1), height: knopf },
    { area: area(inRutsch, RUTSCH[2], 0, 0, 7.7, 11), height: knopf },
  ],
  // Wanda wohnt oben. Wer durch die Tür geht, steht am Fuß der Leiter.
  houses: [wohnung('rutsch', 'Rutsch, oben', RUTSCH, [-0.6, 2.5], 5, 5)],
  walk: {
    nodes: {
      hof: [-182, 134.6], windtafel: [-182.2, 133], ritsch: [-189, 127.2], ratsch: [-174.8, 132.3], rutsch: [-160.6, 131.6],
      stegkopf: [-134, 138.38], treppe: [-126.8, 138.38], stegbank: [-120.2, 138.3], mehlsteg: [-122.5, 140.4],
    },
    links: [
      { a: 'mühlweg', b: 'hof' }, { a: 'hof', b: 'windtafel' }, { a: 'hof', b: 'ritsch', mid: [[-187.5, 132]] }, { a: 'hof', b: 'ratsch' }, { a: 'ratsch', b: 'rutsch', mid: [[-167, 133.6]] },
      { a: 'rutsch', b: 'stegkopf', mid: [[-158, 134.4], [-148, 137], [-136.5, 137.3]] },
      { a: 'tür:rutsch', b: 'rutsch', mid: [inRutsch(-1.1, 5), inRutsch(-1.45, 6.4)] },
      { a: 'stegkopf', b: 'treppe' }, { a: 'treppe', b: 'mehlsteg' }, { a: 'mehlsteg', b: 'stegbank', mid: [[-121.2, 138]] },
    ],
  },
  // Nabe und Flügel, darunter die Mühle selbst
  things: [{ um: inRitsch, name: 'Ritsch', hoch: 11.3 }, { um: inRatsch, name: 'Ratsch', hoch: 10.6 }, { um: inRutsch, name: 'Rutsch', hoch: 10 }].map(({ um, name, hoch }, i) => {
    const an = (x: number, y: number, z: number) => { const [px, pz] = um(x, z); return { x: px, y, z: pz }; };
    return { kind: 'griff' as const, id: MÜHLEN[i]!, place: 'ort:muehlen' as const, name, verb: 'Die Mühle anpusten', sign: 'windmühle' as const, brass: false, reach: 2.4, at: an(0, hoch, 4), also: [an(-3, hoch, 4), an(3, hoch, 4), an(0, hoch + 3, 4), an(0, hoch - 3.4, 4), an(-2.2, hoch - 2.4, 4), an(2.2, hoch - 2.4, 4), an(-2.2, hoch + 2.4, 4), an(2.2, hoch + 2.4, 4)] };
  }),
  places: [
    ganz(place('muehlen', 'Ritsch, Ratsch und Rutsch', 'Drei Mühlen, drei Meinungen über den Wind.', 'windmühle', [-175, 6, 126], 1), [-194.3, -151.6], [0.3, 14.4], [117.6, 131.7]),
    ganz(place('mehlsteg', 'Mehlsteg', 'Hier fährt das Mehl zur See. Bitte nicht pusten.', 'schiff', [-136, 1, 140], 2), [-142, -130], [-1, 4.1], [135, 145]),
  ],
};

import { clamp } from '../../../core/math.ts';
import type { Block, Content, HousePlan } from '../../contract.ts';
import { blocks as naht } from '../../naehte/glut/lage.ts';
import { blockAt, ort } from '../lage.ts';
import { BANK, GABELN, GLOCKE, LATERNEN, RAMPE, STEIGE, STEIG_Y, STREUKISTE, TASSE, TEEKANNE, TOPF, WARTETOPF, WEGWEISER, type Steig } from './lage.ts';
import { ganz } from '../../umriss.ts';

const haus = (at: typeof TASSE | typeof TEEKANNE | typeof TOPF, key: string, name: string, hue: number): HousePlan => ({ ...at, key, name, floors: 1, style: 'putz', hue, roof: 0, gable: false, role: 'wohn', shell: 'eigen' });
const steig = (s: Steig) => ({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, ry: 0, w: s.x1 - s.x0, d: s.z1 - s.z0 });
const pfosten = (p: { readonly x: number; readonly z: number }, w = 0.5): Block => ({ x: p.x, z: p.z, ry: 0, w, d: w, top: 2.9, solid: true });

/** Acht Stellen am Glas, die erste vorn */
const klopfen = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return { x: GLOCKE.x + 6.5 * Math.sin(a), y: 2.6, z: GLOCKE.z + 6.5 * Math.cos(a) }; });

/** Halt, Geschirrhausen und Frühlingsglocke. Bauwerke dazu in build.ts. */
export const land: Content = {
  houses: [haus(TEEKANNE, 'teekanne', 'Teekanne', 0.48), haus(TASSE, 'henkeltasse', 'Henkeltasse', 0.6), haus(TOPF, 'blumentopf', 'Blumentopf', 0.12)],
  blocks: [
    ...naht,
    ...STEIGE.map((s): Block => ({ ...steig(s), top: STEIG_Y, solid: false })),
    blockAt(WARTETOPF, 0, 0, 2.8, 1.8, 3.2), blockAt(BANK, 0, 0, 2.6, 0.7, 2.4),
    // Zwei Achtelkreuze ergeben die runde Glocke.
    ...[0, 1, 2, 3].map((i) => blockAt(GLOCKE, 0, 0, GLOCKE.r * 2, GLOCKE.r * 0.83, 10.4, (i * Math.PI) / 4)),
    // Rümpfe mit Dach; bei der Kanne auch Tülle und Henkel
    blockAt(TEEKANNE, 0.35, 0, 6.8, 2.6, 4.3), blockAt(TEEKANNE, 0, 0, 4.2, 4.2, 4.3), blockAt(TASSE, 0, 0, 4.2, 4.2, 3.6), blockAt(TOPF, 0, 0, 4.2, 4.2, 4.2),
    ...GABELN.map((g) => pfosten(g)), ...LATERNEN.map((l) => pfosten(l)), pfosten(WEGWEISER, 0.3), blockAt(STREUKISTE, 0, 0, 1.5, 0.9, 0.9),
  ],
  decks: STEIGE.map((s) => ({ area: steig(s), height: (x: number) => STEIG_Y * clamp((s.ramp === 'x1' ? s.x1 - x : x - s.x0) / RAMPE) })),
  walk: {
    nodes: { anger: [281.4, -118.2], glocke: [268, -114.4] },
    links: [
      { a: 'halt', b: 'anger', mid: [[285, -134]] }, { a: 'anger', b: 'landstraße', mid: [[281, -116], [277, -111.2]] }, { a: 'anger', b: 'glocke', mid: [[274.6, -115.2]] },
      { a: 'tür:teekanne', b: 'anger' }, { a: 'tür:henkeltasse', b: 'anger' }, { a: 'tür:blumentopf', b: 'anger', mid: [[286.6, -124.2]] },
    ],
  },
  // Rundum am Glas, zuerst vorn am Schild
  things: [{ kind: 'griff', id: 'ding:frühling', place: 'ort:frühlingsglocke', name: 'Der Frühling', verb: 'Ans Glas klopfen', sign: 'glocke', at: klopfen[0]!, also: klopfen.slice(1), reach: 2.4, brass: false }],
  places: [ganz(ort('frühlingsglocke', 'Frühlingsglocke', 'Drinnen ist seit Jahren April. Weitergesagt hat es noch niemand.', 'glocke', [GLOCKE.x, GLOCKE.z], 5, 1, 26), [262, 274], [0, 11.1], [-127.4, -115.6])],
};

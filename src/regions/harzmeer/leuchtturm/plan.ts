import { clamp } from '../../../core/math.ts';
import type { Content, HousePlan } from '../../contract.ts';
import { place } from '../ort.ts';
import { TURMSPITZE } from './dienst.ts';
import { GALLERY_Y, HORN, HUT, HUT_DOOR, TOWER, atHut } from './masse.ts';
import { ganz } from '../../umriss.ts';

const [x, y, z] = TOWER;
/** Selbst gebaut. Der Kasten sitzt so, dass die Haustür auf die gezeichnete fällt; die Grundflächen stehen in `blocks`. */
const home = (key: string, name: string, at: readonly [number, number], w: number, d: number, ry = 0): HousePlan => ({ key, name, x: at[0], z: at[1], ry, w, d, floors: 1, style: 'holz', hue: 0, roof: 0, gable: true, role: 'wohn', shell: 'eigen' });
const [px, pz] = atHut(0, 1.95), [sx, sz] = atHut(0, 2.95);

export const plan: Content = {
  houses: [home('wärterhaus', 'Wärterhaus Quast', atHut(HUT_DOOR[0], HUT_DOOR[1] - 1.9), 2.2, 3.2, HUT.ry), home('turm', 'Im Leuchtturm', [x, z], 6.6, 6.6)],
  decks: [
    // Galerie: Darunter geht niemand, der Fuß des Turms ist breiter. Dann die Stufen zur Turmtür, Vorplatz und Stufe am Wärterhaus.
    { area: { x, z, ry: 0, w: 6.4, d: 6.4 }, height: () => y + GALLERY_Y },
    { area: { x, z: z + 4.35, ry: 0, w: 1.6, d: 2.3 }, height: (_x, q) => y + 0.86 * clamp((z + 5.5 - q) / 1.1) },
    { area: { x: px, z: pz, ry: HUT.ry, w: 3.4, d: 1.6 }, height: () => y + 0.34 },
    { area: { x: sx, z: sz, ry: HUT.ry, w: 1.2, d: 0.4 }, height: () => y + 0.16 },
  ],
  blocks: [
    { x, z, ry: 0, w: 8.9, d: 8.9, top: 19.5, solid: true },
    { x: HUT.at[0], z: HUT.at[2] + 0.25, ry: HUT.ry, w: 3.8, d: 5.6, top: 4, solid: true },
  ],
  walk: {
    nodes: { tuer: [x, z + 5.6], stube: [x - 6.5, z + 4.1], korb: [x + 5.6, z + 0.4], strand: [x + 1, z + 10], anleger: [126, 184] },
    links: [{ a: 'tür:turm', b: 'tuer' }, { a: 'tür:wärterhaus', b: 'stube', mid: [atHut(-0.1, 2.05), atHut(-0.1, 3.4)] }, { a: 'tuer', b: 'stube', mid: [[x - 3, z + 5.4]] }, { a: 'tuer', b: 'korb', mid: [[x + 1.6, z + 6.2], [x + 4.2, z + 6.2], [x + 5.2, z + 4.6]] }, { a: 'tuer', b: 'strand' }, { a: 'korb', b: 'anleger', mid: [[x + 6.2, z - 4.5], [x + 2.2, z - 8.6]] }, { a: 'stube', b: 'sandsteg' }],
  },
  // Der Trichter neben der Turmtür. Oben am Geländer hört ihn sonst nur Quast.
  things: [{ kind: 'griff', id: 'ding:nebelhorn', place: 'ort:leuchtturm', name: 'Nebelhorn', verb: 'Ins Nebelhorn tuten', sign: 'leuchtturm', at: { x: x + HORN[0], y: y + 1.7, z: z + HORN[1] + 1.5 }, also: [{ x: x + HORN[0] + 1.1, y: y + 1.7, z: z + HORN[1] + 0.3 }], reach: 2, brass: true },
    // Von allen vier Seiten, vor dem Löffel und der Kerze
    { kind: 'griff', id: TURMSPITZE, place: 'ort:leuchtturm', name: 'Turmspitze', verb: 'Oben anklopfen', sign: 'leuchtturm', at: { x, y: y + 18, z: z + 4.7 }, also: [{ x: x + 4.7, y: y + 18, z }, { x, y: y + 18, z: z - 4.7 }, { x: x - 4.7, y: y + 18, z }], reach: 2.6, brass: false }],
  places: [ganz(place('leuchtturm', 'Leuchtturm Docht', 'War vermutlich schon länger da.', 'leuchtturm', [x, y + 9, z], 1, 32, -0.3), [114.7, 131.9], [-6.7, 17.1], [190.9, 207])],
};

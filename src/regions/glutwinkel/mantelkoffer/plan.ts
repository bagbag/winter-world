import type { Content } from '../../contract.ts';
import { blockAt, ort } from '../lage.ts';
import { BODEN, D, DICK, H, HAELFTE, KOFFER, LAGE, LEINE, NAEHKISTE, P, TAFEL, THEKE, W, inH, inT, type Seite } from './masse.ts';
import { ganz } from '../../umriss.ts';

/** Eine Hälfte ist innen begehbar. Fest sind nur Rückwand und Seiten. */
const haelfte = (s: Seite) => {
  const { u, v, ry } = HAELFTE[s], wand = (x: number, z: number, w: number, d: number) => blockAt(LAGE, ...inH(s, x, z), w, d, H, ry);
  return [blockAt(LAGE, u, v, W, D, H, ry, false), wand(0, (DICK - D) / 2, W, DICK), wand((DICK - W) / 2, 0, DICK, D), wand((W - DICK) / 2, 0, DICK, D)];
};
const boden = (s: Seite) => { const [x, z] = inT(s, 0, 0); return { area: { x, z, ry: LAGE.ry + HAELFTE[s].ry, w: W - 0.3, d: D }, height: () => LAGE.y + BODEN }; };
export const plan: Content = {
  blocks: [...haelfte('links'), ...haelfte('rechts'), blockAt(LAGE, ...THEKE, 1.9, 0.6, 0.8), blockAt(LAGE, ...KOFFER, 1.5, 1.1, 1.6), blockAt(LAGE, ...TAFEL, 1.3, 0.4, 1.5), blockAt(LAGE, ...NAEHKISTE, 0.8, 0.8, 0.4, 0, false), blockAt(LAGE, ...LEINE, 0.3, 0.3, 3)],
  decks: [boden('links'), boden('rechts')],
  walk: { nodes: { hof: P(0, 4.3) }, links: [{ a: 'hof', b: 'landstraße', mid: [P(8, 4.3), [250, -117.4], [257, -113.8]] }] },
  things: [{ kind: 'griff', id: 'ding:garderobenglocke', place: 'ort:mantelkoffer', name: 'Glocke der Garderobe', verb: 'Klingeln', sign: 'glocke', at: { x: P(0.55, 2.1)[0], y: LAGE.y + 1.07, z: P(0.55, 2.1)[1] }, reach: 1.1, brass: true }],
  places: [ganz(ort('mantelkoffer', 'Garderobe im Mantelkoffer', 'Hier gibt man seinen Mantel ab und bekommt einen anderen.', 'schild', [LAGE.x, LAGE.z], 2.5, 1, 20), [213.7, 226], [0.5, 8], [-121.5, -114.2])],
};

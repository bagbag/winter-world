import type { RegionPlan } from '../contract.ts';
import { blocks, decks, walk } from './land/plan.ts';
import { BRÜCKE, stepY } from './muehlen/masse.ts';
import { plan as muehlen } from './muehlen/plan.ts';
import { place } from './ort.ts';
import { land, plots } from './plots.ts';
import { plan as schafweide } from './schafweide/plan.ts';
import { plan as spinnerei } from './spinnerei/plan.ts';
import { ganz } from '../umriss.ts';

/** Knäuelberge und Nadelbrücke gehören zur Landschaft, dazu die Wege von Areal zu Areal. */
export const plan: RegionPlan = {
  key: 'wollweiden', plots, budget: land,
  blocks: [
    { x: -325, z: 184, ry: 0.2, w: 16.8, d: 16.4, top: 21.4, solid: true },
    { x: -305, z: 192, ry: -0.3, w: 13.6, d: 13.6, top: 13.7, solid: true },
    { x: -289.5, z: 186, ry: 0.35, w: 11.8, d: 11.6, top: 10.8, solid: true },
    ...blocks,
  ],
  decks: [...decks, { area: { x: BRÜCKE.x, z: BRÜCKE.z, ry: BRÜCKE.ry, w: 2 * BRÜCKE.foot, d: 2.1 }, height: (x, z) => BRÜCKE.y + stepY((x - BRÜCKE.x) * Math.cos(BRÜCKE.ry) - (z - BRÜCKE.z) * Math.sin(BRÜCKE.ry)) }],
  walk: {
    nodes: { 'brücke-nord': [-200, 169.2], 'brücke-süd': [-200, 187.6], weideweg: [-230.8, 176], ...walk.nodes },
    links: [
      // Der einzige Fußweg über den Ring: bei (-232, 156)
      { a: 'dorf-süd', b: 'weideweg', mid: [[-232, 152.5], [-231.6, 160]] }, { a: 'weideweg', b: 'weidetor' },
      { a: 'weidetor', b: 'brücke-nord', mid: [[-221, 177], [-206, 169], [-202, 167.4], [-200, 167.6]] },
      { a: 'brücke-nord', b: 'brücke-süd' },
      ...walk.links,
    ],
  },
  places: [
    ganz(place('knaeuelberge', 'Die Knäuelberge', 'Drei Gipfel, ein Faden. Bitte nicht daran ziehen.', 'garn', [-318, 12, 188], 1), [-337.5, -294.7], [0.4, 24.9], [171.5, 202.3]),
    ganz(place('nadelbruecke', 'Nadelbrücke', 'Jemand hat mitten in der Reihe aufgehört. Sie trägt trotzdem.', 'brücke', [BRÜCKE.x, 3, BRÜCKE.z], 2), [-202.6, -197.3], [0.6, 5.2], [168.9, 187.9]),
    ganz(place('hoher-huegel', 'Der hohe Hügel', 'Zwirn zählt jeden Abend vierzehn. Der Hügel atmet und zählt nicht mit.', 'garn', [-272, 10, 203], 2), [-290, -253], [4, 14], [196, 214]),
  ],
  districts: { 'wollweiden/muehlen': muehlen, 'wollweiden/schafweide': schafweide, 'wollweiden/spinnerei': spinnerei },
};

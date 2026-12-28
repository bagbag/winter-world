import type { XZ } from '../../core/path.ts';
import type { RegionPlan } from '../contract.ts';
import { klein } from '../plot.ts';
import { plan as baumschule } from './baumschule/plan.ts';
import { plan as feuerwache } from './feuerwache/plan.ts';
import { plan as kalterOfen } from './kalter-ofen/plan.ts';
import { plan as kragenknopf } from './kragenknopf/plan.ts';
import { land } from './land/plan.ts';
import { plots } from './plots.ts';
import { plan as saegewerk } from './saegewerk/plan.ts';

/** Kleines zwischen den Arealen: Lage, Drehung und Halbmesser, den der Wald frei lässt */
export type Kleines = { readonly art: 'abgebrannt' | 'mützen' | 'flamme' | 'sonne'; readonly x: number; readonly z: number; readonly ry: number; readonly r: number };
export const kleines: readonly Kleines[] = [
  // Fund 7, am Fuß der Schwefelhöhe
  { art: 'abgebrannt', x: -248.6, z: -9, ry: 0.4, r: 3 },
  { art: 'mützen', x: -243.4, z: -22, ry: 0.5, r: 3 },
  { art: 'flamme', x: -130, z: -9.4, ry: 0.5, r: 1.6 },
  { art: 'sonne', x: -237.6, z: -31.6, ry: 0.2, r: 1.6 },
];
/** Der Hang der Schwefelhöhe schräg hinab, damit der Weg nirgends steiler wird als eine Treppe */
const HANG: readonly XZ[] = [[-260.6, -17], [-259.4, -15.6], [-258.4, -13.5], [-257, -10], [-255.8, -6.5], [-255.7, -4.4], [-254.8, -3]];

export const plan: RegionPlan = {
  ...land, key: 'streichholzwald', plots,
  /** Höchstens 15.000 der Dreiecke gehören dem Fernbild, der Rest läuft über `near`. */
  budget: { ...klein, lamps: 12 },
  /** Späne aus dem Sägewerk: Man sieht jedem Weg an, woher er kommt. */
  trail: { color: 0xc39a5e, width: 1.5 },
  walk: {
    nodes: { halt: [-240, -33.2], 'hangfuß': [-251.8, -2.2], waldweg: [-240, -18], /** Hier quert der Schulweg die Landstraße zur Baumschule. */ schulweg: [-155.2, 5.4], ...land.walk?.nodes },
    links: [
      { a: 'wache', b: 'hangfuß', mid: HANG },
      { a: 'hangfuß', b: 'waldweg', mid: [[-248, -3.4], [-242, -6]] },
      { a: 'waldweg', b: 'halt', mid: [[-239.4, -29]] },
      // Zwischen Leistenstapeln und Lager hindurch
      { a: 'waldweg', b: 'sägehof', mid: [[-236.7, -8], [-235.3, -1], [-235.3, 7.4], [-236, 10]] },
      { a: 'sägehof', b: 'waldstraße', mid: [[-236, 10], [-233, 13.4]] },
      { a: 'waldstraße', b: 'ofen', mid: [[-223.4, 26], [-222.8, 31]] },
      ...(land.walk?.links ?? []),
    ],
  },
  districts: {
    'streichholzwald/saegewerk': saegewerk,
    'streichholzwald/baumschule': baumschule, 'streichholzwald/feuerwache': feuerwache,
    'streichholzwald/kalter-ofen': kalterOfen,
    'streichholzwald/kragenknopf': kragenknopf,
  },
};

import { ringStops } from '../../world/table/network.ts';
import type { RegionPlan } from '../contract.ts';
import { plan as bauplaetze } from './bauplaetze/plan.ts';
import { place } from './ort.ts';
import { plots } from './plots.ts';
import { plan as rathaus } from './rathaus/plan.ts';

const halt = ringStops.find((s) => s.name === 'Vorläufig')!;

export const plan: RegionPlan = {
  key: 'vorlaeufig', plots,
  // Diese Kennung fährt der Ring an.
  places: [place('vorläufig', 'Halt Vorläufig', 'Der Zug hält hier. Der Bahnsteig kommt nach.', 'bahnhof', [halt.x, 0, halt.z], 2)],
  // Wege zwischen den Arealen. Über das Gleis geht es nur neben der Straße, am Bahnübergang.
  walk: {
    nodes: {},
    links: [
      { a: 'festplatz', b: 'nordtor', mid: [[248.4, 146.8]] },
      { a: 'ufer', b: 'westtor', mid: [[218, 162.5]] },
      { a: 'suedtor', b: 'see', mid: [[247.5, 193], [284, 193]] },
      { a: 'see', b: 'osttor', mid: [[290, 193], [334, 193]] },
      { a: 'osttor', b: 'zwinge', mid: [[332.5, 196], [332.5, 203.6]] },
    ],
  },
  districts: { 'vorlaeufig/rathaus': rathaus, 'vorlaeufig/bauplaetze': bauplaetze },
};

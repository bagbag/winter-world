import type { RegionPlan } from '../contract.ts';
import { plan as bauplaetze } from './bauplaetze/plan.ts';
import { plan as land } from './land/plan.ts';
import { land as budget, plots } from './plots.ts';
import { plan as rathaus } from './rathaus/plan.ts';

export const plan: RegionPlan = {
  key: 'vorlaeufig', plots, budget, places: land.places, things: land.things!, blocks: land.blocks!, decks: land.decks!,
  // Wege zwischen den Arealen. Der Weg hinter den Gärten steht bei den Bauplätzen. Über das Gleis geht es nur am Fußgängerübergang westlich der Allee.
  walk: {
    nodes: land.walk!.nodes,
    links: [
      ...land.walk!.links,
      { a: 'festplatz', b: 'nordtor', mid: [[244.5, 146.6], [244.5, 154.2]] },
      { a: 'ufer', b: 'westtor', mid: [[218, 162.5]] },
      { a: 'osttor', b: 'zwinge', mid: [[332.5, 196], [332.5, 203.6]] },
    ],
  },
  districts: { 'vorlaeufig/rathaus': rathaus, 'vorlaeufig/bauplaetze': bauplaetze },
};

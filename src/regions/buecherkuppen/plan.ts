import type { RegionPlan } from '../contract.ts';
import { plan as bibliothek } from './bibliothek/plan.ts';
import { plan as druckerei } from './druckerei/plan.ts';
import { plan as papiermuehle } from './papiermuehle/plan.ts';
import { plots } from './plots.ts';

export const plan: RegionPlan = {
  key: 'buecherkuppen', plots,
  places: [],
  walk: {
    // Der Halt liegt nördlich des Gleises: Von dort erreicht man alles, ohne den Ring zu queren.
    nodes: { eselsohr: [-231, -134.6], kreuzung: [-246, -147] },
    links: [{ a: 'eselsohr', b: 'kreuzung' }],
  },
  districts: { 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek },
};

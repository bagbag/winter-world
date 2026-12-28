import type { RegionLife } from './contract.ts';

/** Bewohner der Regionen. Wer hier steht, steht auch in all-plans.ts. Die Stadt lebt noch in src/sim/town.ts. */
export const lives: Partial<Readonly<Record<RegionLife['key'], RegionLife>>> = {};

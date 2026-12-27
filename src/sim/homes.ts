import { houses, type House } from '../world/layout.ts';

/** Häuser der Stadt. Regionen hängen ihre hinten an `houses` an und führen einen Schlüssel mit Schrägstrich: Sie beliefern und bewohnen sie selbst. */
export const townHouses: readonly House[] = houses.filter((h) => !h.key.includes('/'));

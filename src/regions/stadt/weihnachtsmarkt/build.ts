import { MarketView } from '../../../view/market.ts';
import type { Scene } from '../../contract.ts';
import { lights } from '../lichter.ts';

export const scene: Scene = {
  build: (site) => {
    const market = new MarketView(lights(site));
    return { group: market.group, update: (w, dt) => market.update(w, dt, site.puff) };
  },
};

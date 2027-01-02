import { MarketView } from '../../../view/market.ts';
import type { Scene } from '../../contract.ts';
import { lights } from '../lichter.ts';

export const scene: Scene = {
  build: (site) => {
    const market = new MarketView(lights(site), site.g);
    return { group: market.group, update: (w, dt, eye) => market.update(w, dt, eye, site.puff) };
  },
};

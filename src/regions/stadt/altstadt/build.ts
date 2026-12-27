import type { Scene } from '../../contract.ts';
import { church } from './kirche.ts';

export const scene: Scene = {
  build: (site) => {
    const clock = church(site);
    return { group: clock.group, update: (w) => clock.set(w.hour) };
  },
};

import { Club } from '../../../view/club.ts';
import type { Scene } from '../../contract.ts';
import { lights } from '../lichter.ts';

export const scene: Scene = {
  build: (site) => {
    const club = new Club(site.world, lights(site));
    return { group: club.group, figures: club.members, update: (w, dt) => club.update(w, dt) };
  },
};

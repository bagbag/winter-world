import { Club } from '../../../view/club.ts';
import type { Scene } from '../../contract.ts';
import { shopSign } from '../ladenschild.ts';
import { lights } from '../lichter.ts';

export const scene: Scene = {
  build: (site) => {
    shopSign(site, 'club', 'Modellbauklub Kleine Welt', { bg: '#23415c' });
    const club = new Club(site.world, lights(site));
    return { group: club.group, figures: club.members, update: (w, dt) => club.update(w, dt) };
  },
};

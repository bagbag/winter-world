import { shopSign } from '../ladenschild.ts';
import type { Scene } from '../../contract.ts';
import { church } from './kirche.ts';

export const scene: Scene = {
  build: (site) => {
    const clock = church(site);
    shopSign(site, 'bäckerei', 'Bäckerei Krume', { bg: '#7a2b2b' });
    shopSign(site, 'gasthof', 'Zum Tellerrand', { bg: '#2f4a33' });
    return { group: clock.group, update: (w) => clock.set(w.hour) };
  },
};

import type { Scene } from '../../contract.ts';
import { shopSign } from '../ladenschild.ts';

export const scene: Scene = {
  build: (site) => {
    shopSign(site, 'schule', 'Alte Schule', { bg: '#4a3b2a' });
    shopSign(site, 'post', 'Postamt', { bg: '#d2a23a', fg: '#2a2118' });
    return null;
  },
};

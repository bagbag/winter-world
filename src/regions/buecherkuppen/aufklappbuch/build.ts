import { griff } from '../../../sim/griffe.ts';
import type { Scene } from '../../contract.ts';
import { setzen } from '../setzen.ts';
import { aufklappbuch } from './index.ts';
import { BILD_DING, BUCH, stelle } from './masse.ts';
import { buch, lampenlicht } from './zustand.ts';

export const scene: Scene = {
  build: (site) => {
    const bau = setzen(site, aufklappbuch, BUCH);
    let hell = 0;
    // Ein warmer Fleck auf den Zuhörern, darum ein weiter, schwacher Schein über beide Seiten
    for (const [u, v, r, power] of [[19, 2, 15, 1.15], [8, 0, 28, 0.75]] as const) {
      const [x, z] = stelle(u, v);
      site.lamp({ x, z, r, color: 0xffc27a, power, on: () => hell });
    }
    return {
      update: (w, _, eye) => {
        hell = lampenlicht(w);
        bau.pose({ ...buch(w), zeit: w.time, hell: hell > 0 && w.power.level[site.q]! > 0.5, tipps: BILD_DING.map((id) => griff(w, id)), ruhig: eye.calm });
      },
    };
  },
};

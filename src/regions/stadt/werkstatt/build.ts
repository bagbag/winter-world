import { Workshop } from '../../../view/workshop.ts';
import type { Scene } from '../../contract.ts';
import { lights } from '../lichter.ts';

export const scene: Scene = {
  build: (site) => {
    const workshop = new Workshop(lights(site));
    return {
      group: workshop.group,
      update: (w, dt, eye) => {
        workshop.rider = eye.rider ?? null;
        workshop.update(w, dt, eye.camera);
      },
    };
  },
};

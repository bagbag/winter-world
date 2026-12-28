import { Workshop } from '../../../view/workshop.ts';
import type { Scene } from '../../contract.ts';
import { lights } from '../lichter.ts';
import { freude } from './freude.ts';

export const scene: Scene = {
  build: (site) => {
    const workshop = new Workshop(lights(site)), kind = freude();
    return {
      group: workshop.group,
      figures: [kind.figur],
      update: (w, dt, eye) => {
        workshop.rider = eye.rider ?? null;
        workshop.update(w, dt, eye.camera);
        kind.update(w);
      },
    };
  },
};

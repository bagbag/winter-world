import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { between } from '../../shots.ts';
import { kragenknopf } from './kragenknopf.ts';
import { HALLE } from './plan.ts';

/** Stapel hat von 5 bis 21 Uhr Dienst. */
const besetzt: Level = (w) => (between(w, 5, 21) ? dusk(w) : 0);
/** Laufkatze hochgezogen und leer. Sie darf erst laufen, wenn auf beiden Gleisen offene Wagen halten. */
const RUHE = 0.85;

export const scene: Scene = {
  build: (site) => {
    place(site, kragenknopf, HALLE, 0, besetzt).pose({ turn: RUHE });
    return null;
  },
};

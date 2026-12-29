import type { Geo } from '../view/geo.ts';

/* Kulleraugen für Sachen, die nach einem Tipp zurückschauen. Blick nach +z, die Pupille sitzt 0,1 vor der Mitte des Augapfels. */
const SCHWARZ = 0x241a16;
export const augapfel = (g: Geo): void => {
  g.ball(0.235, 0, 0, -0.03, SCHWARZ, { snow: 0, sz: 0.4 }, 10);
  g.ball(0.21, 0, 0, 0, 0xffffff, { snow: 0, sz: 0.5 }, 12);
};
export const pupille = (g: Geo): void => {
  g.ball(0.12, 0, 0, 0, SCHWARZ, { snow: 0, sz: 0.4 }, 9);
  g.ball(0.04, 0.04, 0.045, 0.045, 0xffffff, { snow: 0 }, 5);
};

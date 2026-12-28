import type { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { reihe } from './innen.ts';

/** Oberkante der Lehne zwei Bänke vor dem Platz (view/mittendrin/kirche.ts), von der Kirchenmitte aus. Die erste Maus steht fast in der Mitte. */
const LEHNE = 0.93, Z = reihe(3) + 0.235;
export const LIED: readonly V3[] = [[-1.28, LEHNE, Z], [-1.62, LEHNE, Z], [-1.45, LEHNE, Z + 0.02]];

/** Kirchenmaus mit Schal und Liedzettel, sie schaut zur Bank. Höhe etwa 0,34. */
export function maus(g: Geo): void {
  const fell = 0x9b8b7c, hell = 0xe9dccb, rosa = 0xe7a5a0;
  g.stuff = 'stoff';
  g.ball(0.085, 0, 0.09, 0, fell, { sy: 1.2 }, 12);
  g.ball(0.06, 0, 0.085, 0.04, hell, { sy: 1.2 }, 10);
  g.ball(0.075, 0, 0.235, 0.01, fell, {}, 12);
  g.ball(0.036, 0, 0.215, 0.075, hell, { sz: 1.2 }, 9);
  g.ball(0.014, 0, 0.225, 0.118, rosa, {}, 7);
  g.torus(0.056, 0.02, 0, 0.17, 0.005, 0xb3221c, { rx: Math.PI / 2 });
  g.box(0.035, 0.09, 0.016, 0.045, 0.08, 0.075, 0xb3221c, { rz: -0.15 });
  for (const s of [-1, 1]) {
    g.ball(0.058, s * 0.068, 0.305, -0.01, fell, { sz: 0.35 }, 11);
    g.ball(0.042, s * 0.068, 0.303, 0.008, rosa, { sz: 0.3 }, 10);
    g.ball(0.015, s * 0.03, 0.253, 0.074, 0x17120f, { stuff: 'lack' }, 8);
    g.ball(0.022, s * 0.055, 0.135, 0.085, fell, {}, 7);
    g.ball(0.028, s * 0.045, 0.012, 0.045, rosa, { sz: 1.6, sy: 0.6 }, 7);
  }
  g.box(0.12, 0.085, 0.006, 0, 0.1, 0.112, 0xf8f1e2, { rx: -0.35, stuff: 'holz' });
  for (const y of [0.125, 0.145, 0.165]) g.box(0.085, 0.006, 0.004, 0, y, 0.108, 0x5a4a3c, { rx: -0.35 });
}

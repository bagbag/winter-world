import type { Model } from '../../model.ts';
import { C, DRY, hoop, lathe, line, onRing, pen, polar, type P2 } from './kit.ts';
import type { WetteramtState } from './zustand.ts';

/** Wetterballon am Ende des Stiels: ein Luftballon, ein Fingerhut, eine Garnrolle. Der Ursprung liegt im Aufhängeloch. */
const KURZ = 1.1, LANG = 13;
const HUELLE: readonly P2[] = [[0.09, 1.72], [0.5, 1.98], [1.2, 2.55], [1.85, 3.4], [2.2, 4.4], [2.15, 5.35], [1.75, 6.2], [1.05, 6.8], [0.45, 7.02], [0, 7.06]];

export const ballon: Model<WetteramtState> = {
  name: 'Wetterballon',
  area: { x0: -8.6, x1: 8.6, z0: -2.6, z1: 2.6, top: 20.4 },
  base: (g) => {
    hoop(g, 0.68, 0.68, 0.16, -0.12, 0.12, C.messing, { snow: 0.1, seg: 18 });
    // Garnrolle als Winde
    g.at(1.75, 0.5, 0, 0, () => {
      for (const s of [-1, 1]) { g.cyl(0.46, 0.46, 0.12, 0, -0.06, s * 0.42, C.span, { rx: Math.PI / 2, snow: 0.1 }, 16); g.box(0.12, 0.62, 0.1, 0, -0.55, s * 0.55, C.brettDunkel, DRY); }
      g.cyl(0.33, 0.33, 0.74, 0, -0.37, 0, 0x3f78b8, { rx: Math.PI / 2, snow: 0.05 }, 14);
    });
  },
  detail: (g) => {
    for (let i = 0; i < 7; i++) g.cyl(0.35, 0.35, 0.03, 1.75, 0.485, -0.3 + i * 0.1, 0x6fa3d8, { rx: Math.PI / 2, snow: 0 }, 14);
    line(g, [[1.75, 0.5, 0.6], [1.75, 0.5, 0.78], [1.75, 0.86, 0.78], [1.75, 0.86, 1]], 0.03, C.eisen);
    g.ball(0.07, 1.75, 0.86, 1.02, C.rot, DRY, 7);
    line(g, [[1.6, 0.8, 0], [0.45, 0.14, 0], [0, 0.05, 0]], 0.025, 0x6fa3d8);
  },
  parts: [
    { name: 'leine', at: [0, 0, 0], draw: (g) => { g.cyl(0.035, 0.035, 1, 0, 0, 0, 0x6fa3d8, { snow: 0, glow: 0.06 }, 5); } },
    {
      name: 'ballon', at: [0, 0, 0],
      draw: (g) => {
        const o = { snow: 0.12, glow: 0.1 };
        lathe(g, HUELLE, 24, C.ballon, o);
        lathe(g, [[0.22, 1.5], [0.07, 1.72], [0.12, 1.78]], 10, C.ballonDunkel, DRY);
        // Glanz und Flicken
        lathe(g, [[2.225, 4.98], [2.18, 5.36], [1.8, 6.15]], 3, 0xffd9b0, { ...o, from: 18, to: 31 });
        lathe(g, [[2.24, 4.5], [2.235, 4.72]], 2, 0xffd9b0, { ...o, from: 21, to: 28 });
        onRing(g, -28, 2.17, 4.1, () => { g.box(0.86, 0.3, 0.09, 0, 0, 0, 0xf0c79a, { rx: 0.2, rz: 0.6, snow: 0, glow: 0.12 }); g.box(0.86, 0.3, 0.09, 0, 0, 0.012, 0xf0c79a, { rx: 0.2, rz: -0.6, snow: 0, glow: 0.12 }); g.at(0, 0.15, 0.07, 0, () => { const p = pen(g, 0); for (const [x, y] of [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]] as const) p.disc(0.02, x, y, 0xc99a68, 1, 6); }); });
        // Fingerhut als Korb
        for (let i = 0; i < 4; i++) g.beam(polar(45 + i * 90, 0.46, 0.68), [0, 1.52, 0], 0.018, C.papier, DRY);
        hoop(g, 0.36, 0.48, 0.05, 0, 0.7, C.zinn, { snow: 0, seg: 16, glow: 0.05 });
        g.cyl(0.36, 0.36, 0.06, 0, 0, 0, C.zinn, DRY, 16);
        hoop(g, 0.52, 0.52, 0.07, 0.62, 0.72, C.messing, { snow: 0, seg: 16 });
        for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) onRing(g, i * 25.7 + k * 12.8, 0.385 + k * 0.026, 0.14 + k * 0.15, () => g.box(0.055, 0.055, 0.02, 0, 0, 0, 0x7d888f, DRY));
        g.box(0.3, 0.3, 0.2, 0, 0.52, 0, C.petrol, DRY);
        g.beam([0.14, 0.7, 0], [0.3, 1.15, 0], 0.012, C.eisen, DRY);
        g.ball(0.09, 0, -0.09, 0, 0xff4a30, { snow: 0, glow: 2.6 }, 8);
      },
    },
  ],
  pose: (s) => {
    const l = KURZ + (LANG - KURZ) * s.ballon, rz = -s.neigung - Math.sin(s.t * 0.5) * 0.03, rx = Math.sin(s.t * 0.37) * 0.04;
    return {
      leine: { rz, rx, sy: l },
      ballon: { x: -Math.sin(rz) * l, y: Math.cos(rz) * Math.cos(rx) * l, z: Math.cos(rz) * Math.sin(rx) * l, rz: rz * 0.6 + Math.sin(s.t * 0.9) * 0.03, rx, ry: Math.sin(s.t * 0.11) * 0.5 },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};

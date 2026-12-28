import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, band, lamp, needle, plate, pompom, rnd, spool, strand, stud } from '../spinnerei/kit.ts';

const leer = { detail: () => {}, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [] } as const;
/** Wollballen auf Knopfrädern, mit rotem Garn verschnürt */
export const ballen: Model = {
  ...leer, name: 'Wollballen', area: { x0: -1.05, x1: 1.05, z0: -0.75, z1: 0.75, top: 1.6 },
  base: (g) => {
    g.box(2, 0.12, 1.2, 0, 0.42, 0, C.holz, { snow: 0.2 });
    g.cyl(0.55, 0.55, 1.7, 0, 0.2, 0, 0xf1e6cf, { rz: Math.PI / 2, snow: 0.4 }, 12);
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(0.3, 0.3, 0.09, x * 0.65, 0.255, z * 0.66, x * z > 0 ? C.ziegel : C.petrol, { rx: Math.PI / 2, snow: 0 }, 12);
    g.beam([1, 0.5, 0], [1.05, 1.3, 0], 0.045, C.holzHell, DRY);
  },
  detail: (g) => {
    for (const x of [-0.45, 0.45]) band(g, 0.56, 0.035, x, 1.05, 0, WARE.band, { ...DRY, rz: Math.PI / 2, seg: 14 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) stud(g, 0.26, x * 0.65, 0.3, z * 0.71, x * z > 0 ? C.ziegel : C.petrol, z > 0 ? 0 : Math.PI);
    for (let i = 0; i < 12; i++) { const a = rnd(i) * 6.28, x = (rnd(i, 1) - 0.5) * 1.6; strand(g, [[x, 1.05 + Math.sin(a) * 0.53, Math.cos(a) * 0.53], [x + 0.1, 1.05 + Math.sin(a) * 0.68, Math.cos(a) * 0.68], [x + 0.2, 1.05 + Math.sin(a) * 0.6, Math.cos(a) * 0.62]], 0.02, 0xd9c7a8, { n: 4, seg: 3, snow: 0 }); }
  },
};
/** Bank zum Hinsehen: ein Lineal auf zwei Fingerhüten */
export const blickbank: Model = {
  ...leer, name: 'Blickbank', area: { x0: -1.2, x1: 1.2, z0: -0.4, z1: 0.4, top: 1.1 },
  base: (g) => { for (const s of [-1, 1]) g.cyl(0.2, 0.28, 0.5, s * 0.8, 0, 0, C.stahl, DRY, 12); g.box(2.4, 0.09, 0.6, 0, 0.5, 0, C.senf, { snow: 0.3 }); },
  detail: (g) => {
    for (let i = 0; i < 23; i++) g.box(0.016, 0.01, i % 5 ? 0.12 : 0.24, -1.1 + i * 0.1, 0.592, i % 5 ? 0.22 : 0.16, C.dunkel, DRY);
    for (const s of [-1, 1]) band(g, 0.29, 0.03, s * 0.8, 0.03, 0, C.stahl, { ...DRY, seg: 12 });
    // Kissen für lange Abende
    pompom(g, 0.2, -0.5, 0.72, 0, C.rosa, 'grund'); pompom(g, 0.2, 0.45, 0.72, 0, C.himmel, 'grund');
  },
};
export const tafel: Model = {
  ...leer, name: 'Tafel am hohen Hügel', area: { x0: -1, x1: 1, z0: -0.2, z1: 0.2, top: 2 },
  base: (g) => { for (const s of [-1, 1]) needle(g, [s * 0.9, 0, 0], [s * 0.9, 1.95, 0], 0.05, C.holzHell, C.ziegel, DRY); g.box(1.9, 0.9, 0.06, 0, 0.8, 0, C.creme, { snow: 0.4 }); },
  signs: [plate('Hoher Hügel', 0, 1.42, 0.036, 0, 1.6, 0.36, { bg: '#f3e8d0', fg: '#2c5a63', border: '' }), plate('Bitte leise. Er ist kitzlig.', 0, 1.02, 0.036, 0, 1.7, 0.28, { bg: '#f3e8d0', fg: '#a8382f', border: '' })],
  lamps: [lamp(0, 1.6, 1.2, 9, 0.8)],
};
/** Nachtlicht: Garnrolle mit einem Knäuel, das nach innen leuchtet */
export const nachtlicht: Model = {
  ...leer, name: 'Nachtlicht', area: { x0: -0.8, x1: 0.8, z0: -0.8, z1: 0.8, top: 3 },
  base: (g) => { spool(g, 0.75, 1.1, 0, 0, 0, C.petrol, { seg: 14, snow: 0.3 }); g.ball(0.92, 0, 1.92, 0, C.warm, { snow: 0, glow: 0.9 }, 14); },
  detail: (g) => { for (let i = 0; i < 5; i++) band(g, 0.9, 0.055, 0, 1.92, 0, C.senf, { snow: 0, glow: 0.5, rx: i * 0.9, rz: i * 0.55, seg: 14 }); },
  lamps: [lamp(0, 2, 0, 15, 1.1)],
};
/** Bommelblumen: jede Mütze fing einmal so an. */
export const blumen = (g: Geo, saat: number): void => {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.57 + saat, r = i ? 0.55 + rnd(i, saat) * 0.25 : 0, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r * 0.7, h = 0.45 + rnd(i, saat + 1) * 0.5;
    g.beam([x, -0.1, z], [x * 1.12, h, z * 1.12], 0.03, C.moos, DRY);
    g.ball(0.17 + rnd(i, saat + 2) * 0.09, x * 1.12, h + 0.12, z * 1.12, [WARE.band, C.senf, C.rosa, C.himmel, C.creme][(i + Math.floor(saat)) % 5]!, { snow: 0.3 }, 7);
    g.ball(0.13, x + 0.16, h * 0.42, z, C.moos, { snow: 0.3, sy: 0.35, rz: 0.5 }, 6);
  }
};

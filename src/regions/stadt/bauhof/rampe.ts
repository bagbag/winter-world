import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DECK, PALLET, WARE, crate, dry, mark, sack, scatter, still, times } from './kit.ts';

/** Laderampe. Ursprung in der Mitte ihrer Grundfläche, 28 × 2,7. Die zehn Paletten liegen unter den Plätzen aus `sim/parcels.ts`. */
const HALF = 14, Z = 1.35;
/** Hubtisch am Ostende, auf dem der Verlader steht, bevor er auf der Rampe ist */
export const LIFT = { x: 14.72, z: 0.3, w: 1.3, d: 1.25, low: 0.05 } as const;

function pallet(g: Geo, x: number, z: number): void {
  for (const s of [-0.9, 0, 0.9]) g.box(1.24, 0.03, 0.12, x, DECK - 0.01, z + s, C.holzDunkel);
  times(6, (i) => g.box(0.19, 0.03, 2.1, x + (i - 2.5) * 0.215, PALLET - 0.03, z, i % 2 ? 0xbd8c54 : 0xa9783f, { snow: 0.12 }));
}

export const ramp: Model<number> = {
  ...still,
  name: 'Laderampe',
  area: { x0: -14.05, x1: 15.55, z0: -1.46, z1: 1.45, top: 2.2 },
  base: (g) => {
    g.box(HALF * 2 - 0.06, DECK - 0.1, Z * 2 - 0.1, 0, 0, 0, C.ziegel, { snow: 0 });
    g.box(HALF * 2, 0.16, Z * 2, 0, 0, 0, C.sockel, { snow: 0.3 });
    g.box(HALF * 2, 0.1, Z * 2, 0, DECK - 0.1, 0, C.diele, { snow: 0.45 });
    for (const s of [-1, 1]) g.box(HALF * 2 - 0.02, 0.13, 0.08, 0, DECK - 0.14, s * (Z + 0.01), C.stein, { snow: 0.3 });
    times(10, (i) => pallet(g, 11 - i * 1.5, 0.15));
  },
  detail: (g) => {
    // Gemauerte Bögen in der Schauseite, dahinter dunkel
    times(9, (i) => {
      const x = -12.45 + i * 3.1, z = Z - 0.05;
      mark(g, 1.9, 0.34, x, 0.33, z + 0.004, 0x3a2620, { snow: 0 });
      mark(g, 1.4, 0.16, x, 0.58, z + 0.004, 0x3a2620, { snow: 0 });
      times(9, (k) => {
        const a = Math.PI * (0.09 + (k / 8) * 0.82);
        g.box(0.3, 0.09, 0.05, x - Math.cos(a) * 0.86, 0.46 + Math.sin(a) * 0.22, z, C.stein, { rz: Math.atan2(0.22 * Math.cos(a), 0.86 * Math.sin(a)), snow: 0 });
      });
      for (const s of [-1, 1]) g.box(0.16, 0.5, 0.04, x + s * 1.02, 0.02, z + 0.01, C.ziegelDunkel, { snow: 0 });
      // Gummipuffer für Lieferwagen, dazwischen Leuchten in Gitterkörben
      if (i % 2 === 0) for (const s of [-1, 1]) g.box(0.14, 0.32, 0.07, x + s * 1.35, 0.5, z + 0.05, C.gummi, { snow: 0 });
      else {
        g.box(0.33, 0.16, 0.05, x, 0.66, z + 0.02, C.dunkel, { snow: 0 });
        g.box(0.22, 0.09, 0.05, x, 0.69, z + 0.035, C.birne, { snow: 0, glow: 3.2 });
      }
    });
    // Dielenfugen und Nummern der Plätze
    times(37, (i) => g.box(0.016, 0.004, Z * 2 - 0.1, -13.6 + i * 0.75, DECK - 0.001, 0, C.holzDunkel, { snow: 0 }));
    times(10, (i) => {
      const x = 11 - i * 1.5;
      g.box(0.22, 0.13, 0.02, x, DECK - 0.135, Z + 0.055, C.weiss, { snow: 0 });
      times((i % 5) + 1, (k) => mark(g, 0.018, 0.08, x - 0.07 + k * 0.035, DECK - 0.07, Z + 0.067, i < 5 ? C.torDunkel : 0x2f5a8a, { snow: 0 }));
    });
    // Warnstreifen an den Kanten des Ostendes
    times(8, (i) => g.box(0.05, 0.13, 0.31, HALF + 0.005, DECK - 0.14, -1.1 + i * 0.31, i % 2 ? C.dunkel : C.senf, { snow: 0 }));
    // Das bisschen, was nie jemand abholt
    dry((f) => {
      crate(f, 0.62, 0.42, 0.5, 12.6, DECK, -1.02, 0.05, WARE.glas);
      crate(f, 0.5, 0.36, 0.46, 13.3, DECK, -1.05, -0.12);
      crate(f, 0.42, 0.3, 0.38, 13.25, DECK + 0.37, -1.05, 0.2);
      sack(f, 13.05, DECK, 1.02, WARE.mehl, 0.1);
      sack(f, 13.62, DECK, 1.05, WARE.mehl, -0.2);
      sack(f, 13.33, DECK + 0.17, 1.03, WARE.mehl, 0.15);
    })(g);
    // Grundrahmen und Säule des Hubtisches
    g.box(LIFT.w + 0.06, 0.03, LIFT.d + 0.06, LIFT.x, 0, LIFT.z, C.dunkel, { snow: 0.3 });
    g.box(0.09, 1.55, 0.09, LIFT.x + 0.7, 0, LIFT.z - 0.55, C.dunkel);
    g.box(0.2, 0.28, 0.1, LIFT.x + 0.7, 1.4, LIFT.z - 0.55, C.senf);
    for (const [y, c] of [[1.58, 0x3f9a62], [1.48, WARE.band]] as const) g.cyl(0.035, 0.035, 0.03, LIFT.x + 0.7, y, LIFT.z - 0.49, c, { rx: Math.PI / 2, snow: 0 }, 8);
    // Festgetretener Schnee neben den Fugen
    times(9, (i) => g.ball(0.16 + scatter(i) * 0.12, -13.5 + i * 3.2, DECK, -1.22, C.schnee, { sy: 0.4, sx: 2 }, 6));
  },
  parts: [
    { name: 'tisch', at: [LIFT.x, 0, LIFT.z], draw: dry((g) => {
      g.box(LIFT.w, 0.05, LIFT.d, 0, -0.05, 0, C.stahl);
      for (const s of [-1, 1]) times(8, (i) => g.box(LIFT.w / 8, 0.055, 0.03, (i - 3.5) * (LIFT.w / 8), -0.055, s * (LIFT.d / 2 + 0.01), i % 2 ? C.dunkel : C.senf));
    }) },
    { name: 'schere', at: [LIFT.x, 0.02, LIFT.z], draw: dry((g) => {
      for (const s of [-1, 1]) for (const k of [-1, 1]) g.beam([-0.55 * k, 0, s * 0.45 + k * 0.03], [0.55 * k, 0.93, s * 0.45 + k * 0.03], 0.03, C.eisen);
    }) },
  ],
  /** Zustand ist die Höhe des Hubtisches. */
  pose: (y) => ({ tisch: { y }, schere: { sy: Math.max(0.03, (y - 0.06) / 0.93) } }),
  lamps: [-9.35, -3.15, 3.05, 9.25].map((x) => ({ x, y: 0.7, z: 2.1, r: 4.2, color: C.warm, power: 0.5 })),
};

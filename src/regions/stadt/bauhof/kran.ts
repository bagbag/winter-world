import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, WARE, beacon, dry, still, times, tyre } from './kit.ts';

/** Drehkran neben der Rampe. Bis Dreikönig hängt der Adventskranz des Bauhofs daran: ein Reifen mit vier Warnleuchten. */
const TOP = 6.1, ROOT = 4.55, REACH = 4.2, TIP: V3 = [0, 6.35, REACH];
/** So steht er am Tisch: Der Ausleger zeigt zum Platz vor dem Pausenraum, damit Züge und Empfangshalle von vorn frei bleiben. Das Schild dreht sich zur Straße zurück. */
export const TURN = 0.2;
const HOOK = 5.95, WREATH = 3.35, R = 0.82;

/** Fachwerk zwischen zwei Gurten */
function lattice(g: Geo, a0: V3, a1: V3, b0: V3, b1: V3, n: number): void {
  const at = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  times(n, (i) => {
    const p = at(a0, a1, i / n), q = at(b0, b1, (i + 0.5) / n), r = at(a0, a1, (i + 1) / n);
    g.beam(p, q, 0.022, C.senf);
    if (i < n - 1) g.beam(q, r, 0.022, C.senf);
  });
}
export const crane: Model<{ sway: number; turn: number }> = {
  ...still,
  name: 'Kran',
  area: { x0: -1.15, x1: 1.15, z0: -1.05, z1: 5.35, top: 6.9 },
  base: (g) => {
    g.cyl(0.6, 0.68, 0.42, 0, 0, 0, C.sockel, {}, 14);
    g.cyl(0.17, 0.27, TOP - 0.3, 0, 0.42, 0, C.senf, { snow: 0.3 }, 12);
    for (const y of [0.42, 2.0, ROOT - 0.18]) g.cyl(0.29, 0.29, 0.12, 0, y, 0, C.dunkel, { snow: 0.3 }, 12);
    // Ausleger: Obergurt waagerecht, Untergurt steigt zur Spitze, Zugband darüber
    for (const s of [-0.17, 0.17]) {
      g.beam([s, ROOT, 0.15], [s * 0.4, TIP[1] - 0.12, TIP[2]], 0.05, C.senf, { snow: 0.4 });
      g.beam([s, TOP, 0.1], [s * 0.4, TIP[1], TIP[2]], 0.05, C.senf, { snow: 0.6 });
    }
    // Gegengewicht: ein Kasten voll alter Pflastersteine
    g.box(0.8, 0.5, 0.42, 0, ROOT - 0.35, -0.62, C.eisen);
    g.box(0.12, 0.12, 0.8, 0, ROOT + 0.12, -0.35, C.senf);
  },
  detail: (g) => {
    for (const s of [-0.17, 0.17]) lattice(g, [s, ROOT, 0.15], [s * 0.4, TIP[1] - 0.12, TIP[2]], [s, TOP, 0.1], [s * 0.4, TIP[1], TIP[2]], 6);
    dry((f) => {
      times(6, (i) => f.box(0.19, 0.13, 0.15, -0.27 + (i % 3) * 0.27, ROOT + 0.1 + (i > 2 ? 0.09 : 0), -0.7 + (i > 2 ? 0.14 : 0), i % 2 ? C.sockel : 0x9a938a, { ry: i * 0.4 }));
      // Rolle, Seil am Ausleger entlang zur Handwinde
      f.cyl(0.17, 0.17, 0.09, -0.045, TIP[1] - 0.2, TIP[2], C.dunkel, { rz: Math.PI / 2 }, 14);
      f.beam([0, TIP[1] - 0.02, TIP[2]], [0.02, 1.55, 0.36], 0.012, C.dunkel);
      f.cyl(0.14, 0.14, 0.36, 0, 1.3, 0.38, C.holz, { rz: Math.PI / 2 }, 12);
      for (const s of [-1, 1]) {
        f.torus(0.24, 0.028, s * 0.24, 1.48, 0.38, C.tor, { ry: Math.PI / 2 });
        times(3, (i) => f.box(0.02, 0.46, 0.03, s * 0.24, 1.25, 0.38, C.tor, { rx: (i * Math.PI) / 3 }));
        f.box(0.06, 0.4, 0.3, s * 0.19, 1.25, 0.24, C.senf);
      }
      f.beam([0.24, 1.48, 0.38], [0.5, 1.48, 0.38], 0.02, C.dunkel);
      f.beam([0.5, 1.48, 0.38], [0.5, 1.74, 0.38], 0.02, C.dunkel);
      f.cyl(0.035, 0.035, 0.14, 0.5, 1.7, 0.38, C.holz, { rz: Math.PI / 2 }, 8);
      times(8, (i) => f.cyl(0.05, 0.05, 0.08, Math.cos(i * 0.785) * 0.47, 0.38, Math.sin(i * 0.785) * 0.47, C.dunkel, {}, 6));
      // Warnstreifen am Mast
      times(5, (i) => f.cyl(0.276 - i * 0.002, 0.278 - i * 0.002, 0.13, 0, 0.62 + i * 0.13, 0, i % 2 ? C.senf : C.dunkel, {}, 12));
      f.at(0, 2.45, 0, -TURN, () => f.box(1.04, 0.48, 0.04, 0, -0.24, 0.28, C.holzDunkel));
      // Laterne an der Spitze
      f.box(0.05, 0.2, 0.05, 0, TIP[1], TIP[2], C.dunkel);
      f.ball(0.09, 0, TIP[1] + 0.26, TIP[2], WARE.band, { glow: 3.2 }, 8);
    })(g);
  },
  parts: [
    { name: 'kranz', at: [0, HOOK, REACH], draw: (g) => {
      const y = WREATH - HOOK;
      g.beam([0, 0.1, 0], [0, y + 0.98, 0], 0.014, C.dunkel, { snow: 0 });
      g.box(0.13, 0.22, 0.09, 0, y + 0.9, 0, C.tor, { snow: 0 });
      g.torus(0.075, 0.022, 0, y + 0.82, 0, C.stahl, { snow: 0 });
      times(3, (i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        g.beam([0, y + 0.76, 0], [Math.cos(a) * R, y + 0.16, Math.sin(a) * R], 0.016, C.stahl, { snow: 0 });
      });
      tyre(g, R, 0.23, 0, y, 0, { rx: Math.PI / 2, snow: 0.1 });
      times(26, (i) => {
        const a = (i / 26) * Math.PI * 2;
        g.box(0.13, 0.3, 0.06, Math.cos(a) * (R + 0.21), y - 0.15, Math.sin(a) * (R + 0.21), 0x1e1e21, { ry: Math.PI / 2 - a, rz: 0.3, snow: 0 });
      });
      // Tannengrün obenauf, Schleifen aus Absperrband an den Seiten
      times(44, (i) => {
        const a = (i / 44) * Math.PI * 2, r = R + (i % 3 - 1) * 0.12;
        g.cone(0.085, 0.34, Math.cos(a) * r, y + 0.1, Math.sin(a) * r, i % 2 ? 0x35703f : 0x4a8a52, { ry: -a, rz: 1.15 * (i % 2 ? 1 : -1), snow: 0.15, glow: 0.3 }, 5);
      });
      times(8, (i) => {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        g.ball(0.075, Math.cos(a) * (R + 0.12), y + 0.21, Math.sin(a) * (R + 0.12), i % 2 ? WARE.band : C.messing, { snow: 0 }, 8);
      });
      times(4, (i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        g.at(Math.cos(a) * R, y + 0.2, Math.sin(a) * R, 0, () => beacon(g, 0, 0, 0, 1.7, 3.8));
        g.at(Math.cos(a - Math.PI / 4) * (R + 0.26), y - 0.02, Math.sin(a - Math.PI / 4) * (R + 0.26), Math.PI / 2 - a + Math.PI / 4, () => {
          for (const s of [-1, 1]) {
            times(3, (k) => g.box(0.1, 0.13, 0.025, s * (0.06 + k * 0.095), -0.03 + k * 0.03, 0, k % 2 ? C.weiss : WARE.band, { rz: s * 0.3, snow: 0 }));
            times(4, (k) => g.box(0.1, 0.1, 0.025, s * (0.05 + k * 0.03), -0.14 - k * 0.095, 0, k % 2 ? WARE.band : C.weiss, { rz: s * 0.28, snow: 0 }));
          }
        });
      });
    } },
  ],
  pose: ({ sway, turn }) => ({ kranz: { rx: sway * 0.018, rz: sway * 0.025, ry: turn } }),
  lamps: [{ x: 0, y: WREATH, z: REACH, r: 5.2, color: 0xffa04a, power: 0.8 }],
  signs: [{ text: 'Kran bis Dreikönig\nim Adventsdienst', w: 0.98, h: 0.42, o: { bg: '#efe0c0', fg: '#3a2a1c', border: '#b5392c', px: 200 }, at: [-Math.sin(TURN) * 0.31, 2.45, Math.cos(TURN) * 0.31], ry: -TURN }],
};

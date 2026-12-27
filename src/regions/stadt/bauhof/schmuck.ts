import type { Model } from '../../model.ts';
import { C, WARE, beacon, cone, dry, scatter, still, times } from './kit.ts';

/** Tannenbaum aus Leitkegeln. Drehsinn und Höhe wie eine kleine Tanne, Fuß in der Mitte. */
const TIERS = [[1.12, 11], [0.86, 9], [0.6, 6], [0.34, 4]] as const, STEP = 0.56;
export const coneTree: Model = {
  ...still,
  name: 'Kegeltanne',
  area: { x0: -1.45, x1: 1.45, z0: -1.45, z1: 1.65, top: 3.7 },
  base: (g) => {
    TIERS.forEach(([r, n], k) => {
      g.cyl(r + 0.2, r + 0.2, 0.05, 0, 0.12 + k * STEP, 0, k ? C.holz : C.holzDunkel, { snow: 0.7 }, 18);
      times(n, (i) => {
        const a = ((i + (k % 2) / 2) / n) * Math.PI * 2;
        cone(g, Math.sin(a) * r, 0.17 + k * STEP, Math.cos(a) * r, 0.54, { snow: 0.25 });
      });
      g.cyl(Math.max(0.12, r - 0.35), Math.max(0.12, r - 0.35), STEP - 0.05, 0, 0.17 + k * STEP, 0, C.holzDunkel, { snow: 0 }, 9);
    });
    const top = 0.12 + TIERS.length * STEP;
    g.cyl(0.24, 0.24, 0.05, 0, top, 0, C.holz, {}, 12);
    cone(g, 0, top + 0.05, 0, 0.62, { snow: 0.2 });
    // Stern aus fünf leuchtenden Kegelspitzen
    g.at(0, top + 0.9, 0, 0, () => {
      times(5, (i) => {
        const a = (i / 5) * Math.PI * 2;
        g.cone(0.1, 0.3, Math.sin(a) * 0.17, Math.cos(a) * 0.17 - 0.15, 0, i ? 0xffb02e : 0xffc65a, { rz: -a, sz: 0.6, snow: 0, glow: 2.4 }, 8);
      });
      g.ball(0.11, 0, 0, 0, C.leucht, { sz: 0.7, snow: 0, glow: 2.8 }, 9);
    });
  },
  detail: (g) => {
    TIERS.forEach(([r, n], k) => times(n, (i) => {
      const a = ((i + 0.5 + (k % 2) / 2) / n) * Math.PI * 2;
      if (i % 2) g.at(Math.sin(a) * (r + 0.1), 0.17 + k * STEP, Math.cos(a) * (r + 0.1), a, () => beacon(g, 0, 0, 0, 0.8, 3.4));
      else g.ball(0.075, Math.sin(a) * (r + 0.13), 0.245 + k * STEP, Math.cos(a) * (r + 0.13), [WARE.band, C.messing, WARE.papier][i % 3]!, { snow: 0 }, 9);
    }));
    // Darunter ein Geschenk, unverkennbar eine Schaufel
    g.at(1.0, 0, 1.12, 0.5, () => dry((f) => {
      f.box(0.09, 0.07, 0.62, 0, 0.03, -0.1, WARE.papier);
      f.box(0.32, 0.06, 0.34, 0, 0.03, 0.34, WARE.papier);
      f.box(0.33, 0.075, 0.05, 0, 0.025, 0.36, WARE.band);
      for (const s of [-1, 1]) f.ball(0.05, s * 0.05, 0.12, 0.36, WARE.band, { sx: 1.4, sy: 0.6 }, 7);
    })(g));
  },
  lamps: [{ x: 0, y: 1.6, z: 0.9, r: 4.4, color: 0xffa04a, power: 0.85 }],
};

/** Der Haufen, auf den der geräumte Schnee kommt. Kostet nichts. */
export const usedSnow: Model = {
  ...still,
  name: 'Gebrauchter Schnee',
  area: { x0: -1.95, x1: 2.05, z0: -1.4, z1: 1.55, top: 2.1 },
  base: (g) => {
    times(17, (i) => {
      const a = i * 2.4, r = Math.sqrt(i / 17);
      g.ball(0.72 - r * 0.32, Math.cos(a) * r * 1.35, (1 - r) * 0.75, Math.sin(a) * r * 0.85 - 0.15, i % 4 ? C.schnee : 0xd4dbe6, { sy: 0.85, ry: i, rx: scatter(i) }, 8);
    });
  },
  detail: (g) => dry((f) => {
    // Was beim Räumen mitkam: Schneemannteile, ein Schlittschuh, ein Weihnachtsstiefel
    f.cone(0.055, 0.32, 0.2, 1.0, 0.45, C.warn, { rx: 1.35 }, 8);
    for (const s of [-1, 1]) f.ball(0.045, 0.2 + s * 0.14, 1.17, 0.4, C.dunkel, {}, 7);
    f.cyl(0.2, 0.2, 0.26, 0.24, 1.36, 0.02, C.dunkel, { rz: -0.3 }, 14);
    f.cyl(0.32, 0.32, 0.03, 0.18, 1.36, 0.02, C.dunkel, { rz: -0.3 }, 16);
    f.box(0.17, 0.36, 0.19, -0.95, 0.42, 0.62, C.tor, { rz: 0.35 });
    f.cyl(0.13, 0.13, 0.09, -1.05, 0.75, 0.62, C.weiss, { rz: 0.35 }, 10);
    f.beam([0.95, 0.35, 0.3], [1.25, 1.25, 0.15], 0.025, C.holz);
    f.box(0.4, 0.42, 0.03, 0.9, 0.05, 0.34, C.stahl, { rz: -0.3 });
    // Tafel
    for (const s of [-1, 1]) f.box(0.07, 0.95, 0.07, s * 0.62 + 1.1, 0, 1.12, C.holzDunkel);
    f.box(1.5, 0.52, 0.05, 1.1, 0.5, 1.17, C.holzDunkel);
  })(g),
  signs: [{ text: 'Schnee, gebraucht\nzu verschenken', w: 1.42, h: 0.45, o: { bg: '#efe0c0', fg: '#3a2a1c', border: '#b5392c', px: 160 }, at: [1.1, 0.76, 1.2], ry: 0 }],
};

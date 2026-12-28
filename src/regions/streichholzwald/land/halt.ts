/** Halt Span: ein Steig aus gelegten Streichhölzern, ein Briefchen als Dach, gegenüber der Ladekran. */
import type { Model } from '../../model.ts';
import { C, DRY, WARE, lathe, matchstick, pen, slab, type P2 } from '../kit.ts';
import { STEIG } from './lage.ts';

const still = { parts: [], pose: () => ({}), windows: [], smokes: [] } as const;
const { x0, x1, z0, z1, y: Y, rampe } = STEIG, TIEFE = z1 - z0;

/** Ursprung: Mitte des Steigs auf dem Boden, Gleis bei −z, Rampe bei +x */
export const steig: Model = {
  ...still, name: 'Bahnsteig Span', area: { x0: (x0 - x1) / 2, x1: (x1 - x0) / 2, z0: -TIEFE / 2, z1: TIEFE / 2, top: Y, solid: false },
  base: (g) => {
    const w = x1 - x0 - rampe, m = -rampe / 2, n = Math.round(w / 0.46), s = w / n;
    g.box(w, Y - 0.06 + 0.3, TIEFE - 0.3, m, -0.3, 0, C.balken, { snow: 0 });
    for (let i = 0; i < n; i++) g.box(s - 0.03, 0.2, TIEFE - 0.1, m - w / 2 + (i + 0.5) * s, Y - 0.2, -0.05, i % 5 === 2 ? 0xcfa562 : i % 3 ? C.span : 0xe8c588, { snow: 0.3 });
    // Weiße Kante zum Gleis, Rampe zum Weg
    g.box(w, 0.03, 0.22, m, Y, -TIEFE / 2 + 0.2, C.papier, { snow: 0.1 });
    g.add(slab([[0, -0.2], [rampe, -0.2], [rampe, 0.02], [0, Y]], TIEFE - 0.1), m + w / 2, 0, -TIEFE / 2, 1, 1, 1, C.brett, { snow: 0.25 });
  },
  detail: (g) => {
    const w = x1 - x0 - rampe, m = -rampe / 2, n = Math.round(w / 0.46), s = w / n;
    // Köpfe nach hinten, weg von den Funken der Räder
    for (let i = 0; i < n; i++) g.ball(0.17, m - w / 2 + (i + 0.5) * s, Y - 0.1, TIEFE / 2 - 0.05, C.kopf, { snow: 0.15, sz: 1.3 }, 6);
  },
  lamps: [], signs: [],
};

/** Streichholzbriefchen, halb aufgeklappt; 4,6 breit, offen nach −z zum Gleis. Boden auf Steighöhe. */
export const briefchen: Model = {
  ...still, name: 'Unterstand Span', area: { x0: -2.4, x1: 2.4, z0: -0.7, z1: 0.95, top: 3.6 },
  base: (g) => {
    g.box(4.6, Y + 0.5, 1.8, 0, -0.5, 0.05, C.brettDunkel, { snow: 0.2 });
    g.at(0, Y, 0, 0, () => {
      // Unten die geheftete Lasche, darüber die Reihe Hölzer: Zwischen ihnen sieht man hindurch.
      g.box(4.6, 0.95, 0.34, 0, 0, 0.72, WARE.band, { snow: 0.1 });
      for (let i = 0; i < 9; i++) g.box(0.3, 1.5, 0.14, -2.04 + i * 0.51, 0.8, 0.72, i % 2 ? C.span : 0xe8c588, DRY).ball(0.25, -2.04 + i * 0.51, 2.53, 0.72, C.kopf, { snow: 0, sy: 1.3, sz: 0.8 }, 7);
      // Deckel: steht hinten auf den Hölzern und ragt als Dach bis über die Bank
      g.box(4.8, 0.12, 2.7, 0, 2.86, -0.1, 0x2f5a86, { snow: 0.25 });
      g.box(4.8, 0.34, 0.1, 0, 2.6, -1.42, WARE.band, { snow: 0.2 });
      for (const s of [-1, 1]) matchstick(g, [s * 2.16, 0, -0.62], [s * 2.16, 2.9, -0.62], 0.17, { snow: 0, head: null });
      g.box(3.9, 0.12, 0.62, 0, 0.42, 0.2, WARE.band, { snow: 0.05 });
      for (const s of [-1, 1]) g.box(0.16, 0.42, 0.5, s * 1.6, 0, 0.22, C.balken, DRY);
    });
  },
  detail: (g) => {
    g.at(0, Y, 0, 0, () => {
      // Etikett auf dem Deckel, für alle, die von oben schauen
      g.at(0, 2.99, -0.1, 0, () => {
        const p = pen(g, { snow: 0, lying: true, step: 0.02 });
        p.disc(0.86, 0, 0, 0xf2be3c, 1, 20);
        const stern: P2[] = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * Math.PI * 2) * (i % 2 ? 0.28 : 0.7), Math.cos((i / 10) * Math.PI * 2) * (i % 2 ? 0.28 : 0.7)]);
        p.poly(stern, WARE.band, 2);
      });
      // Heftklammer
      g.box(1.1, 0.07, 0.05, 1.5, 0.62, 0.91, C.stahl, DRY);
      // Reibfläche, vorsorglich umwickelt
      g.box(0.5, 0.36, 0.42, -1.55, 0.54, 0.24, 0x6f4a3a, DRY).box(0.54, 0.12, 0.46, -1.55, 0.6, 0.24, WARE.mehl, DRY).box(0.54, 0.12, 0.46, -1.55, 0.78, 0.24, WARE.glas, DRY);
      g.add(lathe([[0.1, 0], [0.13, 0.24], [0.11, 0.25]], 9), 1.45, 0.54, 0.2, 1, 1, 1, WARE.papier, DRY);
      g.ball(0.13, 0, 2.5, -0.5, 0xffdca0, { snow: 0, glow: 1.8 }, 8);
    });
  },
  lamps: [{ x: 0, y: 2.4, z: -0.9, r: 7, color: C.warm, power: 0.75 }],
  signs: [
    { text: 'Span', w: 2, h: 0.28, o: { bg: '#f5ecd8', fg: '#7a2018', px: 140 }, at: [0, Y + 2.77, -1.485], ry: Math.PI },
    { text: 'Span', w: 2.2, h: 0.6, o: { bg: '#f5ecd8', fg: '#7a2018', px: 140 }, at: [-0.3, Y + 0.5, 0.905], ry: 0 },
  ],
};

/** Ladekran aus Streichhölzern, Fuß im Ursprung, Haken 4,7 davor über dem Gleis. Er steht still. */
export const kran: Model = {
  ...still, name: 'Holzkran Span', area: { x0: -1.5, x1: 1.5, z0: -1.4, z1: 1.2, top: 7 },
  base: (g) => {
    g.box(3, 0.75, 2.6, 0, -0.4, -0.1, C.balken, { snow: 0.4 });
    matchstick(g, [0, 0.2, 0], [0, 6.4, 0], 0.5, { snow: 0.1, fine: 8 });
    for (const s of [-1, 1]) matchstick(g, [s * 1.2, 0.3, -1], [s * 0.12, 3.6, -0.1], 0.2, { snow: 0.1, head: null });
    // Ausleger mit Strebe und Gegengewicht aus einer vollen Schachtel
    matchstick(g, [0, 5.55, -1.9], [0, 6, 5], 0.34, { snow: 0.3, fine: 8 });
    matchstick(g, [0, 3.4, 0.2], [0, 5.72, 2.7], 0.22, { snow: 0.1, head: null });
    g.box(1.3, 1, 0.8, 0, 4.4, -1.6, 0x2f5a86, { snow: 0.5 }).box(1.32, 0.5, 0.6, 0, 4.65, -1.6, C.papier, DRY);
    g.beam([0, 5.9, 4.7], [0, 4.7, 4.7], 0.04, C.eisen, DRY);
  },
  detail: (g) => {
    // Haken: eine Büroklammer. Die Winde dreht niemand, solange gebremst ist.
    for (const [a, b] of [[[0, 4.72, 4.7], [0.16, 4.5, 4.7]], [[0.16, 4.5, 4.7], [0.16, 4.2, 4.7]], [[0.16, 4.2, 4.7], [0, 4.06, 4.7]], [[0, 4.06, 4.7], [-0.16, 4.2, 4.7]], [[-0.16, 4.2, 4.7], [-0.16, 4.38, 4.7]]] as const) g.beam(a, b, 0.04, C.stahl, DRY);
    g.cyl(0.3, 0.3, 0.9, 0, 1.05, 0.5, C.brett, { rz: Math.PI / 2, snow: 0 }, 9);
    g.beam([0, 1.75, 0.6], [0, 5.6, 2.2], 0.025, C.eisen, DRY);
  },
  lamps: [], signs: [],
};

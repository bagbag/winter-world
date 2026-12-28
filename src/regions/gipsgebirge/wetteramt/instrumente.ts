import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, GRAD, lathe, pen, polar, slab, tube } from './kit.ts';
import type { WetteramtState } from './zustand.ts';

/** Siebecks Geräte. Sie messen alle dasselbe und sind sich selten einig. */
const MAST = 6.4;

/** Windmesser aus drei Messlöffeln auf einem Schneebesen */
export const windmesser: Model<WetteramtState> = {
  name: 'Windmesser',
  area: { x0: -2.1, x1: 2.1, z0: -2.1, z1: 2.1, top: 7.1 },
  base: (g) => {
    g.cyl(0.13, 0.17, 2.4, 0, 0, 0, C.brett, DRY, 10);
    g.cyl(0.09, 0.11, 1.2, 0, 2.4, 0, C.zinn, DRY, 10);
    // Besendrähte
    for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * Math.PI) / 4, () => tube(g, [[0.06, 3.5, 0], [0.42, 4.2, 0], [0.5, 5.1, 0], [0.24, 5.85, 0], [0, 6, 0], [-0.24, 5.85, 0], [-0.5, 5.1, 0], [-0.42, 4.2, 0], [-0.06, 3.5, 0]], 0.032, 22, C.zinn, { snow: 0, glow: 0.06 }, 5));
    g.cyl(0.05, 0.05, MAST - 5.9, 0, 5.9, 0, C.eisen, DRY, 8);
  },
  detail: (g) => {
    for (let i = 0; i < 3; i++) { g.beam([0, 2.5, 0], polar(i * 120 + 60, 1.7, 0), 0.018, C.papier, DRY); const p = polar(i * 120 + 60, 1.7, 0); g.box(0.16, 0.2, 0.16, p[0], -0.03, p[2], C.eisen, DRY); }
    for (const y of [0.35, 0.75, 2.2]) g.cyl(0.185, 0.185, 0.07, 0, y, 0, C.petrol, DRY, 10);
    g.cyl(0.14, 0.14, 0.09, 0, 2.38, 0, C.messing, DRY, 10);
    // Zählwerk
    g.box(0.5, 0.36, 0.16, 0, 1.15, 0.2, C.petrol, DRY);
    for (let i = 0; i < 3; i++) g.box(0.12, 0.2, 0.02, -0.15 + i * 0.15, 1.23, 0.29, C.papier, DRY);
  },
  parts: [{
    name: 'loeffel', at: [0, MAST, 0],
    draw: (g) => {
      g.cyl(0.12, 0.12, 0.2, 0, -0.06, 0, C.messing, DRY, 10);
      g.ball(0.12, 0, 0.18, 0, C.rot, DRY, 8);
      [C.rot, C.gold, C.petrolHell].forEach((c, i) => g.at(0, 0.03, 0, (i / 3) * TAU, () => {
        g.box(0.95, 0.06, 0.15, 0.6, -0.03, 0, c, { ...DRY, glow: 0.04 });
        g.box(0.3, 0.05, 0.1, 1.15, -0.025, 0, C.kupfer, DRY);
        for (const [p, k] of [[[[0, -0.42], [0.2, -0.37], [0.36, -0.2], [0.42, 0]], C.kupfer], [[[0.4, 0], [0.34, -0.19], [0.19, -0.35], [0, -0.4]], 0xe7a06c]] as const) lathe(g, p, 14, k, { snow: 0, rx: Math.PI / 2, glow: 0.1 }, 1.62);
      }));
    },
  }],
  pose: (s) => ({ loeffel: { ry: -s.loeffel } }),
  lamps: [], windows: [], signs: [], smokes: [],
};

/** Barometer aus einer Backuhr. In G8 dreht Siebeck es zur Wand. */
const DIAL = 1.75;
export const barometer: Model<WetteramtState> = {
  name: 'Barometer',
  area: { x0: -0.8, x1: 0.8, z0: -0.8, z1: 0.8, top: 2.6 },
  base: (g) => { g.cyl(0.08, 0.12, 1.15, 0, 0, 0, C.brettDunkel, DRY, 9); g.cyl(0.34, 0.4, 0.12, 0, -0.02, 0, C.brettDunkel, { snow: 0.3 }, 12); },
  detail: (g) => { g.ball(0.11, 0, 1.12, 0, C.messing, DRY, 8); },
  parts: [
    {
      name: 'dose', at: [0, DIAL, 0],
      draw: (g) => {
        const face = { snow: 0, glow: 0.35 };
        g.cyl(0.72, 0.72, 0.24, 0, -0.12, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 24);
        g.torus(0.7, 0.07, 0, 0, 0.12, C.messing, DRY);
        g.ball(0.1, 0, 0.8, 0, C.messing, DRY, 7);
        const p = pen(g, 0.125, 1, face);
        p.disc(0.65, 0, 0, C.papier, 1, 26);
        // links Sturm, rechts schön
        [0x2b2f52, 0x3f78b8, 0x9fb2c0, 0x6fb7dd, C.gold].forEach((c, i) => {
          const a = (205 - i * 46) * GRAD, b = (205 - (i + 1) * 46) * GRAD, q = [0, 0.5, 1].map((t) => a + (b - a) * t);
          p.poly([...q.map((t) => [Math.cos(t) * 0.6, Math.sin(t) * 0.6] as const), ...q.reverse().map((t) => [Math.cos(t) * 0.44, Math.sin(t) * 0.44] as const)], c, 2);
        });
        for (let i = 0; i <= 10; i++) { const a = (205 - i * 23) * GRAD; p.bar([Math.cos(a) * 0.36, Math.sin(a) * 0.36], [Math.cos(a) * 0.42, Math.sin(a) * 0.42], 0.018, C.tinte, 2); }
        // Rückseite: „Bitte wenden“ als Pfeilkreis
        g.at(0, 0, 0, Math.PI, () => { const b = pen(g, 0.125); b.disc(0.58, 0, 0, C.brettDunkel, 1, 22); b.path(Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.55) * 0.3, Math.sin(i * 0.55) * 0.3] as const), 0.06, C.papier, 2); b.poly([[0.42, 0.02], [0.18, 0.02], [0.3, -0.18]], C.papier, 2); });
      },
    },
    {
      name: 'zeiger', at: [0, DIAL, 0],
      draw: (g) => { const p = pen(g, 0.19, 1, { snow: 0, glow: 0.1 }); p.poly([[-0.14, 0.035], [-0.14, -0.035], [0.5, 0]], C.rot, 0); p.disc(0.06, 0, 0, C.messing, 1, 10); },
    },
  ],
  // Der Zeiger dreht erst im Zifferblatt, dann mit der Dose.
  pose: (s) => ({ dose: { ry: s.abgewandt * Math.PI }, zeiger: { rz: (205 - 230 * Math.min(1, Math.max(0, s.druck))) * GRAD, ry: s.abgewandt * Math.PI } }),
  lamps: [], windows: [], signs: [], smokes: [],
};

/** Messhütte auf Beinen, Lamellen auf allen Seiten, vorn offen */
export const messhuette: Model<WetteramtState> = {
  name: 'Messhütte',
  area: { x0: -1.2, x1: 1.2, z0: -0.8, z1: 1.3, top: 2.9 },
  base: (g) => {
    for (const x of [-0.6, 0.6]) for (const z of [-0.42, 0.42]) { g.beam([x * 1.12, -0.05, z * 1.15], [x, 1.05, z], 0.05, C.emaille, DRY); g.box(0.1, 1.4, 0.1, x, 1, z, C.emaille, DRY); }
    g.box(1.36, 0.08, 1, 0, 0.98, 0, C.emaille, DRY);
    g.box(1.2, 1.24, 0.05, 0, 1.06, -0.36, 0xd9d2c2, DRY);
    for (const s of [-1, 1]) g.box(0.04, 1.24, 0.76, s * 0.53, 1.06, 0, 0xd9d2c2, DRY);
    g.box(1.6, 0.07, 1.24, 0, 2.38, 0, C.emaille, { rx: 0.06, snow: 0 });
    g.box(1.7, 0.09, 1.34, 0, 2.52, 0, C.petrolHell, { rx: 0.06 });
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) {
      const y = 1.12 + i * 0.135;
      for (const s of [-1, 1]) g.box(0.03, 0.13, 0.76, s * 0.6, y, 0, C.emaille, { rz: s * 0.5, snow: 0.2 });
      g.box(1.12, 0.13, 0.03, 0, y, -0.43, C.emaille, { rx: 0.5, snow: 0.2 });
    }
    // offene Türen mit Lamellen
    for (const s of [-1, 1]) g.at(s * 0.62, 1.08, 0.46, s * 0.55, () => {
      for (const y of [0, 1.16]) g.box(0.06, 0.07, 0.56, 0, y, 0.3, C.emaille, DRY);
      for (const z of [0.03, 0.57]) g.box(0.06, 1.22, 0.06, 0, 0, z, C.emaille, DRY);
      for (let i = 0; i < 8; i++) g.box(0.025, 0.12, 0.5, 0, 0.09 + i * 0.135, 0.3, C.emaille, { rz: 0.5, snow: 0.1 });
    });
    // Bratenthermometer, Fieberthermometer und eine Tasse Tee zum Vergleich
    g.at(-0.26, 1.72, -0.28, 0, () => { g.cyl(0.22, 0.22, 0.06, 0, -0.03, 0, C.zinn, { rx: Math.PI / 2, snow: 0 }, 16); const p = pen(g, 0.032, 1, { snow: 0, glow: 0.12 }); p.disc(0.19, 0, 0, C.papier, 1, 16); p.bar([-0.02, -0.03], [0.09, 0.1], 0.025, C.rot, 2); for (let i = 0; i < 8; i++) { const a = i * 0.6 - 0.5; p.disc(0.014, Math.cos(a) * 0.15, Math.sin(a) * 0.15, C.tinte, 2, 6); } g.beam([0, -0.22, 0], [0, -0.6, 0], 0.018, C.zinn, DRY); });
    g.at(0.2, 1.68, -0.3, 0, () => { slab(g, [[-0.08, -0.5], [0.08, -0.5], [0.1, 0.42], [0, 0.5], [-0.1, 0.42]], 0.04, 0, 0, 0, C.papier, DRY); g.box(0.035, 0.42, 0.02, 0, -0.4, 0.045, C.rot, DRY); g.ball(0.05, 0, -0.42, 0.05, C.rot, DRY, 7); for (let i = 0; i < 7; i++) g.box(0.05, 0.012, 0.01, 0.05, -0.25 + i * 0.09, 0.045, C.tinte, DRY); });
    g.at(0.38, 1.06, 0.1, 0, () => { lathe(g, [[0, 0], [0.07, 0], [0.11, 0.16]], 10, C.rot, DRY); g.cyl(0.1, 0.1, 0.01, 0, 0.12, 0, 0x7a4320, DRY, 10); });
    // Klemmbrett
    g.box(0.34, 0.46, 0.03, -0.2, 1.05, 0.3, C.brett, { rx: -0.9, snow: 0 });
    g.box(0.28, 0.38, 0.01, -0.2, 1.1, 0.31, C.papier, { rx: -0.9, snow: 0 });
    // Tritt
    g.box(0.7, 0.24, 0.36, 0, -0.02, 0.85, C.brett, { snow: 0.5 });
  },
  parts: [], pose: () => ({}),
  lamps: [], windows: [], signs: [], smokes: [],
};

/** Wetterhäuschen: Bei Sonne kommt die Dame heraus, sonst der Herr. Es liegt öfter richtig als das Amt. */
const paar = (g: Geo): void => {
  const o = { snow: 0, glow: 0.06 };
  g.beam([-0.62, 0.02, 0], [0.62, 0.02, 0], 0.045, C.brettDunkel, o);
  for (const s of [-1, 1]) g.at(s * 0.62, 0.05, 0, 0, () => {
    const dame = s > 0, k = dame ? C.rot : C.tinte;
    g.cyl(0.21, 0.21, 0.05, 0, 0, 0, C.petrol, o, 12);
    g.cyl(0.07, dame ? 0.2 : 0.13, 0.42, 0, 0.05, 0, k, o, 11);
    g.ball(0.105, 0, 0.55, 0, 0xe9b48e, o, 9);
    g.ball(0.018, -0.04, 0.57, 0.095, 0x221812, o, 5);
    g.ball(0.018, 0.04, 0.57, 0.095, 0x221812, o, 5);
    if (dame) { g.ball(0.115, 0, 0.58, -0.025, C.gold, o, 8); g.ball(0.06, 0, 0.7, -0.03, C.gold, o, 7); g.box(0.17, 0.2, 0.02, 0, 0.12, 0.14, C.papier, { ...o, rx: -0.28 }); }
    else { g.cyl(0.15, 0.15, 0.025, 0, 0.62, 0, 0x26262b, o, 11); g.cyl(0.09, 0.1, 0.15, 0, 0.64, 0, 0x26262b, o, 11); }
    g.beam([0.07, 0.4, 0.02], [0.19, 0.36, 0.1], 0.03, k, o);
    g.beam([0.19, 0.24, 0.1], [0.19, 0.92, 0.1], 0.014, C.brettDunkel, o);
    g.at(0.19, 0.8, 0.1, 0, () => { for (let i = 0; i < 8; i++) for (const q of [[[0.3, 0], [0.19, 0.09], [0, 0.14]], [[0, 0.135], [0.19, 0.085], [0.3, 0]]] as const) lathe(g, q, 1, dame ? (i % 2 ? C.papier : C.gold) : (i % 2 ? 0x2f3e4c : C.petrol), { ...o, from: i * 45, to: i * 45 + 45 }); });
  });
};
export const wetterhaus: Model<WetteramtState> = {
  name: 'Wetterhäuschen',
  area: { x0: -1.5, x1: 1.5, z0: -0.9, z1: 1.3, top: 2.9 },
  base: (g) => {
    g.box(2.5, 0.35, 1.7, 0, -0.03, 0.1, C.brettDunkel, { snow: 0.4 });
    g.box(2.2, 1.35, 0.1, 0, 0.32, -0.6, C.span, DRY);
    for (const s of [-1, 1]) g.box(0.1, 1.35, 0.95, s * 1.05, 0.32, -0.15, C.span, DRY);
    const bogen = (x: number): (readonly [number, number])[] => [[x - 0.36, 0.34], [x + 0.36, 0.34], [x + 0.36, 1.05], [x + 0.25, 1.3], [x, 1.42], [x - 0.25, 1.3], [x - 0.36, 1.05]];
    slab(g, [[-1.1, 0.32], [1.1, 0.32], [1.1, 1.67], [0, 2.5], [-1.1, 1.67]], 0.1, 0, 0, 0.28, C.span, { snow: 0, glow: 0.05 }, [bogen(-0.55), bogen(0.55)]);
    for (const s of [-1, 1]) {
      g.box(1.68, 0.1, 1.35, s * 0.67, 2.02, -0.08, C.rot, { rz: -s * 0.648, snow: 0 });
      g.box(1.6, 0.09, 1.28, s * 0.68, 2.12, -0.08, C.schnee, { rz: -s * 0.648 });
    }
  },
  detail: (g) => {
    const p = pen(g, 0.385);
    for (const x of [-0.55, 0.55]) p.path([[x - 0.42, 0.36], [x - 0.42, 1.08], [x - 0.29, 1.36], [x, 1.49], [x + 0.29, 1.36], [x + 0.42, 1.08], [x + 0.42, 0.36]], 0.07, C.petrol, 1);
    // Herz und Punkte
    p.poly([[0, 1.62], [0.17, 1.84], [0.15, 1.98], [0.06, 2], [0, 1.92], [-0.06, 2], [-0.15, 1.98], [-0.17, 1.84]], C.rot, 1);
    for (const x of [-0.98, 0, 0.98]) for (const y of [0.55, 0.85, 1.15]) p.disc(0.035, x, y, x ? C.emaille : C.gold, 2, 7);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.ball(0.055, s * (0.12 + i * 0.19), 2.46 - i * 0.145, 0.62, C.emaille, DRY, 6);
    for (let i = 0; i < 9; i++) { g.box(0.05, 0.3, 0.05, -1.16 + i * 0.29, 0.3, 0.93, C.zahnstocher, DRY); }
    g.box(2.4, 0.05, 0.07, 0, 0.545, 0.93, C.zahnstocher, { snow: 0.4 });
    g.box(1.95, 1.2, 0.02, 0, 0.35, -0.53, 0x5a3320, DRY);
    g.ball(0.07, 0, 2.6, 0.55, C.gold, DRY, 7);
  },
  parts: [{ name: 'paar', at: [0, 0.34, 0.2], draw: paar }],
  // Der Balken schwenkt: eine Figur vor die Tür, die andere hinein.
  pose: (s) => ({ paar: { ry: -s.paar * 0.62 } }),
  lamps: [], windows: [], signs: [], smokes: [],
};

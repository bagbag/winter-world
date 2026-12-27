import { TAU, smooth } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, circle, matchstick, pen, slab, windowAt, type Model, type P2 } from '../kit.ts';

/** Sägewerk Span. Ganze Hölzer rutschen vorn links herein, geköpft durch das Gatter, als gelbe Leisten in die Schachtel rechts. */
const AXIS = 2, S = 0.8, LOG = 3, HALL = 4.6;
const PERIOD = 7.8, STROKES = 7;
const PITCH = 1.1, TILT = 0.16;
const WHEEL = 8.05, CRANK = 0.5, FRAME = 1.12, ROD = WHEEL - AXIS - FRAME;

const roofY = (z: number): number => 5.3 + z * 0.256;
const steel = C.eisen;

export type SaegewerkState = { /** Zahl der gesägten Stämme, stetig wachsend */ readonly run: number };

export const saegewerk: Model<SaegewerkState> = {
  name: 'Sägewerk Span',
  area: { x0: -10.4, x1: 10.6, z0: -4.5, z1: 7.5, top: 10 },
  base: (g) => {
    // Halle: hinten niedrig, vorn hoch und offen
    g.box(2 * HALL + 0.7, 0.4, 8, 0, -0.18, 0, C.stein);
    g.box(2 * HALL + 0.3, 0.12, 7.6, 0, 0.2, 0, C.brett, DRY);
    g.box(2 * HALL, roofY(-3.6) - 0.1, 0.22, 0, 0.1, -3.6, C.brett, DRY);
    for (const s of [-1, 1]) {
      g.box(0.2, 3.9, 2.6, s * HALL, 0.1, -2.3, C.brett, DRY);
      g.box(0.2, 1.1, 6.9, s * HALL, 3.9, -0.1, C.brett, DRY);
      g.add(slab([[-3.5, 4.9], [3.4, 4.9], [3.4, roofY(3.4)], [-3.5, roofY(-3.5)]].map(([z, y]) => [-z!, y!] as const), 0.2), s * HALL - 0.1, 0, 0, 1, 1, 1, C.brett, { ry: Math.PI / 2, snow: 0 });
      g.box(0.34, roofY(3.3), 0.34, s * HALL, 0.1, 3.3, C.balken, DRY);
      g.box(0.34, roofY(-3.5) - 0.25, 0.34, s * HALL, 0.1, -3.5, C.balken, DRY);
    }
    g.box(2 * HALL + 0.5, 0.3, 0.3, 0, roofY(3.3) - 0.36, 3.3, C.balken, DRY);
    const ang = -Math.atan(0.256), len = 8.6;
    g.box(2 * HALL + 1.3, 0.2, len, 0, roofY(0), 0, 0x3d5f63, { rx: ang, snow: 0 });
    g.box(2 * HALL + 1.05, 0.2, len - 0.35, 0, roofY(0) + 0.19, -0.05, C.schnee, { rx: ang });

    // Die Firmentafel ist eine Handsäge
    const blade: P2[] = [[5.2, 0.62], [-5.1, 0.12]];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, x = -5.1 + u * 10.3, y = -0.3 - u * 0.52;
      blade.push([x, y]);
      if (i < 26) blade.push([x + 0.36, y - 0.24]);
    }
    g.add(slab(blade, 0.1), 0, roofY(4.3) - 0.1, 4.36, 1, 1, 1, C.stahl, { snow: 0, glow: 0.05 });
    const grip: P2[] = [[4.8, 0.72], [5.6, 0.98], [6.5, 0.95], [7.05, 0.62], [6.92, 0.18], [7.2, -0.35], [7.05, -0.85], [6.6, -1.15], [6.1, -1.02], [5.6, -0.82], [4.8, -0.78]];
    g.add(slab(grip, 0.22, [[[5.75, 0.5], [6.4, 0.45], [6.45, 0.05], [6.62, -0.45], [6.3, -0.65], [5.75, -0.4]]]), 0, roofY(4.3) - 0.1, 4.3, 1, 1, 1, WARE.band, { snow: 0.3, glow: 0.05 });

    // Bock für das Sägerad
    for (const z of [-0.42, 0.62]) for (const s of [-1, 1]) g.beam([s * 1.1, roofY(z) - 0.1, z], [s * 0.1, WHEEL + 0.1, z], 0.1, C.balken, DRY);
    g.box(0.9, 0.7, 0.9, 0, roofY(0.1) + 0.05, 0.1, C.brettDunkel, { snow: 0.6 });

    // Gatterständer und Rollentisch
    for (const z of [-0.98, 0.98]) g.box(0.36, 4, 0.26, 0, 0.3, z, 0x2f5a4a, DRY);
    g.box(0.44, 0.3, 2.3, 0, 4.2, 0, 0x2f5a4a, DRY);
    for (const s of [-1, 1]) {
      for (const z of [-0.5, 0.5]) g.box(HALL - 0.45, 0.16, 0.12, s * (HALL / 2 + 0.2), AXIS - S / 2 - 0.2, z, steel, DRY);
      for (const x of [0.8, 2.4, 4]) g.box(0.16, 1.2, 1.1, s * x, 0.3, 0, steel, DRY);
    }

    // Kopf-ab-Häuschen links, Schachtel rechts
    g.box(3.6, 3.1, 1.5, -HALL - 1.8, 0, -0.05, C.brettDunkel, DRY);
    g.roof(4.1, 0.9, 2.1, -HALL - 1.8, 3.1, -0.05, WARE.band, DRY);
    g.roof(3.95, 0.9, 1.95, -HALL - 1.8, 3.24, -0.05, C.schnee);
    g.box(3.6, 0.95, 1.5, HALL + 1.9, 0, 0, C.stein);
    g.box(3.6, 1.7, 1.7, HALL + 1.9, 1.1, 0, WARE.papier, { snow: 0.2 });
    g.box(3.62, 1.34, 1.34, HALL + 1.91, 1.28, 0, C.papier, DRY);

    // Rutsche mit Annahmekasten
    const X = -HALL - 1.8, y0 = AXIS - S / 2 - 0.12;
    for (const s of [-1, 1]) {
      g.beam([X + s * 1.1, y0 - 0.08, 0.5], [X + s * 1.1, y0 - 0.08 + TILT * 6.1, 6.6], 0.1, C.balken, DRY);
      for (const z of [2.4, 4.6]) g.box(0.2, y0 + TILT * (z - 0.5) - 0.1, 0.2, X + s * 1.1, 0, z, C.balken);
    }
    g.box(3.9, 1.75, 1.35, X, 2.05, 6.6, WARE.papier, { snow: 0.2 });
    for (const s of [-1, 1]) for (const z of [6.1, 7.1]) g.box(0.24, 2.1, 0.24, X + s * 1.7, 0, z, C.balken);
    for (const z of [6.1, 7.1]) g.box(3.4, 0.16, 0.14, X, 0.7, z, C.balken);
  },
  detail: (g) => {
    const X = -HALL - 1.8;
    // Bretterfugen, Fenstersprossen, Werkzeugwand
    for (let i = 0; i < 15; i++) g.box(0.05, 3.9, 0.04, -4.3 + i * 0.614, 0.32, -3.47, C.brettDunkel, DRY);
    for (let i = 0; i < 15; i++) g.box(0.05, 4, 0.04, -4.3 + i * 0.614, 0.2, -3.73, C.brettDunkel, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.box(0.04, 3.7, 0.05, s * (HALL + 0.11), 0.2, -3.3 + i * 0.52, C.brettDunkel, DRY);
    g.box(3.4, 0.14, 0.7, 2.5, 1.1, -3.05, C.span, DRY);
    for (const x of [1, 4]) g.box(0.12, 0.85, 0.6, x, 0.3, -3.05, C.brettDunkel, DRY);
    g.box(3, 1.2, 0.05, 2.5, 1.8, -3.44, 0x2f5a4a, DRY);
    for (let i = 0; i < 6; i++) {
      const x = 1.3 + i * 0.47;
      g.box(0.07, 0.36, 0.05, x, 2.38, -3.38, WARE.holz, DRY);
      if (i % 3 === 0) g.box(0.3, 0.14, 0.09, x, 2.3, -3.38, C.stahl, DRY);
      else if (i % 3 === 1) g.box(0.14, 0.5, 0.04, x, 1.88, -3.38, C.stahl, DRY);
      else g.cyl(0.13, 0.13, 0.04, x, 2.24, -3.38, C.stahl, { rx: Math.PI / 2, snow: 0 }, 10);
    }
    // Schraubstock, Leimtopf, Ernas Eistee, das Holzlineal, das stets zu kurz ist
    g.box(0.3, 0.26, 0.3, 1.4, 1.24, -2.95, 0x3f78b8, DRY);
    g.cyl(0.13, 0.13, 0.26, 2.2, 1.24, -2.95, WARE.mehl, DRY, 8);
    g.cyl(0.08, 0.06, 0.24, 2.7, 1.24, -2.9, C.eis, DRY, 7);
    g.box(0.9, 0.025, 0.09, 3.4, 1.24, -2.9, WARE.holz, { snow: 0, ry: 0.2 });
    for (let i = 0; i < 8; i++) g.box(0.015, 0.03, 0.05, 3.03 + i * 0.105, 1.242, -2.84 - i * 0.021, C.dunkel, { snow: 0, ry: 0.2 });
    // Leistenregal links: jede Sorte ein Fach
    for (let k = 0; k < 4; k++) {
      g.box(2.2, 0.08, 0.7, -3.1, 0.5 + k * 0.75, -3.1, C.balken, DRY);
      for (let i = 0; i < 9; i++) g.box(2.3, 0.1, 0.12, -3.1 + ((i * 7) % 5) * 0.03, 0.58 + k * 0.75 + (i % 2) * 0.11, -3.36 + Math.floor(i / 2) * 0.14, [WARE.holz, C.span, C.spanDunkel, C.brett][(k + (i % 2)) % 4]!, DRY);
    }
    for (const x of [-4.2, -2]) g.box(0.1, 3.1, 0.7, x, 0.3, -3.1, C.balken, DRY);

    // Rollen, Führungen, Anzeiger am Gatter
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.cyl(0.07, 0.07, 0.9, s * (0.62 + i * 0.52), AXIS - S / 2 - 0.52, 0, C.stahl, { rx: Math.PI / 2, snow: 0 }, 7);
    for (const s of [-1, 1]) for (const z of [-0.46, 0.46]) g.cyl(0.08, 0.08, 0.7, s * 0.42, AXIS - 0.35, z * 1.12, C.stahl, DRY, 7);
    g.cyl(0.24, 0.24, 0.06, 0, 3.55, 1.13, C.papier, { rx: Math.PI / 2, snow: 0 }, 14);
    g.box(0.03, 0.18, 0.03, 0.04, 3.58, 1.18, C.kopf, { rz: -0.5, snow: 0 });
    // Späne: goldener Berg, Schaufel, Besen
    g.cone(0.95, 0.75, 0, 0.3, 0.1, WARE.holz, DRY, 11);
    g.cone(0.6, 0.45, 0.8, 0.3, 0.7, 0xe0a830, DRY, 9);
    for (let i = 0; i < 34; i++) g.box(0.12, 0.025, 0.06, Math.cos(i * 2.4) * (0.9 + (i % 7) * 0.19), 0.33, 0.35 + Math.sin(i * 2.4) * (0.8 + (i % 5) * 0.2), i % 3 ? WARE.holz : C.span, { ry: i, snow: 0 });
    g.beam([1.75, 0.35, 1.7], [2.1, 1.55, 1.2], 0.03, C.spanDunkel, DRY);
    g.box(0.42, 0.06, 0.42, 1.68, 0.34, 1.78, C.stahl, { ry: 0.3, snow: 0 });
    // Ernas Podest mit Hebel und Hocker
    g.box(1.5, 0.3, 1.1, -2.1, 0.32, 2, C.span, DRY);
    g.box(0.5, 0.95, 0.35, -2.7, 0.6, 1.4, 0x2f5a4a, DRY);
    g.beam([-2.7, 1.5, 1.4], [-2.5, 1.95, 1.5], 0.03, C.stahl, DRY);
    g.ball(0.08, -2.5, 1.97, 1.5, C.kopf, DRY, 7);
    g.cyl(0.05, 0.05, 0.03, -2.85, 1.55, 1.5, WARE.glas, DRY, 8);
    // Hängelampen (elektrisch, selbstverständlich)
    for (const x of [-2.6, 2.6]) {
      g.beam([x, roofY(1.4), 1.4], [x, 4.3, 1.4], 0.02, C.dunkel, DRY);
      g.cone(0.42, 0.3, x, 4.1, 1.4, 0x2f5a4a, DRY, 12);
      g.ball(0.13, x, 4.1, 1.4, C.warm, { glow: 2.6, snow: 0 }, 8);
    }

    // Häuschen: Schlitz, Lederstreifen, Kopfrutsche und die sorgfältig gekühlte Kopfkiste
    g.box(3.6, 1.15, 0.05, X, 1.45, 0.71, C.dunkel, DRY);
    g.box(0.05, 1.05, 1.1, -HALL + 0.02, 1.5, 0, C.dunkel, DRY);
    for (let i = 0; i < 5; i++) g.box(0.03, 0.26, 0.17, -HALL + 0.07, 2.34, -0.42 + i * 0.21, C.balken, DRY);
    for (let i = 0; i < 12; i++) g.box(0.24, 0.24, 0.03, X - 1.6 + i * 0.29, 2.5, 0.75, C.balken, DRY);
    for (let y = 0.4; y < 3; y += 0.42) g.box(3.64, 0.05, 1.54, X, y, -0.05, C.balken, DRY);
    g.box(1, 0.08, 0.7, X - 2.1, 1.2, -0.05, C.stahl, { rz: 0.55, snow: 0 });
    g.box(1.1, 0.75, 1.5, X - 2.9, 0, -0.05, WARE.papier, { snow: 0.2 });
    g.box(0.96, 0.08, 1.36, X - 2.9, 0.72, -0.05, C.schnee);
    for (let i = 0; i < 9; i++) g.ball(0.17, X - 3.2 + (i % 3) * 0.3, 0.86, -0.5 + Math.floor(i / 3) * 0.44, C.kopf, { snow: 0.15, sy: 1.2, sx: 1 }, 6);
    // Bildtafel am Annahmekasten: Holz, Säge, Leisten
    g.box(3.92, 0.12, 1.37, X, 2.1, 6.6, WARE.band, DRY);
    g.box(3.92, 0.12, 1.37, X, 3.6, 6.6, WARE.band, { snow: 0.2 });
    g.at(X, 2.92, 7.29, 0, () => {
      const p = pen(g, DRY);
      p.poly([[-1.75, -0.58], [1.75, -0.58], [1.75, 0.58], [-1.75, 0.58]], C.papier, 0);
      p.bar([-1.55, -0.1], [-0.75, -0.1], 0.15, C.spanDunkel, 1);
      p.disc(0.15, -1.5, -0.1, C.kopf, 2, 12);
      p.poly([[-0.62, -0.22], [-0.42, -0.1], [-0.62, 0.02]], C.dunkel, 1);
      const saw: P2[] = [];
      for (let i = 0; i < 24; i++) saw.push([Math.cos((i / 24) * TAU) * (i % 2 ? 0.42 : 0.33), Math.sin((i / 24) * TAU) * (i % 2 ? 0.42 : 0.33)]);
      p.poly(saw, 0x7d8890, 1);
      p.disc(0.12, 0, 0, C.kopf, 2, 12);
      p.poly([[0.52, -0.22], [0.72, -0.1], [0.52, 0.02]], C.dunkel, 1);
      for (let i = 0; i < 4; i++) p.bar([0.85, -0.38 + i * 0.19], [1.6, -0.38 + i * 0.19], 0.11, 0xd9971c, 1);
    });
    // Schachtel rechts: Banderole, Schlitz
    g.box(0.06, 1.1, 1.12, HALL + 0.09, 1.42, 0, C.dunkel, DRY);
    g.box(3.66, 0.3, 1.74, HALL + 1.9, 1.75, 0, WARE.band, DRY);
    for (let i = 0; i < 4; i++) g.box(0.05, 0.62, 0.13, HALL + 3.73, 1.6, -0.36 + i * 0.24, WARE.holz, DRY);
    // Fertige Leistenbündel mit rotem Band
    for (const [x, y, z, r] of [[6.2, 0, 2, 0.04], [6.25, 0.62, 2.05, -0.05], [8.9, 0, 2.2, 1.5], [9.3, 0, -1, 1.57], [9.3, 0.62, -1, 1.52], [9.95, 0, -1, 1.6]] as const)
      g.at(x, y, z, r, () => {
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) g.box(2.6 + ((i + k) % 2) * 0.1, 0.17, 0.17, 0, i * 0.19, (k - 1) * 0.19, (i + k) % 3 ? WARE.holz : 0xe3a92c, { snow: i === 2 ? 0.5 : 0 });
        for (const s of [-0.8, 0.8]) g.box(0.09, 0.61, 0.62, s, -0.01, 0, WARE.band, DRY);
      });
    // Wartendes Holz neben der Rutsche
    for (const [y, z] of [[0.36, -1.9], [0.36, -2.75], [0.36, -3.6], [1.12, -2.3], [1.12, -3.15]] as const) matchstick(g, [-4.95, y, z], [-8.6 - ((z * 7) % 1) * 0.3, y, z], 0.72, { snow: 0.5 });
    g.ball(0.7, 4.9, 0, 4.3, C.schnee, { sy: 0.4 }, 8);
    g.ball(0.55, -5.2, 0, -4.2, C.schnee, { sy: 0.5 }, 8);
  },
  parts: [
    {
      name: 'zulauf', at: [-HALL - 1.8, AXIS, 0],
      draw: (g) => {
        for (let k = 1; k <= 6; k++) {
          const z = k * PITCH, y = k * PITCH * TILT;
          g.box(3.3, S, S, 0.05, y - S / 2, z, C.span, { rx: -Math.atan(TILT), snow: 0 });
          for (const s of [-0.2, 0.18]) g.box(3.1, 0.03, 0.05, 0.05, y + S / 2 - 0.01, z + s, C.spanDunkel, { rx: 0, snow: 0 });
          g.ball(0.56, -1.62, y, z, C.kopf, { sx: 0.75, snow: 0 }, 9);
        }
      },
    },
    {
      name: 'stamm', at: [0, AXIS, 0],
      draw: (g) => {
        g.box(1, S, S, -0.5, -S / 2, 0, C.span, DRY);
        for (const z of [-0.22, 0.05, 0.27]) g.box(1, 0.02, 0.04, -0.5, S / 2 - 0.002, z, C.spanDunkel, DRY);
        for (const y of [-0.2, 0.14]) g.box(1, 0.04, 0.02, -0.5, y, S / 2 - 0.002, C.spanDunkel, DRY);
      },
    },
    {
      name: 'leisten', at: [0, AXIS, 0],
      draw: (g) => {
        for (let i = 0; i < 4; i++) g.box(1, S, 0.145, 0.5, -S / 2, (i - 1.5) * 0.212, i % 2 ? WARE.holz : 0xe7ab2b, DRY);
      },
    },
    {
      name: 'gatter', at: [0, AXIS, 0],
      draw: (g) => {
        for (const s of [-1, 1]) {
          g.box(0.2, 0.18, 1.62, 0, s * (FRAME - 0.09) - 0.09, 0, C.kopf, DRY);
          g.box(0.14, 2 * FRAME - 0.3, 0.12, 0, -FRAME + 0.15, s * 0.74, C.kopf, DRY);
        }
        for (let i = 0; i < 5; i++) g.box(0.15, 2 * FRAME - 0.3, 0.02, 0, -FRAME + 0.15, (i - 2) * 0.212, 0xdfe6ea, DRY);
        g.box(0.12, 0.34, 0.12, 0, FRAME - 0.06, 0.2, C.kopf, DRY);
      },
    },
    {
      name: 'stange', at: [0, AXIS + FRAME, 0.2],
      draw: (g) => {
        g.box(0.12, ROD, 0.09, 0, 0, 0, C.messing, DRY);
        for (const y of [0, ROD]) g.cyl(0.14, 0.14, 0.12, 0, y - 0.06, 0, C.eisen, { rx: Math.PI / 2, snow: 0 }, 9);
      },
    },
    {
      name: 'saegerad', at: [0, WHEEL, 0],
      draw: (g) => {
        const teeth: P2[] = [];
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * TAU, b = ((i + 0.75) / 22) * TAU;
          teeth.push([Math.cos(a) * 1.5, Math.sin(a) * 1.5], [Math.cos(b) * 1.85, Math.sin(b) * 1.85]);
        }
        const holes = [0, 1, 2, 3, 4].map((i) => circle(0.27, Math.cos((i / 5) * TAU + 0.6) * 0.95, Math.sin((i / 5) * TAU + 0.6) * 0.95, 10));
        g.add(slab(teeth, 0.1, holes), 0, 0, -0.05, 1, 1, 1, C.stahl, { snow: 0, glow: -0.05 });
        g.cyl(0.52, 0.52, 0.16, 0, -0.08, 0, C.kopf, { rx: Math.PI / 2, snow: 0 }, 14);
        g.cyl(0.12, 0.12, 1.24, 0, -0.62, 0.08, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
        g.cyl(0.09, 0.09, 0.3, CRANK, -0.15, 0.13, C.messing, { rx: Math.PI / 2, snow: 0 }, 8);
      },
    },
  ],
  pose: ({ run }) => {
    const u = run - Math.floor(run), s = u * PERIOD, front = s - HALL, a = -run * STROKES * TAU;
    const px = CRANK * Math.cos(a), top = WHEEL + CRANK * Math.sin(a) - Math.sqrt(ROD * ROD - px * px), dy = top - AXIS - FRAME;
    const cut = Math.max(front, 0), log = LOG - cut;
    // Die Leisten des vorigen Stamms laufen noch aus, während der nächste schon kommt.
    const f = front > 0 ? front : front + PERIOD, back = Math.max(f - LOG, 0), slats = f - back;
    const go = smooth(0.62, 0.94, u) * PITCH;
    return {
      zulauf: { z: -go, y: -go * TILT },
      stamm: { x: Math.min(front, 0) - 0.09, sx: Math.max(log, 0.001), show: log > 0.02 },
      leisten: { x: back + 0.09, sx: Math.max(slats, 0.001), show: slats > 0.02 && back < HALL },
      gatter: { y: dy },
      stange: { y: dy, rz: -Math.asin(px / ROD) },
      saegerad: { rz: a },
    };
  },
  lamps: [
    { x: -2.6, y: 4.1, z: 1.6, r: 6, color: C.warm, power: 0.9 }, { x: 2.6, y: 4.1, z: 1.6, r: 6, color: C.warm, power: 0.9 },
    { x: 0, y: 5.6, z: 5.5, r: 6, color: C.warm, power: 0.45 }, { x: -6.4, y: 2.9, z: 8.6, r: 4, color: C.warm, power: 0.45 },
  ],
  windows: [
    windowAt(-2.4, 2.4, -3.76, Math.PI, 1.3, 1.1, KIND.regal), windowAt(2.4, 2.4, -3.76, Math.PI, 1.3, 1.1, KIND.pflanze),
    windowAt(HALL + 0.15, 2.3, -2.3, Math.PI / 2, 1.1, 1.1, KIND.regal),
  ],
  signs: [{ text: 'Sägewerk Span', w: 4.2, h: 0.5, o: { bg: '#7a1a14', px: 100 }, at: [1.2, 6.36, 4.475], ry: 0 }],
  smokes: [],
};

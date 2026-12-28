import type { Geo } from '../../../view/geo.ts';
import { clamp } from '../../../core/math.ts';
import { STOLLENLAMPEN } from '../../../view/table/roehren.ts';
import { BACK, GH, GW, HH, HORCHT, HW, bruchwand, stablampen, truemmer } from './kammer.ts';
import { C, DRY, arch, crystal, dot, hoop, hump, jit, lamp, patch, sheet, slab, stick, turn, wire, type Hump, type Model, type P2 } from './kit.ts';

/*
 * Stollenmund im Gipsbuckel. Dahinter die offene Kristallkammer (kammer.ts), an ihrer Rückwand die Stelle, an der es klopft (G5):
 * Erst steht dort eine Kristallwand, dann fällt sie, dahinter fahren die Züge des Großen Rings vorbei.
 */
const MOUND: Hump = { w: 11.5, h: 10.6, d: 9, b: 8, seed: 3.7 };
/** Mitte des Ringgleises hinter der Kammer */
const TZ = -10.05;
/** Lage der Portale. Dazwischen läuft der Tunnel durch, dunkel macht ihn `tunnelTief` (view/table/roehren.ts). */
const PORTAL = 12.2, ROHR = 2 * PORTAL - 0.4, MAUER = { snow: 0, stuff: 'mauer' } as const;

export type StollenState = {
  /** G5: 0 horcht, 1 gräbt, 2 Durchbruch, 3 Fenster */
  readonly stage: 0 | 1 | 2 | 3;
  /** Fortschritt innerhalb der Stufe, 0…1. In Stufe 1 wandern die Lichter tiefer, in Stufe 2 fällt die Wand. */
  readonly step: number;
  /** Klopfzeichen: klingt je Schlag von 1 auf 0 ab */
  readonly knock: number;
};

/** Kristalle, die durch den Gips nach draußen wachsen. Sie glimmen, damit man nachts ahnt, was im Buckel steckt. */
const cluster = (g: Geo, x: number, y: number, z: number, rx: number, rz: number, k: number, seed: number, n = 5): void => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, q = i ? 0.34 * k : 0, tilt = i ? 0.42 : 0.06;
    crystal(g, k * (i ? 0.16 + 0.08 * jit(seed, i) : 0.3), k * (i ? 0.7 + 0.6 * jit(seed + 9, i) : 1.7), x + Math.sin(a) * q, y - 0.1 * k, z + Math.cos(a) * q, [C.salz, C.salzHell, C.salzTief][i % 3]!, { rx: rx + Math.cos(a) * tilt, rz: rz - Math.sin(a) * tilt });
  }
};
/** Zierband aus Stuck um den Lochrand */
const band = (g: Geo, grow: number, prof: readonly P2[], color: number): void => sheet(g, 36, prof.length - 1, (u, v) => {
  const [r, z] = prof[Math.round(v * (prof.length - 1))]!, [x, y] = arch(HW + grow + r, HH + grow + r, u * Math.PI);
  return [x, y - (u === 0 || u === 1 ? 0.3 : 0), z];
}, color, { snow: 0.6, flip: true });

/** Umriss eines Portals */
const bogen = (hw: number, h: number): P2[] => Array.from({ length: 21 }, (_, i) => arch(hw, h, (i / 20) * Math.PI));

export const stollen: Model<StollenState> = {
  name: 'Stollenmund',
  area: { x0: -12.8, x1: 12.8, z0: -18, z1: 2.4, top: 12 },
  base: (g) => {
    hump(g, MOUND, (u) => arch(HW, HH, u * Math.PI), [0, 0], 52, 18, ([x, y, z]) => Math.abs(x) > 8 && y < 4.6 && Math.abs(z - TZ) < 2.3);
    // Stuckrahmen, als wäre der Berg ein Wohnzimmer
    band(g, -0.12, [[0, -0.7], [0, 0.42], [0.16, 0.5], [0.24, 0.36], [0.5, 0.36], [0.56, 0.46], [0.72, 0.42], [0.8, 0.22], [0.86, -0.5]], C.gipsBruch);
    // Boden vor dem Mund und der Bahntunnel hinter der Bruchstelle, mit gemauerter Wand
    g.box(2 * HW + 2.6, 0.12, 1.3, 0, -0.07, 0.45, 0xb58890, { snow: 0, stuff: 'stein' });
    g.box(ROHR, 4.3, 0.2, 0, -0.1, TZ - 1.65, 0x9a7f80, MAUER);
    g.box(ROHR, 0.2, 3.2, 0, 4.1, TZ, 0x8a7072, MAUER);
    g.box(ROHR, 0.05, 3.2, 0, -0.03, TZ, 0x6b5b5e, { snow: 0, stuff: 'stein' });
    for (const x of STOLLENLAMPEN.x) { const { y, z } = STOLLENLAMPEN; g.ball(0.13, x, y, TZ + z, 0xffdf9e, { snow: 0, glow: -3 }, 8); for (const k of [-1, 1]) g.box(0.32, 0.05, 0.26, x, y - 0.03 + k * 0.19, TZ + z, 0x2f2a26, DRY); }
    // Trennwand zur Kammer: davor liegt die Rückplatte der Bruchwand, dahinter fährt der Zug.
    slab(g, [[-ROHR / 2, -0.1], [ROHR / 2, -0.1], [ROHR / 2, 4.2], [-ROHR / 2, 4.2]], 0.16, 0, 0, BACK - 0.34, 0x9a7f80, { ...MAUER, holes: [bogen(GW, GH)] });
    // Die Trennwand steht enger als der Bogen: Eine Stirnwand schließt den Schlitz daneben.
    for (const s of [-1, 1]) g.box(0.2, 4.3, 0.9, s * (PORTAL - 0.4), -0.1, TZ + 1.55, 0x9a7f80, MAUER);
    for (const s of [-1, 1]) g.at(s * PORTAL, 0, TZ, (s * Math.PI) / 2, () => {
      slab(g, [[-3, -0.3], [3, -0.3], [3, 4.3], [2.2, 5.1], [-2.2, 5.1], [-3, 4.3]], 0.6, 0, 0, 0, C.gipsBruch, { snow: 0.4, holes: [bogen(1.55, 3.9)] });
      // Der Vorbau schließt die Lücke zwischen Portal und Buckel.
      slab(g, [[-2.9, -0.3], [2.9, -0.3], [2.9, 4.2], [2.1, 5], [-2.1, 5], [-2.9, 4.2]], 2.6, 0, 0, -1.5, C.gipsBruch, { snow: 0.7, holes: [bogen(1.75, 4.15)] });
      sheet(g, 20, 1, (u, v) => { const [x, y] = arch(1.55 + 0.4 * v, 3.9 + 0.4 * v, u * Math.PI); return [x, y - 0.1, 0.36]; }, C.gips, { snow: 0.2, flip: true });
    });
    // Kristalle, die oben durch den Gips gewachsen sind: Nachts zeigt der Buckel, was in ihm steckt
    for (const [x, y, z, rx, rz, k] of [[4.2, 8.9, -7.6, 0.25, -0.35, 1.5], [5.4, 8.3, -8.6, 0, -0.6, 1.0], [-6.7, 7.2, -6.4, 0.5, 0.5, 1.1]] as const) cluster(g, x, y, z, rx, rz, k, x + 2, 6);
    // Korken am Horchplatz: Salome steht darauf, deshalb gehört er nicht ins Nahdetail.
    g.at(5.55, 0, 0.1, 0.1, () => void g.cyl(0.26, 0.24, 0.42, -0.55, 0, 0.95, 0xc79a68, { snow: 0.2 }, 14));
  },
  detail: (g) => {
    // Stuck: Zahnschnitt, Rosetten, Schlussstein mit Löffel und Hammer
    for (let i = 0; i < 31; i++) { const a = ((i + 0.5) / 31) * Math.PI, [x, y] = arch(HW + 0.25, HH + 0.25, a), [ox, oy] = arch(HW + 0.1, HH + 0.1, a + 0.02), [px, py] = arch(HW + 0.1, HH + 0.1, a - 0.02); g.box(0.16, 0.16, 0.14, x, y - 0.08, 0.45, C.gipsBruch, { snow: 0.3, rz: Math.atan2(oy - py, ox - px) }); }
    for (const s of [-1, 1]) g.at(s * (HW + 0.35), 0.55, 0.45, 0, () => {
      g.box(0.95, 1.1, 0.16, 0, -0.85, 0, C.gipsBruch, { snow: 0.3 });
      for (let i = 0; i < 8; i++) g.ball(0.13, Math.cos(i * 0.785) * 0.24, 0.72 + Math.sin(i * 0.785) * 0.24, 0.02, C.gipsBruch, { snow: 0.1, sz: 0.6 }, 6);
      g.ball(0.13, 0, 0.72, 0.06, C.salz, DRY, 7);
    });
    slab(g, [[-0.7, -0.75], [0.7, -0.75], [0.95, 0.55], [0.5, 0.85], [0, 1.05], [-0.5, 0.85], [-0.95, 0.55]], 0.3, 0, HH + 0.45, 0.42, C.gipsBruch, { snow: 0.5 });
    g.at(0, HH + 0.42, 0.6, 0, () => {
      g.box(0.09, 1.1, 0.05, 0, -0.55, 0, C.messing, { snow: 0, rz: 0.7 });
      g.box(0.44, 0.2, 0.08, -0.38, 0.36, 0.01, C.messing, { snow: 0, rz: 0.7 });
      g.box(0.08, 0.9, 0.05, 0, -0.5, 0.05, C.chrom, { snow: 0, rz: -0.7 });
      g.ball(0.19, 0.4, 0.46, 0.06, C.chrom, { snow: 0, rz: -0.7, sy: 1.5, sz: 0.4 }, 9);
    });
    // Horchplatz rechts: Trinkglas an der Wand, Strichliste
    g.at(5.55, 0, 0.1, 0.1, () => {
      slab(g, [[-0.95, 1.05], [0.8, 0.95], [1.0, 2.2], [0.75, 2.75], [-0.7, 2.7], [-1.05, 2.0]], 0.5, 0.1, 0, -0.2, C.gipsBruch, { snow: 0.3 });
      turn(g, [[0.2, 0], [0.24, 0.02], [0.3, 0.52], [0.27, 0.52], [0.21, 0.06], [0, 0.06]], -0.5, 1.35, 0.6, C.glas, { rx: -Math.PI / 2, snow: 0, seg: 16 });
      hoop(g, 0.285, 0.02, -0.5, 1.35, 0.5, C.gipsBruch, { rx: Math.PI / 2, seg: 16, snow: 0 });
      // Klopfliste: vier Striche, einer quer, und noch einer
      const tally = (x: number, y: number, n: number) => { for (let i = 0; i < Math.min(n, 4); i++) patch(g, 0.035, 0.26, x + i * 0.085, y, 0.062, C.petrolDunkel, { rz: (jit(i, x) - 0.5) * 0.15 }); if (n > 4) patch(g, 0.4, 0.035, x + 0.13, y, 0.066, C.petrolDunkel, { rz: 0.35 }); };
      [5, 5, 5, 3].forEach((n, i) => tally(-0.15 + (i % 2) * 0.5, 2.38 - Math.floor(i / 2) * 0.38, n));
      [5, 1].forEach((n, i) => tally(-0.15 + i * 0.5, 1.55, n));
      for (let i = 0; i < 9; i++) dot(g, 0.025, -0.55 + (jit(i, 1) - 0.5) * 0.4, 0.06 + jit(i, 2) * 0.32, 1.206, 0x8a6238, undefined, 6);
      // Galgen für den Klopflöffel
      wire(g, [0.35, 3.0, -0.2], [0.35, 3.05, 0.42], 0.03, C.eisen);
    });
    // Tafeln: Brett über dem Mund, Pfahl für den Hinweis
    g.box(4.8, 0.8, 0.1, 0, HH + 1.65, 0.55, C.holzTief, { snow: 0.6 });
    for (const s of [-1, 1]) g.box(0.12, 0.7, 0.1, s * 1.7, HH + 1.05, 0.5, C.eisen, DRY);
    g.at(8.6, 0, 1.6, -0.2, () => { stick(g, 1.9, 0.2, 0.1, 0, 0.95, -0.09, C.holz, { rz: Math.PI / 2 }); g.box(2, 0.72, 0.05, 0, 1.39, -0.035, C.holzDunkel); });
    // Halde und Spuren vor dem Mund
    for (let i = 0; i < 16; i++) g.ball(0.1 + 0.14 * jit(i, 3), (i % 2 ? 1 : -1) * (3.5 + 1.2 * jit(i, 4)), 0, 0.8 + 1.1 * jit(i, 5), i % 3 ? C.gips : C.salz, { sy: 0.7, ry: i, snow: 0.4 }, 5);
  },
  parts: [
    { name: 'wand', at: [0, 0, BACK], draw: bruchwand },
    { name: 'brocken', at: [0, 0.05, BACK + 0.6], draw: truemmer },
    // Galerie: Geländer aus Salzstangen, zwei Hocker
    {
      name: 'galerie', at: [0, 0.05, BACK + 0.75], draw: (g) => {
        for (let i = 0; i < 6; i++) { g.cyl(0.055, 0.055, 0.78, -2.25 + i * 0.9, 0, 0, 0xa9662c, DRY, 7); for (let k = 0; k < 4; k++) g.ball(0.022, -2.25 + i * 0.9 + 0.05 * Math.sin(k * 2.2), 0.15 + k * 0.17, 0.05 * Math.cos(k * 1.4), C.gipsBruch, DRY, 4); }
        g.beam([-2.6, 0.8, 0], [2.6, 0.8, 0], 0.06, 0xb87331, DRY);
        g.beam([-2.5, 0.42, 0], [2.5, 0.42, 0], 0.035, 0xb87331, DRY);
        for (const x of [-1.1, 1.2]) g.cyl(0.24, 0.22, 0.38, x, 0, 1.0, 0xc79a68, DRY, 12);
      },
    },
    { name: 'licht', at: [0, 0.05, 0], draw: stablampen },
    {
      name: 'löffel', at: [5.95, 3.05, 0.42], draw: (g) => {
        wire(g, [0, 0, 0], [0, -0.55, 0], 0.012, C.faden);
        g.box(0.05, 0.55, 0.02, 0, -1.1, 0, C.chrom, DRY);
        g.ball(0.12, 0, -1.2, 0, C.chrom, { snow: 0, sy: 1.5, sz: 0.4 }, 8);
      },
    },
    { name: 'steinchen', at: [5.3, 0.02, 1.0], draw: (g) => { for (let i = 0; i < 9; i++) g.ball(0.05, 0.35 + jit(i, 1) * 0.9, 0.03, (jit(i, 2) - 0.5) * 0.8, i % 2 ? C.salz : C.gipsBruch, DRY, 5); } },
  ],
  pose: ({ stage, step, knock }) => {
    const fall = stage < 2 ? 0 : stage > 2 ? 1 : clamp(step);
    return {
      // Die Wand rutscht in sich zusammen, statt zu kippen; am Ende liegen nur noch Brocken
      wand: { y: -fall * 3.4, z: knock * 0.03, show: fall < 0.98 },
      brocken: { sy: Math.max(0.01, fall), show: fall > 0.02 && stage === 2 },
      galerie: { show: stage === 3 },
      licht: { z: stage === 0 ? HORCHT : stage === 1 ? HORCHT - 4.2 * clamp(step) : HORCHT - 4.2 },
      löffel: { rz: knock * 0.5 * Math.sin(knock * 14) },
      steinchen: { y: Math.max(0, Math.sin(knock * 9)) * knock * 0.22 },
    };
  },
  // Schein aus dem Mund: Das ist Feuer und fällt nie aus.
  lamps: [{ ...lamp(0, 3.4, 2.4, 6, 0.5, 0xffab86), q: -1 }, lamp(5.4, 2.6, 1.6, 3, 0.4)],
  windows: [],
  signs: [
    { text: 'Salzstollen', w: 4.6, h: 0.62, o: { bg: '#1f474f', fg: '#f9ccd4', px: 90 }, at: [0, HH + 2.05, 0.62], ry: 0 },
    { text: 'Dieser Stollen enthält\nkeine Rosinen', w: 1.9, h: 0.62, o: { bg: '#f0e4cb', fg: '#4c3324', px: 150 }, at: [8.6, 1.75, 1.6], ry: -0.2 },
  ],
  smokes: [],
};

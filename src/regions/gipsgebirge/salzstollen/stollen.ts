import type { Geo } from '../../../view/geo.ts';
import { clamp, smooth } from '../../../core/math.ts';
import { C, DRY, LIT, arch, crystal, dot, hoop, hump, jit, lamp, line, patch, sheet, slab, stick, turn, wire, type Hump, type Model, type P2, type V3 } from './kit.ts';

/*
 * Stollenmund im Gipsbuckel. Dahinter eine offene Kristallkammer, an ihrer Rückwand die Stelle, an der es klopft (G5):
 * Erst steht dort eine Kristallwand, dann fällt sie, dahinter zieht ein Zug vorbei.
 */
const MOUND: Hump = { w: 11.5, h: 10.6, d: 9, b: 8, seed: 3.7 };
const HW = 3.3, HH = 4.8, BACK = -8.6, GW = 2.5, GH = 3.1, TZ = -11.2;
// Ein Wagen ist erst weit neben dem Fenster ganz verdeckt: HIDE ist diese Lage seiner Mitte
const CARS = 4, CAR = 4.6, GAP = 0.4, HIDE = 6.3, RUN = 2 * HIDE + (CARS - 1) * (CAR + GAP);
const wall = (a: number, t: number): V3 => {
  // Querschnitt der Kammer: am Mund so groß wie das Loch, in der Mitte weiter, hinten auf die Bruchstelle zu
  const k = smooth(0, 0.3, t), e = smooth(0.74, 1, t), w = HW + 1.9 * k, h = HH + 1.5 * k;
  const [x, y] = arch(w + (GW - w) * e, h + (GH - h) * e, a);
  return [x, y, -0.25 + (BACK + 0.25) * Math.min(1, t * 1.16)];
};
const cars = (u: number): number[] => Array.from({ length: CARS }, (_, i) => -HIDE + u * RUN - i * (CAR + GAP));

export type StollenState = {
  /** G5: 0 horcht, 1 gräbt, 2 Durchbruch, 3 Fenster */
  readonly stage: 0 | 1 | 2 | 3;
  /** Fortschritt innerhalb der Stufe, 0…1. In Stufe 1 wandern die Lichter tiefer, in Stufe 2 fällt die Wand. */
  readonly step: number;
  /** Klopfzeichen: klingt je Schlag von 1 auf 0 ab */
  readonly knock: number;
  /** Zug hinter dem Fenster, 0…1 über die ganze Durchfahrt; null heißt kein Zug */
  readonly train: number | null;
};

const helper = (g: Geo, x: number, y: number, z: number): void => {
  // Grubenlampe: Teelicht im Drahtkorb
  g.cyl(0.13, 0.15, 0.1, x, y, z, C.chrom, DRY, 10);
  g.ball(0.1, x, y + 0.17, z, LIT, { snow: 0, glow: -2.4 }, 7);
  hoop(g, 0.15, 0.02, x, y + 0.2, z, C.messing, { seg: 8, snow: 0 });
  line(g, [[x - 0.14, y + 0.1, z], [x - 0.1, y + 0.36, z], [x, y + 0.44, z], [x + 0.1, y + 0.36, z], [x + 0.14, y + 0.1, z]], 0.016, C.eisen);
};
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

export const stollen: Model<StollenState> = {
  name: 'Stollenmund',
  area: { x0: -12.8, x1: 12.8, z0: -18, z1: 2.4, top: 12 },
  base: (g) => {
    hump(g, MOUND, (u) => arch(HW, HH, u * Math.PI), [0, 0], 52, 18);
    // Stuckrahmen, als wäre der Berg ein Wohnzimmer
    band(g, -0.12, [[0, -0.7], [0, 0.42], [0.16, 0.5], [0.24, 0.36], [0.5, 0.36], [0.56, 0.46], [0.72, 0.42], [0.8, 0.22], [0.86, -0.5]], C.gipsBruch);
    // Kammer: gebrochene Salzwände, hinten tiefer im Ton
    const tone = (_u: number, v: number, p: V3): number => 0.62 + 0.5 * jit(Math.round(p[0] * 17), Math.round(p[1] * 13 + p[2] * 7)) - 0.12 * v;
    sheet(g, 20, 10, (u, v) => {
      const p = wall(u * Math.PI, v), n = v > 0 && v < 1 ? 1 + 0.12 * (jit(Math.round(u * 20), Math.round(v * 10)) - 0.6) : 1;
      return [p[0] * n, p[1] * n, p[2]];
    }, C.salz, { flat: true, snow: 0, glow: -0.1, tint: tone });
    // Abschluss um die Bruchstelle, dahinter der Bahntunnel mit gemauerter Wand
    sheet(g, 10, 7, (u, v) => { const p = wall(u * Math.PI, 0.3 + v * 0.55); return [p[0] * 0.98, 0.05, p[2]]; }, 0xb98a92, { flat: true, snow: 0, flip: true, tint: (u, v) => 0.8 + 0.25 * jit(Math.round(u * 10), Math.round(v * 7)) });
    g.box(2 * HW + 2.6, 0.12, -BACK + 1.2, 0, -0.06, BACK / 2 + 0.5, 0xb58890, DRY);
    g.box(17.8, 4, 0.2, 0, -0.1, TZ - 1.5, 0x3d3236, DRY);
    g.box(17.8, 0.2, 3.2, 0, 3.7, TZ, 0x2c2428, DRY);
    g.box(17.8, 0.2, 3.2, 0, -0.14, TZ, 0x4a4042, DRY);
    for (const s of [-1, 1]) g.box(0.2, 4, 3, s * 8.8, -0.1, TZ, 0x181316, DRY);
    for (const s of [-1, 1]) g.box(6, 4, 0.16, s * (GW + 3), -0.1, BACK - 0.5, 0x2c2428, DRY);
    g.box(6, 0.7, 0.16, 0, GH, BACK - 0.5, 0x2c2428, DRY);
    // große Kristalle
    for (const [x, y, z, rx, rz, k] of [[-4.2, 0, -3.4, 0.1, -0.35, 1.5], [4.3, 0, -4.4, 0, 0.4, 1.7], [-3.3, 0, -6.9, 0.2, -0.2, 1.3], [3.5, 0, -7.1, 0.2, 0.25, 1.1], [-2.6, 5.7, -4.6, Math.PI, 0.3, 1.0], [2.3, 5.8, -5.8, Math.PI, -0.3, 1.2], [0.2, 6, -3.4, Math.PI, 0.05, 0.8]] as const) cluster(g, x, y, z, rx, rz, k, x * 3 + z);
    // Kristalle, die oben durch den Gips gewachsen sind: Nachts zeigt der Buckel, was in ihm steckt
    for (const [x, y, z, rx, rz, k] of [[4.2, 8.9, -7.6, 0.25, -0.35, 1.5], [5.4, 8.3, -8.6, 0, -0.6, 1.0], [-6.7, 7.2, -6.4, 0.5, 0.5, 1.1]] as const) cluster(g, x, y, z, rx, rz, k, x + 2, 6);
    // Ausbau aus Eisstielen
    for (const z of [-1.9, -5.4]) {
      for (const s of [-1, 1]) stick(g, 4.4, 0.42, 0.16, s * 3.45, 2.1, z, C.holz, { snow: 0, rz: Math.PI / 2 - s * 0.05 });
      stick(g, 7.7, 0.46, 0.18, 0, 4.3, z + 0.05, C.holz, DRY);
    }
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
    // Schalterleiste mit Lampenkabel, Grubenlampen am Ausbau
    for (const z of [-1.9, -5.4]) {
      for (const s of [-1, 1]) { g.at(s * 2.4, 3.55, z + 0.2, 0, () => helper(g, 0, 0, 0)); wire(g, [s * 2.4, 3.98, z + 0.2], [s * 2.4, 4.3, z + 0.12], 0.02, C.eisen); for (const y of [0.5, 3.9]) g.cyl(0.07, 0.07, 0.05, s * (3.45 - (y - 2.1) * 0.05), y, z + 0.1, C.eisen, { rx: Math.PI / 2, snow: 0 }, 6); }
      for (const x of [-3.2, 3.2]) g.ball(0.07, x, 4.3, z + 0.16, C.eisen, DRY, 6);
    }
    line(g, [[-3.1, 4.45, 0], [-2.6, 4.2, -1.8], [-1, 4.02, -3.4], [-2.4, 4.2, -5.3]], 0.03, C.dunkel);
    // kleine Kristalle an Wänden und Boden
    for (let i = 0; i < 46; i++) {
      const a = (0.03 + 0.94 * jit(i, 1)) * Math.PI, t = 0.22 + 0.55 * jit(i, 2), [x, y, z] = wall(a, t), k = 0.35 + 0.45 * jit(i, 3), l = Math.hypot(x, y);
      crystal(g, 0.16 * k * 1.6, 1.5 * k, x * 0.97, y * 0.97, z, i % 4 ? C.salzHell : C.salzTief, { rz: Math.atan2(x, -y) + (jit(i, 4) - 0.5) * 0.8, rx: (jit(i, 5) - 0.5) * (l ? 0.8 : 0), glow: -0.3 });
    }
    for (let i = 0; i < 40; i++) { const x = (jit(i, 7) < 0.5 ? -1 : 1) * (1.7 + 2.6 * jit(i, 8)), z = -1.4 - 6.4 * jit(i, 9); g.ball(0.06 + 0.12 * jit(i, 10), x, 0.09, z, i % 3 ? C.salz : C.salzHell, { snow: 0, ry: i, sy: 0.8, glow: -0.1 }, 5); }
    // Arbeitsplatz: Eimer, Spitzhacke aus einem Zahnstocher, Salomes Pausenbrot
    g.at(-3.4, 0.05, -2.7, 0.6, () => {
      turn(g, [[0, 0], [0.26, 0], [0.34, 0.5], [0.37, 0.52], [0.3, 0.5], [0.26, 0.3], [0, 0.34]], 0, 0, 0, C.petrol, { snow: 0, seg: 14 });
      for (let i = 0; i < 6; i++) g.ball(0.11, Math.sin(i * 1.1) * 0.15, 0.44, Math.cos(i * 1.1) * 0.15, C.salz, { snow: 0, glow: -0.1 }, 5);
      g.beam([0.8, 0.02, 0.3], [0.62, 1.2, -0.25], 0.03, C.holz, DRY);
      g.beam([0.28, 1.0, -0.12], [0.98, 1.16, -0.32], 0.035, C.chrom, DRY);
    });
    // Horchplatz rechts: Trinkglas an der Wand, Strichliste, Hocker aus einem Korken
    g.at(5.55, 0, 0.1, 0.1, () => {
      slab(g, [[-0.95, 1.05], [0.8, 0.95], [1.0, 2.2], [0.75, 2.75], [-0.7, 2.7], [-1.05, 2.0]], 0.5, 0.1, 0, -0.2, C.gipsBruch, { snow: 0.3 });
      turn(g, [[0.2, 0], [0.24, 0.02], [0.3, 0.52], [0.27, 0.52], [0.21, 0.06], [0, 0.06]], -0.5, 1.35, 0.6, C.glas, { rx: -Math.PI / 2, snow: 0, seg: 16 });
      hoop(g, 0.285, 0.02, -0.5, 1.35, 0.5, C.gipsBruch, { rx: Math.PI / 2, seg: 16, snow: 0 });
      // Klopfliste: vier Striche, einer quer, und noch einer
      const tally = (x: number, y: number, n: number) => { for (let i = 0; i < Math.min(n, 4); i++) patch(g, 0.035, 0.26, x + i * 0.085, y, 0.062, C.petrolDunkel, { rz: (jit(i, x) - 0.5) * 0.15 }); if (n > 4) patch(g, 0.4, 0.035, x + 0.13, y, 0.066, C.petrolDunkel, { rz: 0.35 }); };
      [5, 5, 5, 3].forEach((n, i) => tally(-0.15 + (i % 2) * 0.5, 2.38 - Math.floor(i / 2) * 0.38, n));
      [5, 1].forEach((n, i) => tally(-0.15 + i * 0.5, 1.55, n));
      g.cyl(0.26, 0.24, 0.42, -0.55, 0, 0.95, 0xc79a68, { snow: 0.2 }, 14);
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
    // Schienen und Schotter im Bahntunnel
    for (const s of [-1, 1]) g.box(16, 0.1, 0.09, 0, 0.17, TZ + s * 0.5, C.chromDunkel, DRY);
    for (let i = 0; i < 22; i++) g.box(0.22, 0.08, 1.5, -7.3 + i * 0.7, 0.07, TZ, 0x4a3426, DRY);
    for (let r = 0; r < 7; r++) for (let i = 0; i < 9; i++) patch(g, 0.92, 0.42, -4 + i + (r % 2) * 0.5, 0.35 + r * 0.48, TZ - 1.39, (i * 3 + r) % 4 ? 0x5e4b4d : 0x6d585a);
  },
  parts: [
    {
      name: 'wand', at: [0, 0, BACK], draw: (g) => {
        sheet(g, 8, 4, (u, v) => { const [x, y] = arch(GW + 0.25, GH + 0.2, u * Math.PI), k = 1 - v; return [x * k, 0.02 + y * k + v * 1.1, -0.12 + (v ? 0.55 * jit(Math.round(u * 8), Math.round(v * 4)) : 0)]; }, C.salzTief, { flat: true, snow: 0, glow: -0.12, tint: (u, v) => 0.75 + 0.5 * jit(Math.round(u * 8), Math.round(v * 9)) });
        g.box(2 * GW, GH * 0.8, 0.2, 0, 0, -0.3, C.salzTief, DRY);
      },
    },
    { name: 'brocken', at: [0, 0.05, BACK + 0.6], draw: (g) => { for (let i = 0; i < 26; i++) g.ball(0.12 + 0.3 * jit(i, 1), (jit(i, 2) - 0.5) * 5.4 * (0.5 + 0.5 * jit(i, 8)) + Math.sign(jit(i, 2) - 0.5) * 1.3, 0.02, (jit(i, 3) - 0.4) * 1.5, i % 3 ? C.salz : C.salzTief, { snow: 0, ry: i, rx: i * 2, sy: 0.75, glow: -0.1 }, 5); } },
    ...Array.from({ length: CARS }, (_, i) => ({ name: `wagen${i}`, at: [0, 0, TZ] as V3, draw: (g: Geo) => {
      g.box(CAR, 0.72, 1.5, 0, 0.72, 0, 0x7d2b2b, DRY);
      g.box(CAR, 0.56, 1.5, 0, 2.02, 0, 0x7d2b2b, DRY);
      g.box(CAR - 0.1, 0.7, 1.4, 0, 1.4, 0, 0x7d2b2b, DRY);
      for (let k = 0; k < 4; k++) { patch(g, 0.72, 0.56, (k - 1.5) * 1.06, 1.74, 0.72, 0xffbd72, { glow: -1.5 }); patch(g, 0.24, 0.3, (k - 1.5) * 1.06 + (k % 2 ? 0.14 : -0.12), 1.6, 0.73, 0x3a2420); dot(g, 0.1, (k - 1.5) * 1.06 + (k % 2 ? 0.14 : -0.12), 1.8, 0.73, 0x3a2420); }
      g.box(CAR, 0.06, 1.54, 0, 1.38, 0, 0xe0c48a, DRY);
      for (const f of [-0.36, -0.22, 0.22, 0.36]) g.cyl(0.27, 0.27, 0.12, f * CAR, 0.42, 0.6, C.dunkel, { rx: Math.PI / 2, snow: 0 }, 10);
      g.box(CAR * 0.9, 0.25, 1, 0, 0.5, 0, C.dunkel, DRY);
    } })),
    // Galerie: Geländer aus Salzstangen, zwei Hocker
    {
      name: 'galerie', at: [0, 0.05, BACK + 0.75], draw: (g) => {
        for (let i = 0; i < 6; i++) { g.cyl(0.055, 0.055, 0.78, -2.25 + i * 0.9, 0, 0, 0xa9662c, DRY, 7); for (let k = 0; k < 4; k++) g.ball(0.022, -2.25 + i * 0.9 + 0.05 * Math.sin(k * 2.2), 0.15 + k * 0.17, 0.05 * Math.cos(k * 1.4), C.gipsBruch, DRY, 4); }
        g.beam([-2.6, 0.8, 0], [2.6, 0.8, 0], 0.06, 0xb87331, DRY);
        g.beam([-2.5, 0.42, 0], [2.5, 0.42, 0], 0.035, 0xb87331, DRY);
        for (const x of [-1.1, 1.2]) g.cyl(0.24, 0.22, 0.38, x, 0, 1.0, 0xc79a68, DRY, 12);
      },
    },
    { name: 'licht', at: [0, 0.05, 0], draw: (g) => { for (const s of [-1, 1]) { g.cyl(0.03, 0.03, 0.9, s * 1.75, 0, 0, C.eisen, DRY, 5); helper(g, s * 1.75, 0.88, 0); } } },
    {
      name: 'löffel', at: [5.95, 3.05, 0.42], draw: (g) => {
        wire(g, [0, 0, 0], [0, -0.55, 0], 0.012, C.faden);
        g.box(0.05, 0.55, 0.02, 0, -1.1, 0, C.chrom, DRY);
        g.ball(0.12, 0, -1.2, 0, C.chrom, { snow: 0, sy: 1.5, sz: 0.4 }, 8);
      },
    },
    { name: 'steinchen', at: [5.3, 0.02, 1.0], draw: (g) => { for (let i = 0; i < 9; i++) g.ball(0.05, 0.35 + jit(i, 1) * 0.9, 0.03, (jit(i, 2) - 0.5) * 0.8, i % 2 ? C.salz : C.gipsBruch, DRY, 5); } },
  ],
  pose: ({ stage, step, knock, train }) => {
    const fall = stage < 2 ? 0 : stage > 2 ? 1 : clamp(step), xs = train === null ? [] : cars(clamp(train)), open = fall > 0.1;
    return {
      // Die Wand rutscht in sich zusammen, statt zu kippen; am Ende liegen nur noch Brocken
      wand: { y: -fall * 3.4, z: knock * 0.03, show: fall < 0.98 },
      brocken: { sy: Math.max(0.01, fall), show: fall > 0.02 && stage === 2 },
      ...Object.fromEntries(Array.from({ length: CARS }, (_, i) => [`wagen${i}`, { x: xs[i] ?? 0, show: open && xs[i] !== undefined && Math.abs(xs[i]!) < HIDE }])),
      galerie: { show: stage === 3 },
      licht: { z: stage === 0 ? -3 : stage === 1 ? -3 - 4.2 * clamp(step) : -7.2 },
      löffel: { rz: knock * 0.5 * Math.sin(knock * 14) },
      steinchen: { y: Math.max(0, Math.sin(knock * 9)) * knock * 0.22 },
    };
  },
  lamps: [lamp(0, 3, -4.6, 7, 0.75, 0xff9fb4), lamp(0, 3.4, 2.2, 6, 0.55, 0xffa9a0), lamp(5.4, 2.6, 1.6, 3, 0.4)],
  windows: [],
  signs: [
    { text: 'Salzstollen', w: 4.6, h: 0.62, o: { bg: '#1f474f', fg: '#f9ccd4', px: 90 }, at: [0, HH + 2.05, 0.62], ry: 0 },
    { text: 'Dieser Stollen enthält\nkeine Rosinen', w: 1.9, h: 0.62, o: { bg: '#f0e4cb', fg: '#4c3324', px: 150 }, at: [8.6, 1.75, 1.6], ry: -0.2 },
  ],
  smokes: [],
};

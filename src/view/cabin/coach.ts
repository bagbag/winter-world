import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { girlande, schleife } from '../../regions/einrichtung.ts';
import type { LightPlan } from '../../regions/contract.ts';
import type { World } from '../../sim/world.ts';
import { smooth } from '../../core/math.ts';
import type { Geo, Opt } from '../geo.ts';
import { coachPower } from '../interior.ts';
import { once, plan, rod, text, type Draw } from '../rolling/kit.ts';
import type { Block, Cabin, Pane, Seat } from './types.ts';

/** Maße des Kastens, wie ihn `engines.ts` von außen baut */
type Hull = { readonly half: number; readonly round: number; readonly windows: readonly { readonly z: number; readonly w: number }[]; readonly seats: readonly Seat[]; /** Tür: Mitte vor dem Wagenende */ readonly door: number };
export const HOLZ = 0x9a6238, NAHT = 0xf0dfba, CHROM = 0xc4c9ce, MESSING = 0xc9983f, ROT = 0x8c2a25;
/** Womit ein Zug eingerichtet ist. Maße, Bänke und Licht sind in allen gleich. */
type Stil = {
  /** Teile, die der Innenraum ersetzt */
  readonly hides: readonly string[];
  /** Brüstung, ihre Fugen, Wand, Decke */
  readonly low: number; readonly seam: number; readonly high: number; readonly top: number; readonly stuff: Opt['stuff'];
  readonly leather: number; readonly stitch: number; readonly curtain: number; readonly band: number; readonly carpet: number; readonly door: number; readonly mugs: readonly [number, number];
  /** Führerstand an beiden Enden, durch dessen Scheiben man hinaussieht; ohne ihn schließt eine Stirnwand mit Tür. */
  readonly desk?: Draw;
  /** Hängt die Beleuchtung am Netz der Stadt? Dann steht für den Notfall eine Laterne bereit. */
  readonly grid: boolean;
  /** Was diesen Zug von anderen unterscheidet */
  readonly extra?: (g: Geo, at: { readonly half: number; readonly pairs: readonly number[] }) => void;
};
/** Innenseite der Wand, Boden, Brüstung, Fenster von … bis, Decke am Rand und in der Mitte */
const X = 0.72, Y0 = 0.81, SILL = 1.37, LO = 1.41, HI = 2.0, EDGE = 2.02, TOP = 2.36;
/** Flamme der Laterne: Abstand von der Wand und Höhe */
const LATERNE = [-0.055, 1.412] as const;
export const glow = (w: World): number => 1 - smooth(0.12, 0.62, w.daylight);

/** Polster mit festen Rundungen, gleich in jeder Größe; y ist die Unterkante. fine: groß im Bild, Kanten in der Rundung sähe man. */
export const cushion = (g: Geo, w: number, h: number, d: number, r: number, x: number, y: number, z: number, color: number, o: Opt = {}, fine = false): void =>
  void g.add(once(`polster${w}/${h}/${d}/${r}/${fine}`, () => new RoundedBoxGeometry(w, h, d, fine ? 2 : 1, r)), x, y + h / 2, z, 1, 1, 1, color, o);
/** Rechteck mit runden Ecken um (z, y) */
export function ring(p: THREE.Path, z: number, y: number, w: number, h: number, r: number): void {
  const [a, b, c, d] = [z - w / 2, z + w / 2, y - h / 2, y + h / 2];
  p.moveTo(a + r, c).lineTo(b - r, c).absarc(b - r, c + r, r, -Math.PI / 2, 0, false).lineTo(b, d - r).absarc(b - r, d - r, r, 0, Math.PI / 2, false).lineTo(a + r, d).absarc(a + r, d - r, r, Math.PI / 2, Math.PI, false).lineTo(a, c + r).absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5, false);
}
/** Fensterrahmen um ein Loch w × h: Ansicht zum Wagen (−x) und Laibung bis x = t. Was dahinter liegt, sieht niemand. */
export const rim = (w: number, h: number, out: number, t: number): THREE.BufferGeometry => once(`rahmen${w}/${out}/${t}`, () => {
  const edge = (o: number) => { const p = new THREE.Path(); ring(p, 0, 0, w + o, h + o, 0.076 + o / 2); return p.getPoints(3); };
  const a = edge(out), b = edge(-0.024), v: number[] = [], n: number[] = [];
  for (let i = 1; i < b.length; i++) {
    const [p, q, r, s] = [b[i - 1]!, b[i]!, a[i]!, a[i - 1]!], d = q.clone().sub(p).normalize();
    v.push(0, p.y, p.x, 0, q.y, q.x, 0, r.y, r.x, 0, p.y, p.x, 0, r.y, r.x, 0, s.y, s.x);
    v.push(0, p.y, p.x, t, p.y, p.x, t, q.y, q.x, 0, p.y, p.x, t, q.y, q.x, 0, q.y, q.x);
    for (let k = 0; k < 6; k++) n.push(-1, 0, 0);
    for (let k = 0; k < 6; k++) n.push(0, d.x, -d.y);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  return g;
});
/** Vorhang, gerafft: Falten laufen senkrecht, unten hält ihn ein Band. folds 0 ist seine glatte Rückseite, sie liegt hinter den Falten. */
const drape = (folds: number): THREE.BufferGeometry => once(`vorhang${folds}`, () => {
  // Dicht stehen die Reihen nur, wo das Band rafft.
  const rows = [1, 0.55, 0.38, 0.3, 0.18, 0], n = folds || 1, g = new THREE.PlaneGeometry(1, 1, n, rows.length - 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = rows[Math.floor(i / (n + 1))]!, tie = 1 - 0.42 * Math.exp(-(((v - 0.3) / 0.13) ** 2));
    p.setXYZ(i, u * tie, v, folds ? Math.sin(u * 27) * 0.012 * (0.6 + 0.6 * (1 - v)) * tie : -0.012);
  }
  g.computeVertexNormals();
  return g;
});

/** near: Bank, an der man sitzen kann; an den übrigen fehlt, was man vom Platz aus nicht sieht. */
function bench(g: Geo, near: boolean, { leather, stitch }: Stil): void {
  for (const s of [-1, 1]) {
    rod(g, [s * 0.2, 0, 0.12], [s * 0.2, 0.2, 0.12], 0.014, CHROM, { stuff: 'metall' });
    rod(g, [s * 0.2, 0, -0.14], [s * 0.2, 0.2, -0.14], 0.014, CHROM, { stuff: 'metall' });
  }
  g.box(0.47, 0.05, 0.34, 0, 0.15, 0, HOLZ, { stuff: 'holz' });
  cushion(g, 0.5, 0.11, 0.37, 0.04, 0, 0.19, 0.015, leather);
  // Keder und Nähte
  for (const z of [-0.06, 0.07]) g.box(0.46, 0.004, 0.006, 0, 0.3, z, stitch);
  g.at(0, 0.25, -0.185, 0, () => {
    cushion(g, 0.5, 0.46, 0.085, 0.035, 0, 0, 0, leather, {}, near);
    for (const x of [-0.12, 0, 0.12]) g.box(0.006, 0.26, 0.004, x, 0.05, 0.043, stitch);
    // Schonbezug mit Zackenrand
    cushion(g, 0.34, 0.15, 0.1, 0.03, 0, 0.325, 0, 0xe9dfc8, { stuff: 'stoff' });
    for (let i = -3; i <= 3; i++) g.add(once('zacke', () => new THREE.CircleGeometry(0.022, 5, Math.PI, Math.PI)), i * 0.046, 0.329, 0.0505, 1, 1, 1, 0xe9dfc8, { stuff: 'stoff' });
    for (const x of [-0.254, 0.254]) rod(g, [x, 0.02, 0], [x, 0.42, 0], 0.009, NAHT);
    // Haltegriffe an den Ecken
    if (near) for (const x of [-0.215, 0.215]) g.add(once('griff', () => new THREE.TorusGeometry(0.028, 0.008, 5, 8, Math.PI)), x, 0.452, 0, 1, 1, 1, CHROM, { stuff: 'metall' });
  });
}
/** Klapptisch an der Wand mit dem, was man auf einer Bahnfahrt braucht; Ursprung Wand, zum Gang zeigt −x. */
function table(g: Geo, seed: number, mug: number): void {
  cushion(g, 0.24, 0.022, 0.24, 0.01, -0.12, 1.335, 0, 0xb87c48, { stuff: 'holz' });
  g.box(0.012, 0.026, 0.23, -0.24, 1.333, 0, CHROM, { stuff: 'metall' });
  rod(g, [-0.01, 1.14, 0], [-0.17, 1.335, 0], 0.012, CHROM, { stuff: 'metall' });
  const y = 1.357;
  // Emaillebecher mit Kakao
  g.at(-0.07, y, seed ? -0.055 : 0.055, 0.6, () => {
    g.cyl(0.032, 0.03, 0.062, 0, 0, 0, mug, {}, 18);
    g.torus(0.032, 0.003, 0, 0.062, 0, mug === 0xf3efe4 ? 0x2f5aa8 : 0xf3efe4, { rx: Math.PI / 2 });
    g.cyl(0.0285, 0.0285, 0.003, 0, 0.0605, 0, 0x5a3018, {}, 14);
    g.torus(0.019, 0.005, 0.036, 0.031, 0, mug);
  });
  // Teller mit Kipferln
  g.at(-0.155, y, seed ? 0.045 : -0.045, 0, () => {
    g.cyl(0.056, 0.04, 0.01, 0, 0, 0, 0xf6f1e6, {}, 20);
    for (const [x, z, a] of [[-0.016, 0.01, 0.4], [0.02, -0.014, 2.1], [0.012, 0.024, 4]] as const) g.add(once('kipferl', () => new THREE.TorusGeometry(0.016, 0.0075, 6, 9, 3.6)), x, 0.018, z, 1, 1, 1, 0xe8c790, { rx: Math.PI / 2, rz: a, stuff: 'putz' });
  });
}
/** Wandlampe am Pfosten: Messingarm und Stoffschirm */
const sconce = (g: Geo, band: number): void => {
  g.cyl(0.03, 0.03, 0.012, -0.006, 1.7, 0, MESSING, { rz: Math.PI / 2, stuff: 'metall' }, 14);
  rod(g, [0, 1.706, 0], [-0.055, 1.69, 0], 0.007, MESSING, { stuff: 'metall' });
  rod(g, [-0.055, 1.69, 0], [-0.055, 1.74, 0], 0.007, MESSING, { stuff: 'metall' });
  g.cyl(0.026, 0.05, 0.07, -0.055, 1.735, 0, 0xffc98a, { glow: 1.1 }, 16);
  for (const [r, y] of [[0.05, 1.735], [0.026, 1.803]] as const) g.add(once(`borte${r}`, () => new THREE.TorusGeometry(r, 0.003, 3, 14)), -0.055, y, 0, 1, 1, 1, band, { rx: Math.PI / 2 });
};
/** Sturmlaterne auf dem Tischchen, für den Fall, dass der Strom ausfällt */
const lantern = (g: Geo): void => {
  const x = LATERNE[0], y = LATERNE[1] - 0.055;
  g.cyl(0.026, 0.03, 0.022, x, y, 0, ROT, { stuff: 'metall' }, 14);
  g.cyl(0.019, 0.023, 0.05, x, y + 0.022, 0, 0xffd9a0, { glow: 1.6 }, 12);
  g.cyl(0.012, 0.026, 0.018, x, y + 0.072, 0, ROT, { stuff: 'metall' }, 14);
  g.torus(0.02, 0.0025, x, y + 0.1, 0, CHROM, { stuff: 'metall' });
};
/** Koffer mit Riemen und Aufklebern; y ist der Boden. */
export function suitcase(g: Geo, w: number, h: number, d: number, x: number, y: number, z: number, color: number, ry: number): void {
  g.at(x, y, z, ry, () => {
    cushion(g, w, h, d, 0.025, 0, 0, 0, color, { stuff: 'stoff' });
    for (const s of [-0.28, 0.28]) g.box(0.03, h + 0.008, d + 0.008, s * w, -0.004, 0, 0x4a2c1a);
    g.box(w + 0.004, 0.008, d + 0.004, 0, h * 0.62, 0, 0x3a2418);
    g.cyl(0.035, 0.035, 0.003, 0.03, h * 0.3, d / 2 + 0.002, 0xf1e2b8, { rx: Math.PI / 2 }, 12);
    for (const s of [-1, 1]) rod(g, [s * 0.05, h, 0], [s * 0.04, h + 0.03, 0], 0.008, 0x4a2c1a);
    rod(g, [-0.045, h + 0.03, 0], [0.045, h + 0.03, 0], 0.01, 0x4a2c1a);
  });
}

/** Teller mit Zwiebelmuster an der Wand; Ursprung Wand, zum Raum zeigt +z. */
function plate(g: Geo, r: number): void {
  g.cyl(r, r * 0.7, 0.012, 0, -0.006, 0.006, 0xf6f3ea, { rx: Math.PI / 2 }, 14);
  g.add(once(`tellerrand${r}`, () => new THREE.TorusGeometry(r * 0.9, r * 0.05, 3, 14)), 0, 0, 0.012, 1, 1, 1, KOBALT);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.box(r * 0.17, r * 0.17, 0.003, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62 - r * 0.085, 0.0125, KOBALT, { rz: a + Math.PI / 4 }); }
  g.box(r * 0.34, r * 0.34, 0.003, 0, -r * 0.17, 0.0125, KOBALT, { rz: Math.PI / 4 });
}
const KOBALT = 0x2f5aa8;
/** Roter Brummer: Überlandwagen mit roten Lederbänken und hellen Wänden */
export const brummerStil = (desk: Draw): Stil => ({ hides: ['brummer/raum', 'brummer/dach', 'brummer/haube'], low: HOLZ, seam: 0x6d4123, high: 0xefe2c4, top: 0xf3e8cf, stuff: 'holz', leather: ROT, stitch: 0x631c19, curtain: 0xb98f4c, band: ROT, carpet: 0x7c2a26, door: 0xa8322b, mugs: [0xf3efe4, 0x3f6f9e], desk, grid: true });
/** Winterexpress: dunkles Holz, tannengrüne Polster, Messing */
export const winterStil: Stil = { hides: ['wagen/raum', 'wagen/dach', 'wagen/haube'], low: 0x6f3f24, seam: 0x4a2817, high: 0xecd9b4, top: 0xf0e2c6, stuff: 'holz', leather: 0x2f5a44, stitch: 0x1f4031, curtain: 0x9c2f2b, band: MESSING, carpet: 0x284a39, door: 0x5a3a26, mugs: [0xb3221c, 0xf3efe4], grid: true,
  extra: (g, { half }) => {
    // Kranz an jeder Stirntür
    for (const e of [-1, 1]) g.at(0, 0, 0, e > 0 ? 0 : Math.PI, () => {
      girlande(g, Array.from({ length: 11 }, (_, i): readonly [number, number, number] => [Math.cos((i / 10) * Math.PI * 2) * 0.09, 1.72 + Math.sin((i / 10) * Math.PI * 2) * 0.09, half - 0.125]), 0.03, { seed: 3, kugel: 0.14 });
      schleife(g, 0.08, 0, 1.63, half - 0.15, 0xb3221c);
    });
  } };
/** Tellerrand-Express: Porzellan. Weiße Kacheln mit kobaltblauer Kante, blaue Polster, Teller an der Wand */
export const tellerStil: Stil = { hides: ['teller/raum', 'teller/dach', 'teller/haube'], low: 0xf1eee4, seam: 0xb9c4d6, high: 0xf4efe0, top: 0xf6f2e8, stuff: 'lack', leather: 0x2c4f8f, stitch: 0x1d3768, curtain: 0xe4e7ee, band: KOBALT, carpet: 0x2c4a80, door: KOBALT, mugs: [0xf3efe4, KOBALT], grid: false,
  extra: (g, { half, pairs }) => {
    for (const s of [-1, 1]) {
      // Zwiebelmuster unter der Fensterbank
      for (let i = -13; i <= 13; i++) g.box(0.004, 0.045, 0.045, s * (X - 0.002), SILL - 0.105, i * 0.2, KOBALT, { rx: Math.PI / 4 });
      for (const y of [SILL - 0.045, SILL - 0.155]) g.box(0.004, 0.01, half * 2 - 0.6, s * (X - 0.002), y, 0, KOBALT);
      for (const z of pairs) g.at(s * (X - 0.001), 1.57, z, (-s * Math.PI) / 2, () => plate(g, 0.05));
      for (const e of [-1, 1]) g.at(s * 0.47, 1.73, e * (half - 0.099), e > 0 ? Math.PI : 0, () => plate(g, 0.12));
    }
  } };

/** Personenwagen von innen */
export function coachCabin({ half, round, windows, seats, door }: Hull, stil: Stil): Cabin {
  const { low, seam, high, top, stuff, leather, curtain, band, carpet, desk, grid, extra } = stil;
  const L = half * 2, wall = half - round, holes = windows.map(({ z }) => ({ z, w: 0.62 })), HOLE = HI - LO, LONG = windows.at(-1)!.z + 0.36, MID = (HI + LO) / 2;
  // Fast weiß von der Decke, sonst verschwinden Blau und Gelb der Kleidung im Orange. Warm sind nur Wandlampen und Laterne.
  const night: Pick<LightPlan, 'on' | 'color'> = { on: glow, color: 0xfff3ea };
  const lamps = [-2, -1, 0, 1, 2].map((i) => i * 1.29), pairs = [0, 2, 4].map((i) => (windows[i]!.z + windows[i + 1]!.z) / 2);
  const panes: Pane[] = [-1, 1].flatMap((s) => holes.map(({ z, w }) => ({ x: s * 0.768, y: MID, z, w: w + 0.04, h: HOLE + 0.04 })));
  if (desk) for (const e of [-1, 1]) panes.push({ end: true, x: 0, y: MID, z: e * (half - 0.03), w: 1.3, h: EDGE - SILL + 0.06 });
  const blocks: Block[] = seats.map(([x, z, ry]) => { const b = z - Math.cos(ry) * 0.19; return { from: [x - 0.25, 1.0, b - 0.045], to: [x + 0.25, 1.52, b + 0.045], color: leather }; });
  return {
    hides: stil.hides, panes, blocks, walls: { low, high, sill: SILL }, ...(grid && { power: coachPower }),
    // Nur in der Mitte sitzt man einander gegenüber.
    best: [5, 4, 7, 6],
    boards: [-1, 1].map((s) => [s * 0.54, 1.935, 0] as const),
    doors: [-1, 1].flatMap((s) => [-1, 1].map((e) => [s * 0.42, e * door] as const)),
    room: {
      box: { x0: -X - 0.03, x1: X + 0.03, y0: Y0 - 0.02, y1: TOP + 0.02, z0: -half, z1: half },
      lights: [
        ...[-1, 1].flatMap((s) => pairs.map((z): LightPlan => ({ kind: 'fenster', at: [s * X, MID, z], size: [1.36, HOLE], ry: (-s * Math.PI) / 2 }))),
        ...(desk ? [-1, 1] : []).map((e): LightPlan => ({ kind: 'fenster', at: [0, MID, e * (half - 0.05)], size: [1.2, HOLE], ry: e > 0 ? Math.PI : 0 })),
        ...lamps.map((z): LightPlan => ({ kind: 'lampe', at: [0, TOP - 0.06, z], power: 0.13, ...night })),
        ...[-1, 1].map((s): LightPlan => ({ kind: 'lampe', at: [s * (X - 0.06), 1.77, 0], power: 0.1, on: glow, color: 0xffdcb6 })),
        ...(grid ? [-1, 1] : []).map((s): LightPlan => ({ kind: 'kerze', at: [s * (X + LATERNE[0]), LATERNE[1], 0], power: 0.16, color: 0xffcf9c, on: (w) => 1 - coachPower(w) })),
      ],
    },
    draw: (g) => {
      // Boden mit Gangläufer, unten rundum Holz, oben rundum Creme
      plan(g, 1.5, L - 0.1, 0.02, Y0 - 0.02, 0x6d5138, { stuff: 'bretter' }, round - 0.05, round - 0.05, 0);
      g.box(0.3, 0.006, L - 0.9, 0, Y0, 0, carpet, { stuff: 'stoff' });
      for (const s of [-1, 1]) g.box(0.012, 0.008, L - 0.9, s * 0.135, Y0, 0, 0xd8b25a, { stuff: 'stoff' });
      plan(g, 1.5, L - 0.1, SILL - Y0, Y0, low, { stuff }, round - 0.05, round - 0.05, 0.03);
      plan(g, 1.5, L - 0.1, 0.165, EDGE - 0.025, high, {}, round - 0.05, round - 0.05, 0.03);
      for (let i = -7; i <= 7; i++) for (const s of [-1, 1]) g.box(0.006, SILL - Y0 - 0.12, 0.012, s * (X - 0.002), Y0 + 0.08, i * 0.4, seam);
      for (const s of [-1, 1]) {
        g.box(0.012, 0.07, wall * 2, s * (X - 0.004), Y0, 0, seam, { stuff });
        g.box(0.026, 0.022, wall * 2, s * (X - 0.006), SILL - 0.02, 0, 0xb87c48, { stuff: 'holz' });
        // Heizrohr unter den Bänken
        rod(g, [s * (X - 0.05), Y0 + 0.06, -LONG], [s * (X - 0.05), Y0 + 0.06, LONG], 0.018, MESSING, { stuff: 'metall' });
        // Wand mit runden Fenstern und Rahmen, der bis an die Scheibe reicht
        g.add(once('wand', () => {
          const p = new THREE.Shape([[-wall, SILL], [wall, SILL], [wall, EDGE], [-wall, EDGE]].map(([z, y]) => new THREE.Vector2(z, y)));
          for (const { z, w } of holes) { const h = new THREE.Path(); ring(h, z, MID, w, HOLE, 0.075); p.holes.push(h); }
          return new THREE.ShapeGeometry(p, 3).rotateY(-Math.PI / 2);
        }), s * X, 0, 0, 1, 1, 1, high, { ry: s > 0 ? 0 : Math.PI });
        for (const { z, w } of holes) {
          const ry = s > 0 ? 0 : Math.PI;
          g.add(rim(w, HOLE, 0.03, 0.012), s * (X - 0.012), MID, z, 1, 1, 1, HOLZ, { stuff: 'holz', ry });
          g.add(rim(w, HOLE, 0.07, 0.075), s * X, MID, z, 1, 1, 1, 0xd8c9a6, { ry });
          // Oberes Klappfenster mit Riegel
          g.box(0.018, 0.016, w - 0.02, s * (X + 0.028), 1.855, z, CHROM, { stuff: 'metall' });
          g.box(0.02, 0.022, 0.05, s * (X + 0.014), 1.852, z, MESSING, { stuff: 'metall' });
        }
        // Vorhänge auf einer Messingstange
        rod(g, [s * (X - 0.045), EDGE - 0.012, -LONG], [s * (X - 0.045), EDGE - 0.012, LONG], 0.007, MESSING, { stuff: 'metall' });
        for (const { z, w } of holes) for (const k of [-1, 1]) {
          const at = z + k * (w / 2 + 0.012);
          for (const turn of [1, -1]) g.add(drape(turn === s ? 0 : 17), s * (X - 0.04), SILL + 0.012, at, 0.105, EDGE - SILL - 0.02, 1, curtain, { ry: (turn * Math.PI) / 2, stuff: 'stoff' });
          g.box(0.034, 0.012, 0.07, s * (X - 0.04), SILL + 0.19, at, band, { stuff: 'stoff' });
        }
        girlande(g, [[s * (X - 0.05), EDGE + 0.03, -LONG], [s * (X - 0.05), EDGE + 0.03, LONG]], 0.048, { seed: s > 0 ? 5 : 9, kugel: 0.27, licht: 0.24 });
        for (const z of pairs) {
          g.at(s * X, 0, z, s > 0 ? 0 : Math.PI, () => sconce(g, band));
          // In der Mitte hängt die Anzeige.
          if (Math.abs(z) > 0.1) schleife(g, 0.07, s * (X - 0.1), EDGE + 0.01, z, 0xb3221c);
        }
        g.at(s * X, 0, 0, s > 0 ? 0 : Math.PI, () => {
          table(g, s > 0 ? 1 : 0, stil.mugs[s > 0 ? 1 : 0]);
          if (grid) lantern(g);
        });
        // Einstiege: Tür mit Griff
        for (const e of [-1, 1]) {
          g.box(0.017, 1.14, 0.4, s * (X - 0.004), Y0 + 0.02, e * door, stil.door);
          rod(g, [s * (X - 0.035), 1.3, e * door + 0.14], [s * (X - 0.035), 1.5, e * door + 0.14], 0.01, MESSING, { stuff: 'metall' });
        }
      }
      // Gewölbte Decke mit Spriegeln
      const arch = (t: number, l: number) => once(`decke${t}/${l}`, () => {
        const top: THREE.Vector2[] = Array.from({ length: 15 }, (_, i) => { const x = (i / 14) * 2 - 1; return new THREE.Vector2(x * (X + 0.01), EDGE + (TOP - EDGE) * Math.sqrt(1 - x ** 2) - t); });
        return new THREE.ExtrudeGeometry(new THREE.Shape([...top, new THREE.Vector2(X + 0.01, TOP + 0.01), new THREE.Vector2(-X - 0.01, TOP + 0.01)]), { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2);
      });
      g.add(arch(0, L - 0.5), 0, 0, 0, 1, 1, 1, top);
      plan(g, 1.46, L - 0.14, 0.02, TOP, top, {}, round - 0.07, round - 0.07, 0);
      for (let i = -3; i <= 3; i++) g.add(arch(0.012, 0.03), 0, 0, i * 0.86, 0.994, 1, 1, 0xb87c48);
      for (const z of lamps) {
        g.cyl(0.085, 0.085, 0.018, 0, TOP - 0.018, z, MESSING, { stuff: 'metall' }, 20);
        g.ball(0.066, 0, TOP - 0.02, z, 0xffdca8, { sy: 0.75, glow: 1.9 }, 11);
      }
      for (const [x, z, ry] of seats) g.at(x, Y0, z, ry, () => bench(g, Math.abs(z) < 1, stil));
      for (const e of [-1, 1]) {
        for (const s of [-1, 1]) rod(g, [s * 0.24, Y0, e * (door - 0.4)], [s * 0.24, TOP - 0.02, e * (door - 0.4)], 0.014, CHROM, { stuff: 'metall' });
        if (desk) {
          g.at(0, 0, 0, e > 0 ? 0 : Math.PI, () => desk(g));
          // Pfosten der Stirnfenster
          for (const s of [-1, 1]) g.box(0.055, EDGE - SILL + 0.01, 0.03, s * 0.17, SILL, e * (half - 0.065), high);
        } else g.at(0, 0, 0, e > 0 ? Math.PI : 0, () => {
          // Stirnwand mit Tür zum nächsten Wagen
          const z = 0.1 - half;
          g.box(X * 2, SILL - Y0, 0.02, 0, Y0, z - 0.012, low, { stuff });
          g.box(X * 2, TOP - SILL, 0.02, 0, SILL, z - 0.012, high);
          g.box(X * 2, 0.022, 0.026, 0, SILL - 0.02, z, 0xb87c48, { stuff: 'holz' });
          g.box(0.5, 1.12, 0.02, 0, Y0, z, stil.door, { stuff: 'holz' });
          for (const s of [-1, 1]) g.box(0.03, 1.15, 0.03, s * 0.265, Y0, z, 0xb87c48, { stuff: 'holz' });
          g.box(0.57, 0.03, 0.036, 0, Y0 + 1.123, z, 0xb87c48, { stuff: 'holz' });
          rod(g, [0.18, 1.3, z + 0.035], [0.18, 1.48, z + 0.035], 0.01, MESSING, { stuff: 'metall' });
        });
      }
      extra?.(g, { half, pairs });
      // Gepäck am hinteren Einstieg
      suitcase(g, 0.4, 0.26, 0.2, -0.46, Y0, -(door - 0.2), 0x7a4a26, 0.05);
      suitcase(g, 0.34, 0.2, 0.17, -0.45, Y0 + 0.262, -(door - 0.2), 0x3f6f9e, -0.1);
      cushion(g, 0.2, 0.18, 0.18, 0.01, 0.5, Y0, -(door - 0.2), 0x2f6b4a);
      for (const ry of [0, Math.PI / 2]) g.box(0.03, 0.184, 0.184, 0.5, Y0 - 0.002, -(door - 0.2), 0xd9a441, { ry });
      schleife(g, 0.11, 0.5, Y0 + 0.21, -(door - 0.2), 0xd9a441);
      // Emailschild auf jedem Fensterrahmen
      for (const s of [-1, 1]) for (const { z } of holes) g.at(s * (X - 0.017), 1.394, z, (-s * Math.PI) / 2, () => {
        g.box(0.24, 0.032, 0.008, 0, -0.016, 0, 0xf4efe2);
        text(g, 'NICHT HINAUSLEHNEN', 0, 0, 0.006, 0.014, 0, 0x27406a);
      });
    },
  };
}

import * as THREE from 'three';
import { girlande, schleife } from '../../regions/einrichtung.ts';
import type { LightPlan } from '../../regions/contract.ts';
import { hash } from '../rolling/kit.ts';
import type { Geo } from '../geo.ts';
import { once, plan, rod, text } from '../rolling/kit.ts';
import { CHROM, HOLZ, MESSING, ROT, cushion, glow, rim, ring, suitcase } from './coach.ts';
import type { Cabin, Pane, Seat } from './types.ts';

const CREME = 0xf3e6c8, GELB = 0xd9a21f, BLAU = 0x2f5aa8, TANNE = 0x3d6b4f;
/** Innenseite der Wand, Boden, Brüstung, Fenster von … bis, Wandkante, Decke */
const X = 0.655, Y0 = 0.38, SILL = 1.03, LO = 1.06, HI = 1.61, EDGE = 1.65, TOP = 1.87;
/** Tür rechts und Radkästen, längs */
const DOOR = 1.66;

/** Bank für einen, nach vorn; Ursprung am Boden */
function bench(g: Geo): void {
  for (const s of [-1, 1]) for (const z of [-0.12, 0.12]) rod(g, [s * 0.18, 0, z], [s * 0.18, 0.2, z], 0.013, CHROM, { stuff: 'metall' });
  cushion(g, 0.44, 0.12, 0.36, 0.04, 0, 0.18, 0.01, ROT);
  g.at(0, 0.24, -0.19, 0, () => {
    cushion(g, 0.44, 0.44, 0.08, 0.035, 0, 0, 0, ROT, {}, true);
    for (const x of [-0.11, 0, 0.11]) for (const z of [-0.042, 0.042]) g.box(0.006, 0.27, 0.004, x, 0.06, z, 0x631c19);
    // Haltebügel: Daran hält sich, wer dahinter sitzt.
    for (const s of [-1, 1]) rod(g, [s * 0.15, 0.4, 0], [s * 0.15, 0.49, 0], 0.01, CHROM, { stuff: 'metall' });
    rod(g, [-0.155, 0.49, 0], [0.155, 0.49, 0], 0.012, CHROM, { stuff: 'metall' });
  });
}
/** Hinten fährt die Post mit: Fächer voller Briefe, darüber das Posthorn, davor Säcke und Päckchen. Zum Raum zeigt +z. */
function mail(g: Geo): void {
  g.box(X * 2, TOP - Y0, 0.02, 0, Y0, -0.012, CREME);
  g.at(0, 0.84, 0.01, 0, () => {
    g.box(1.05, 0.61, 0.02, 0, 0.003, 0, 0x5a3820, { stuff: 'holz' });
    for (let i = 0; i <= 6; i++) g.box(0.016, 0.614, 0.1, -0.522 + i * 0.174, 0.003, 0.055, HOLZ, { stuff: 'holz' });
    for (let k = 0; k <= 4; k++) g.box(1.066, 0.016, 0.104, 0, k * 0.151, 0.055, HOLZ, { stuff: 'holz' });
    for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) for (let n = 0, q = i * 7 + k * 31; n < Math.floor(hash(q) * 4.4); n++) {
      const u = hash(q + n * 3 + 1);
      g.box(0.012 + u * 0.012, 0.085 + u * 0.03, 0.075, -0.493 + i * 0.174 + n * 0.034, 0.017 + k * 0.151, 0.055 + u * 0.015, [0xf7f1e2, 0xf0d9a8, 0xe8b8a8, 0xc9d8e8, 0xf7f1e2][Math.floor(u * 5)]!, { rz: (hash(q + n) - 0.5) * 0.24 });
    }
  });
  // Säcke und Päckchen neben dem Gang
  for (const [x, k] of [[-0.42, 1], [0.44, 0.86]] as const) {
    g.ball(0.17 * k, x, Y0 + 0.15 * k, 0.24, 0xcbb284, { sy: 1.05, stuff: 'stoff' }, 12);
    g.cyl(0.05 * k, 0.09 * k, 0.09 * k, x, Y0 + 0.29 * k, 0.24, 0xcbb284, { stuff: 'stoff' }, 10);
    g.torus(0.056 * k, 0.012, x, Y0 + 0.315 * k, 0.24, ROT, { rx: Math.PI / 2 });
  }
}
/** Rot-blauer Rand wie an einem Luftpostbrief, unter den Fenstern entlang */
const airmail = (g: Geo, s: number, from: number, to: number): void => {
  g.box(0.004, 0.058, to - from, s * (X - 0.017), SILL - 0.12, (from + to) / 2, 0xf7f1e2);
  for (let i = 0, n = Math.floor((to - from) / 0.11); i < n; i++) g.box(0.004, 0.056, 0.042, s * (X - 0.02), SILL - 0.119, from + 0.06 + i * 0.11, i % 2 ? BLAU : 0xc23b30, { rx: 0.5 });
};

/** Postbus von innen; `half` bis zur Scheibe vorn, `axle` bis zur Achse */
export function busCabin({ half, axle, windows, seats }: { readonly half: number; readonly axle: number; readonly windows: readonly number[]; readonly seats: readonly Seat[] }): Cabin {
  const holes = [...windows, DOOR], w = 0.6, h = HI - LO, MID = (HI + LO) / 2, wall = half - 0.3, back = -half + 0.12, lamps = [-1.6, -0.2, 1.2];
  const panes: Pane[] = [-1, 1].flatMap((s) => holes.map((z) => ({ x: s * 0.7, y: MID, z, w: w + 0.04, h: h + 0.04 })));
  panes.push({ end: true, x: 0, y: 1.37, z: half - 0.04, w: 1.24, h: 0.68 });
  // Zwischen den Fenstern, auf beiden Seiten
  const knöpfe = [-1, 1].flatMap((s) => windows.slice(1).map((z, i) => [s * (X - 0.006), 1.2, (z + windows[i]!) / 2] as const));
  return {
    knöpfe, hides: ['bus/raum', 'bus/dach', 'bus/haube'], panes, walls: { low: TANNE, high: CREME, sill: SILL },
    blocks: seats.map(([x, z]) => ({ from: [x - 0.22, 0.6, z - 0.23], to: [x + 0.22, 1.06, z - 0.15], color: ROT })),
    // In der Mitte: vorn Fahrer und Straße, neben sich das Fenster, hinter sich die Post
    best: [4, 5, 2, 3],
    boards: [-1, 1].map((s) => [s * 0.46, 1.545, 0.2] as const),
    doors: [[-0.42, DOOR]],
    room: {
      box: { x0: -X - 0.03, x1: X + 0.03, y0: Y0 - 0.02, y1: TOP + 0.02, z0: -half, z1: half },
      lights: [
        ...[-1, 1].flatMap((s) => [-1.58, -0.14, 1.3].map((z): LightPlan => ({ kind: 'fenster', at: [s * X, MID, z], size: [1.34, h], ry: (-s * Math.PI) / 2 }))),
        { kind: 'fenster', at: [0, 1.37, half - 0.06], size: [1.2, 0.66], ry: Math.PI },
        ...lamps.map((z): LightPlan => ({ kind: 'lampe', at: [0, TOP - 0.07, z], power: 0.12, on: glow, color: 0xfff0e0 })),
      ],
    },
    draw: (g) => {
      plan(g, X * 2 + 0.02, half * 2 - 0.12, 0.02, Y0 - 0.02, 0x6d5138, { stuff: 'bretter' }, 0.24, 0.16, 0);
      g.box(0.3, 0.006, half * 2 - 0.7, 0, Y0, 0, 0x3a3d42, { stuff: 'stoff' });
      for (const s of [-1, 1]) g.box(0.012, 0.008, half * 2 - 0.7, s * 0.14, Y0, 0, GELB);
      plan(g, X * 2 + 0.03, half * 2 - 0.1, SILL - Y0, Y0, TANNE, { stuff: 'holz' }, 0.25, 0.16, 0.03);
      plan(g, X * 2 + 0.03, half * 2 - 0.1, TOP - EDGE + 0.02, EDGE - 0.02, CREME, {}, 0.25, 0.16, 0.03);
      for (const s of [-1, 1]) {
        // Vorn und hinten sind nicht gleich: Für die andere Seite wird die Wand gewendet statt gedreht.
        g.add(once(`buswand${s}`, () => {
          const p = new THREE.Shape([[-wall, SILL], [wall, SILL], [wall, EDGE], [-wall, EDGE]].map(([z, y]) => new THREE.Vector2(z, y)));
          for (const z of holes) { const o = new THREE.Path(); ring(o, z, MID, w, h, 0.075); p.holes.push(o); }
          const q = new THREE.ShapeGeometry(p, 3).rotateY(-Math.PI / 2);
          if (s < 0) { const i = q.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } q.computeVertexNormals(); }
          return q;
        }), s * X, 0, 0, 1, 1, 1, CREME);
        for (const z of holes) {
          const ry = s > 0 ? 0 : Math.PI;
          g.add(rim(w, h, 0.03, 0.012), s * (X - 0.012), MID, z, 1, 1, 1, HOLZ, { stuff: 'holz', ry });
          g.add(rim(w, h, 0.07, 0.045), s * X, MID, z, 1, 1, 1, 0xd8c9a6, { ry });
        }
        g.box(0.026, 0.022, wall * 2, s * (X - 0.006), SILL - 0.02, 0, 0xb87c48, { stuff: 'holz' });
        // Auf der Türseite hört der Rand vor der Tür auf.
        airmail(g, s, back + 0.1, s < 0 ? DOOR - 0.36 : wall);
        // Radkästen
        for (const z of [-axle, axle]) g.cyl(0.4, 0.4, 0.17, s * (X - 0.07), Y0 - 0.06 - 0.085, z, 0x4a4f55, { rz: Math.PI / 2, stuff: 'metall' }, 20);
        girlande(g, [[s * (X - 0.035), EDGE + 0.065, back + 0.15], [s * (X - 0.035), EDGE + 0.065, wall]], 0.04, { seed: s > 0 ? 4 : 11, kugel: 0.26, licht: 0.22 });
        // Haltestange mit Schlaufen am Gang
        rod(g, [s * 0.2, TOP - 0.05, back + 0.2], [s * 0.2, TOP - 0.05, 1.2], 0.009, CHROM, { stuff: 'metall' });
        for (const z of [-1.5, -0.8, -0.1, 0.6]) {
          g.box(0.012, 0.07, 0.004, s * 0.2, TOP - 0.12, z, 0x4a2c1a);
          g.add(once('schlaufe', () => new THREE.TorusGeometry(0.026, 0.006, 6, 14)), s * 0.2, TOP - 0.145, z, 1, 1, 1, 0xf0e3c6, { ry: Math.PI / 2 });
        }
      }
      for (const [x, y, z] of knöpfe) {
        g.cyl(0.022, 0.022, 0.012, x, y, z, MESSING, { rz: Math.PI / 2, stuff: 'metall' }, 14);
        g.ball(0.013, x - Math.sign(x) * 0.008, y, z, 0xc8281e, {}, 8);
      }
      // Falttür von innen: Pfosten, Griffstange, Stufenkante
      for (const z of [DOOR - 0.33, DOOR, DOOR + 0.33]) g.box(0.02, SILL - Y0, 0.026, -X + 0.02, Y0, z, GELB);
      for (const z of [DOOR - 0.06, DOOR + 0.06]) rod(g, [-X + 0.03, 0.8, z], [-X + 0.03, 1.0, z], 0.01, MESSING, { stuff: 'metall' });
      rod(g, [-0.36, Y0, DOOR - 0.42], [-0.36, TOP, DOOR - 0.42], 0.014, GELB);
      // Decke
      plan(g, X * 2 - 0.02, half * 2 - 0.16, 0.012, TOP, 0xf6ecd4, {}, 0.23, 0.15, 0);
      for (const z of [-1.58, -0.86, -0.14, 0.58, 1.3]) g.box(X * 2 - 0.02, 0.014, 0.03, 0, TOP - 0.014, z, 0xb87c48, { stuff: 'holz' });
      for (const z of lamps) {
        g.cyl(0.075, 0.075, 0.018, 0, TOP - 0.018, z, MESSING, { stuff: 'metall' }, 18);
        g.ball(0.055, 0, TOP - 0.02, z, 0xffe6c0, { sy: 0.7, glow: 1.8 }, 10);
      }
      for (const [x, z] of seats) g.at(x, Y0, z, 0, () => bench(g));
      g.at(0, 0, back, 0, () => {
        mail(g);
        schleife(g, 0.09, 0, 1.5, 0.12, ROT);
      });
      // Fahrerplatz: Pult, Lenkrad, Sitz, Kasse mit Fahrscheinen
      const front = half - 0.12;
      cushion(g, 1.16, 0.3, 0.24, 0.05, 0, 0.72, front - 0.12, 0x5a3a26, { stuff: 'holz' });
      g.torus(0.16, 0.014, 0.36, 1.1, front - 0.3, 0x2b2622, { rx: -0.9 });
      rod(g, [0.36, 1.1, front - 0.3], [0.36, 0.92, front - 0.12], 0.016, CHROM, { stuff: 'metall' });
      for (const x of [0.26, 0.46]) g.cyl(0.04, 0.04, 0.012, x, 1.0, front - 0.1, 0xf6f1e2, {}, 14);
      cushion(g, 0.4, 0.1, 0.34, 0.04, 0.36, 0.56, front - 0.62, 0x3a3d42);
      cushion(g, 0.4, 0.42, 0.08, 0.035, 0.36, 0.62, front - 0.82, 0x3a3d42);
      cushion(g, 0.16, 0.1, 0.13, 0.015, 0.02, 1.02, front - 0.13, MESSING, { stuff: 'metall' });
      g.box(0.05, 0.05, 0.004, 0.02, 1.1, front - 0.2, 0xf7f1e2, { rx: -0.3 });
      suitcase(g, 0.3, 0.2, 0.16, -0.2, 1.02, front - 0.12, 0xc99a5a, 0.1);
      for (const s of [-1, 1]) for (const z of windows) g.at(s * (X - 0.0165), 1.047, z, (-s * Math.PI) / 2, () => {
        g.box(0.27, 0.026, 0.006, 0, -0.013, 0, 0xf4efe2);
        text(g, 'NICHT MIT DEM FAHRER SPRECHEN', 0, 0, 0.005, 0.0105, 0, 0x27406a);
      });
    },
  };
}

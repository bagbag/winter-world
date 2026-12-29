import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bare, disc, lit, patch, polar, slab, turn, windowAt, wire, type P2 } from './kit.ts';

/**
 * Spulenhaus: feste Ferritstube, darüber dreht sich nachts die bewohnte Spule mit eckigen Scheiben.
 * Fenster können nicht mitfahren, die der Spule sind deshalb leuchtende Körper.
 */
const Y = 3.15, H = 6.6, R = 3.75, HALF = 4.7, RIM = 0.5;
/** Hausanschluss: hier endet die Ortsleitung, unter der drehenden Scheibe hindurch */
export const KLEMME = [4.1, 1.02, -2.6] as const;
const square = (a: number, cut: number): P2[] => [[-a + cut, -a], [a - cut, -a], [a, -a + cut], [a, a - cut], [a - cut, a], [-a + cut, a], [-a, a - cut], [-a, -a + cut]];
/** Windungen als ein Profil: `n` Wülste zwischen den Scheiben */
const coil = (n: number, y0: number, h: number, r: number, bulge: number): P2[] => {
  const p: P2[] = [], d = h / n;
  for (let i = 0; i < n; i++) p.push([r, y0 + i * d], [r + bulge * 0.8, y0 + (i + 0.25) * d], [r + bulge * 0.8, y0 + (i + 0.75) * d]);
  return [...p, [r, y0 + h]];
};
const rotor = (g: Geo): void => {
  for (const y of [0, H - RIM]) slab(g, 'scheibe', square(HALF, 1.1), RIM, 0, y + RIM, 0, C.keramik, { rx: Math.PI / 2, snow: 0.55 });
  turn(g, coil(13, RIM, H - 2 * RIM, R, 0.2), 32, 0, 0, 0, C.kupfer, { snow: 0.1, glow: 0.06 });
  // Trittstufe vor der Haustür. Sie fährt mit und bleibt innerhalb der Eckenbahn.
  g.box(1.3, 0.24, 0.4, 0, 0.02, HALF + 0.2, C.keramik, { snow: 0.7 });
  // Vier Gauben, eine davon ist die Haustür
  for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i / 4) * TAU, () => {
    const door = i === 0;
    g.box(1.7, door ? 2.35 : 1.75, 0.85, 0, door ? RIM : 2.6, R, C.keramik, { snow: 0.6 });
    g.roof(2.1, 0.6, 1.3, 0, door ? RIM + 2.35 : 4.35, R + 0.05, C.kupferDunkel);
    if (door) g.box(1, 1.75, 0.06, 0, RIM, R + 0.43, 0x35506b, DRY);
    else patch(g, 1.05, 1.15, 0, 3.45, R + 0.435, C.warm, lit(1.05));
    // Sprossen und Rahmen
    if (!door) {
      for (const x of [-0.57, 0, 0.57]) g.box(x ? 0.12 : 0.06, 1.25, 0.06, x, 2.82, R + 0.44, C.creme, DRY);
      for (const y of [2.82, 3.42, 4.0]) g.box(1.24, y === 3.42 ? 0.06 : 0.1, 0.06, 0, y, R + 0.445, C.creme, DRY);
      g.box(1.4, 0.12, 0.3, 0, 2.62, R + 0.5, C.kupferHell);
    } else {
      disc(g, 0.2, 0, RIM + 1.3, R + 0.47, C.warm, lit(1.4));
      g.ball(0.06, 0.36, RIM + 0.85, R + 0.48, C.zinn, DRY, 7);
      g.ball(0.13, 0, RIM + 2.12, R + 0.55, C.warm, lit(3), 8);
    }
  });
  // Kerben und Lötstifte in den Ecken: daran sieht man die Drehung
  for (let i = 0; i < 4; i++) {
    const [x, z] = polar(5.35, ((i + 0.5) / 4) * TAU);
    for (const y of [0, H - RIM]) g.cyl(0.13, 0.13, RIM + 0.406, x, y - 0.006, z, C.zinn, DRY, 7);
    g.ball(0.17, x, H + 0.42, z, i % 2 ? C.warm : C.rot, lit(3), 7);
  }
  // Drahtende: vom oberen Rand herab zum Lötstift
  wire(g, [[2.4, H - RIM - 0.4, 3.15], [3.3, H - 1.1, 3.4], [3.78, H - 0.9, 3.78], [3.78, H + 0.2, 3.78]], 0.12, C.kupferHell, 9);
  wire(g, [[-2.4, RIM + 0.35, -3.15], [-3.3, RIM + 0.6, -3.4], [-3.78, RIM + 0.4, -3.78], [-3.78, 0.1, -3.78]], 0.12, C.kupferHell, 9);
  // Kern mit Dachluke und Schornstein
  turn(g, [[1.75, H], [1.75, H + 1], [1.55, H + 1.2], [0, H + 1.2]], 20, 0, 0, 0, C.ferrit);
  // Wäscheleine auf dem Dach: dreht mit und trocknet schneller
  for (const x of [-1.6, 1.6]) g.beam([x, H, -3.4], [x, H + 1.35, -3.4], 0.05, C.zinn, DRY);
  g.beam([-1.6, H + 1.3, -3.4], [1.6, H + 1.3, -3.4], 0.025, C.creme, DRY);
};

const needle = (() => {
  const b = new THREE.BufferGeometry(), t = 0.05, w = 0.22, l = 1.5;
  const v = [[-w, 0, 0], [w, 0, 0], [0, 0, l], [0, t, 0]] as const;
  b.setAttribute('position', new THREE.Float32BufferAttribute([[0, 2, 3], [2, 1, 3], [0, 1, 2]].flat().flatMap((i) => v[i]!), 3));
  b.computeVertexNormals();
  return b;
})();

/** `drehung` in ganzen Runden; ganze Zahlen heißen: Tür steht über der Treppe */
export type SpulenState = { readonly drehung: number; /** 0…1: Die Wäsche hebt sich nach außen */ readonly schleudert?: number; /** 0…1: So weit ist die Unterhose von der Leine weg */ readonly fort?: number };
export const spulenhaus: Model<SpulenState> = {
  ...bare, name: 'Spulenhaus',
  area: { x0: -6.4, x1: 6.4, z0: -6.4, z1: 7.2, top: 13.2 },
  base: (g) => {
    turn(g, [[5.6, -0.3], [5.6, 0.16], [5.4, 0.24], [0, 0.24]], 36, 0, 0, 0, 0x8c9196, { snow: 0.8 });
    // Ferritstube
    turn(g, [[3, 0.2], [3, 0.55], [2.75, 0.7], [2.75, 2.45], [3.3, 2.75], [3.3, 2.95], [0, 2.95]], 28, 0, 0, 0, C.ferrit, { snow: 0.5 });
    g.box(1.5, 2, 0.8, 0.0, 0.24, 2.62, C.keramik, { ry: 0, snow: 0.6 });
    for (const a of [-0.95, 0.95, 2.6]) { const [x, z] = polar(2.72, a); g.box(1.05, 1.05, 0.34, x, 1.1, z, C.keramik, { ry: a, snow: 0.6 }); }
    // Freitreppe zur Haustür der Spule, seitlich am Eingang vorbei
    for (let i = 0; i < 9; i++) g.box(0.36, 0.16, 1.35, 4.05 - i * 0.36, 0.14 + i * 0.32, 5.45, C.keramik, { snow: 0.7 });
    // Podest und Geländer bleiben unter oder außerhalb der Bahn der Scheibenecken (Radius 5,92, ab Höhe 3,15)
    g.box(1.9, 0.16, 1.4, 0.1, 2.84, 5.45, C.keramik, { snow: 0.7 });
    for (const x of [-0.7, 0.9]) for (const z of [4.9, 6.0]) g.cyl(0.09, 0.09, 2.68, x, 0.2, z, C.zinn, DRY, 7);
    g.beam([4.35, 0.12, 4.82], [1.05, 2.86, 4.82], 0.09, C.zinn, DRY);
    g.beam([4.35, 0.12, 6.08], [1.05, 2.86, 6.08], 0.09, C.zinn, DRY);
  },
  detail: (g) => {
    // Rollenkranz
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, [x, z] = polar(3.0, a); g.cyl(0.13, 0.13, 0.4, x, 2.81, z, C.zinn, { ry: a, rx: Math.PI / 2, snow: 0 }, 9); }
    g.box(0.95, 1.6, 0.06, 0, 0.24, 3.03, 0x8e3a2a, DRY);
    for (const s of [-1, 1]) g.box(0.12, 1.7, 0.1, s * 0.54, 0.24, 3.05, C.kupferHell, DRY);
    g.box(1.3, 0.12, 0.14, 0, 1.94, 3.06, C.kupferHell, DRY);
    disc(g, 0.18, 0, 1.45, 3.07, C.warm, lit(1.4));
    g.ball(0.05, 0.32, 0.98, 3.08, C.zinn, DRY, 6);
    for (const a of [-0.95, 0.95, 2.6]) { const [x, z] = polar(2.95, a); g.box(1.15, 0.09, 0.22, x, 1.02, z, C.kupferHell, { ry: a }); }
    // Geländer der Freitreppe und Podest
    for (let i = 0; i < 9; i += 2) g.box(0.05, 0.85, 0.05, 4.05 - i * 0.36, 0.3 + i * 0.32, 6.1, C.zinn, DRY);
    g.beam([4.1, 1.14, 6.1], [1.05, 3.75, 6.1], 0.045, C.kupfer, DRY);
    for (const x of [1.05, 0.1, -0.85]) g.box(0.05, 0.75, 0.05, x, 3.0, 6.1, C.zinn, DRY);
    g.beam([1.05, 3.75, 6.1], [-0.85, 3.75, 6.1], 0.045, C.kupfer, DRY);
    for (let i = 0; i < 9; i++) g.box(0.06, 0.02, 1.338, 4.205 - i * 0.36, 0.295 + i * 0.32, 5.45, C.kupfer, DRY);
    // Wartebank für alle, deren Tür gerade hinten ist
    g.box(1.7, 0.1, 0.5, -2.6, 0.66, 4.5, 0xa8713c, { ry: -0.5 });
    g.box(1.7, 0.42, 0.08, -2.72, 0.86, 4.28, 0xa8713c, { ry: -0.5, snow: 0.3 });
    for (const s of [-1, 1]) g.box(0.1, 0.44, 0.42, -2.6 + s * 0.62, 0.24, 4.5 + s * 0.34, C.eisen, { ry: -0.5, snow: 0 });
    // Die Klemme, an der das Haus am Netz hängt
    for (const s of [-1, 1]) {
      g.box(0.8, 0.75, 0.7, s * 0.42 + KLEMME[0], 0.24, KLEMME[2], C.platine);
      g.cyl(0.22, 0.22, 0.05, s * 0.42 + KLEMME[0], 0.98, -2.6, C.zinn, DRY, 12);
      g.box(0.36, 0.03, 0.06, s * 0.42 + KLEMME[0], 1.02, -2.6, C.eisen, { ry: 0.6, snow: 0 });
      wire(g, [[s * 0.42 + KLEMME[0], 0.5, -2.3], [s * 0.42 + 3.9, 0.4, -1.9], [s * 0.3 + 3.2, 0.5, -1.4], [2.6, 0.9, -0.8 - s * 0.2]], 0.08, C.kupfer, 8);
    }
    for (let i = 0; i < 20; i++) { const [x, z] = polar(5.2, (i / 20) * TAU + 0.16); disc(g, 0.1, x, 0.245, z, C.zinnDunkel, { rx: -Math.PI / 2 }, 6); }
  },
  parts: [
    { name: 'spule', at: [0, Y, 0], draw: rotor },
    { name: 'wäsche', parent: 'spule', at: [0, H + 1.3, -3.4], draw: (g) => [C.warm, C.creme, 0x3f78b8].forEach((c, i) => g.box(0.5, 0.62 - (i % 2) * 0.16, 0.03, -1.05 + i * 0.7, -0.62 + (i % 2) * 0.16, 0, c, DRY)) },
    { name: 'unterhose', parent: 'spule', at: [1.05, H + 1.3, -3.4], draw: (g) => {
      slab(g, 'unterhose', [[-0.3, 0], [-0.46, -0.66], [-0.12, -0.72], [0, -0.26], [0.12, -0.72], [0.46, -0.66], [0.3, 0]], 0.06, 0, 0, 0, C.rot, DRY);
      g.box(0.64, 0.09, 0.09, 0, -0.07, 0.03, C.creme, DRY);
      for (const s of [-1, 1]) g.box(0.38, 0.08, 0.09, s * 0.29, -0.73, 0.03, C.creme, { ...DRY, rz: s * 0.17 });
      for (const [x, y] of [[-0.19, -0.22], [0.17, -0.19], [-0.27, -0.46], [0.27, -0.44]] as const) g.ball(0.062, x, y, 0.03, C.creme, DRY, 6);
    } },
    {
      name: 'nadel', at: [0, Y + H + 1.2, 0], draw: (g) => {
        g.cyl(0.08, 0.14, 1.3, 0, 0, 0, C.zinn, DRY, 8);
        for (const s of [1, -1]) g.add(needle, 0, 1.36, 0, 1.7, 1, 1.5, s > 0 ? C.rot : C.creme, { ...DRY, ry: s > 0 ? 0 : Math.PI });
        g.ball(0.16, 0, 1.38, 0, C.zinn, DRY, 9);
      },
    },
  ],
  // Die Kompassnadel zeigt nie nach Norden, sondern dem Haus hinterher.
  pose: ({ drehung, schleudert = 0, fort = 0 }) => ({
    wäsche: { rx: schleudert * 1.35 },
    // Fliegt mit der Drehung im Bogen ums Haus und landet wieder auf der Leine
    unterhose: { rx: schleudert * 1.35 * (1 - fort) + Math.sin(fort * 9) * fort * 0.5, rz: Math.sin(fort * 14) * fort * 0.6, x: fort * 1.2, y: fort * 3.8, z: -fort * 2.6, sx: 1 + fort * 4, sy: 1 + fort * 4, sz: 1 + fort * 4 },
    spule: { ry: drehung * TAU }, nadel: { ry: 0.6 - drehung * TAU * 2 } }),
  lamps: [{ x: 0, y: 1.9, z: 4.4, r: 6, color: C.warm, power: 0.75 }, { x: 4.6, y: 1.5, z: 5.6, r: 4, color: C.warm, power: 0.45 }],
  windows: [-0.95, 0.95, 2.6].map((a, i) => windowAt(...((p) => [p[0], 1.62, p[1]] as const)(polar(2.905, a)), a, 0.84, 0.84, [KIND.regal, KIND.leser, KIND.zufall][i]!)),
  signs: [{ text: 'Tür kommt gleich wieder', w: 1.9, h: 0.34, o: { bg: '#f0e6cc', fg: '#5a2a16', px: 130 }, at: [0.1, 2.66, 6.16], ry: 0 }],
};

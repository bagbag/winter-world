import { fbm, makeRng } from '../../../core/math.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, hoop, board, peg, slab, write, type P2 } from './kit.ts';

/** Am Rand hört das Gelände auf: Drahtgeflecht über Spanten, halb mit Gipsbinden belegt. Schauseite nach +z, der Hügel läuft nach −z aus. */
const W = 26, D = 11, NX = 20, NZ = 9, HALF = Math.PI / 2;
const height = (x: number, z: number): number => {
  const u = Math.abs(x) / (W / 2), v = (z + D) / D;
  return Math.max(0.05, (1 - u ** 2.4) * (0.5 + 3.9 * Math.sin(Math.min(1, v * 1.05) * 1.75)) * (0.75 + 0.5 * fbm(x * 0.17 + 9, z * 0.2 + 4, 3)));
};
const ROLL: P2 = [9.4, 2.6], SCHILD = [2.6, 0, 1.5, -0.12] as const;
export const drahtrand: Model = {
  name: 'Drahtgeflecht am Rand', area: { x0: -13.4, x1: 13.4, z0: -11.2, z1: 4, top: 6 },
  base: (g) => {
    // Spanten aus Sperrholz, vorn offen
    for (let i = 0; i < 6; i++) {
      const x = -10.5 + i * 4.2, n = 10, p: P2[] = [[-D * 0.96, 0], [-0.25, 0]];
      for (let k = 0; k <= n; k++) { const z = -0.25 - (k / n) * D * 0.94; p.push([z, Math.max(0.12, height(x, z) - 0.14)]); }
      // Profil liegt in der zy-Ebene
      g.add(slab(p.map(([z, y]): P2 => [-z, y]).reverse(), 0.16), x - 0.08, 0, 0, 1, 1, 1, i % 2 ? 0xd2aa70 : 0xc59a5e, { snow: 0, ry: HALF });
    }
    g.box(22, 0.3, 0.16, 0, 0.1, -0.35, C.holzDunkel, DRY);
    // Gipsbinden: von hinten her weiß, zur Schauseite ausgefranst
    const rnd = makeRng(77);
    for (let i = 0; i < 30; i++) {
      const x = -W / 2 + 2.5 + (i % 10) * 2.32 + rnd.range(-0.3, 0.3), row = Math.floor(i / 10), z = -9.4 + row * 2.45 + rnd.range(-0.3, 0.3);
      if (row === 2 && (i % 10 > 3 && i % 10 < 8)) continue;
      const e = 0.3, sx = Math.atan2(height(x + e, z) - height(x - e, z), 2 * e), sz = Math.atan2(height(x, z + e) - height(x, z - e), 2 * e);
      g.box(3.1, 0.07, 2.9, x, height(x, z) + 0.03 + (i % 3) * 0.02, z, 0xf1efe8, { snow: 0.9, rx: -sz, rz: sx, ry: rnd.range(-0.12, 0.12) });
    }
  },
  detail: (g) => {
    // Sechseckgeflecht: gerade Stücke längs, schräge quer
    const p = (i: number, k: number): [number, number, number] => { const x = (i / NX - 0.5) * W, z = -((k / NZ) * D * 0.98) + (i % 2 ? 0.28 : -0.28) * (k % 2 ? 1 : -1) * (k ? 1 : 0); return [x, height(x, z) + 0.02, z]; };
    const wire = (a: readonly number[], b: readonly number[]) => {
      const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
      g.box(0.04, 0.04, l, (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2 - 0.02, (a[2]! + b[2]!) / 2, C.stahl, { snow: 0.1, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
    };
    for (let k = 0; k < 7; k++) for (let i = 0; i < NX; i++) {
      wire(p(i, k), p(i + 1, k));
      if ((i + k) % 2 && k < 6) wire(p(i, k), p(i, k + 1));
    }
    // Offene Enden vorn
    for (let i = 0; i <= NX; i += 1) { const [x, y, z] = p(i, 0); wire([x, y, z], [x + ((i * 5) % 3 - 1) * 0.09, y - 0.32 - (i % 3) * 0.1, z + 0.26]); }
    // Zeitungsfetzen als Unterlage
    const rnd = makeRng(31);
    for (let i = 0; i < 9; i++) {
      const x = -7.6 + i * 1.9 + rnd.range(-0.3, 0.3), z = -3.5 + rnd.range(-0.7, 0.7), e = 0.2, sx = Math.atan2(height(x + e, z) - height(x - e, z), 2 * e), sz = Math.atan2(height(x, z + e) - height(x, z - e), 2 * e), ry = rnd.range(-0.5, 0.5);
      g.box(1.5, 0.04, 1.1, x, height(x, z) + 0.06, z, 0xd9d2c0, { snow: 0.1, rx: -sz, rz: sx, ry });
    }
    // Die Drahtrolle, von der alles stammt
    g.at(ROLL[0], 0, ROLL[1], 0.5, () => {
      for (let r = 0; r < 7; r++) hoop(g, 0.62, 0.03, -1.2 + r * 0.4, 0.66, 0, C.stahl, { snow: 0, ry: HALF });
      for (let i = 0; i < 12; i++) g.beam([-1.2, 0.66 + Math.sin(i * 0.5236) * 0.62, Math.cos(i * 0.5236) * 0.62], [1.2, 0.66 + Math.sin(i * 0.5236 + 0.5) * 0.62, Math.cos(i * 0.5236 + 0.5) * 0.62], 0.022, C.stahl, DRY);
      for (let i = 0; i < 6; i++) g.beam([-1.2 + i * 0.48, 0.05, 0], [-1 + i * 0.44, 0.06, -1.7], 0.022, C.stahl, DRY);
    });
    // Eimer mit Gips, Binden in Rollen, Spachtel
    g.at(-9.6, 0, 1.9, 0.3, () => {
      g.cyl(0.72, 0.56, 1.05, 0, 0, 0, WARE.papier, DRY, 16);
      g.cyl(0.66, 0.66, 0.03, 0, 0.96, 0, 0xf6f4ee, DRY, 14);
      hoop(g, 0.72, 0.045, 0, 1.05, 0, 0x2d5c90, { snow: 0, rx: HALF });
      g.beam([0.2, 0.9, 0], [0.75, 1.75, 0.1], 0.06, C.holz, DRY);
      for (const [x, z, y] of [[1.3, 0.2, 0], [1.3, 0.85, 0], [1.3, 0.52, 0.5]] as const) {
        g.cyl(0.28, 0.28, 0.8, x, y - 0.12, z, 0xf4f2ea, { snow: 0.2, rz: HALF }, 13);
        for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.02, x + s * 0.405, y + 0.27, z, 0xc9c2b2, { snow: 0, rz: HALF }, 8);
      }
    });
    // Absperrung: hinter diesem Schild kommt nichts mehr
    g.at(...SCHILD, () => {
      for (const s of [-1, 1]) g.box(0.12, 1.35, 0.12, s * 1.35, 0, 0, C.holz, DRY);
      g.box(3.1, 0.72, 0.1, 0, 0.72, 0.09, C.papier, { snow: 0.3 });
    });
    for (const x of [-7.4, -1.6, 5.2]) g.at(x, height(x, -0.05) - 0.5, 0.02, 0, () => peg(g, 0.9));
    // Drei Probebäumchen im Gips, sie stehen schon einmal
    for (const [x, z] of [[-5, -7.4], [-3.6, -6.9], [4.4, -8]] as const) {
      g.cyl(0.07, 0.08, 0.5, x, height(x, z) - 0.05, z, C.holzDunkel, DRY, 6);
      for (let i = 0; i < 3; i++) g.cone(0.52 - i * 0.13, 0.7, x, height(x, z) + 0.32 + i * 0.38, z, 0x3a7a54, { snow: 0.5 }, 9);
    }
  },
  schrift: (g) => g.at(...SCHILD, () => {
    write(g, 'BERG', 0, 1.06, 0.26, { sheet: board(0.15), w: 0.042 });
    write(g, 'KOMMT NOCH', 0, 0.78, 0.18, { sheet: board(0.15), w: 0.03 });
  }),
  parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [],
};

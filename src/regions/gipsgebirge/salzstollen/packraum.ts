import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { kerze, schleife, zweig } from '../../einrichtung.ts';
import { C, DRY, LIT, dot, jit, line, patch, sheet, turn, wire } from './kit.ts';
import { DZ, F, W, tuete } from './siebhaus.ts';

/** Sieb- und Packhaus von innen: Wellpappe ringsum, in der Mitte rieselt das Salz, vorn wird gepackt. */
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0, stuff: 'metall' }, SALZ: Opt = { snow: 0, stuff: 'schnee' };
const X = W / 2 - 0.17, Z = F - 0.17, Y = 0.32, DECKE = 4.72, LAMPEN = [-1.2, 1.2] as const;
export const packlicht: InteriorPlan = {
  box: { x0: -X, x1: X, y0: Y, y1: DECKE, z0: -Z, z1: Z },
  lights: [
    { kind: 'fenster', at: [0, 2.35, Z - 0.05], size: [4.2, 3.9], ry: Math.PI, power: 0.8 },
    ...LAMPEN.map((x) => ({ kind: 'lampe', at: [x, 3.72, 0.9], power: 1.7 }) as const),
    { kind: 'kerze', at: [1.05, 1.42, 1.02], power: 0.5 }, { kind: 'kerze', at: [-2.05, 2.7, -1.72], power: 0.45 },
  ],
};

export function packFest(g: Geo): void {
  const pappe = { snow: 0, stuff: 'latten' } as const, h = DECKE - Y, m = Y + h / 2;
  // Die Rippen der Wellpappe stehen senkrecht.
  patch(g, 2 * X, h, 0, m, -Z, 0xc9a473, pappe);
  for (const s of [-1, 1]) patch(g, 2 * Z, h, s * X, m, 0, 0xc19a68, { ...pappe, ry: -s * Math.PI / 2 });
  g.box(W - 0.3, 0.14, DZ - 0.3, 0, 0.18, 0, 0x8f6038, { snow: 0, stuff: 'latten' });
  g.box(W - 0.32, 0.12, DZ - 0.32, 0, DECKE, 0, 0xb08c5c, { snow: 0, stuff: 'bretter' });
  for (const x of [-1.75, 1.75]) for (const z of [-1.4, 0.3]) g.box(0.12, 3.7, 0.12, x, 0.3, z, C.petrol, BLECH);
  turn(g, [[0.95, 0.3], [0.7, 0.75], [0.25, 1.15], [0, 1.22]], 0, 0, -0.5, C.salz, { ...SALZ, seg: 14, soft: true });
  // Packtisch. Rechts bleibt ein Durchgang: Gepackt wird dahinter, mit Blick auf den Hof.
  g.box(3.2, 0.1, 0.8, -0.4, 1.0, 1.25, C.holz, HOLZ);
  for (const x of [-1.8, 1.0]) g.box(0.12, 0.75, 0.6, x, 0.3, 1.25, C.holzDunkel, HOLZ);
}

export function packNah(g: Geo): void {
  const r = makeRng(43);
  // Einlauf und Fallsalz
  turn(g, [[0.2, 0], [0.7, 0.7], [0.75, 0.7]], 0, 4.0, -0.5, C.chrom, { ...BLECH, seg: 14 });
  for (const [y, q] of [[3.56, 0.07], [2.74, 0.06], [1.94, 0.05]] as const) for (let i = 0; i < 7; i++) wire(g, [(jit(i, y) - 0.5) * 0.9, y, -0.5 + (jit(i, y + 3) - 0.5) * 0.7], [(jit(i, y) - 0.5) * 0.9, y - (y < 2 ? 1.2 : 0.78), -0.5 + (jit(i, y + 3) - 0.5) * 0.7], q * 0.5, C.salzHell, SALZ);
  // Verschüttetes: ringsum am Haufen und dort, wo gepackt wird
  for (let i = 0; i < 9; i++) sheet(g, 7, 1, (u, v) => { const a = u * TAU, q = v * (0.12 + 0.2 * jit(i, Math.round(u * 7) % 7)); return [(i < 6 ? Math.sin(i * 1.05) * 1.05 : -0.8 + (i - 6) * 0.7) + Math.sin(a) * q, Y + 0.005 + 0.04 * (1 - v), (i < 6 ? -0.5 + Math.cos(i * 1.05) * 1.0 : 0.85) + Math.cos(a) * q]; }, i % 2 ? C.salz : C.salzHell, { ...SALZ, flip: true });
  // Packtisch: Tüten, Waage, Schaufel, Stempel und Kissen
  for (let i = 0; i < 5; i++) tuete(g, -1.7 + i * 0.36, 1.1, 1.24, 0.9, (jit(i) - 0.5) * 0.3, DRY, 0xbdb3a0);
  g.box(0.5, 0.14, 0.36, 0.42, 1.1, 1.2, C.petrol, BLECH);
  g.cyl(0.03, 0.03, 0.12, 0.42, 1.24, 1.2, C.eisen, DRY, 6);
  turn(g, [[0.05, 0], [0.3, 0.12], [0.33, 0.12], [0.06, -0.02]], 0.42, 1.34, 1.2, C.messing, { ...BLECH, seg: 12 });
  g.ball(0.18, 0.42, 1.42, 1.2, C.salz, { ...SALZ, sy: 0.7 }, 7);
  dot(g, 0.09, 0.42, 1.18, 1.386, C.gipsBruch);
  patch(g, 0.012, 0.075, 0.44, 1.2, 1.39, C.faden, { rz: -0.6 });
  g.box(0.22, 0.05, 0.26, 0.85, 1.1, 1.4, C.chrom, { ...BLECH, ry: 0.4 });
  g.beam([0.9, 1.14, 1.5], [1.04, 1.2, 1.62], 0.03, C.holzDunkel, HOLZ);
  g.box(0.16, 0.03, 0.12, 0.0, 1.1, 1.5, C.dunkel, DRY);
  g.box(0.08, 0.05, 0.06, 0.02, 1.13, 1.5, C.faden, DRY);
  g.cyl(0.02, 0.03, 0.08, 0.02, 1.18, 1.5, C.holz, HOLZ, 6);
  kerze(g, 1.05, 1.1, 1.02, 0.2, { r: 0.045 });
  // Unter dem Tisch: gefaltete Tüten und die Garnrolle
  for (let i = 0; i < 6; i++) g.box(0.5, 0.025, 0.36, -1.2, Y + i * 0.027, 1.2, i % 2 ? C.gipsBruch : C.salzHell, { snow: 0, ry: (jit(i, 5) - 0.5) * 0.25 });
  g.cyl(0.13, 0.13, 0.05, 0.3, Y, 1.3, C.holz, HOLZ, 9);
  g.cyl(0.09, 0.09, 0.2, 0.3, Y + 0.05, 1.3, C.faden, STOFF, 9);
  g.cyl(0.13, 0.13, 0.05, 0.3, Y + 0.25, 1.3, C.holz, HOLZ, 9);
  for (const x of LAMPEN) { wire(g, [x, DECKE, 0.9], [x, 3.95, 0.9], 0.018, C.eisen); g.cone(0.34, 0.24, x, 3.75, 0.9, C.petrol, BLECH, 12); g.ball(0.12, x, 3.75, 0.9, LIT, { snow: 0, glow: 2.6 }, 7); }
  // Regal mit fertigen Streuern, vorn links die Kerze der Nachtschicht
  g.box(4.9, 0.08, 0.4, 0, 2.3, -1.73, C.holzDunkel, HOLZ);
  for (let i = 0; i < 8; i++) { const x = -1.55 + i * 0.5; g.cyl(0.11, 0.14, 0.3, x, 2.38, -1.75, i % 3 ? C.salz : C.gipsBruch, DRY, 8); turn(g, [[0.12, 0], [0.09, 0.07], [0, 0.09]], x, 2.68, -1.75, C.chrom, { ...BLECH, seg: 7 }); }
  kerze(g, -2.05, 2.38, -1.72, 0.2, { r: 0.045 });
  // Muster an der Wand: grob, fein, beleidigt
  g.at(-1.56, 3.32, -Z + 0.02, 0, () => {
    patch(g, 0.84, 1.36, 0, 0, 0, C.creme, { stuff: 'putz' });
    for (let k = 0; k < 3; k++) {
      const y = 0.43 - k * 0.43;
      dot(g, 0.17, -0.18, y, 0.008, k === 2 ? C.salzTief : C.salzHell, undefined, 12);
      if (k < 2) for (let i = 0; i < (k ? 9 : 4); i++) patch(g, k ? 0.03 : 0.08, k ? 0.03 : 0.08, -0.18 + (jit(i, k) - 0.5) * 0.2, y + (jit(i, k + 4) - 0.5) * 0.2, 0.014, C.salzTief, { rz: i });
      else { for (const s of [-1, 1]) { dot(g, 0.02, -0.18 + s * 0.06, y + 0.03, 0.014, C.dunkel, undefined, 6); patch(g, 0.07, 0.018, -0.18 + s * 0.06, y + 0.075, 0.014, C.dunkel, { rz: s * 0.45 }); patch(g, 0.06, 0.018, -0.18 + s * 0.025, y - 0.07, 0.014, C.dunkel, { rz: -s * 0.5 }); } }
      for (let i = 0; i < 2; i++) patch(g, 0.26 - i * 0.08, 0.035, 0.2 - i * 0.04, y + 0.04 - i * 0.09, 0.008, C.petrol);
    }
  }, 0.8);
  // Rechts ein Kranz mit Schleife
  g.at(2.26, 3.6, -Z + 0.06, 0, () => {
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; zweig(g, [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0], [-Math.sin(a), Math.cos(a), 0.2], 0.36, r, 1.6); }
    schleife(g, 0.17, 0, -0.27, 0.08, C.faden);
  });
  // Hinten stehen Säcke; Besen und Schaufel lehnen, wo Feierabend war
  for (const [x, z, k] of [[2.25, -1.45, 1], [2.3, -0.8, 0.85], [-2.3, -1.4, 0.95], [-2.35, -0.7, 0.8]] as const) g.at(x, Y, z, x * z, () => {
    turn(g, [[0.27, 0], [0.32, 0.22], [0.27, 0.5], [0.09, 0.66], [0.15, 0.78]], 0, 0, 0, 0xcdb58a, { ...STOFF, seg: 9, soft: true });
    turn(g, [[0.11, 0.62], [0.12, 0.66], [0.11, 0.7]], 0, 0, 0, C.faden, { ...STOFF, seg: 7 });
  }, k);
  g.beam([2.5, Y + 0.1, 0.25], [2.68, 1.95, 0.0], 0.025, C.holz, HOLZ);
  g.box(0.12, 0.2, 0.4, 2.48, Y, 0.27, 0xc9a45a, { snow: 0, stuff: 'latten' });
  g.beam([-2.45, Y + 0.3, 0.35], [-2.68, 1.8, 0.2], 0.025, C.holz, HOLZ);
  g.box(0.05, 0.36, 0.28, -2.42, Y, 0.37, C.chrom, { ...BLECH, rz: 0.12 });
  // Etiketten an der Leine
  const zug = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [-2.7 + 1.0 * t, 2.95 - 0.12 * Math.sin(t * Math.PI), 1.5 - 1.1 * t] as const; });
  line(g, zug, 0.008, C.faden);
  for (let i = 1; i < 7; i++) { const [x, y, z] = zug[i]!; g.box(0.17, 0.12, 0.006, x, y - 0.14, z, i % 2 ? C.gipsBruch : C.salz, { snow: 0, ry: 0.6, rz: (jit(i, 8) - 0.5) * 0.2 }); }
}

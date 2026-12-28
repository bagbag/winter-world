import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { kerze, schleife, zweig } from '../../einrichtung.ts';
import { H, HD, HOOKS, HW, TILT, rim, round } from './kaue.ts';
import { C, DRY, LIT, dot, jit, line, patch, sheet, slab, stick, turn, wire } from './kit.ts';

/** Kaue von innen: Mäntel, Marken, Christstollen und das Bord der heiligen Barbara, der Schutzpatronin der Bergleute. */
const HOLZ: Opt = { snow: 0, stuff: 'holz' }, STOFF: Opt = { snow: 0, stuff: 'stoff' }, BLECH: Opt = { snow: 0, stuff: 'metall' };
const Y = 0.14, LAMPEN = [-1.8, 1.9] as const, OFEN = [3.05, -1.5] as const, BORD = 2.52, TISCH = [-1.7, 0.12, 0.75, 0.1] as const;
export const kauenlicht: InteriorPlan = {
  box: { x0: -HW, x1: HW, y0: Y - 0.02, y1: 5.2, z0: -HD, z1: HD },
  lights: [
    { kind: 'fenster', at: [0, 2.3, HD - 0.1], size: [6.2, 3.8], ry: Math.PI, power: 0.8 },
    ...LAMPEN.map((x) => ({ kind: 'lampe', at: [x, 3.18, 0.6], power: 1.5 }) as const),
    { kind: 'ofen', at: [OFEN[0] - 0.1, 0.62, OFEN[1] + 0.5], power: 0.9 },
    { kind: 'kerze', at: [-1.05, 1.05, 0.55], power: 0.45 }, { kind: 'kerze', at: [0.55, BORD + 0.3, -1.95], power: 0.35 },
  ],
};

/** Haut der Dose von innen und alles, worauf jemand sitzt */
export function kaueFest(g: Geo): void {
  sheet(g, 64, 1, (u, v) => { const [x, z] = round(u, 0.965); return [x, 0.1 + v * (rim(u) - 0.1), z]; }, 0xe9d8b4, { snow: 0, stuff: 'putz' });
  // Holzverkleidung bis Bankhöhe, vorn endet sie an der Klappe
  sheet(g, 64, 1, (u, v) => { const [x, z] = round(u, 0.955); return [x, 0.1 + v * (Math.min(rim(u), 1.08) - 0.1), z]; }, 0x5f8a88, { snow: 0, stuff: 'latten' });
  slab(g, Array.from({ length: 48 }, (_, i) => round(i / 48, 0.97)), 0.12, 0, 0.08, 0, 0x9a6b40, { rx: Math.PI / 2, snow: 0, stuff: 'latten' });
  const y = H + Math.sin(TILT) * HD + 0.05, z = -HD + Math.cos(TILT) * HD;
  slab(g, Array.from({ length: 48 }, (_, i) => { const [a, b] = round(i / 48, 1.03); return [a * 0.93, b * 0.9] as const; }), 0.32, 0, y - 0.02, z, 0xe4d2ac, { rx: Math.PI / 2 - TILT, snow: 0, stuff: 'putz' });
  g.box(HW * 1.8, 0.12, 0.11, 0, 3.72, -0.2, C.holzDunkel, HOLZ);
  for (const s of [-1, 1]) g.box(0.12, 0.9, 0.12, s * 3.55, H - 0.1, -0.2, C.holzDunkel, HOLZ);
  // Bank, Tisch und Korkhocker
  g.box(5.9, 0.1, 0.6, -0.47, 0.55, -1.8, C.holz, HOLZ);
  for (const x of [-3.3, -0.4, 2.3]) g.box(0.12, 0.45, 0.5, x, 0.12, -1.8, C.holzDunkel, HOLZ);
  g.at(...TISCH, () => {
    g.box(1.7, 0.09, 0.8, 0, 0.62, 0, C.holz, HOLZ);
    for (const x of [-0.7, 0.7]) g.box(0.1, 0.62, 0.6, x, 0, 0, C.holzDunkel, HOLZ);
  });
  for (const [x, z2] of [[-2.9, 0.75], [-1.5, 1.6], [-0.4, 0.75]] as const) g.cyl(0.23, 0.21, 0.4, x, 0.12, z2, 0xb98a58, { snow: 0, stuff: 'stein' }, 12);
}

export function kaueNah(g: Geo): void {
  const r = makeRng(41);
  // Mäntel in sieben Größen, darunter Stiefel; zwei sind umgefallen, sie hatten Frühschicht
  g.box(5.7, 0.14, 0.06, -0.45, 2.1, -2.17, C.holzDunkel, HOLZ);
  for (let i = 0; i < 7; i++) {
    const x = -3.2 + i * 0.86, c = [0x7c4a56, C.petrol, 0x8a6a3c, 0x5c6d7c, 0x9a4b3a, 0x5b6b4a, 0x6d5a80][i]!;
    g.box(0.05, 0.05, 0.12, x, 2.15, -2.12, C.messing, BLECH);
    turn(g, [[0.3, 0], [0.24, 0.5], [0.13, 0.92], [0.05, 0.98]], x, 1.12, -2.02, c, { ...STOFF, seg: 9, soft: true, sz: 0.55, rz: (jit(i, 7) - 0.5) * 0.08 });
    if (i % 3 === 1) turn(g, [[0.15, 0], [0.17, 0.1], [0.12, 0.13], [0.11, 0]], x, 1.95, -1.97, [C.faden, C.creme][i % 2]!, { ...STOFF, seg: 8 });
    for (const s of [-1, 1]) {
      g.beam([x + s * 0.13, 1.95, -2.0], [x + s * 0.27, 1.42, -1.95], 0.06, c, STOFF);
      const um = i === 4 && s > 0;
      g.at(x + s * 0.13, um ? 0.22 : Y, -1.36, s * 0.08, () => g.at(0, 0, 0, um ? 0.9 : 0, () => { g.box(0.12, 0.1, 0.3, 0, 0, 0.04, 0x2e2522, um ? { snow: 0, rz: 1.4 } : DRY); g.cyl(0.06, 0.07, 0.24, um ? -0.14 : 0, um ? -0.08 : 0.08, -0.05, 0x3d302a, um ? { snow: 0, rz: 1.4 } : DRY, 6); }));
    }
  }
  // Pfützen und Salzkrusten unter den Stiefeln
  for (let i = 0; i < 7; i++) sheet(g, 7, 1, (u, v) => { const a = u * TAU, q = v * (0.12 + 0.13 * jit(i, Math.round(u * 7) % 7)); return [-3.1 + i * 0.86 + Math.sin(a) * q * 1.3, Y + 0.004, -1.2 + 0.1 * jit(i, 9) + Math.cos(a) * q]; }, i % 2 ? 0xe8b9c1 : 0x6b4a30, { snow: 0, stuff: i % 2 ? 'schnee' : 'metall', flip: true });
  // Auf der Bank: Brotdose (die Dose in der Dose), Handschuhe, Zeitung
  g.box(0.42, 0.18, 0.26, -2.3, 0.65, -1.72, C.petrol, { ...BLECH, ry: 0.2 });
  g.box(0.43, 0.03, 0.27, -2.3, 0.83, -1.72, C.chrom, { ...BLECH, ry: 0.2 });
  for (const s of [-1, 1]) g.box(0.1, 0.04, 0.22, 0.4 + s * 0.09, 0.65, -1.7, 0x9a6b3c, { ...STOFF, ry: s * 0.3 });
  g.box(0.42, 0.02, 0.3, 1.5, 0.65, -1.72, C.zeitung, { snow: 0, ry: -0.25 });
  for (let i = 0; i < 4; i++) g.box(0.3, 0.004, 0.02, 1.5, 0.67, -1.8 + i * 0.05, C.druck, { snow: 0, ry: -0.25 });
  barbara(g, r);
  marken(g);
  ofen(g);
  // Waschschüssel, Spiegel, Handtuch, Seife aus Salz
  g.at(3.0, 0.12, 0.75, -0.9, () => {
    g.box(0.8, 0.75, 0.55, 0, 0, 0, C.holz, { snow: 0, stuff: 'bretter' });
    turn(g, [[0.18, 0.75], [0.36, 0.92], [0.38, 0.92], [0.3, 0.86], [0, 0.84]], 0, 0, 0, C.gipsBruch, { seg: 14, snow: 0 });
    g.cyl(0.29, 0.29, 0.01, 0, 0.875, 0, 0x9fc4cc, BLECH, 12);
    g.box(0.16, 0.07, 0.1, 0.32, 0.75, 0.2, C.salz, { snow: 0, stuff: 'schnee' });
    g.box(0.3, 0.42, 0.02, -0.18, 0.31, 0.285, C.creme, STOFF);
    for (const h of [0.36, 0.42]) g.box(0.31, 0.03, 0.028, -0.18, h, 0.285, C.faden, STOFF);
  });
  // Pausentisch: angeschnittener Christstollen. Der andere Stollen.
  g.at(...TISCH, () => {
    patch(g, 1.1, 0.5, -0.1, 0.715, 0, C.faden, { ...STOFF, rx: -Math.PI / 2 });
    stick(g, 1.2, 0.46, 0.03, -0.05, 0.73, 0, C.creme, { rx: -Math.PI / 2, ...HOLZ });
    g.ball(0.26, -0.22, 0.8, 0, 0xa96a34, { sx: 1.7, sy: 0.72, sz: 0.85, snow: 0, stuff: 'putz' }, 11);
    g.ball(0.25, -0.22, 0.86, 0, 0xd0c7b6, { sx: 1.66, sy: 0.6, sz: 0.78, snow: 0 }, 11);
    for (let i = 0; i < 2; i++) g.cyl(0.19, 0.19, 0.05, 0.32 + i * 0.12, 0.69, 0.02, 0xe0bd80, { rz: Math.PI / 2 + 0.5, sx: 0.8, snow: 0, stuff: 'putz' }, 10);
    for (let i = 0; i < 7; i++) g.box(0.03, 0.025, 0.03, i < 5 ? 0.4 + jit(i, 1) * 0.12 : 0.55 + i * 0.03, 0.745, (jit(i, 3) - 0.5) * 0.22, 0x5a2f22, { snow: 0, ry: i });
    g.box(0.4, 0.008, 0.035, 0.5, 0.75, -0.17, C.chrom, { ...BLECH, ry: 0.5 });
    g.box(0.16, 0.03, 0.04, 0.7, 0.745, -0.28, C.holzDunkel, { ...HOLZ, ry: 0.5 });
    for (const [x, z, c] of [[0.66, 0.26, C.petrol], [-0.72, -0.26, C.salz], [0.1, 0.32, C.creme]] as const) { g.cyl(0.075, 0.06, 0.13, x, 0.71, z, c, DRY, 8); g.cyl(0.062, 0.062, 0.01, x, 0.835, z, 0x4a2a1c, DRY, 7); }
    kerze(g, 0.66, 0.71, -0.05, 0.14, { r: 0.035 });
    for (let i = 0; i < 4; i++) zweig(g, [0.66, 0.72, -0.05], [Math.cos(i * 1.6 + 0.4), 0.15, Math.sin(i * 1.6 + 0.4)], 0.17, r);
  });
  for (const x of LAMPEN) { wire(g, [x, 4.4, 0.6], [x, 3.4, 0.6], 0.015, C.eisen); g.cone(0.32, 0.22, x, 3.2, 0.6, C.petrol, BLECH, 12); g.ball(0.11, x, 3.2, 0.6, LIT, { snow: 0, glow: 2.6 }, 7); }
  // Nasse Tritte von der Stufe zum Tisch
  for (let i = 0; i < 6; i++) dot(g, 0.07, 0.35 - i * 0.05 + (i % 2) * 0.17, Y + 0.004, 1.95 - i * 0.3, 0x5f4029, { ...BLECH, rx: -Math.PI / 2, sy: 1.6 }, 6);
}
/** Bord der heiligen Barbara mit Schwibbogen, wie ihn die Bergleute seit jeher aufstellen, und einem Kirschzweig, der pünktlich blüht */
function barbara(g: Geo, r: ReturnType<typeof makeRng>): void {
  const z = -2.02;
  g.box(2.3, 0.05, 0.3, -0.4, BORD - 0.05, z, C.holzDunkel, HOLZ);
  for (const x of [-1.3, 0.5]) g.box(0.05, 0.16, 0.2, x, BORD - 0.21, z - 0.03, C.holzDunkel, HOLZ);
  g.at(-0.45, BORD, z, 0, () => {
    g.box(1.06, 0.05, 0.12, 0, 0, 0, C.holz, HOLZ);
    for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * Math.PI; g.box(0.185, 0.05, i % 2 ? 0.042 : 0.05, Math.cos(a) * 0.48, 0.03 + Math.sin(a) * 0.42, 0, C.holz, { ...HOLZ, rz: a + Math.PI / 2 }); }
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI, x = Math.cos(a) * 0.5, y = 0.08 + Math.sin(a) * 0.45; g.box(0.03, 0.08, 0.03, x, y, 0, C.creme, DRY); g.cone(0.02, 0.055, x, y + 0.08, 0, LIT, { snow: 0, stuff: 'birne', glow: 2.6 }, 5); }
    // Zwei Bergleute tragen gekreuzte Löffel
    for (const s of [-1, 1]) { g.cyl(0.03, 0.05, 0.16, s * 0.2, 0.05, 0, C.petrol, DRY, 6); g.box(0.055, 0.055, 0.055, s * 0.2, 0.21, 0, 0xe2b48c, DRY); g.cyl(0.03, 0.045, 0.05, s * 0.2, 0.265, 0, C.dunkel, DRY, 6); g.beam([s * -0.09, 0.08, 0.02], [s * 0.09, 0.27, 0.02], 0.01, C.chrom, BLECH); }
  });
  // Barbara mit ihrem Turm, davor die Kerze
  g.at(0.42, BORD, z - 0.02, 0, () => {
    turn(g, [[0.09, 0], [0.06, 0.16], [0.045, 0.24], [0, 0.26]], 0, 0, 0, C.faden, { seg: 8, soft: true, snow: 0 });
    g.ball(0.045, 0, 0.29, 0, 0xe2b48c, DRY, 6);
    g.cone(0.05, 0.05, 0, 0.32, 0, C.messing, BLECH, 6);
    g.cyl(0.035, 0.04, 0.16, -0.12, 0, 0, C.gips, { snow: 0, stuff: 'stein' }, 6);
    g.cone(0.05, 0.07, -0.12, 0.16, 0, C.petrol, DRY, 6);
    kerze(g, 0.13, 0, 0.05, 0.11, { r: 0.028 });
  });
  g.at(-1.3, BORD, z, 0, () => {
    turn(g, [[0.05, 0], [0.08, 0.1], [0.035, 0.2], [0.05, 0.24]], 0, 0, 0, C.glas, { ...BLECH, seg: 8, soft: true });
    for (let i = 0; i < 4; i++) {
      const x = -0.24 + i * 0.15, y = 0.55 - 0.07 * (i % 2);
      wire(g, [0, 0.18, 0], [x, y, 0.03], 0.009, C.holzTief);
      for (let k = 0; k < 4; k++) { const t = 0.5 + k * 0.16; g.box(0.045, 0.045, 0.03, x * t, 0.18 + (y - 0.18) * t - 0.02, 0.04, k % 2 ? 0xffffff : C.salzHell, { snow: 0, rz: k + i }); }
    }
  });
  for (let i = 0; i < 10; i++) zweig(g, [-1.4 + i * 0.22, BORD - 0.05, z + 0.15], [i % 2 ? 1 : -1, -0.35, 0.12], 0.26, r);
  schleife(g, 0.17, -0.4, BORD - 0.08, z + 0.19, C.faden);
}
/** Umlenkung der Fäden, Belegleiste und das Brett mit den Marken. Die rosa Marke gehört Salome. */
function marken(g: Geo): void {
  HOOKS.forEach((x, i) => { dot(g, 0.07, x, 3.78, -0.135, C.messing, BLECH, 8); line(g, [[x, 3.8, -0.2], [3.6, 3.62, -1.9 + i * 0.09], [3.74, 1.6, -1.9 + i * 0.09]], 0.01, C.holzTief); g.box(0.1, 0.05, 0.05, 3.74, 1.58, -1.9 + i * 0.09, C.messing, BLECH); });
  g.box(0.06, 0.24, 0.85, 3.8, 1.48, -1.63, C.holzDunkel, HOLZ);
  g.at(3.74, 0, -0.2, -Math.PI / 2, () => {
    g.box(1.7, 1.0, 0.06, 0, 1.3, 0, C.holzTief, { snow: 0, stuff: 'bretter' });
    for (let i = 0; i < 8; i++) { const x = -0.6 + (i % 4) * 0.4, y = 2.0 - Math.floor(i / 4) * 0.46; g.box(0.035, 0.035, 0.05, x, y + 0.115, 0.05, C.messing, BLECH); dot(g, 0.12, x, y, 0.055, i === 0 ? C.salz : C.messing, i ? BLECH : DRY, 10); }
  });
}
/** Ofen aus einer Teedose, sein Rohr verschwindet in der Rückwand. Oben trocknet, was nass wurde. */
function ofen(g: Geo): void {
  g.at(OFEN[0], Y, OFEN[1], -0.25, () => {
    for (const s of [-1, 1]) g.box(0.4, 0.1, 0.06, 0, 0, s * 0.18, C.eisen, DRY);
    g.box(0.56, 0.8, 0.5, 0, 0.1, 0, C.petrolDunkel, BLECH);
    for (const y of [0.12, 0.82]) g.box(0.6, 0.06, 0.54, 0, y, 0, C.messing, BLECH);
    patch(g, 0.36, 0.28, 0, 0.42, 0.256, 0xa8380f, { glow: -1.3 });
    for (let i = 0; i < 4; i++) g.cone(0.045, 0.14 + (i % 2) * 0.07, -0.12 + i * 0.08, 0.29, 0.262, i % 2 ? 0xffb040 : 0xff7a24, { snow: 0, sz: 0.3, glow: -2.4 }, 4);
    for (let i = 0; i < 3; i++) g.box(0.02, 0.3, 0.02, -0.1 + i * 0.1, 0.28, 0.285, C.eisen, DRY);
    g.cyl(0.08, 0.08, 1.15, -0.05, 0.88, -0.08, C.eisen, BLECH, 8);
    g.cyl(0.08, 0.08, 0.7, -0.05, 1.65, -0.38, C.eisen, { ...BLECH, rx: Math.PI / 2 }, 8);
    for (const s of [-1, 1]) g.box(0.09, 0.04, 0.17, 0.15 + s * 0.055, 0.88, 0.1, C.faden, { ...STOFF, ry: s * 0.15 });
  });
}

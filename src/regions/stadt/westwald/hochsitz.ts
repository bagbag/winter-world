import type { V3 } from '../../model.ts';
import { DRY, F, ast, modell } from './kit.ts';

const H = 3.1, W = 0.82, OBEN = 5.02;
/** Punkt auf einem der schräg gestellten Beine */
const bein = (a: number, b: number, y: number): V3 => {
  const k = 1.08 - (1.08 - W) * (y / H);
  return [a * k, y, b * k];
};
const ECKEN = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;

/** Hochsitz: Leiter rechts, Ausguck zur Lichtung. Oben brennt Tanns Petroleumlampe. */
export const hochsitz = modell('Hochsitz', { x0: -1.3, x1: 2, z0: -1.3, z1: 1.35, top: 5.95 }, (g) => {
  g.stuff = 'holz';
  for (const [a, b] of ECKEN) {
    g.beam(bein(a, b, -0.2), bein(a, b, H), 0.085, F.rinde);
    g.beam([a * W, H - 0.1, b * W], [a * W, OBEN, b * W], 0.065, F.rinde);
  }
  ECKEN.forEach(([a, b], i) => {
    const [c, d] = ECKEN[(i + 1) % 4]!;
    g.beam(bein(a, b, 0.5), bein(c, d, 2.5), 0.05, F.rindeHell);
    if (i % 2 === 0) g.beam(bein(c, d, 0.5), bein(a, b, 2.5), 0.05, F.rindeHell);
  });
  g.box(1.96, 0.1, 1.9, 0, H, 0, F.brettDunkel);
  // Brüstung aus Schwartenbrettern, rechts offen für die Leiter
  for (let k = 0; k < 3; k++) {
    const y = H + 0.14 + k * 0.27, c = [F.brett, 0x8a6240, 0xa67c50][k]!;
    for (const s of [-1, 1]) g.box(1.86 + (k % 2) * 0.1, 0.23, 0.06, (k - 1) * 0.03, y, s * (W + 0.07), c);
    g.box(0.06, 0.23, 1.72, -W - 0.07, y, 0, c);
    g.box(0.06, 0.23, 0.42, W + 0.07, y, -0.62, c);
  }
  g.box(2, 0.06, 0.2, 0, H + 0.95, W + 0.05, F.brettDunkel);
  // Rückwand bis zum Dach, damit es nicht zieht
  for (let i = 0; i < 6; i++) g.box(0.29, OBEN - H - 0.98, 0.05, -0.75 + i * 0.3, H + 0.95, -W - 0.05, i % 2 ? F.brett : 0x8a6240);
  g.at(0, OBEN, 0, Math.PI / 2, () => {
    g.roof(2.5, 0.78, 2.3, 0, 0, 0, F.brettDunkel);
    g.roof(2.42, 0.8, 2.2, 0, 0.12, 0, F.schnee, { stuff: 'schnee' });
  });
  // Leiter
  const l = (z: number, y: number): V3 => [1.86 - 0.94 * (y / (H + 0.75)), y, z];
  for (const z of [-0.28, 0.28]) g.beam(l(z, -0.15), l(z, H + 0.75), 0.05, F.rinde);
  for (let i = 0; i < 9; i++) g.beam(l(-0.34, 0.3 + i * 0.34), l(0.34, 0.3 + i * 0.34), 0.034, F.rindeHell);
  g.stuff = 'lack';
}, (g) => {
  // Bank mit Kissen und karierter Decke
  g.box(1.5, 0.06, 0.42, -0.02, H + 0.48, -0.5, F.brett, { stuff: 'holz' });
  for (const x of [-0.6, 0.6]) g.box(0.07, 0.4, 0.36, x, H + 0.1, -0.5, F.brettDunkel);
  g.box(0.5, 0.09, 0.38, 0.3, H + 0.54, -0.5, F.rot, { ...DRY, stuff: 'stoff' });
  g.box(0.44, 0.34, 0.05, -0.45, H + 0.72, W + 0.13, F.rot, { ...DRY, stuff: 'stoff' });
  for (const x of [-0.56, -0.45, -0.34]) g.box(0.03, 0.345, 0.056, x, H + 0.718, W + 0.13, F.creme, DRY);
  for (const y of [0.8, 0.94]) g.box(0.445, 0.03, 0.057, -0.45, H + y, W + 0.13, F.creme, DRY);
  // Fernglas und Kanne auf der Brüstung, der Becher ist schon eingeschenkt
  g.at(0.12, H + 1.01, W + 0.05, 0.25, () => {
    for (const s of [-1, 1]) g.cyl(0.045, 0.06, 0.2, s * 0.055, -0.04, 0, F.eisen, { ...DRY, rx: Math.PI / 2 }, 8);
    g.box(0.06, 0.03, 0.08, 0, 0.05, 0, F.eisen, DRY);
  });
  g.cyl(0.065, 0.065, 0.24, 0.55, H + 1.01, W + 0.05, 0x3f6d94, DRY, 9);
  g.cyl(0.045, 0.06, 0.07, 0.55, H + 1.25, W + 0.05, F.creme, DRY, 9);
  g.cyl(0.045, 0.035, 0.07, 0.75, H + 1.01, W + 0.05, F.creme, DRY, 8);
  // Lampe unter dem First
  g.beam([0, OBEN + 0.08, W + 0.02], [0, OBEN - 0.2, W + 0.02], 0.012, F.eisen, DRY);
  g.cyl(0.07, 0.085, 0.03, 0, OBEN - 0.44, W + 0.02, F.eisen, DRY, 8);
  g.cyl(0.055, 0.055, 0.16, 0, OBEN - 0.41, W + 0.02, F.warm, { snow: 0, glow: -2.6 }, 8);
  g.cone(0.1, 0.1, 0, OBEN - 0.25, W + 0.02, F.eisen, {}, 8);
  // Eiszapfen an der Traufe
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.cone(0.022, 0.1 + ((i * 7 + s + 3) % 5) * 0.05, s * 1.12, OBEN + 0.02, -1 + i * 0.25, 0xcfe3ef, { snow: 0, rx: Math.PI, sy: 1 }, 5);
  // Meisennest auf dem Querholz, die Meise ist im Süden
  g.torus(0.13, 0.05, -0.55, OBEN - 0.02, -0.6, F.heu, { rx: Math.PI / 2 });
  ast(g, [[-1, 0, 1.1], [-0.8, 0.12, 1.25], [-0.6, 0.02, 1.3]], 0.03, 0.02, F.rinde);
}, { lamps: [{ x: 0, y: H + 1.5, z: W, r: 5.5, color: F.warm, power: 0.7 }] });

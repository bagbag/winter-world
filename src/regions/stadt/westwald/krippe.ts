import type { Geo } from '../../../view/geo.ts';
import { DRY, F, modell } from './kit.ts';

/** Futterkrippe mit Raufe und Salzstein. Das Heu ist ein eigenes Teil, es wird weniger. */
export const krippe = modell('Futterkrippe', { x0: -1.5, x1: 1.5, z0: -0.9, z1: 0.9, top: 2.7 }, (g) => {
  g.stuff = 'holz';
  for (const s of [-1, 1]) {
    g.cyl(0.075, 0.09, 2.05, s * 1.12, -0.15, 0, F.rinde, {}, 7);
    for (const z of [-1, 1]) {
      g.beam([s * 1.12, 0.45, 0], [s * 1.12, 1.2, z * 0.52], 0.05, F.rindeHell);
      g.beam([s * 1.12, 1.5, 0], [s * 1.12, 1.86, z * 0.6], 0.04, F.rindeHell);
    }
  }
  for (const z of [-1, 1]) g.beam([-1.22, 1.2, z * 0.52], [1.22, 1.2, z * 0.52], 0.045, F.rinde);
  g.beam([-1.2, 0.46, 0], [1.2, 0.46, 0], 0.06, F.rinde);
  g.beam([-1.4, 1.88, 0], [1.4, 1.88, 0], 0.055, F.rinde);
  g.roof(2.9, 0.68, 1.7, 0, 1.8, 0, F.brettDunkel, { stuff: 'bretter' });
  g.stuff = 'lack';
  g.roof(2.78, 0.7, 1.58, 0, 1.92, 0, F.schnee, { stuff: 'schnee' });
}, (g) => {
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.beam([-1.04 + i * 0.189, 0.48, 0], [-1.04 + i * 0.189, 1.2, s * 0.52], 0.018, F.rindeHell, DRY);
  // Salzstein an der Kette, rosa wie alles Salz auf dem Tisch
  g.beam([-1.32, 1.86, 0], [-1.32, 1.28, 0], 0.016, F.eisen, DRY);
  g.box(0.15, 0.22, 0.15, -1.32, 1.08, 0, F.salz, { ...DRY, ry: 0.3 });
  // Laterne
  g.beam([0.6, 1.88, 0.5], [0.6, 1.72, 0.55], 0.012, F.eisen, DRY);
  g.cyl(0.1, 0.12, 0.03, 0.6, 1.44, 0.55, F.eisen, DRY, 8);
  g.cyl(0.085, 0.085, 0.2, 0.6, 1.47, 0.55, F.warm, { snow: 0, glow: -2.6 }, 8);
  g.cone(0.13, 0.1, 0.6, 1.67, 0.55, F.eisen, {}, 8);
  // Verstreutes Heu im Schnee
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, x = Math.cos(a) * (0.35 + i * 0.028), z = Math.sin(a) * (0.3 + i * 0.016);
    g.beam([x, 0.03, z], [x + Math.cos(a * 3) * 0.16, 0.045, z + Math.sin(a * 3) * 0.16], 0.008, i % 2 ? F.heu : F.heuHell, DRY);
  }
}, { lamps: [{ x: 0.6, y: 1.5, z: 0.95, r: 6.5, color: 0xffb765, power: 0.85 }] });

/** Heu, Fuß im Knick der Raufe; der Aufrufer streckt es auf den Vorrat. */
export const heu = (g: Geo): void => {
  for (const [x, r] of [[-0.62, 0.36], [0, 0.4], [0.64, 0.35]] as const) g.ball(r, x, 0.38, 0, F.heu, { ...DRY, sx: 1.25, sy: 0.95, sz: 0.95, stuff: 'stoff' }, 9);
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, x = -0.98 + ((i * 0.618) % 1) * 1.96, z = Math.cos(a) * 0.32, y = 0.45 + ((i * 0.37) % 1) * 0.25;
    g.beam([x, y, z * 0.6], [x + Math.sin(a) * 0.17, y + 0.1 + (i % 3) * 0.05, z * 1.35], 0.01, i % 2 ? F.heuHell : F.heu, DRY);
  }
};

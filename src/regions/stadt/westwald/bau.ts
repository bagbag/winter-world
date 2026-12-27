import type { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { heightAt } from '../../../world/layout.ts';
import { DRY, F, ast, modell } from './kit.ts';
import { BAU } from './lage.ts';

/** Der Hang fällt nach vorn um drei Viertel und nach rechts noch etwas mehr: Alles sitzt auf seiner eigenen Höhe. */
const am = (x: number, z: number, y = 0): V3 => [x, heightAt(BAU.x + x, BAU.z + z) - heightAt(BAU.x, BAU.z) + y, z];
/** Kehle des Eingangs. Der Fuchs kommt bei z = 1,4 heraus (`foxNight` in sim/people.ts). */
export const KEHLE = am(0.02, 1.06, 0.14);

/** Fuchsbau im Hang unter den Wurzeln der großen Tanne. Vor der Tür ein Zaun aus Pommesgabeln, daneben die Schalen, ordentlich gestapelt. */
export const bau = modell('Fuchsbau', { x0: -1.8, x1: 1.5, z0: -0.7, z1: 2.9, top: 1.3 }, (g) => {
  const schnee = { stuff: 'schnee' } as const, holz = { snow: 0.6, stuff: 'holz' } as const;
  g.ball(0.8, ...am(0, 0.42, 0.18), F.schnee, { ...schnee, sy: 0.62, sz: 0.85, rx: 0.4, rz: -0.6 }, 14);
  g.ball(0.48, ...am(-0.78, 0.72), F.schnee, { ...schnee, sy: 0.8 }, 10);
  g.ball(0.48, ...am(0.76, 0.72, 0.06), F.schnee, { ...schnee, sy: 0.8 }, 10);
  g.ball(0.46, ...am(0, 0.86, 0.22), F.dunkel, { snow: 0, sz: 0.72 }, 14);
  // Zwei Wurzeln rahmen den Eingang, die dritte ist die Schwelle über dem Kopf.
  ast(g, [am(-0.36, -0.2, 0.3), am(-0.42, 0.55, 0.62), am(-0.5, 0.98, 0.62), am(-0.54, 1.2, 0.3), am(-0.7, 1.42, -0.1)], 0.12, 0.055, F.rinde, holz);
  ast(g, [am(-0.3, -0.2, 0.3), am(0.2, 0.5, 0.86), am(0.47, 0.98, 0.9), am(0.53, 1.22, 0.42), am(0.72, 1.4, -0.1)], 0.11, 0.05, F.rindeHell, holz);
  ast(g, [am(-0.46, 0.92, 0.66), am(0, 1.1, 0.88), am(0.46, 0.98, 0.88)], 0.07, 0.055, F.rinde, holz);
}, (g) => {
  for (const [x, l] of [[-0.24, 0.12], [-0.08, 0.2], [0.17, 0.14]] as const) ast(g, [am(x, 1.05, 0.8), am(x + 0.03, 1.13, 0.84 - l), am(x - 0.02, 1.14, 0.8 - l * 1.6)], 0.016, 0.008, F.rindeHell, DRY);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.at(...am(s * 0.6 + i * 0.03, 1.66 + i * 0.27, -0.05), s * 0.1 + i * 0.07, () => {
    g.box(0.05, 0.22, 0.016, 0, 0, 0, F.schnitt, { snow: 0.2 });
    g.box(0.085, 0.06, 0.016, 0, 0.21, 0, F.schnitt, { snow: 0.2 });
    for (const x of [-0.032, 0.032]) g.box(0.021, 0.12, 0.016, x, 0.26, 0, F.schnitt, { snow: 0.2 });
  });
  // Ein festgetretener Absatz für den Abwasch
  g.ball(0.5, ...am(1.12, 1.5, 0.02), F.schnee, { stuff: 'schnee', sy: 0.45 }, 12);
  g.at(...am(1.06, 1.54, 0.23), -0.2, () => {
    for (let i = 0; i < 6; i++) {
      g.box(0.36, 0.03, 0.22, (i % 3) * 0.012, i * 0.045, 0, i % 2 ? F.creme : F.rot, { snow: i === 5 ? 0.5 : 0, ry: (i % 3) * 0.05 });
      for (const s of [-1, 1]) g.box(0.36, 0.06, 0.02, 0, i * 0.045, s * 0.115, i % 2 ? F.creme : F.rot, { ...DRY, rx: s * 0.35 });
    }
    // Der Senf ist leer und trotzdem zugeschraubt.
    g.cyl(0.065, 0.065, 0.16, 0.29, -0.03, 0.02, F.senf, DRY, 10);
    g.cone(0.04, 0.11, 0.29, 0.13, 0.02, F.rot, {}, 8);
  });
});

/** Schwanzspitze des Schläfers, Wurzel im Bau, Spitze nach +z */
export const rute = (g: Geo): void => {
  for (const [x, y, z, r, c] of [[0, 0, 0, 0.05, F.fuchs], [0.015, 0.01, 0.08, 0.075, F.fuchs], [0.04, 0.005, 0.17, 0.09, F.fuchs], [0.08, 0, 0.26, 0.088, F.fuchs], [0.135, -0.01, 0.33, 0.07, F.creme], [0.185, -0.015, 0.375, 0.045, F.creme]] as const) g.ball(r, x, y, z, c, { ...DRY, sz: 1.25, stuff: 'stoff' }, 9);
};

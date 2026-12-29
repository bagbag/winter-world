import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, slab, type P2 } from '../kit.ts';
import { SPITZER } from '../land/lage.ts';

const SPAN = 0xe8c588, H = 1.24, MASS = SPITZER.hoch / H;
/** Hobellocke mit rußigem Rand, liegt um x, y, z */
const locke = (g: Geo, x: number, y: number, z: number, i: number): void => {
  const r = 0.1 + (i % 3) * 0.035;
  g.cyl(r, r, 0.12, x, y, z, i % 4 ? SPAN : C.span, { ry: i * 2.1, rx: 1.2 + (i % 4) * 0.35, snow: 0 }, 7);
  g.cyl(r * 0.55, r * 0.55, 0.132, x, y, z, C.brettDunkel, { ry: i * 2.1, rx: 1.2 + (i % 4) * 0.35, snow: 0 }, 6);
};
/** Ein Bleistiftspitzer aus der großen Welt, Loch nach oben. Fuß in der Mitte, die Klinge zeigt nach +z, die Späne fallen nach +x. */
export function spitzer(g: Geo): void {
  g.at(0, 0, 0, 0, () => block(g), MASS);
  for (let i = 0; i < 9; i++) locke(g, SPITZER.berg + Math.cos(i * 2.4) * (0.35 + (i % 4) * 0.2), 0.02, Math.sin(i * 2.4) * (0.3 + (i % 3) * 0.25), i);
}
function block(g: Geo): void {
  const umriss: P2[] = [[-0.86, 0], [0.86, 0], [0.7, H], [-0.7, H]];
  g.add(slab(umriss, 1.2), 0, 0, -0.6, 1, 1, 1, C.stahl, { snow: 0.15 });
  // Griffrillen an der Seite, wie an jedem Spitzer
  for (let i = 0; i < 6; i++) for (const z of [-0.61, 0.61]) g.box(0.05, H * 0.8, 0.03, -0.62 + i * 0.09, 0.1, z, 0x7d8890, DRY);
  g.cyl(0.6, 0.6, 0.07, 0, H, 0, WARE.holz, DRY, 18);
  g.cyl(0.5, 0.5, 0.08, 0, H, 0, C.dunkel, DRY, 18);
  // Klinge mit Schraube
  g.box(0.62, 1.02, 0.05, 0.3, 0.12, 0.62, 0xe4eaee, { rz: 0.16, snow: 0 });
  g.cyl(0.13, 0.13, 0.06, 0.3, 0.6, 0.66, C.messing, { rx: Math.PI / 2, snow: 0 }, 10);
  g.box(0.2, 0.035, 0.02, 0.3, 0.61, 0.7, C.dunkel, { rz: 0.6, snow: 0 });
  // Auswurf
  g.box(0.03, 0.5, 0.7, 0.83, 0.12, 0, C.dunkel, { rz: 0.12, snow: 0 });
}
/** Der Berg am Auswurf in voller Größe; wie hoch er gerade ist, regelt build.ts über die Größe. */
export function berg(g: Geo): void {
  g.cone(0.95, 0.85, 0, -0.03, 0, SPAN, DRY, 11);
  for (let i = 0; i < 16; i++) { const h = ((i * 5) % 16) / 16; locke(g, Math.cos((i / 16) * TAU * 3) * 0.9 * (1 - h), h * 0.8, Math.sin((i / 16) * TAU * 3) * 0.9 * (1 - h), i); }
}

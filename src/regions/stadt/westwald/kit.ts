import * as THREE from 'three';
import { Path, spline, type XZ } from '../../../core/path.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Lage } from './lage.ts';

export const F = {
  rinde: 0x5b4030, rindeHell: 0x7a5a42, brett: 0x9a7048, brettDunkel: 0x6b4a30, schnitt: 0xdcb47c, ring: 0xb98650, schnee: 0xe4ebf5, eisen: 0x3a4046,
  rot: 0xb8322a, creme: 0xf2e6cc, heu: 0xb89c5c, heuHell: 0xd3bd80, dunkel: 0x140d0a, warm: 0xffc070, fuchs: 0xc8622a, senf: 0xe0a92e, salz: 0xef9fb0,
} as const;
export const DRY: Opt = { snow: 0 };

/** Fuß eines Bauwerks auf dem Gelände */
export const fuss = (l: Lage): V3 => [l.x, heightAt(l.x, l.z), l.z];
/** Ein Bauwerk ohne alles, was es nicht hat */
export const modell = (name: string, area: Model['area'], base: Model['base'], detail: Model['detail'], rest: Partial<Pick<Model, 'lamps' | 'signs'>> = {}): Model =>
  ({ name, area, base, detail, parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [], ...rest });
export const weich = (p: readonly XZ[]): Path => new Path(spline(p));

const SCHEIBE = new THREE.CircleGeometry(1, 12).toNonIndexed(), SECHSECK = new THREE.CircleGeometry(1, 6).toNonIndexed();
/** Flache Scheibe mit Blick nach +z */
export const scheibe = (g: Geo, r: number, x: number, y: number, z: number, farbe: number, o: Opt = {}, eckig = false): void => void g.add(eckig ? SECHSECK : SCHEIBE, x, y, z, r, r, 1, farbe, { ...DRY, ...o });
/** Umriss in der xy-Ebene, `tief` dick, Mitte bei z = 0 */
export function platte(g: Geo, umriss: readonly XZ[], tief: number, farbe: number, x: number, y: number, z: number, o?: Opt, fase = 0): void {
  const e = new THREE.ExtrudeGeometry(new THREE.Shape(umriss.map(([a, b]) => new THREE.Vector2(a, b))), { depth: tief - fase * 2, bevelEnabled: fase > 0, bevelSize: fase, bevelThickness: fase, bevelOffset: -fase, bevelSegments: 2 });
  e.translate(0, 0, fase - tief / 2);
  g.add(e.index ? e.toNonIndexed() : e, x, y, z, 1, 1, 1, farbe, o);
}
/** Ast oder Wurzel durch mehrere Punkte, wird dünner */
export function ast(g: Geo, p: readonly V3[], r0: number, r1: number, farbe: number, o?: Opt): void {
  for (let i = 1; i < p.length; i++) {
    const r = r0 + ((r1 - r0) * i) / (p.length - 1);
    g.beam(p[i - 1]!, p[i]!, r, farbe, o);
    if (i < p.length - 1) g.ball(r * 1.02, ...p[i]!, farbe, o, 6);
  }
}

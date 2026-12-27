import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import { DRY } from '../bergdorf/kit.ts';

/** Farben der Bahn. Alles Gemeinsame mit dem Dorf (Holz, Stein, Schnee) steht in bergdorf/kit.ts. */
export const B = { rot: 0xb5342f, creme: 0xf1e6cd, gruen: 0x2f5a46, eisen: 0x3a4a4c, stahl: 0x7d898c, seil: 0x2b3035, messing: 0xe2b64c, bohle: 0x8a6240, bohleDunkel: 0x6a4830, gummi: 0x25272b, licht: 0xffc97a } as const;

export type Ring = readonly [y: number, halfX: number, halfZ: number];
/** Haut über Ringen mit runden Ecken, von unten nach oben von außen gesehen. Fallen die Ringe wieder, wird es die Innenseite. */
export function loft(g: Geo, rings: readonly Ring[], color: number, o: Opt & { n?: number; round?: number } = {}): void {
  const n = o.n ?? 20, q = o.round ?? 0.5, p: number[] = [];
  const at = ([y, w, l]: Ring, i: number) => {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** q * w, y, Math.sign(s) * Math.abs(s) ** q * l];
  };
  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < n; i++) {
      const a = at(rings[k - 1]!, i), b = at(rings[k - 1]!, i + 1), c = at(rings[k]!, i + 1), d = at(rings[k]!, i);
      p.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  b.computeVertexNormals();
  g.add(b, 0, 0, 0, 1, 1, 1, color, o);
  b.dispose();
}

/** Liegende Seilscheibe, Rille bei y = 0 und Halbmesser r */
export function seilscheibe(g: Geo, r: number, color: number): void {
  for (const s of [-1, 1]) g.torus(r + 0.02, 0.03, 0, s * 0.045, 0, color, { rx: Math.PI / 2, snow: 0.2 });
  g.torus(r - 0.03, 0.045, 0, 0, 0, B.gummi, { rx: Math.PI / 2, snow: 0 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.beam([c * 0.15, 0, s * 0.15], [c * (r - 0.06), 0, s * (r - 0.06)], 0.05, i ? color : B.creme, { snow: 0.25 });
  }
  g.cyl(0.2, 0.22, 0.24, 0, -0.12, 0, color, { snow: 0.3 }, 10).cyl(0.09, 0.09, 0.1, 0, 0.12, 0, B.messing, DRY, 8);
}
/** Zahnrad, Schauseite +z, Mitte im Ursprung */
export function zahnrad(g: Geo, r: number, teeth: number, d: number, color: number): void {
  g.torus(r - 0.05, 0.05, 0, 0, 0, color, DRY);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    g.box(0.085, 0.09, d, Math.sin(a) * r, Math.cos(a) * r - 0.045, 0, color, { rz: -a, snow: 0 });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.beam([0, 0, 0], [Math.sin(a) * (r - 0.05), Math.cos(a) * (r - 0.05), 0], 0.035, color, DRY);
  }
  g.cyl(0.1, 0.1, d * 1.5, 0, -d * 0.75, 0, B.messing, { rx: Math.PI / 2, snow: 0 }, 8);
}
/** Laufrolle quer zur Fahrt, Achse x */
export const rolle = (g: Geo, r: number, x: number, y: number, z: number): void => void g.cyl(r, r, 0.08, x, y - 0.04, z, B.gummi, { rz: Math.PI / 2, snow: 0 }, 10).cyl(r * 0.55, r * 0.55, 0.1, x, y - 0.05, z, B.rot, { rz: Math.PI / 2, snow: 0 }, 8);

/** Balkongeländer von a nach b mit ausgesägten Brettern; y ist die Oberkante des Bodens. */
export function gelaender(g: Geo, ax: number, az: number, bx: number, bz: number, y: number, h = 0.62, near = false): void {
  const l = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
  g.at((ax + bx) / 2, y, (az + bz) / 2, ry, () => {
    if (near) {
      const n = Math.round(l / 0.17);
      for (let i = 0; i < n; i++) g.box(0.12, h - 0.16, 0.03, ((i + 0.5) / n - 0.5) * l, 0.08, 0, i % 2 ? B.bohle : B.rot, { snow: 0.1 });
      return;
    }
    g.box(l + 0.06, 0.07, 0.11, 0, h - 0.06, 0, B.bohleDunkel).box(l, 0.05, 0.06, 0, 0.05, 0, B.bohleDunkel);
    const n = Math.max(1, Math.round(l / 1.1));
    for (let i = 0; i <= n; i++) g.box(0.08, h, 0.08, (i / n - 0.5) * l, 0, 0, B.bohleDunkel);
  });
}
/** Lichterkette mit Durchhang */
export function lichter(g: Geo, a: readonly number[], b: readonly number[], n: number, sag = 0.2): void {
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, p = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t - (k === 1 ? Math.sin(t * Math.PI) * sag : 0));
    g.beam(prev, p, 0.008, B.gummi, DRY);
    if (i < n) g.ball(0.045, p[0]!, p[1]! - 0.04, p[2]!, 0xffcf87, { glow: 3.4, snow: 0 }, 5);
    prev = p;
  }
}
/** Paar Ski, aufrecht angelehnt */
export function skier(g: Geo, x: number, y: number, z: number, color: number, o: Opt = {}): void {
  for (const s of [-1, 1]) g.box(0.06, 1.15, 0.025, x + s * 0.04, y, z, color, { snow: 0, ...o });
}

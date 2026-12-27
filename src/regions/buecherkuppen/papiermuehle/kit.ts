import * as THREE from 'three';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { WindowSpot } from '../../model.ts';
import { einmal } from '../buecher.ts';

/** Maße, die Fall und Mühle teilen: Das Band muss das Rad treffen. Alle Werte im System der Mühle. */
export const RAD = { x: -9.2, y: 3.3, z: 0.6, r: 3 } as const;
/** Tempo des Bands; das Rad läuft genauso schnell mit */
export const BAND_V = 1.6;
/** Fuß des Falls, gesehen von der Mühle */
export const FALL_AT = [RAD.x - 3.4, 0, RAD.z - 9.5] as const;

export const C = {
  balken: 0x5a3b28, brett: 0x9c6b41, brettDunkel: 0x73492c, hell: 0xe9d9b6, kalk: 0xf0e4ca, filz: 0xe6dcc6, brei: 0xdfe8ee, nass: 0x7fa9d2, messing: 0xd9a441, stahl: 0xaeb7bd, eisen: 0x3a4046, dunkel: 0x201815,
  papier: 0xf5ecd8, warm: 0xffbf73, rot: 0xa6342c, stift: 0x3a6b50,
} as const;
export const DRY: Opt = { snow: 0 };
export const fensterAt = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/** Handgeschöpfter Bogen: hängt an der Oberkante (y = 0) nach unten, leicht gewellt, mit unruhigem Büttenrand. */
const bogenForm = (art: number): THREE.BufferGeometry => einmal(`bogen${art}`, () => {
  const pos: number[] = [], col: number[] = [], NX = 3, NY = 3;
  const v = (i: number, j: number) => {
    const u = i / NX - 0.5, w = j / NY, rand = i === 0 || i === NX || j === NY, zack = rand ? 0.025 * Math.sin(i * 5.1 + j * 7.3 + art * 2.1) : 0;
    pos.push(u + (i === 0 || i === NX ? zack : 0), -w + (j === NY ? zack : 0), 0.07 * w * Math.sin(w * 3 + art) + 0.05 * Math.cos(u * 5 + art * 1.3) * w);
    const c = rand ? 1.18 : 1;
    col.push(c, c, c);
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] as const) v(i + a, j + b);
  const n = pos.length;
  for (let k = 0; k < n; k += 9) for (const m of [0, 6, 3]) for (let e = 0; e < 3; e++) { pos.push(pos[k + m + e]!); col.push(col[k + m + e]!); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
});
export function bogen(g: Geo, w: number, h: number, x: number, y: number, z: number, color: number, art: number, o?: Opt): void {
  g.add(bogenForm(art % 5), x, y, z, w, h, 1, color, { snow: 0, ...o });
}
/** Gebundenes Ries: der blaue Packen, der auf dem ganzen Tisch „Papier“ bedeutet */
export function ries(g: Geo, x: number, y: number, z: number, ry: number, blau: number, w = 1.05, h = 0.42, d = 0.8): void {
  g.box(w, h, d, x, y, z, blau, { ry, snow: 0.3 });
  g.box(0.26, h + 0.02, d + 0.02, x, y - 0.005, z, C.papier, { ry, snow: 0.3 });
}
/** Ring mit rechteckigem Querschnitt in der xy-Ebene */
export const kranz = (innen: number, dick: number, seg: number): THREE.BufferGeometry => einmal(`kranz${innen}/${dick}/${seg}`, () => {
  const b = new THREE.LatheGeometry([[innen, 0], [1, 0], [1, dick], [innen, dick], [innen, 0]].map(([r, y]) => new THREE.Vector2(r, y)), seg).toNonIndexed();
  b.computeVertexNormals();
  return b.rotateX(Math.PI / 2);
});
/** Platte mit Löchern in der xy-Ebene, Dicke nach +z */
export function platte(umriss: readonly (readonly [number, number])[], dick: number, loecher: readonly (readonly (readonly [number, number])[])[] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(umriss.map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(...loecher.map((l) => new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x, y)))));
  return new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false });
}
export const TAU = Math.PI * 2;
export const bruch = (v: number): number => v - Math.floor(v);

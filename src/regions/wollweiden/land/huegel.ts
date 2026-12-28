import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Step } from '../../contract.ts';
import { WARE } from '../../model.ts';
import { knit, pompom, rnd, strand, type V3 } from '../spinnerei/kit.ts';
import { surface } from '../schafweide/kit.ts';
import { HÜGEL } from './lage.ts';

/*
 * Das fünfzehnte Schaf. Zwirn hält es für einen Hügel, und wer schläft, widerspricht nicht.
 * Alles liegt um den Fuß unter der Körpermitte, +z zeigt zum Kopf.
 */
const T = { wolle: 0xf1e6cf, tief: 0xd9c7a8, gesicht: 0x54433f, schnauze: 0x67534d, huf: 0x2e2422, ohr: 0xd99a92, lid: 0xf1e6cf, petrol: 0x2c5a63, senf: 0xdda236 } as const;
const TAU = Math.PI * 2;
/** Die Wolle glimmt nachts ein wenig, sonst wäre das Schaf von Weitem ein dunkler Stein. */
const SCHIMMER = 0.14;

/** Locken: gleichmäßig verteilte Buckel auf der Kugel */
const LOCKEN = Array.from({ length: 110 }, (_, i): V3 => { const y = 1 - (2 * (i + 0.5)) / 110, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.sin(i * 5.3) * 0.16; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const WEIT = 0.3;
const buckel = (x: number, y: number, z: number): number => {
  let d = 9;
  for (const [a, b, c] of LOCKEN) d = Math.min(d, (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2);
  return Math.sqrt(Math.max(0, 1 - d / (WEIT * WEIT)));
};
const { rx, ry_: hoch, rz, mitte } = HÜGEL;
/** So weit reicht die Wolle vom Scheitel nach unten, im Bogenmaß: am Hang bis in den Boden. */
const TIEF = 2.75;
const haut = (u: number, v: number): V3 => {
  const a = u * TAU, t = 0.001 + v * TIEF, s = Math.sin(t), x = Math.sin(a) * s, y = Math.cos(t), z = Math.cos(a) * s, k = 0.86 + 0.16 * buckel(x, y, z);
  // Hinten breiter als vorn, wie es sich für Sitzfleisch gehört
  return [x * rx * k * (1 - z * 0.12), mitte + y * hoch * k * (1 - z * 0.07), z * rz * k];
};
const dunkel = new THREE.Color(T.tief), hell = new THREE.Color(T.wolle), ton = new THREE.Color();
const körper = (nu: number, nv: number) => (g: Geo): void => {
  surface(g, nu, nv, haut, T.wolle, { flip: true, snow: 0.3, glow: SCHIMMER, tint: (i, j) => {
    const a = ((i + 0.5) / nu) * TAU, t = ((j + 0.5) / nv) * TIEF, s = Math.sin(t);
    return ton.copy(dunkel).lerp(hell, Math.min(1, buckel(Math.sin(a) * s, Math.cos(t), Math.cos(a) * s) * 1.25)).getHex();
  } });
  // Stummelschwanz
  g.ball(1.5, 0, mitte + 0.6, -rz * 1.02, T.wolle, { snow: 0.3, sy: 0.85 }, 10);
};
/** Wollfäden wie bei der Herde, damit man ihm die Verwandtschaft ansieht */
const flocken = (g: Geo, zahl: number, dick: number): void => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < zahl; i++) {
    const y = 1 - (1.62 * (i + 0.5)) / zahl, a = i * 2.39996 + rnd(i) * 0.4, u = (((a / TAU) % 1) + 1) % 1, v = Math.acos(y) / TIEF;
    p.set(...haut(u, v)); q.set(...haut(u + 0.004, v)).sub(p); n.set(...haut(u, v + 0.004)).sub(p).cross(q).normalize();
    if (n.dot(t.set(p.x, p.y - mitte, p.z)) < 0) n.negate();
    s.set(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).cross(n).normalize(); t.crossVectors(n, s);
    ton.set(i % 3 ? T.wolle : 0xfff8e8);
    for (let k = 0; k < 3; k++) for (const [w, hoch] of [[k, 0], [k + 1, 0], [0, 1]] as const) {
      const b = (w / 3) * TAU, r = hoch ? 0 : dick, e = hoch ? dick + rnd(i, 4) * 0.14 : -0.12, d = hoch ? 1.03 : 0.84;
      pos.push(p.x + (s.x * Math.cos(b) + t.x * Math.sin(b)) * r + n.x * e + (hoch ? s.x * 0.2 : 0), p.y + (s.y * Math.cos(b) + t.y * Math.sin(b)) * r + n.y * e + (hoch ? s.y * 0.2 : 0), p.z + (s.z * Math.cos(b) + t.z * Math.sin(b)) * r + n.z * e + (hoch ? s.z * 0.2 : 0));
      nor.push(n.x, n.y, n.z); col.push(ton.r * d, ton.g * d, ton.b * d);
    }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, 0xffffff, { snow: 0.15, glow: SCHIMMER });
};

/** Schlafmütze, unten weit, nach rechts gekippt */
const mütze = (u: number, v: number): V3 => {
  const a = -u * TAU, r = 1.95 * (1 - v) ** 0.8 + 0.1, kipp = Math.max(0, v - 0.25);
  return [Math.cos(a) * r + kipp ** 1.5 * 5, 1 + v * 3.6 - kipp ** 2 * 5.6, 1.1 + Math.sin(a) * r * 1.02 - v * 0.9];
};
const ringel = (_: number, r: number): number => (r < 2 ? T.lid : Math.floor((r - 2) / 2) % 2 ? T.senf : T.petrol);
const AUGE = 0.75, BOMMEL = mütze(0.5, 1);
/** Unterkante der Hufe unter dem Hals, etwas eingedrückt */
export const HUFE = -2.77;
const kopf = (fein: boolean) => (g: Geo): void => {
  const n = fein ? 18 : 10, matt = { snow: 0 };
  // Ursprung am Hals auf Höhe der Vorderbeine; der Kopf ruht darauf.
  g.ball(2.1, 0, 0, 1.5, T.gesicht, { ...matt, sx: 0.95, sy: 0.98, sz: 1.2, rx: 0.12 }, n);
  g.ball(1.5, 0, -0.65, 3.55, T.schnauze, { ...matt, sx: 1.02, sy: 0.8, sz: 0.9 }, n);
  for (const m of [-1, 1]) {
    g.ball(1.35, m * 2.75, 0.05, 1.05, T.gesicht, { ...matt, sx: 1.1, sy: 0.3, sz: 0.58, rz: m * -0.62, ry: m * 0.2 }, fein ? 12 : 7);
    g.ball(1.05, m * 2.8, 0.13, 1.22, T.ohr, { ...matt, sx: 1.05, sy: 0.24, sz: 0.5, rz: m * -0.62, ry: m * 0.2 }, fein ? 10 : 6);
    // Geschlossene Augen: ein Bogen mit Wimpern
    const auge = (q: number): V3 => [m * (0.95 + q * 0.52), AUGE - (1 - q * q) * 0.24, 1.55 + 2.52 * Math.sqrt(1 - ((0.95 + q * 0.52) / 2) ** 2 - (AUGE / 2.1) ** 2)];
    strand(g, [-1, -0.5, 0, 0.5, 1].map((q) => auge(q)), 0.085, T.lid, { ...matt, n: 8, seg: 4 });
    if (fein) for (const q of [-0.7, 0, 0.7]) { const [x, y, z] = auge(q); g.beam([x, y, z], [x + m * q * 0.12, y - 0.26, z + 0.1], 0.035, T.lid, matt); }
    // Vorderbeine unter dem Kinn, Hufe nach vorn
    g.beam([m * 1.5, -1.95, -2], [m * 1.05, -2.15, 4.1], 0.68, T.gesicht, matt);
    g.ball(0.74, m * 1.03, -2.13, 4.5, T.huf, { ...matt, sz: 1.25 }, fein ? 12 : 7);
    g.ball(0.13, m * 0.42, -0.3, 4.84, T.huf, matt, 6);
  }
  strand(g, [[-0.62, -0.72, 4.66], [-0.36, -0.93, 4.76], [0, -1.02, 4.8], [0.36, -0.93, 4.76], [0.62, -0.72, 4.66]], 0.05, T.huf, { ...matt, n: 8, seg: 4 });
  knit(g, fein ? 26 : 14, 16, mütze, ringel, 'grund', { snow: 0.25 });
  if (fein) knit(g, 26, 16, mütze, ringel, 'maschen', { snow: 0.25 });
  pompom(g, 0.95, BOMMEL[0] + 0.3, BOMMEL[1] - 0.7, BOMMEL[2], WARE.band, 'grund');
  if (fein) pompom(g, 0.95, BOMMEL[0] + 0.3, BOMMEL[1] - 0.7, BOMMEL[2], WARE.band, 'maschen');
};
export const KÖRPER: readonly Step[] = [{ draw: (g) => { körper(68, 38)(g); flocken(g, 1300, 0.34); }, until: 95 }, { draw: (g) => { körper(36, 18)(g); flocken(g, 300, 0.55); }, until: Infinity }];
export const SCHÄDEL: readonly Step[] = [{ draw: kopf(true), until: 95 }, { draw: kopf(false), until: Infinity }];
/** Atem: langsam ein, länger aus. −1 … 1 */
export const atem = (t: number): number => { const p = (t / 7.5) % 1; return p < 0.42 ? -Math.cos((p / 0.42) * Math.PI) : Math.cos(((p - 0.42) / 0.58) * Math.PI); };

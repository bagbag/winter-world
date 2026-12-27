import * as THREE from 'three';
import { TAU, clamp, noise2, smooth } from '../../../core/math.ts';
import { capsule, ellipsoid, smin, surface, type Field } from '../../../view/isosurface.ts';
import type { V3 } from '../../model.ts';

/**
 * Körperteile der Katze, jedes im eigenen Raum gebaut und an Knochen gehängt. Wo Teile ineinanderstecken, verdeckt das Fell die Naht.
 * `aFell` = (Strichrichtung, Haarlänge). Länge 0 ist nackte Haut.
 */
export const KNOCHEN = [
  'leib0', 'leib1', 'leib2', 'leib3', 'leib4', 'leib5',
  'kopf', 'kiefer', 'zunge', 'ohrL', 'ohrR', 'obenL', 'obenR', 'untenL', 'untenR',
  'armL', 'unterarmL', 'pfoteL', 'armR', 'unterarmR', 'pfoteR',
  'schenkelL', 'wadeL', 'fußL', 'schenkelR', 'wadeR', 'fußR',
  'schwanz0', 'schwanz1', 'schwanz2', 'schwanz3', 'schwanz4', 'schwanz5', 'schwanz6', 'schwanz7', 'schwanz8',
] as const;
export type Knochen = (typeof KNOCHEN)[number];
export const nummer = (k: Knochen): number => KNOCHEN.indexOf(k);

/** Maße, die Körper und Haltung gemeinsam brauchen */
export const LEIB = { schritt: 5, teile: 6 } as const;
export const ARM = { oben: 9, unten: 8.5, sohle: 2.6, vor: 1.9 } as const;
export const BEIN = { oben: 9, unten: 8, sohle: 2.5, vor: 2.4 } as const;
export const SCHWANZ = { schritt: 3.5, teile: 9 } as const;
export const AUGE = { x: 2.62, y: 0.35, z: 3.92, r: 1.55 } as const;
export const OHR = { x: 3.75, y: 3.7, z: -0.5 } as const;
export const GELENK: V3 = [0, -2.5, -0.4];
/** Das Maul ist offen gebaut und wird im Ruhestand zugeklappt. */
export const OFFEN = 0.62;

const FELL = new THREE.Color(0xcf8a4e), STREIF = new THREE.Color(0x96552a), CREME = new THREE.Color(0xf8ead4), ROSA = new THREE.Color(0xe09a8e), SCHLUND = new THREE.Color(0x9a4a4a), LIDRAND = new THREE.Color(0x4a2415);
const c = new THREE.Color();
const tiger = (stärke: number): THREE.Color => c.copy(FELL).lerp(STREIF, clamp(stärke));

type Gewicht = readonly (readonly [Knochen, number])[];
type Teil = {
  readonly feld: Field; readonly von: V3; readonly bis: V3; readonly raster: number;
  readonly farbe: (x: number, y: number, z: number, n: THREE.Vector3) => THREE.Color;
  readonly strich: (x: number, y: number, z: number) => V3;
  readonly länge: (x: number, y: number, z: number, n: THREE.Vector3) => number;
  readonly hält: (x: number, y: number, z: number) => Gewicht;
};

/** Übergibt weich von einem Knochen an den nächsten; `s` in Knochenabständen. */
const kette = (namen: readonly Knochen[], s: number): Gewicht => {
  const i = clamp(Math.floor(s), 0, namen.length - 2), t = smooth(0.12, 0.88, s - i);
  return [[namen[i]!, 1 - t], [namen[i + 1]!, t]];
};

/* ---------------------------------------------------------------- Rumpf */
const rumpf: Teil = {
  feld: (x, y, z) => {
    const ax = Math.abs(x);
    let d = ellipsoid(x, y + 0.3, z - 3.4, 7, 6.9, 6.6);
    d = smin(d, ellipsoid(x, y + 0.9, z - 11, 7, 7, 8.5), 4);
    d = smin(d, ellipsoid(x, y + 0.5, z - 19, 6.2, 6.7, 6.4), 4);
    d = smin(d, ellipsoid(ax - 3.9, y + 1, z - 20, 2.7, 4.6, 4), 2.5);
    return smin(d, ellipsoid(x, y - 0.2, z - 24, 4.9, 5, 4.6), 4);
  },
  von: [-8.6, -9.2, -4.6], bis: [8.6, 8, 32.8], raster: 1,
  farbe: (x, y, z) => {
    const s = Math.sin(z * 0.98 + Math.abs(x) * 0.42 + noise2(z * 0.3 + 5, y * 0.3 + 9) * 3.2);
    const flanke = smooth(-6, -1, y), aal = smooth(1.5, 0.5, Math.abs(x)) * smooth(3, 5, y);
    return tiger(Math.max(smooth(0.1, 0.75, s) * flanke, aal) * 0.85).lerp(CREME, smooth(-1.6, -4.4, y + Math.abs(x) * 0.12) * smooth(3, 11, z));
  },
  strich: () => [0, -0.35, -1],
  länge: (_x, y, z) => 1.05 + smooth(0, -5, y) * smooth(12, 20, z) * 0.95,
  hält: (_x, _y, z) => kette(['leib0', 'leib1', 'leib2', 'leib3', 'leib4', 'leib5'], z / LEIB.schritt),
};

/* ----------------------------------------------------------------- Kopf */
const oben: Field = (x, y, z) => {
  const ax = Math.abs(x);
  let d = ellipsoid(x, y - 0.5, z + 0.5, 6.3, 5.3, 5.6);
  d = smin(d, ellipsoid(ax - 3.5, y + 1.9, z - 1.3, 3.1, 2.5, 3.2), 2.2);
  d = smin(d, ellipsoid(x, y - 0.3, z - 4.3, 1.25, 2.1, 1.75), 1.8);
  d = smin(d, ellipsoid(ax - 2.4, y - 2.55, z - 3.2, 1.7, 0.75, 1.3), 1);
  // Augenhöhlen
  d = Math.max(d, -(Math.hypot(ax - AUGE.x, y - AUGE.y, z - AUGE.z - 0.35) - AUGE.r - 0.05));
  d = smin(d, ellipsoid(ax - 1.12, y + 1.85, z - 5.15, 1.62, 1.18, 1.45), 0.7);
  // Gaumen
  return Math.max(d, -ellipsoid(x, y + 3.5, z - 3, 2, 1.25, 3.5));
};
const cosO = Math.cos(OFFEN), sinO = Math.sin(OFFEN);
const unten: Field = (x, y, z) => {
  // in den geschlossenen Zustand zurückdrehen
  const dy = y - GELENK[1], dz = z - GELENK[2], ry = GELENK[1] + dy * cosO + dz * sinO, rz = GELENK[2] - dy * sinO + dz * cosO;
  const ax = Math.abs(x);
  let d = ellipsoid(x, ry + 3.75, rz - 3.9, 1.75, 0.95, 1.75);
  d = smin(d, capsule(ax, ry, rz, [2.3, -3.7, 0.2], [1, -3.75, 4], 1.25, 0.8), 0.9);
  d = smin(d, ellipsoid(x, ry + 4.1, rz - 1.6, 2.3, 0.7, 2.6), 0.8);
  return Math.max(d, -ellipsoid(x, ry + 2.75, rz - 2.9, 1.5, 0.75, 2.5));
};
/** 1 im Inneren des Mauls */
const maul = (x: number, y: number, z: number, n: THREE.Vector3): number => {
  if (Math.abs(x) > 2.2 || z < -0.4) return 0;
  const o = oben(x, y, z), u = unten(x, y, z);
  if (o < u) return y < -1.9 && y > -4.6 && z < 6.3 && ellipsoid(x, y + 3.5, z - 3, 2.05, 1.3, 3.6) < 0.12 ? 1 : 0;
  const dy = y - GELENK[1], dz = z - GELENK[2], ry = GELENK[1] + dy * cosO + dz * sinO, rz = GELENK[2] - dy * sinO + dz * cosO;
  return ellipsoid(x, ry + 2.75, rz - 2.9, 1.5, 0.75, 2.5) < 0.08 ? 1 : 0;
};
const kopf: Teil = {
  feld: (x, y, z) => smin(oben(x, y, z), unten(x, y, z), 0.55),
  von: [-8.2, -8.2, -7.4], bis: [8.2, 7, 7.8], raster: 0.4,
  farbe: (x, y, z, n) => {
    const m = maul(x, y, z, n);
    if (m) return c.copy(SCHLUND).lerp(ROSA, smooth(0, 4, z) * 0.7);
    const ax = Math.abs(x), schnauze = smooth(3.3, 2, Math.hypot(ax * 0.8, (y + 2.4) * 0.85)) * smooth(2.4, 4.2, z);
    const kinn = smooth(-2.9, -4.4, y) * smooth(-3, 0.5, z);
    const blesse = smooth(0.75, 0.35, ax - (y < 1 ? 0.25 : 0)) * smooth(3.4, 1.4, y) * smooth(3, 4.4, z) * 0.9;
    let s = 0;
    // Stirn: drei Zacken und ein Reif. Schnurr hat es zuerst gesehen.
    if (z > -3 && y > 1.6) {
      const zacke = Math.min(Math.abs(ax - 0), Math.abs(ax - 1.75 - (y - 2.6) * 0.18));
      s = smooth(0.62, 0.22, zacke) * smooth(2.5, 3, y) * smooth(6.4, 5, y);
      s = Math.max(s, smooth(0.42, 0.16, Math.abs(y - 2.75 - ax * 0.06)) * smooth(2.6, 2, ax));
    }
    // Wangenstriche, Hinterkopf
    s = Math.max(s, smooth(0.35, 0.8, Math.sin(y * 2.1 - ax * 0.65 + 1.1)) * smooth(3.7, 4.8, ax) * smooth(4.2, 2, z) * smooth(3, 1.6, y) * 0.8);
    s = Math.max(s, smooth(0.3, 0.8, Math.sin(ax * 2.3 + noise2(z * 0.6, 4) * 2)) * smooth(0.5, -1.6, z) * smooth(0, 2, y) * 0.75);
    const auge = Math.hypot(ax - AUGE.x, y - AUGE.y, z - AUGE.z - 0.35) - AUGE.r;
    return tiger(s * 0.9).lerp(CREME, Math.max(schnauze, kinn, blesse)).lerp(LIDRAND, smooth(0.24, 0.08, auge));
  },
  strich: (x, y, z) => [x * 1.1, y + 1, z - 8.6],
  länge: (x, y, z, n) => {
    if (maul(x, y, z, n)) return 0;
    const auge = Math.hypot(Math.abs(x) - AUGE.x, y - AUGE.y, z - AUGE.z - 0.3) - AUGE.r;
    return (0.62 + smooth(3.4, 5.4, Math.abs(x)) * smooth(1, -1.5, y) * 0.75 + smooth(-3, -5, y) * smooth(2.5, 0, z) * 0.6) * (1 - 0.68 * smooth(3.4, 5.2, z)) * smooth(0.02, 0.8, auge);
  },
  hält: (x, y, z) => {
    const t = smooth(-0.7, 0.7, oben(x, y, z) - unten(x, y, z)) * smooth(-1.6, 0.6, z);
    return [['kopf', 1 - t], ['kiefer', t]];
  },
};
const zunge: Teil = {
  feld: (x, y, z) => Math.max(ellipsoid(x, y, z - 1.8, 1.08, 0.34, 2.5), -(ellipsoid(x, y - 0.42, z - 1.8, 0.28, 0.22, 2.6))),
  von: [-1.6, -0.8, -1.2], bis: [1.6, 0.8, 5], raster: 0.22,
  farbe: () => c.copy(ROSA).multiplyScalar(0.95), strich: () => [0, 0, 1], länge: () => 0, hält: () => [['zunge', 1]],
};
/** Rachen: eine Tasche hinter Gaumen und Zunge, von innen zu sehen. Der untere Teil geht mit dem Kiefer. */
const rachen: Teil = {
  feld: (x, y, z) => ellipsoid(x, y + 3.9, z - 0.9, 2.05, 2, 2.6),
  von: [-2.7, -6.6, -2.4], bis: [2.7, -1.2, 4.2], raster: 0.5,
  farbe: (_x, _y, z) => c.copy(SCHLUND).multiplyScalar(0.25 + 0.6 * smooth(-1.5, 2.5, z)), strich: () => [0, 0, 1], länge: () => 0,
  hält: (_x, y) => { const t = smooth(-2.8, -5, y); return [['kopf', 1 - t], ['kiefer', t]]; },
};
const ohr = (s: 1 | -1): Teil => ({
  feld: (x, y, z) => {
    const t = clamp(y / 5.1), r = 2.55 * (1 - t) ** 0.86 + 0.16;
    const kegel = Math.max((Math.hypot(x, z * 1.55) - r) * 0.8, -y - 1, y - 5.2);
    return Math.max(kegel, -Math.max((Math.hypot(x, (z - 0.95) * 1.25) - r * 0.76) * 0.8, y - 4.5));
  },
  von: [-3.3, -1.6, -2.7], bis: [3.3, 5.8, 2.7], raster: 0.36,
  farbe: (x, y, z) => (innen(x, y, z) ? c.copy(ROSA).lerp(CREME, smooth(0.9, 1.9, Math.abs(x)) * 0.8 + smooth(1.4, 0, y) * 0.6) : tiger(smooth(2.6, 4.8, y) * 0.75)),
  strich: (x) => [x * 0.35, 1, 0.25],
  länge: (x, y, z) => (innen(x, y, z) ? 0.12 + smooth(0.8, 1.7, Math.abs(x)) * smooth(4.4, 2, y) * 0.8 + smooth(1.6, 0, y) * 0.7 : 0.34),
  hält: () => [[s > 0 ? 'ohrL' : 'ohrR', 1]],
});
const innen = (x: number, y: number, z: number): boolean => z > -0.35 && Math.hypot(x, (z - 0.95) * 1.25) < 2.55 * (1 - clamp(y / 5.1)) ** 0.86 * 0.76 + 0.24 && y < 4.7;

/* --------------------------------------------------------------- Beine */
const zehen = (x: number, y: number, z: number, d: number, vorn: number, r: number): number => {
  for (const t of [-1.5, -0.52, 0.52, 1.5]) d = smin(d, ellipsoid(x - t, y, z - vorn + Math.abs(t) * 0.42, r, r * 1.15, r * 1.35), 0.3);
  return d;
};
const arm = (s: 1 | -1): Teil => {
  const [a, u, p]: Knochen[] = s > 0 ? ['armL', 'unterarmL', 'pfoteL'] : ['armR', 'unterarmR', 'pfoteR'];
  const E = -ARM.oben, H = E - ARM.unten, sohle = H - ARM.sohle;
  return {
    feld: (x, y, z) => {
      let d = capsule(x, y, z, [0, 0, 0], [0, E, 0], 3.3, 2.3);
      d = smin(d, capsule(x, y, z, [0, E, 0], [0, H + 0.4, 0.1], 2.2, 1.75), 1.2);
      d = smin(d, ellipsoid(x, y - sohle - 1.45, z - ARM.vor + 0.5, 2.15, 1.5, 2.3), 1.1);
      return Math.max(zehen(x, y - sohle - 0.98, z, d, ARM.vor + 1.75, 0.76), sohle - y);
    },
    von: [-4, sohle - 0.9, -4], bis: [4, 4, 5.8], raster: 0.48,
    farbe: (x, y, z) => {
      const ballen = y < sohle + 0.3 && (Math.hypot(x / 1.15, (z - ARM.vor + 0.7) / 0.95) < 1 || [-1.5, -0.52, 0.52, 1.5].some((t) => Math.hypot(x - t, z - ARM.vor - 1.6 + Math.abs(t) * 0.42) < 0.46));
      if (ballen) return c.copy(ROSA);
      const rille = Math.min(Math.abs(x), Math.abs(Math.abs(x) - 1.02));
      if (y < H - 0.6 && z > ARM.vor + 0.9 - Math.abs(x) * 0.42 && rille < 0.24) return c.copy(CREME).lerp(STREIF, 0.42);
      return tiger(smooth(0.25, 0.8, Math.sin(y * 1.75 + noise2(x * 0.6 + 3, y * 0.4) * 2.4)) * smooth(-16.5, -14, y) * 0.8).lerp(CREME, smooth(-14.2, -16, y + Math.sin(x * 1.3 + z) * 0.4));
    },
    strich: (_x, _y, z) => [0, -1, z > 1.6 ? 0.8 : 0],
    länge: (_x, y) => (y < sohle + 0.25 ? 0 : 0.3 + smooth(H, E + 3, y) * 0.55),
    hält: (_x, y) => (y > E - 4 ? [[a, smooth(E - 2, E + 2, y)], [u, 1 - smooth(E - 2, E + 2, y)]] : [[u, smooth(H - 0.5, H + 1.7, y)], [p, 1 - smooth(H - 0.5, H + 1.7, y)]]),
  };
};
const bein = (s: 1 | -1): Teil => {
  const [o, w, f]: Knochen[] = s > 0 ? ['schenkelL', 'wadeL', 'fußL'] : ['schenkelR', 'wadeR', 'fußR'];
  const K = -BEIN.oben, F = K - BEIN.unten, sohle = F - BEIN.sohle;
  return {
    feld: (x, y, z) => {
      let d = ellipsoid(x, y + 3.4, z, 3.3, 6.6, 5.2);
      d = smin(d, capsule(x, y, z, [0, K, 0.3], [0, F, 0], 2.7, 1.6), 2);
      d = smin(d, capsule(x, y, z, [0, F - 0.7, 0], [0, sohle + 1.5, BEIN.vor + 0.8], 1.5, 1.75), 0.9);
      return Math.max(zehen(x, y - sohle - 0.98, z, d, BEIN.vor + 2.5, 0.74), sohle - y);
    },
    von: [-4.2, sohle - 0.9, -6.4], bis: [4.2, 4.4, 7], raster: 0.7,
    farbe: (x, y, z) => tiger(smooth(0.2, 0.8, Math.sin(y * 1.15 + z * 0.5 + noise2(z * 0.4 + 2, y * 0.3) * 2.6)) * 0.8).lerp(CREME, smooth(-15.6, -17.4, y + x * 0 + (z - 2) * 0.1)),
    strich: (_x, _y, z) => [0, -1, z > 2 ? 0.8 : -0.4],
    länge: (_x, y) => (y < sohle + 0.25 ? 0 : 0.34 + smooth(F, K + 2, y) * 0.7),
    hält: (_x, y) => (y > K - 4 ? [[o, smooth(K - 2.4, K + 2.4, y)], [w, 1 - smooth(K - 2.4, K + 2.4, y)]] : [[w, smooth(F - 0.6, F + 1.6, y)], [f, 1 - smooth(F - 0.6, F + 1.6, y)]]),
  };
};
const SL = SCHWANZ.schritt * (SCHWANZ.teile - 1);
const schwanz: Teil = {
  feld: (x, y, z) => capsule(x, y, z, [0, 0, -1], [0, 0, SL + 1.6], 1.5, 1.25),
  von: [-2.6, -2.6, -3.2], bis: [2.6, 2.6, SL + 4.2], raster: 0.75,
  farbe: (_x, _y, z) => tiger(Math.max(smooth(-0.1, 0.5, Math.sin(z * 1.25)), smooth(SL - 3, SL - 1, z)) * 0.9),
  strich: () => [0, 0, 1],
  länge: (_x, _y, z) => 1.05 + smooth(6, SL, z) * 0.6,
  hält: (_x, _y, z) => kette(KNOCHEN.slice(nummer('schwanz0')) as Knochen[], z / SCHWANZ.schritt),
};
/** Halbe Kugelschale über dem Augapfel, dreht sich um die Augenmitte */
function lid(k: Knochen, oben: boolean): { g: THREE.BufferGeometry; teil: Pick<Teil, 'farbe' | 'strich' | 'länge' | 'hält'> } {
  const g = new THREE.SphereGeometry(AUGE.r + 0.07, 26, 12, 0, TAU, 0, Math.PI / 2);
  if (!oben) g.rotateX(Math.PI);
  g.deleteAttribute('uv');
  const rand = (y: number) => smooth(0.3, 0.1, Math.abs(y));
  return { g, teil: { farbe: (_x, y) => tiger(0.05).lerp(LIDRAND, rand(y)), strich: () => [0, oben ? 1 : -1, -0.6], länge: (_x, y) => 0.34 * (1 - rand(y)), hält: () => [[k, 1]] } };
}

export type Netz = { readonly geo: THREE.BufferGeometry; /** Anteil der Vorderbeine am Anfang der Dreiecksliste */ readonly arme: number };
/**
 * @param grob 0 volle Feinheit; je größer, desto gröber das Raster, Gesicht und Ohren am wenigsten
 * @param haar nur behaarte Stellen, für die Fellschalen
 */
export function netz(grob: number, haar: boolean): Netz {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], fell: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  const N = new THREE.Vector3(), T = new THREE.Vector3();
  const füge = (g: THREE.BufferGeometry, t: Pick<Teil, 'farbe' | 'strich' | 'länge' | 'hält'>, malen: boolean, wenden = false) => {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), f = malen ? null : g.getAttribute('color'), start = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      N.fromBufferAttribute(n, i);
      pos.push(x, y, z);
      nor.push(...(wenden ? N.negate() : N).toArray());
      if (f) col.push(f.getX(i), f.getY(i), f.getZ(i));
      else {
        const q = t.farbe(x, y, z, N);
        col.push(q.r, q.g, q.b);
      }
      T.set(...t.strich(x, y, z)).addScaledVector(N, -T.dot(N));
      if (T.lengthSq() > 1e-6) T.normalize();
      fell.push(T.x, T.y, T.z, t.länge(x, y, z, N));
      const h = t.hält(x, y, z), b = h[1] ?? h[0]!;
      si.push(nummer(h[0]![0]), nummer(b[0]), 0, 0);
      sw.push(h[1] ? h[0]![1] : 1, h[1] ? h[1][1] : 0, 0, 0);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) idx.push(start + ix.getX(wenden ? ix.count - 1 - i : i));
  };
  const teil = (t: Teil, wenden = false, k = 1.9) => füge(surface(t.feld, t.von as [number, number, number], t.bis as [number, number, number], t.raster * (1 + (k - 1) * grob), t.farbe), t, false, wenden);
  teil(arm(1), false, 1.6);
  teil(arm(-1), false, 1.6);
  const arme = idx.length;
  if (!haar) for (const [t, um] of [[rachen, true], [zunge, false]] as const) teil(t, um);
  // Ohren und Gesicht brauchen auch als Schale etwas mehr Form
  teil(kopf, false, 1.3);
  for (const s of [1, -1] as const) teil(ohr(s), false, 1.3);
  for (const t of [rumpf, bein(1), bein(-1), schwanz]) teil(t);
  for (const [k, o] of [['obenL', true], ['obenR', true], ['untenL', false], ['untenR', false]] as const) {
    const l = lid(k, o);
    füge(l.g, l.teil, true);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aFell', new THREE.Float32BufferAttribute(fell, 4));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  // Eine Schale über nackter Haut wäre unsichtbar
  const behaart = (i: number) => fell[idx[i]! * 4 + 3]! >= 0.03;
  geo.setIndex(haar ? idx.filter((_, i) => [0, 1, 2].some((k) => behaart(i - (i % 3) + k))) : idx);
  return { geo, arme };
}

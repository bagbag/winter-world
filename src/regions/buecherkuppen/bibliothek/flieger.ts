import * as THREE from 'three';
import { TAU, clamp, lerp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import type { Pose, V3 } from '../../model.ts';
import { C, blick, falten } from './kit.ts';

/**
 * Papierflieger von Falz: vier Faltungen und ihr Flug.
 * Nase nach +z, Kiel unten, Ursprung im Schwerpunkt, Länge etwa 0,9. `setPose` versteht die gelieferte Lage.
 */
export const FALTUNGEN = ['pfeil', 'gleiter', 'segler', 'brief'] as const;
export type Faltung = (typeof FALTUNGEN)[number];
/** Bild auf einem Wunschzettel, ohne Lesen verständlich */
export type Wunsch = 'ball' | 'baer' | 'auto' | 'kreisel';

const T = 0xdfe6ee;
const wing = (p: readonly (readonly [V3, V3, V3, number?])[]): (readonly [V3, V3, V3, number?])[] => p.flatMap(([a, b, c, t]) => {
  const m = ([x, y, z]: V3): V3 => [-x, y, z];
  return [[a, b, c, t], [m(a), m(b), m(c), t]] as const;
});

/** `k` skaliert, damit derselbe Bogen auch Dach oder Kinderzimmerlampe sein kann. */
export function flieger(g: Geo, art: Faltung, k = 1, farbe: number = 0xf6f3ea, akzent: number = C.heft, o?: Opt): void {
  const p = (x: number, y: number, z: number): V3 => [x * k, y * k, z * k];
  const S = 0.012; // Spalt zwischen den Flügeln, damit die Falz als Linie erscheint
  if (art === 'pfeil') falten(g, wing([
    [p(S, 0.04, 0.5), p(0.27, 0.075, -0.4), p(S, 0.03, -0.4)],
    [p(S, 0.045, 0.5), p(0.1, 0.055, -0.4), p(S, 0.045, -0.4), akzent],
    [p(S, 0.04, 0.5), p(S, 0.03, -0.4), p(0, -0.13, -0.36), T],
  ]), farbe, o);
  else if (art === 'gleiter') falten(g, wing([
    [p(S, 0.03, 0.4), p(0.16, 0.05, 0.3), p(S, 0.02, -0.36)],
    [p(0.16, 0.05, 0.3), p(0.46, 0.12, -0.3), p(S, 0.02, -0.36)],
    [p(0.46, 0.12, -0.3), p(0.3, 0.08, -0.36), p(S, 0.02, -0.36)],
    [p(S, 0.038, 0.4), p(0.16, 0.058, 0.3), p(S, 0.036, 0.08), akzent],
    [p(0.46, 0.12, -0.3), p(0.47, 0.23, -0.34), p(0.38, 0.1, -0.13), akzent],
    [p(S, 0.03, 0.4), p(S, 0.02, -0.36), p(0, -0.12, -0.28), T],
  ]), farbe, o);
  else if (art === 'segler') falten(g, wing([
    [p(S, 0.03, 0.24), p(0.62, 0.13, 0.05), p(0.6, 0.12, -0.12)],
    [p(S, 0.03, 0.24), p(0.6, 0.12, -0.12), p(S, 0.02, -0.12)],
    [p(S, 0.038, 0.24), p(0.62, 0.137, 0.05), p(S, 0.036, 0.13), akzent],
    [p(S, 0.02, -0.12), p(0.05, 0.02, -0.12), p(S, 0.02, -0.44)],
    [p(S, 0.03, -0.3), p(0.2, 0.05, -0.44), p(S, 0.02, -0.44), akzent],
    [p(S, 0.03, 0.34), p(S, 0.02, -0.44), p(0, -0.1, 0.05), T],
  ]), farbe, o);
  else {
    falten(g, wing([
      [p(S, 0.03, 0.42), p(0.36, 0.09, -0.34), p(S, 0.02, -0.34)],
      [p(S, 0.036, 0.42), p(0.09, 0.05, 0.2), p(S, 0.036, 0.16), akzent],
      [p(S, 0.03, 0.42), p(S, 0.02, -0.34), p(0, -0.12, -0.3), T],
    ]), farbe, o);
    // Marke links, Siegel rechts: Eilpost
    g.box(0.1 * k, 0.008 * k, 0.1 * k, -0.16 * k, 0.058 * k, -0.22 * k, C.rotstift, { snow: 0, rz: -0.16 });
    g.cyl(0.05 * k, 0.05 * k, 0.012 * k, 0.12 * k, 0.05 * k, -0.18 * k, C.rotstift, { snow: 0, rz: 0.16 }, 8);
  }
}
/** Wunschbild auf dem linken Flügel, zusätzlich zu `flieger` */
export function wunschbild(g: Geo, w: Wunsch): void {
  g.at(-0.12, 0.058, -0.2, 0, () => {
    const o = { snow: 0, rx: 0 };
    if (w === 'ball') { g.cyl(0.07, 0.07, 0.01, 0, 0, 0, C.rotstift, o, 12); g.box(0.14, 0.013, 0.025, 0, 0, 0, C.lineal, o); }
    else if (w === 'baer') { g.cyl(0.06, 0.06, 0.01, 0, 0, 0, 0x9a6a3a, o, 12); for (const s of [-1, 1]) g.cyl(0.026, 0.026, 0.01, s * 0.05, 0, 0.055, 0x9a6a3a, o, 8); }
    else if (w === 'auto') { g.box(0.15, 0.01, 0.05, 0, 0, 0, C.heft, o); g.box(0.08, 0.01, 0.04, 0, 0, 0.04, C.heft, o); for (const s of [-1, 1]) g.cyl(0.022, 0.022, 0.014, s * 0.045, 0, -0.03, C.dunkel, o, 8); }
    else { g.cyl(0.075, 0.075, 0.01, 0, 0, 0.01, C.leseglas, o, 3); g.box(0.014, 0.01, 0.12, 0, 0, 0.03, C.leseglas, o); }
  });
}

/* ---------------------------------------------------------------- Flug */
/** Einheiten je Sekunde, wie in docs/geschichten.md */
export const TEMPO = 12;
export type Flug = {
  /** Sekunden vom Loslassen bis zum Liegen */
  readonly dauer: number;
  /** Lage nach t Sekunden, x/y/z in Tischkoordinaten. Vor dem Start unsichtbar, nach der Landung liegt er am Ziel. */
  readonly lage: (t: number) => Pose;
};
export type FlugPlan = {
  readonly von: V3; /** Richtung beim Loslassen, Länge egal */ readonly kurs: V3;
  /** Landepunkt auf der Fläche, auf der er liegen bleibt */ readonly nach: V3;
  readonly seed: number; /** Reiseflug über dem höheren der beiden Enden */ readonly hoehe?: number;
};
const Y = new THREE.Vector3(0, 1, 0);
/** Allein aus dem Plan bestimmt: gleicher Plan, gleicher Flug, zu jeder Zeit abfragbar, vor und zurück. */
export function planeFlug({ von, kurs, nach, seed, hoehe = 9 }: FlugPlan): Flug {
  const r = makeRng(seed), a = new THREE.Vector3(...von), b = new THREE.Vector3(...nach), k = new THREE.Vector3(...kurs).normalize();
  const dx = b.x - a.x, dz = b.z - a.z, weit = Math.hypot(dx, dz) || 1, ux = dx / weit, uz = dz / weit;
  const top = Math.max(a.y, b.y) + Math.min(hoehe, 3 + weit * 0.08), side = r() < 0.5 ? 1 : -1, bow = Math.min(18, weit * 0.12) * side * r.range(0.5, 1);
  const p = [a, a.clone().addScaledVector(k, 3), a.clone().addScaledVector(k, 7).add(new THREE.Vector3(0, 0.6, 0))];
  const n = clamp(Math.round(weit / 25), 2, 24);
  // Suchkreis über dem Ziel, enger werdend; er beginnt dort, wo die Reise ankommt
  const R = clamp(weit * 0.12, 2.6, 6), from = Math.atan2(-uz, -ux), turns = r.range(0.95, 1.35);
  const enter = { x: b.x + Math.cos(from) * R - uz * side * R * 0.4, z: b.z + Math.sin(from) * R + ux * side * R * 0.4 };
  const s = p[2]!;
  for (let i = 1; i < n; i++) {
    const t = i / n, w = Math.sin(t * Math.PI) * bow;
    p.push(new THREE.Vector3(lerp(s.x, enter.x, t) - uz * w, lerp(s.y, top, smooth(0, 0.35, t)) + r.range(-0.8, 0.8) - smooth(0.7, 1, t) * (top - b.y) * 0.25, lerp(s.z, enter.z, t) + ux * w));
  }
  const high = lerp(b.y, top, 0.62), m = 7;
  for (let i = 0; i < m; i++) {
    const t = i / m, w = from + side * t * turns * TAU, q = lerp(R, R * 0.7, t);
    p.push(new THREE.Vector3(b.x + Math.cos(w) * q, lerp(high, b.y + 1.1, t), b.z + Math.sin(w) * q));
  }
  p.push(b.clone().add(new THREE.Vector3(0, 0.13, 0)));
  const c = new THREE.CatmullRomCurve3(p, false, 'centripetal');
  c.arcLengthDivisions = p.length * 80;
  const len = c.getLength(), brems = 1.1, dauer = len / TEMPO + brems / 2;
  // Tempo bleibt gleich, erst auf den letzten Metern bremst er weich bis zum Stand.
  const weg = (t: number): number => { const f = dauer - brems; return t <= f ? t * TEMPO : f * TEMPO + TEMPO * (t - f) - (TEMPO * (t - f) ** 2) / (2 * brems); };
  const v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), rest = r.range(-0.12, 0.12);
  return {
    dauer,
    lage: (time) => {
      if (time < 0) return { show: false };
      const t = Math.min(time, dauer), u = clamp(weg(t) / len), end = smooth(dauer - 0.9, dauer, t);
      c.getPointAt(u, v);
      c.getTangentAt(clamp(u - 0.6 / len), t1);
      c.getTangentAt(clamp(u + 0.6 / len), t2);
      const h1 = Math.atan2(t1.x, t1.z), h2 = Math.atan2(t2.x, t2.z), turn = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1));
      const free = smooth(0, 1.5, t) * (1 - end), bank = clamp(-turn * 1.7, -0.85, 0.85) + Math.sin(t * 2.3 + seed) * 0.09;
      c.getTangentAt(u, t1);
      const pitch = -Math.asin(clamp(t1.y, -1, 1)) + Math.sin(t * 1.7 + seed * 2) * 0.05 * free;
      return { x: v.x, y: v.y + Math.sin(t * 1.7 + seed) * 0.12 * free, z: v.z, ...blick(Math.atan2(t1.x, t1.z), lerp(pitch, 0, end), lerp(bank * smooth(0, 1.5, t), rest, end)) };
    },
  };
}
/** Lage auf der Rampe: Punkt und Richtung in Tischkoordinaten aus einem Ort im Bauwerk */
export function insWelt(ort: V3, kurs: V3, x: number, y: number, z: number, ry: number): { readonly von: V3; readonly kurs: V3 } {
  const p = new THREE.Vector3(...ort).applyAxisAngle(Y, ry), k = new THREE.Vector3(...kurs).applyAxisAngle(Y, ry);
  return { von: [p.x + x, p.y + y, p.z + z], kurs: [k.x, k.y, k.z] };
}

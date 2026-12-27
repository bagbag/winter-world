import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import { makeRng } from '../../../core/math.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import { C, DRY, TAU, strand, tube, turn } from './kit.ts';

/** Die drei Knäuelberge. Jeder ist ein Garnknäuel, halb in die Weide gesunken. Fuß bei y = 0. */
export type Knaeuel = { r: number; /** Mitte über dem Boden */ y: number; color: number; seed: number; bands: number; width: number };
type N = [number, number, number];
const norm = (v: N): N => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: N, b: N): N => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Halbmesser einer Wicklung: jede Lage liegt sichtbar auf der vorigen. */
const layer = (k: Knaeuel, t: Turn): number => k.r * (0.8 + t.lift * 0.24);
type Turn = { n: N; e: N; f: N; lift: number; rows: number };
const turnsOf = (k: Knaeuel): Turn[] => {
  const rng = makeRng(k.seed);
  return Array.from({ length: k.bands }, (_, i) => {
    // Gleichmäßig verteilte Wickelachsen, dann leicht verwackelt
    const y = 1 - (2 * (i * 0.618 % 1)), a = i * 2.4 + rng() * 0.5, h = Math.sqrt(1 - y * y), n = norm([Math.cos(a) * h, y * 0.9, Math.sin(a) * h]), e = norm(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    return { n, e, f: cross(n, e), lift: i / k.bands, rows: 5 + Math.floor(rng() * 3) };
  });
};
/** Oberfläche in Richtung `u`, von der Mitte gemessen */
const surface = (k: Knaeuel, u: N): number => turnsOf(k).reduce((best, t) => {
  const R = layer(k, t), d = Math.abs(u[0] * t.n[0] + u[1] * t.n[1] + u[2] * t.n[2]) * R;
  return d < (t.rows / 2) * k.width * 1.72 ? Math.max(best, R + k.width * 0.6) : best;
}, k.r * 0.8);
/** Halbmesser der äußersten Wicklung */
const outer = (k: Knaeuel): number => k.r * 1.024 + k.width * 0.8;
/** Ein Umlauf im Abstand `d` von der Mitte, gezählt in Strängen */
const loop = (k: Knaeuel, t: Turn, d: number, seg: number): (readonly [V3, N])[] => {
  const R = layer(k, t), o = d * k.width * 1.72, c = Math.sqrt(Math.max(0, R * R - o * o));
  return Array.from({ length: seg + 1 }, (_, i) => {
    const a = (i / seg) * TAU, x = Math.cos(a) * c, z = Math.sin(a) * c;
    const p: N = [0, 1, 2].map((q) => t.e[q]! * x + t.f[q]! * z + t.n[q]! * o) as N;
    return [[p[0], p[1] + k.y, p[2]], norm(p)] as const;
  });
};
/** Zusammenhängende Stücke über der Erde */
const above = (l: (readonly [V3, N])[], floor: number): (readonly [V3, N])[][] => {
  const out: (readonly [V3, N])[][] = [[]];
  for (let i = 0; i < l.length; i++) {
    const near = [l[i - 1], l[i], l[i + 1]].some((q) => q && q[0][1] > floor);
    if (near) out.at(-1)!.push(l[i]!);
    else if (out.at(-1)!.length) out.push([]);
  }
  return out.filter((q) => q.length > 1);
};
const wind = (g: Geo, k: Knaeuel, seg: number): void => {
  g.ball(k.r * 0.8, 0, k.y, 0, new THREE.Color(k.color).multiplyScalar(0.6).getHex(), { snow: 0.3 }, 24);
  turnsOf(k).forEach((t, i) => {
    for (let q = 0; q < t.rows; q++) for (const p of above(loop(k, t, q - (t.rows - 1) / 2, seg), -0.6)) strand(g, p, k.width, k.color, { snow: 0.7, ply: 0.1, low: [q === t.rows - 1 ? -1 : 0.3, q ? 0.3 : -1], shade: 0.84 + ((i * 5 + q * 3) % 7) * 0.035 });
  });
};
/** Feine Fasern: der zweite Faden im Garn und abstehende Härchen */
const fluff = (g: Geo, k: Knaeuel, n: number): void => {
  const rng = makeRng(k.seed + 99);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, y = 0.02 + rng() * 0.94, h = Math.sqrt(1 - y * y), u: N = [Math.cos(a) * h, y, Math.sin(a) * h], s = surface(k, u);
    if (k.y + u[1] * s < 0.2 || (k === MITTEL && Math.abs(u[1]) < 0.42)) continue;
    const side = norm(cross(u, [0.3, 1, 0.2])), l = 0.2 + rng() * 0.4, p = (d: number, b: number): V3 => [u[0] * (s + d) + side[0] * b, k.y + u[1] * (s + d) + side[1] * b, u[2] * (s + d) + side[2] * b];
    tube(g, [p(-0.3, 0), p(l * 0.55, l * 0.15), p(l * 0.7, l * 0.6), p(l * 0.4, l)], 0.02, k.color, { sides: 3, snow: 0 });
  }
};
/** Punkt auf dem Knäuel: Himmelsrichtung `a` (0 zeigt nach +z) und Höhe über dem Boden */
const onBall = (k: Knaeuel, a: number, y: number, off = 0): V3 => {
  let R = outer(k);
  for (let i = 0; i < 4; i++) { const h = Math.min(0.999, Math.max(-0.999, (y - k.y) / R)), c = Math.sqrt(1 - h * h); R = surface(k, [Math.sin(a) * c, h, Math.cos(a) * c]); }
  const h = Math.min(0.999, Math.max(-0.999, (y - k.y) / R)), c = Math.sqrt(1 - h * h);
  return [Math.sin(a) * (R + off) * c, k.y + h * (R + off), Math.cos(a) * (R + off) * c];
};

export const HOCH: Knaeuel = { r: 10.3, y: 7.9, color: 0x5b929b, seed: 11, bands: 15, width: 0.5 };
export const MITTEL: Knaeuel = { r: 7.6, y: 5.6, color: 0x9877ad, seed: 23, bands: 13, width: 0.45 };
export const ROT: Knaeuel = { r: 6.1, y: 4.5, color: 0xc4463c, seed: 37, bands: 12, width: 0.42 };

/** Steig auf den höchsten Knäuel: Stecknadeln als Haken, Garn als Seil. Von vorn links zum Gipfel. */
const ROUTE = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return onBall(HOCH, -0.75 + t * 1.5 - t * t * 0.5, 0.9 + (HOCH.y + surface(HOCH, [0, 1, 0]) - 1.1) * Math.sin(t * 1.45) / Math.sin(1.45), 0); });
const PEAK = HOCH.y + surface(HOCH, [0, 1, 0]);

/** Fuß der Gipfelbank */
const SEAT: V3 = (() => { const u = norm([-1.9, 9.6, 1.1]), l = surface(HOCH, u); return [u[0] * l, HOCH.y + u[1] * l + 0.05, u[2] * l]; })();

const frame = (k: Knaeuel, extra = 0) => { const R = outer(k) + 0.9 + extra; return { x0: -R, x1: R, z0: -R, z1: R, top: k.y + outer(k) + 0.6 }; };
const none = { parts: [], pose: () => ({}), windows: [], smokes: [] } as const;

export const knaeuelHoch: Model<unknown> = {
  ...none,
  name: 'Großer Knäuel',
  area: { ...frame(HOCH), top: 22.4 },
  base: (g) => {
    wind(g, HOCH, 38);
    // Zwei Stricknadeln stecken im Gipfel und kreuzen sich wie ein Gipfelkreuz
    for (const s of [-1, 1]) {
      const a: V3 = [-s * 2.1, PEAK - 3.2, 0.3 * s], b: V3 = [s * 1.75, PEAK + 2.5, 0.3 * s];
      g.beam(a, b, 0.16, s > 0 ? C.messing : 0xc9cfd3, { snow: 0.4 });
      g.ball(0.42, b[0], b[1] + 0.1, b[2], s > 0 ? C.garnrot : C.senf, { snow: 0.6 }, 12);
    }
  },
  detail: (g) => {
    fluff(g, HOCH, 150);
    ROUTE.forEach((p, i) => {
      const u = norm([p[0], p[1] - HOCH.y, p[2]]);
      g.beam([p[0] - u[0] * 0.4, p[1] - u[1] * 0.4, p[2] - u[2] * 0.4], [p[0] + u[0] * 0.8, p[1] + u[1] * 0.8, p[2] + u[2] * 0.8], 0.04, C.stahl, DRY);
      g.ball(0.14, p[0] + u[0] * 0.86, p[1] + u[1] * 0.86, p[2] + u[2] * 0.86, i % 2 ? C.garnrot : C.senf, { snow: 0.4 }, 8);
    });
    const rope: V3[] = [];
    ROUTE.forEach((p, i) => {
      const q = ROUTE[i + 1], up = (v: V3, h: number): V3 => { const u = norm([v[0], v[1] - HOCH.y, v[2]]); return [v[0] + u[0] * h, v[1] + u[1] * h, v[2] + u[2] * h]; };
      rope.push(up(p, 0.72));
      if (q) for (const t of [0.33, 0.67]) { const m: V3 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], l = Math.hypot(m[0], m[1] - HOCH.y, m[2]); rope.push(up(m, surface(HOCH, norm([m[0], m[1] - HOCH.y, m[2]])) - l + 0.52)); }
    });
    tube(g, rope, 0.05, C.creme, { sides: 5, ply: 0.3, snow: 0.3 });
    // Gipfel: Bank aus Garnkarte, Kästchen mit Gipfelbuch, Wimpelkette zwischen den Nadeln
    g.at(SEAT[0], SEAT[1], SEAT[2], -0.35, () => { g.box(1.5, 0.1, 0.45, 0, 0.42, 0, C.holzHell, { snow: 0.7 }); for (const s of [-1, 1]) g.box(0.12, 0.82, 0.4, s * 0.55, -0.4, 0, C.holz, DRY); });
    g.at(0.75, PEAK - 0.12, 0.95, 0.35, () => { g.box(0.12, 0.8, 0.12, 0, -0.2, 0, C.holz, DRY); g.box(0.6, 0.36, 0.42, 0, 0.6, 0, C.garnrot, { snow: 0.8 }); g.box(0.4, 0.04, 0.3, 0, 0.965, 0.02, 0xfbf5e6, DRY); });
    const w: V3[] = [[-1.55, PEAK + 2.25, -0.3], [-0.8, PEAK + 1.9, -0.1], [0, PEAK + 1.7, 0], [0.8, PEAK + 1.9, 0.1], [1.55, PEAK + 2.25, 0.3]];
    tube(g, w, 0.025, C.seil, { sides: 3, snow: 0 });
    for (let i = 0; i < 4; i++) { const a = w[i]!, b = w[i + 1]!; g.cone(0.2, 0.42, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.42, (a[2] + b[2]) / 2, [C.senf, C.garnrot, C.creme, C.petrolHell][i]!, { rz: Math.PI, sz: 0.12, snow: 0 }, 4); }
    // Ankerpunkt unten: Schild am ersten Haken
    g.at(ROUTE[0]![0] - 1.2, 0, ROUTE[0]![2] + 1.6, -0.35, () => { g.box(0.1, 1.5, 0.1, 0, -0.1, 0, C.holz, DRY); g.box(1.9, 0.72, 0.08, 0, 1.15, 0.02, C.holzDunkel, { snow: 0.6 }); });
  },
  lamps: [],
  signs: [{ text: 'Großer Knäuel\nMaschenprobe 22', w: 1.78, h: 0.6, o: { bg: '#f1e4c8', fg: '#3b2f2a' }, at: [ROUTE[0]![0] - 1.2 - Math.sin(0.35) * 0.075, 1.51, ROUTE[0]![2] + 1.6 + Math.cos(0.35) * 0.075], ry: -0.35 }],
};
export const knaeuelMittel: Model<unknown> = {
  ...none,
  name: 'Mittlerer Knäuel',
  area: frame(MITTEL),
  base: (g) => {
    wind(g, MITTEL, 34);
    // Banderole aus dem Laden, nie abgenommen
    banderole(g, MITTEL, 0xf1e4c8, 0);
  },
  detail: (g) => {
    fluff(g, MITTEL, 90);
    banderole(g, MITTEL, WARE.papier, 1);
  },
  lamps: [],
  signs: [],
};
export const knaeuelRot: Model<unknown> = {
  ...none,
  name: 'Roter Knäuel',
  area: { ...frame(ROT), x1: 14.5 },
  base: (g) => {
    wind(g, ROT, 30);
    // Das Ende: läuft vom Knäuel und verschwindet über die Weide (Rest zeichnet `faden`)
    tube(g, THREAD, 0.3, ROT.color, { sides: 7, ply: 0.16, snow: 0.45 });
  },
  detail: (g) => {
    fluff(g, ROT, 70);
    // Papierschild des roten Fadens (Nr. 6); das Wort zeigt die Oberfläche
    const p = THREAD.at(-4)!;
    g.at(p[0], p[1] + 0.3, p[2] + 0.1, 0.15, () => {
      tube(g, [[0, 0, 0], [0.12, 0.16, 0.12], [0.2, 0.05, 0.3]], 0.02, WARE.band, { sides: 4, snow: 0 });
      g.box(0.42, 0.02, 0.3, 0.3, -0.02, 0.46, 0xf5ecd8, { ry: 0.3, rx: 0.5, snow: 0 });
      g.box(0.24, 0.03, 0.04, 0.3, -0.018, 0.46, 0x35506b, { ry: 0.3, rx: 0.5, snow: 0 });
    });
  },
  lamps: [],
  signs: [],
};
/** Endpunkt des Fadens am Modell, Anschluss für `faden` */
const THREAD: V3[] = [onBall(ROT, 1.15, 5.4, -0.1), onBall(ROT, 1.12, 3.9, 0.12), onBall(ROT, 1.1, 2.3, 0.2), [6.6, 0.85, 2.9], [7.4, 0.26, 3.3], [8.6, 0.24, 3.9], [9.8, 0.24, 3.6], [10.8, 0.24, 2.7], [11.8, 0.24, 2.2], [13, 0.24, 2.4], [14.2, 0.24, 3]];
export const FADEN = { at: THREAD.at(-1)!, r: 0.3, color: ROT.color } as const;
/** Rest des Fadens über Gelände, Bach und Deich bis zu Mutter Masches Bank. Punkte liegen auf dem Boden, `r` darf zum Ende dünner werden. */
export function faden(g: Geo, ground: readonly V3[], r0 = FADEN.r, r1 = 0.07): void {
  const n = ground.length - 1;
  for (let i = 0; i < n; i += 8) { const t = i / n, r = r0 + (r1 - r0) * t; tube(g, ground.slice(i, i + 9).map(([x, y, z]) => [x, y + r * 0.8, z] as const), r, FADEN.color, { sides: 5, ply: 0.16, snow: 0.35 }); }
}
/** Papierstreifen rund um den Knäuel; Stufe 1 ist der Aufdruck */
function banderole(g: Geo, k: Knaeuel, color: number, stage: 0 | 1): void {
  const R = outer(k) + 0.04, band = (y0: number, y1: number, a0: number, a1: number, off: number, c: number, seg: number) =>
    turn(g, [y0, (y0 + y1) / 2, y1].map((y) => [Math.sqrt((R + off) ** 2 - (y * 0.6) ** 2), y] as const), 0, k.y + 0.4, 0, c, { seg, from: a0, to: a1, soft: true, rz: 0.12, snow: 0.35 });
  if (!stage) { band(-1.35, 1.35, 0, TAU, 0, color, 40); return; }
  for (const y of [-1.15, 1.0]) band(y, y + 0.16, 0, TAU, 0.02, color, 40);
  // Drei Zeichen: Knäuel, zwei Nadeln, Waschbottich mit Hand
  for (const a of [0.1, 2.2, 4.3]) {
    for (let i = 0; i < 3; i++) band(-0.12 + i * 0.26, 0.02 + i * 0.26, a - 0.13, a + 0.13, 0.025, i % 2 ? C.senf : C.garnrot, 3);
    band(-0.55, -0.42, a + 0.22, a + 0.62, 0.025, C.tinte, 4);
    band(-0.12, 0.02, a + 0.22, a + 0.52, 0.025, C.tinte, 3);
    band(0.3, 0.44, a + 0.22, a + 0.66, 0.025, C.tinte, 4);
  }
}

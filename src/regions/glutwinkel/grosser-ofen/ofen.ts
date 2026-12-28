import * as THREE from 'three';
import { TAU, clamp, lerp, makeRng, noise2, smooth } from '../../../core/math.ts';
import { t } from '../../../sprache/index.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import { type V3 } from '../../model.ts';
import { grid, mix, steps } from '../../flaechen.ts';
import { C, DRY, FIRE, arc, bar, circle, flat, icicle, loop, mug, pin, pipe, plate, polar, print, put, spin, star, type Fired, type P2, type Raum } from './kit.ts';

/**
 * Rußmanns Großer Ofen: ein umgedrehter Blumentopf auf seinem Untersetzer, darin ein Teelicht, so groß wie ein Haus.
 * Tür nach +z. Winkel zählen von dort nach rechts (+x). Licht dringt aus der Tür, unter dem Topfrand, durch die Sterne und das Abzugsloch.
 */
export type OfenState = {
  /** Kraft der Flamme. 0,45 Tag, 1 volle Schicht. Unter 0,2 glimmt nur der Docht. */
  readonly glut: number;
  /** 0 zu … 1 offen */
  readonly tuer: number;
  /** Knopf über dem Abzugsloch, 0 zu … 1 offen */
  readonly klappe: number;
  /** Zeit in Sekunden für das ruhige Atmen der Flamme */
  readonly zeit: number;
};

/** Boden im Untersetzer und Höhe des Laufstegs */
export const FLOOR = 0.5, DECK = 9.9;
const PLATEAU = 19.1, RIM = 15.4;
const FOOT = 1.9, LEDGE = 6.6, NECK = 18.6;
/** Außenwand des Topfs */
const wall = (y: number): number => (y < LEDGE ? lerp(11.9, 11.3, (y - FOOT) / (LEDGE - FOOT)) : lerp(10.1, 7.1, (y - LEDGE) / (NECK - LEDGE)));
/** Punkt auf dem Preisschild, `off` vor der Wand */
const tag = (x: number, y: number, off: number): V3 => polar(wall(4.3 + y) + off, 4.3 + y, -0.92 + x / 11.6);
const TILT = Math.atan2(3, NECK - LEDGE);
const inner = (y: number): number => (y < LEDGE ? lerp(10.7, 9.3, (y - FOOT) / (LEDGE - FOOT)) : lerp(9.3, 6.3, (y - LEDGE) / (18.2 - LEDGE)));
const DOOR = { half: 3.1, spring: 5.4, front: 12.7 };
const ISLE: readonly number[] = [0.62, 2.15, -2.15, -0.62];
const STARS: readonly (readonly [a: number, y: number, r: number])[] = [[0, 13.6, 1.35], [0.78, 14.6, 0.95], [1.56, 13.4, 1.25], [2.35, 14.6, 0.95], [Math.PI, 13.4, 1.35], [-2.35, 14.6, 0.95], [-1.56, 13.4, 1.25], [-0.78, 14.6, 0.95]];

/** Unterkante der Wand über der Tür: höchster Punkt, an dem der Winkel noch in den Bogen fällt */
function sill(a: number, r: (y: number) => number, reach: number): number {
  if (Math.abs(a) > Math.asin((DOOR.half + 0.4) / reach)) return FOOT;
  const R = DOOR.half + 0.5;
  for (let y = 9.4; y > FOOT; y -= 0.02) { const x = r(y) * Math.sin(a); if (Math.abs(x) < R && y < DOOR.spring + Math.sqrt(R * R - x * x)) return y; }
  return FOOT;
}
/** Topfwand mit Türausschnitt */
function shell(g: Geo, rows: readonly P2[], reach: number, r: (y: number) => number, shade: (a: number, y: number) => THREE.Color, o: Opt & { flip?: boolean }, mittel = 0): void {
  const cut = Math.asin((DOOR.half + 0.4) / reach), us = [...steps(12, -cut + 1e-4, cut - 1e-4), ...steps(62, cut + 1e-4, TAU - cut - 1e-4)];
  us.push(TAU - cut + 1e-4);
  const at = (a: number, i: number): V3 => {
    const [q, h] = rows[i]!, low = sill(a > Math.PI ? a - TAU : a, r, reach), y = Math.max(h, low);
    return polar(h < low ? r(y) : q, y, a);
  };
  grid(g, us, rows.map((_, i) => i), at, mittel, { ...o, weld: 0.02, skip: (i, j) => (i === 12 || i === us.length - 2) && rows[j + 1]![1] <= LEDGE + 0.01, shade: (a, i) => shade(a, rows[i]![1]) });
}
/** Setzt eine flache Form auf die schräge Topfwand. */
function onWall(g: Geo, q: THREE.BufferGeometry, a: number, y: number, off: number, color: number, o: Opt = {}): void {
  const r = wall(y) + Math.cos(TILT) * off;
  put(g, q, Math.sin(a) * r, y + Math.sin(TILT) * off, Math.cos(a) * r, color, { ...o, ry: a, rx: -TILT });
}
const arch = (half: number, foot: number, n = 14): P2[] => [[half, foot], ...Array.from({ length: n + 1 }, (_, i): P2 => { const a = (i / n) * Math.PI; return [Math.cos(a) * half, DOOR.spring + Math.sin(a) * half]; }), [-half, foot]];

/** Gebrannter Ton: Kalkränder unten, Ruß oben und über der Tür */
const clay = (a: number, y: number): THREE.Color => {
  const n = noise2(a * 5 + 40, y * 0.5), m = noise2(Math.sin(a) * 9 + 70, y * 1.3 + Math.cos(a) * 9), w = a > Math.PI ? a - TAU : a;
  const c = mix(C.ton, C.tonHell, n * 0.75);
  c.lerp(mix(C.kalk, C.kalk, 0), smooth(0.6, 0.95, m) * (y < LEDGE ? 0.34 : 0.1));
  const soot = Math.max(smooth(15.8, 19.4, y + m * 1.6) * 0.72, smooth(0.42, 0.05, Math.abs(w)) * smooth(8, 9.2, y) * smooth(13, 9.5, y) * 0.8);
  return c.lerp(mix(C.russ, C.russ, 0), soot);
};
/* ---------------------------------------------------------------- Innen */
/** Kraft der Glut im Raum, nie ganz aus */
const glimmen = ({ glut, zeit }: OfenState): number => lerp(0.12, 1, clamp(glut)) * (1 + 0.03 * Math.sin(zeit * 1.7) + 0.02 * Math.sin(zeit * 3.9 + 1));
/** Schamotte, unten von Asche grau, hinter der Flamme hell gebrannt, darüber Ruß. Licht kommt nur aus den Quellen. */
const brand = (a: number, y: number): THREE.Color => {
  const n = noise2(a * 6 + 50, y * 0.8), m = noise2(Math.sin(a) * 7 + 60, Math.cos(a) * 7 + y * 0.35 + 60);
  const c = mix(0xa8694a, 0xc08a66, n);
  c.lerp(mix(0x8a7d74, 0x8a7d74, 0), smooth(3.4, FOOT, y + n) * 0.7);
  return c.lerp(mix(C.russ, C.russ, 0), clamp(smooth(8.5, 15, y + (m - 0.5) * 6) * 0.9 + smooth(0.66, 0.9, m) * 0.35));
};
/** Glutnester um den Napf: Winkel zur Tür. Sie halten ihn warm, damit das Wachs nicht friert. */
const NESTER = [0.62, 2.05, -2.05, -0.72] as const, NEST = 6.9;
/** Sims an der Wand, auf dem es bäckt */
const SIMS = 5.3, APFEL = [2.45, 2.66, 2.87, 3.08, 3.29, 3.71, 3.92] as const;
/** Der Kasten steht auf der Ecke: So liegt eine Ecke in der Tür, und die Wärmebänke bleiben draußen im Abendlicht. */
const ECK = Math.PI / 4, KANTE = 11.2, eck = (x: number, y: number, z: number): V3 => [(x - z) * Math.SQRT1_2, y, (x + z) * Math.SQRT1_2];

/** Wand, Decke, Boden, Leibung und Napf */
function fest(g: Geo): void {
  shell(g, [18.2, 16.5, 14.5, 12.5, 10.5, 9, 7.6, LEDGE, 5, 3.4, FOOT].map((y): P2 => [inner(y), y]), 10.1, inner, brand, { stuff: 'mauer' }, 0x86604a);
  spin(g, [[2, 18.2], [6.3, 18.2]], C.russ, { seg: 32, stuff: 'putz' });
  // Leibung der Tür
  grid(g, steps(14, 0, 1), [8.28, 10.5, 12.66], (u, z) => { const p = arch(DOOR.half - 0.02, FLOOR), i = Math.min(p.length - 1.001, u * (p.length - 1)), k = Math.floor(i), t = i - k; return [lerp(p[k]![0], p[k + 1]![0], t), lerp(p[k]![1], p[k + 1]![1], t), z]; }, 0x86604a, { stuff: 'mauer', flip: true, shade: (u, z) => mix(0xa8694a, C.russ, smooth(0.25, 0, Math.abs(u - 0.5)) * 0.75 + noise2(u * 9, z) * 0.25) });
  // Boden: gestampfte Asche, zur Mitte hin schwarz gebrannt, zur Tür hin ausgetreten
  spin(g, [[11.1, FLOOR + 0.03], [8.6, FLOOR + 0.035], [6.6, FLOOR + 0.04], [3.7, FLOOR + 0.05]], 0x5e534d, { seg: 40, soft: true, stuff: 'stein', shade: (a, _y, r) => { const w = a > Math.PI ? a - TAU : a; return mix(0x3a302d, 0x857a74, smooth(4.5, 10, r + noise2(a * 5 + 9, r) * 4 - 2)).lerp(mix(0x9a6248, 0x9a6248, 0), smooth(0.32, 0.12, Math.abs(w)) * 0.7); } });
  // Teelicht: gewellter Blechnapf, unten angelaufen, oben ein Rand voll Wachs
  const flute = (w: number) => 1 + Math.cos(w * 33) * 0.012;
  spin(g, [[4, FLOOR + 0.04], [4.25, FLOOR + 0.3], [4.32, 2.1], [4.4, 3.7]], 0x96918c, { seg: 99, wave: flute, stuff: 'metall', shade: (a, y) => mix(0x5e4a40, 0xc2c4c4, smooth(0.6, 2.6, y + noise2(a * 4 + 20, 3) * 1.2)) });
  spin(g, [[4.4, 3.7], [4.62, 3.78], [4.62, 3.95], [4.3, 3.98], [4.24, 3.2]], 0xc9cbc9, { seg: 48, soft: true, stuff: 'metall' });
  // Sims auf der Rückseite, aus Ziegeln vorgekragt
  arc(g, inner(SIMS) - 0.95, inner(SIMS) + 0.1, SIMS - 0.32, SIMS, 2.2, 4.1, 0x8a5a44, { stuff: 'stein', seg: 18 });
  for (let i = 0; i < 9; i++) { const a = 2.3 + i * 0.212; g.box(0.34, 0.5, 0.6, ...polar(inner(SIMS) - 0.3, SIMS - 0.8, a) as [number, number, number], 0x7a4a38, { ry: a, stuff: 'stein' }); }
  einrichtung(g);
}
/** Ein Haushalt, nur wärmer */
function einrichtung(g: Geo): void {
  const r = makeRng(1893), wachs = { stuff: 'lack' } as const, W = 0xf3dfb4;
  // Wachsnasen am Napf, unten eine Pfütze, in der ein Löffel steckt. Er steckt seit Jahren.
  for (const [a, l, b] of [[0.36, 3.1, 0.3], [0.52, 1.5, 0.2], [-0.3, 2.1, 0.24], [-0.95, 2.8, 0.28], [1.3, 1.9, 0.22]] as const) {
    const top = polar(4.62, 3.9, a), end = polar(4.42, 3.9 - l, a);
    g.beam(top, end, b * 0.62, W, wachs);
    g.ball(b, end[0], end[1], end[2], W, { ...wachs, sy: 1.3 }, 8);
    g.ball(b * 1.1, top[0], top[1] + 0.05, top[2], W, { ...wachs, sy: 0.7 }, 8);
  }
  g.ball(1, ...polar(4.7, FLOOR + 0.05, 0.36) as [number, number, number], W, { ...wachs, sy: 0.12, sz: 0.7, ry: 0.36 }, 12);
  g.beam(polar(4.85, FLOOR + 0.1, 0.4), polar(5.5, FLOOR + 1.5, 0.52), 0.05, C.stahl, { stuff: 'metall' });
  // Das Streichholz, mit dem er einmal angezündet wurde. Man hebt es auf, falls man es noch einmal braucht.
  const kopf: V3 = [-1.9, FLOOR + 0.42, 9.0], mitte: V3 = [-1.0, FLOOR + 0.36, 8.7], fuss: V3 = [3.4, FLOOR + 0.24, 7.3];
  g.beam(fuss, mitte, 0.24, 0xc79a62, { stuff: 'holz' });
  g.beam(mitte, kopf, 0.2, 0x1d1715);
  g.ball(0.36, ...kopf, 0x241a18, { sx: 1.25, ry: 0.4 }, 9);
  // Asche in Verwehungen, Rußmanns Schaufel darin
  for (let i = 0; i < 9; i++) { const a = [1.2, 1.55, -1.3, -1.6, 2.6, -2.6, 0.95, -1.05, 3.1][i]!; g.ball(r.range(0.8, 1.5), ...polar(r.range(8.6, 9.4), FLOOR - 0.05, a) as [number, number, number], r.pick([0x8f8782, 0x7b726d, 0x9a918b]), { sy: 0.3, sz: 0.65, ry: a, stuff: 'stein' }, 9); }
  g.beam([5.2, FLOOR + 0.5, 7.4], [6.6, 4.2, 6.9], 0.08, C.holz, { stuff: 'holz' });
  g.box(0.9, 1.1, 0.07, 5.05, FLOOR - 0.05, 7.45, C.eisen, { rz: -0.35, stuff: 'metall' });
  // Tiegel mit Sand, aus dem Glas wird: zwei noch trübe, einer fertig
  for (const [a, k] of [[-0.98, 0], [-1.16, 1], [-1.34, 2]] as const) g.at(...polar(8.3, FLOOR, a) as [number, number, number], 0, () => {
    spin(g, [[0.4, 0], [0.62, 0.95], [0.66, 1.05], [0.54, 1.05], [0.5, 0.8]], 0xb39a86, { seg: 12, stuff: 'putz' });
    g.cyl(0.53, 0.5, 0.05, 0, 0.84, 0, [C.sand, 0xd98a3c, 0xffa040][k]!, k ? { glow: k * 0.6 } : {}, 12);
  });
  // Bratäpfel auf dem Sims. Zwischen dem fünften und dem sechsten ist eine Lücke, dort liegt ein Stiel.
  for (const [i, a] of APFEL.entries()) g.at(...polar(inner(SIMS) - 0.5, SIMS, a) as [number, number, number], a, () => {
    g.ball(0.4, 0, 0.34, 0, i % 3 === 1 ? 0xb8702a : 0xa3341f, { sy: 0.88 }, 9);
    g.cyl(0.09, 0.15, 0.06, 0, 0.66, 0, W, {}, 7);
    g.beam([0, 0.66, 0], [0.06, 0.92, 0], 0.03, C.holzDunkel);
  });
  g.beam(polar(inner(SIMS) - 0.55, SIMS + 0.04, 3.46), polar(inner(SIMS) - 0.4, SIMS + 0.04, 3.52), 0.03, C.holzDunkel);
}
const raum: Raum<OfenState> = {
  plan: (s) => ({
    ry: ECK,
    box: { x0: -KANTE, x1: KANTE, y0: FLOOR, y1: 18.25, z0: -KANTE, z1: KANTE },
    lights: [
      // Türöffnung, eine Ecke des Kastens
      { kind: 'fenster', at: eck(0, 4.6, 12.4), size: [5.8, 7.6], ry: Math.PI - ECK, power: 0.9, on: () => lerp(0.35, 1, clamp(s().tuer)) },
      { kind: 'ofen', at: eck(0.25, 7.6, 0.05), color: 0xffa860, power: 80, on: () => glimmen(s()) },
      ...NESTER.map((a) => { const [x, , z] = polar(NEST, 0, a); return { kind: 'ofen', at: eck(x, FLOOR + 0.9, z), color: 0xff7a34, power: 4, on: () => glimmen(s()) } as const; }),
    ],
  }),
  fest, nah: () => {}, bewegt: [],
};

/** Laufsteg rund um den Topf, Aufgang rechts hinten */
const STAIR = { low: 2.32, high: 1.42, n: 27, r0: 12.15, r1: 13.35 };
const tread = (i: number): readonly [a: number, y: number] => [lerp(STAIR.low, STAIR.high, i / (STAIR.n - 1)), lerp(FLOOR + 0.32, DECK, i / (STAIR.n - 1))];
/** Bänke als [von, bis] in Winkeln */
const BENCHES: readonly (readonly [number, number])[] = [[0.52, 1.28], [-1.24, -0.52], [-2.75, -2.05]];
const SEAT = { r: 14.45, y: 0.99 };

const rail = (g: Geo, r: number, y: number, a: number, b: number, n: number, colors: readonly number[]): void => {
  for (let i = 0; i <= n; i++) {
    const w = lerp(a, b, i / n), [x, , z] = polar(r, 0, w);
    pin(g, x, y, z, 1, colors[i % colors.length]!, 0.045);
  }
};
const ropes = (g: Geo, r: number, y: number, a: number, b: number, n: number): void => {
  for (const h of [0.5, 0.88]) {
    const p: V3[] = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) p.push(polar(r, y + h - Math.sin((k / 3) * Math.PI) * 0.09, lerp(a, b, (i + k / 3) / n)));
    p.push(polar(r, y + h, b));
    pipe(g, p, 0.03, 0xd9c7a0, { seg: 3, snow: 0.2 });
  }
};

export const ofen: Fired<OfenState> = {
  name: 'Großer Ofen',
  area: { x0: -16.7, x1: 16.7, z0: -16.7, z1: 19, top: 22.5 },
  base: (g) => {
    // Untersetzer; vorn ist ein Stück ausgebrochen, seitdem ist dort der Eingang
    const chip = 0.27, saucer = (a: number, y: number) => mix(C.ton, C.tonHell, noise2(a * 6, y + 9) * 0.6);
    spin(g, [[RIM + 0.05, FLOOR], [0, FLOOR]], C.tonDunkel, { seg: 56, snow: 0, glow: -0.03 });
    spin(g, [[14.4, -0.4], [16, 0.5], [16.5, 1.35], [16.35, 1.6], [15.7, 1.6], [RIM, 1.4], [RIM, FLOOR]], 0, { from: chip, to: TAU - chip, seg: 72, soft: true, snow: 0.55, shade: saucer });
    for (const s of [-1, 1]) {
      const p: readonly P2[] = [[14.4, -0.4], [16, 0.5], [16.5, 1.35], [16.35, 1.6], [15.7, 1.6], [RIM, 1.4], [RIM, FLOOR], [14.5, FLOOR - 0.45]];
      put(g, flat(p), 0, 0, 0, C.tonHell, { ry: s * chip - Math.PI / 2, snow: 0 });
      put(g, flat(p.map(([x, y]): P2 => [-x, y])), 0, 0, 0, C.tonHell, { ry: s * chip + Math.PI / 2, snow: 0 });
    }
    arc(g, 14.4, RIM + 0.05, -0.4, FLOOR - 0.01, -chip, chip, C.tonHell, { snow: 0.2 });
    // Rampe aus einer Scherbe
    put(g, plate([[15.1, -0.3], [18.8, -0.3], [18.8, 0.02], [15.1, FLOOR + 0.02]], 6.4), 3.2, 0, 0, C.tonHell, { ry: -Math.PI / 2, snow: 0.25 });
    // Füße unter dem Topf: Licht dringt ringsum heraus
    for (const a of ISLE) g.at(0, 0, 0, a, () => {
      g.box(2.2, FOOT - FLOOR + 0.12, 2.1, 0, FLOOR - 0.1, 11.1, C.ziegel, DRY);
      g.box(1.9, 0.5, 0.95, 0, FLOOR - 0.1, 12.6, C.ziegel, DRY);
    });
    // Topf
    const hot = { snow: 0, glow: -0.045 };
    shell(g, [[10.7, FOOT], [11.9, FOOT]], 11.6, wall, clay, hot);
    shell(g, steps(5, FOOT, LEDGE - 0.12).map((y): P2 => [wall(y), y]), 11.6, wall, clay, hot);
    shell(g, [[wall(LEDGE - 0.12), LEDGE - 0.12], [11.2, LEDGE], [10.1, LEDGE]], 11.6, wall, clay, { snow: 0, glow: -0.03 });
    shell(g, [...steps(12, LEDGE, NECK).map((y): P2 => [wall(y), y]), [6.95, 18.95], [6.6, PLATEAU]], 11.6, wall, clay, hot);
    spin(g, [[6.72, PLATEAU], [2.5, PLATEAU], [2.45, 19.34], [2.05, 19.34], [2, 18.2]], 0, { seg: 40, snow: 0, glow: -0.05, shade: (a, y) => clay(a, y + 0.4) });
    // Vorbau der Ofentür
    put(g, plate([...arch(3.95, 0.3), ...arch(DOOR.half, 0.3).reverse()], 4.3), 0, 0, 8.3, C.tonDunkel, { snow: 0.15, glow: -0.02 });
    // Laufsteg
    const r0 = wall(DECK) - 0.15;
    spin(g, [[r0, DECK - 0.2], [11.5, DECK - 0.2], [11.5, DECK], [r0, DECK]], C.holz, { seg: 48, snow: 0.45 });
    for (let i = 0; i < 20; i++) {
      const a = ((i + 0.5) / 20) * TAU;
      g.beam(polar(wall(8.2) - 0.05, 8.2, a), polar(11.2, DECK - 0.24, a), 0.13, C.holzDunkel, DRY);
    }
    // Treppe entlang der Wand
    for (let i = 0; i < STAIR.n; i++) {
      const [a, y] = tread(i), r = (STAIR.r0 + STAIR.r1) / 2;
      g.box(0.56, 0.12, STAIR.r1 - STAIR.r0, ...polar(r, y - 0.12, a) as [number, number, number], C.holz, { ry: a, snow: 0.35 });
    }
    for (const r of [STAIR.r0 + 0.06, STAIR.r1 - 0.06]) pipe(g, steps(14, 0, STAIR.n - 1).map((i): V3 => { const [a, y] = tread(i); return polar(r, y - 0.24, a); }), 0.1, C.holzDunkel, { seg: 5, snow: 0 });
    for (const i of [7, 14, 21, 26]) for (const r of [STAIR.r0 + 0.06, STAIR.r1 - 0.06]) { const [a, y] = tread(i), [x, , z] = polar(r, 0, a); g.cyl(0.09, 0.09, y - 0.3 - FLOOR, x, FLOOR, z, C.holzDunkel, DRY, 6); }
    arc(g, 11.4, STAIR.r1, DECK - 0.195, DECK - 0.005, 1.2, STAIR.high - 0.01, C.holz, { snow: 0.35 });
    // Wärmebänke: gebogene Tonscherben auf Ziegeln
    for (const [a, b] of BENCHES) {
      arc(g, 13.8, 15.1, SEAT.y - 0.18, SEAT.y, a, b, C.tonHell, { snow: 0, seg: 12 });
      for (const w of steps(3, a + 0.06, b - 0.06)) { const [x, , z] = polar(14.4, 0, w); g.box(0.5, 0.34, 0.9, x, FLOOR - 0.02, z, C.ziegel, { ry: w, snow: 0 }); }
    }
  },
  schrift: (g) => {
    // Längere Wörter werden kleiner, damit links und rechts ein Rand bleibt.
    const wort = t('FROSTFEST');
    print(g, wort, 0.72 * Math.min(1, 8.5 / wort.length), 0.1, (x, y) => tag(x, y + 0.02, 0.06), C.tinte);
  },
  detail: (g) => {
    // Keilsteine; der Schlussstein trägt einen Stern
    for (let i = 0; i < 15; i++) {
      const a = ((i + 0.5) / 15) * Math.PI, key = i === 7, h = Math.PI / 30 - 0.012, p = ([[3.14, -h], [key ? 4.25 : 3.98, -h], [key ? 4.25 : 3.98, h], [3.14, h]] as const).map(([r, w]): P2 => [Math.cos(a + w) * r, DOOR.spring + Math.sin(a + w) * r]);
      put(g, plate(p, key ? 0.2 : 0.1), 0, 0, 12.6, [C.ziegel, 0xa95a3a, 0x7e3a28][i % 3]!, { snow: 0 });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.box(0.78, 0.56, 0.12, s * 3.545, 0.62 + i * 0.6, 12.63, [0xa95a3a, C.ziegel, 0x7e3a28][(i + (s > 0 ? 1 : 0)) % 3]!, DRY);
    put(g, plate(star(0.36), 0.05), 0, DOOR.spring + 3.68, 12.8, C.messing, { snow: 0, glow: -0.08 });
    // Erhabene Ränder der ausgestochenen Sterne
    for (const [a, y, r] of STARS) onWall(g, plate(star(r * 1.22, 0.53), 0.16, [star(r, 0.5)]), a, y, -0.06, C.tonHell, DRY);
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; onWall(g, plate(circle(0.3, 0, 0, 12), 0.12, [circle(0.2, 0, 0, 12)]), a, 17.1, -0.03, C.tonHell, DRY); }
    // Haarrisse, sorgfältig geklammert
    for (const [a0, y0, w] of [[0.42, 11.2, 0.05], [2.7, 12.5, -0.06], [-1.15, 11, 0.07]] as const) {
      let p: V3 = polar(wall(y0) + 0.01, y0, a0);
      for (let i = 1; i <= 7; i++) {
        const y = y0 + i * 0.62, a = a0 + w * (i * 0.5 + (i % 2 ? 0.7 : 0)), q = polar(wall(y) + 0.01, y, a);
        g.beam(p, q, 0.035, C.russ, DRY);
        if (i % 3 === 2) { const m = polar(wall(y - 0.3) + 0.06, y - 0.3, a - 0.03 * Math.sign(w)); g.beam([m[0] - Math.cos(a) * 0.32, m[1], m[2] + Math.sin(a) * 0.32], [m[0] + Math.cos(a) * 0.32, m[1] + 0.1, m[2] - Math.sin(a) * 0.32], 0.045, C.stahl, DRY); }
        p = q;
      }
    }
    // Preisschild. Die Siedlung hält es für einen Feiertag.
    grid(g, steps(10, -2.7, 2.7), steps(3, -1.1, 1.1), (x, y) => tag(x, y, 0.03), C.papier, DRY);
    grid(g, steps(10, -2.7, 2.7), [0.62, 1.1], (x, y) => tag(x, y, 0.05), 0x2f6fa8, DRY);
    for (let i = 0; i < 16; i++) { const x = 0.7 + i * 0.11; if ((i * 5) % 7 !== 3) grid(g, [x, x + 0.045 + ((i * 3) % 4) * 0.012], [-0.95, -0.52], (u, v) => tag(u, v, 0.06), C.tinte, DRY); }
    for (let i = 0; i < 3; i++) { const w = (i * Math.PI) / 3; grid(g, [-0.24, 0.24], [-0.025, 0.025], (u, v) => tag(-2.1 + Math.cos(w) * u - Math.sin(w) * v, -0.72 + Math.sin(w) * u + Math.cos(w) * v, 0.06), 0x2f6fa8, DRY); }

    // Laufsteg: Fugen, Geländer aus Stecknadeln
    for (let i = 0; i < 80; i++) { const a = (i / 80) * TAU; put(g, flat(bar(-0.02, -0.98, 0.02, 0.98)), ...polar(10.45, DECK + 0.01, a) as [number, number, number], C.balken, { ry: a, rx: -Math.PI / 2, snow: 0 }); }
    const heads = [0xc8302a, C.creme, 0x3f78b8, C.creme, 0xd6a244, C.creme];
    rail(g, 11.3, DECK, STAIR.high + 0.02, TAU + 1.2, 32, heads);
    ropes(g, 11.3, DECK, STAIR.high + 0.02, TAU + 1.2, 32);
    rail(g, 13.2, DECK, 1.2, STAIR.high, 1, heads);
    ropes(g, 13.2, DECK, 1.2, STAIR.high, 2);
    for (let i = 2; i < STAIR.n - 1; i += 3) { const [a, y] = tread(i), [x, , z] = polar(13.22, 0, a); pin(g, x, y, z, 1, heads[i % 6]!, 0.045); }
    pipe(g, steps(16, 2, STAIR.n - 2).map((i): V3 => { const [a, y] = tread(i); return polar(13.22, y + 0.85, a); }), 0.03, 0xd9c7a0, { seg: 4, snow: 0.2 });

    // Leiter zur Klappe
    const la = -1.17, foot = (s: number, y: number): V3 => { const p = polar(wall(y) + 0.34, y, la); return [p[0] + Math.cos(la) * s, y, p[2] - Math.sin(la) * s]; };
    for (const s of [-0.36, 0.36]) g.beam(foot(s, DECK), foot(s, 18.9), 0.05, C.holzDunkel, DRY), g.beam(foot(s, 18.9), [foot(s, 18.9)[0] * 0.9, 20.05, foot(s, 18.9)[2] * 0.9], 0.05, C.messing, DRY);
    for (let i = 0; i < 20; i++) g.beam(foot(-0.36, DECK + 0.35 + i * 0.44), foot(0.36, DECK + 0.35 + i * 0.44), 0.035, C.holz, DRY);
    rail(g, 6.2, PLATEAU, la + 0.13, la + TAU - 0.13, 17, heads);
    ropes(g, 6.2, PLATEAU, la + 0.13, la + TAU - 0.13, 17);
    // Bock, in dem der Knopf hängt, dahinter Rußmanns Besen
    for (const s of [-1, 1]) { g.box(0.24, 0.75, 0.5, s * 0.9, PLATEAU, -2.95, C.eisen, { snow: 0.2 }); g.beam([s * 0.9, 19.62, -2.62], [s * 0.9, 19.62, -3.28], 0.08, C.messing, DRY); }
    g.beam([-1.1, 19.62, -2.85], [1.1, 19.62, -2.85], 0.09, C.messing, DRY);
    g.beam([3.6, PLATEAU, -3.4], [4.3, 21, -4.1], 0.04, C.holz, DRY);
    g.cone(0.26, 0.6, 3.6, PLATEAU, -3.4, 0xc9a45c, { snow: 0, rz: -0.2 }, 8);

    // Rußmanns Posten auf dem Steg: Guckloch, Hocker, Kakao, Post aus der Feuerwache
    g.at(0, 0, 0, -0.42, () => {
      const r = wall(11.3);
      pipe(g, steps(16).map((i): V3 => { const w = (i / 16) * TAU, u = Math.sin(w) * 0.36; return [Math.cos(w) * 0.36, 11.3 + u * Math.cos(TILT), r + 0.05 - u * Math.sin(TILT)]; }), 0.09, C.messing, { seg: 6, snow: 0 });
      g.cyl(0.3, 0.26, 0.1, -0.1, DECK + 0.42, 10.75, C.rot, DRY, 12);
      for (const [x, z] of [[-0.2, 0.15], [0.2, 0.15], [0, -0.2]] as const) g.beam([x - 0.1 + x * 0.3, DECK, 10.75 + z * 1.3], [x - 0.1, DECK + 0.44, 10.75 + z], 0.03, C.holzDunkel, DRY);
      g.box(0.62, 0.55, 0.5, 0.75, DECK, 10.1, C.holz, { snow: 0, ry: 0.2 });
      mug(g, 0.62, DECK + 0.55, 10.2, C.email);
      g.ball(0.05, 0.6, DECK + 0.77, 10.2, 0xffffff, DRY, 6);
      g.ball(0.05, 0.66, DECK + 0.77, 10.24, 0xffffff, DRY, 6);
      put(g, plate(bar(-0.65, -0.45, 0.65, 0.45), 0.05), -1.4, 11.4, wall(11.4) + 0.12, C.kork, { snow: 0, rx: -TILT });
      for (const [i, [x, y, w]] of ([[-0.35, 0.12, 0.1], [0.08, 0.16, -0.12], [0.36, -0.12, 0.18], [-0.2, -0.2, -0.06]] as const).entries()) {
        const z = wall(11.4) + 0.185 - y * 0.25 + i * 0.004;
        put(g, flat(bar(-0.17, -0.13, 0.17, 0.13)), -1.4 + x, 11.4 + y, z, C.papier, { snow: 0, rx: -TILT, rz: w });
        put(g, flat(circle(0.035, 0, 0, 7)), -1.4 + x, 11.4 + y - 0.02, z + 0.02, i % 2 ? C.russ : C.rot, { snow: 0, rx: -TILT });
      }
    });

    // Vor dem Feuer: Kanne und Tassen auf dem warmen Fuß, Pantoffeln, Decken, Kissen
    for (const [k, a] of ISLE.entries()) if (k !== 1) g.at(0, 0, 0, a, () => {
      const y = FLOOR + 0.4;
      spin(g, [[0.26, 0], [0.34, 0.1], [0.3, 0.42], [0.16, 0.52], [0.05, 0.56], [0.05, 0.62]], [C.petrol, 0, C.rot, C.emailBlau][k]!, { at: [-0.35, y, 12.65], seg: 12, soft: true, snow: 0 });
      g.beam([-0.1, y + 0.2, 12.65], [0.12, y + 0.42, 12.65], 0.045, C.creme, DRY);
      loop(g, 0.2, 0.025, -0.35, y + 0.52, 12.65, C.eisen);
      mug(g, 0.45, y, 12.55, C.creme);
      mug(g, 0.72, y, 12.8, C.rot);
    });
    const blankets = [[0.62, 0x7c3b4a, 0xe0b088], [1.12, 0x3c5a72, 0xd9cfb4], [-0.7, 0x5e6b3c, 0xe6d6a8], [-1.1, 0xa8562e, 0xf0dcb0], [-2.35, 0x4c4a78, 0xd8c8d8]] as const;
    for (const [a, c, d] of blankets) grid(g, steps(6, a - 0.04, a + 0.04), [0, 0.2, 0.75, 1.05, 1.1, 1.14, 1.5], (w, v) => {
      const over = clamp((v - 1.05) * 4), r = lerp(15.32, 13.76, clamp(v / 1.1)), drop = v > 1.1 ? (v - 1.1) * 1 : 0;
      return polar(v > 1.1 ? 13.75 - Math.sin(w * 90) * 0.02 : r, (v < 0.1 ? 1.3 : SEAT.y + 0.045) - drop + Math.sin(w * 60 + v * 5) * 0.012 * (1 - over), w);
    }, c, { snow: 0, both: true, cell: (i, j) => ((i + j) % 2 ? c : d) });
    for (const [a, c] of [[0.86, C.rot], [-0.9, C.petrol], [-2.6, 0xd6a244]] as const) g.ball(0.33, ...polar(14.6, SEAT.y + 0.12, a) as [number, number, number], c, { snow: 0, sy: 0.45 }, 9);
    for (const [a, c] of [[0.36, 0xc8302a], [0.41, 0xc8302a], [-0.37, 0x3f78b8], [-0.42, 0x3f78b8], [-0.47, 0x6d7f4a], [-0.52, 0x6d7f4a]] as const) {
      const [x, y, z] = polar(13.6, FLOOR, a);
      g.ball(0.13, x, y + 0.04, z, c, { snow: 0, sy: 0.6, sz: 1.7 }, 7);
      g.ball(0.075, x, y + 0.13, z + 0.12, C.creme, DRY, 6);
    }
    // Topflappen am Haken: der größte der Welt
    for (const s of [-1, 1]) {
      g.beam([s * 4.35, 4.6, 12.1], [s * 4.35, 4.55, 12.55], 0.04, C.eisen, DRY);
      grid(g, steps(6, -0.6, 0.6), steps(6, -0.6, 0.6), (x, y) => [s * 4.35 + (x - y) * 0.707, 3.72 + (x + y) * 0.707, 12.5 + Math.sin(x * 5) * 0.03], 0, { snow: 0, both: true, cell: (i, j) => (i === 0 || j === 0 || i === 5 || j === 5 ? C.creme : (i + j) % 2 ? 0xc8302a : 0xe0b088) });
    }
    // Schmelzwasserpfütze am Rand und ein Eimerchen, falls Löschke doch einmal kommt
    g.at(...polar(14.3, FLOOR + 0.012, 1.62) as [number, number, number], 1.62, () => put(g, flat(Array.from({ length: 14 }, (_, i): P2 => { const w = (i / 14) * TAU, q = 0.75 + noise2(i * 3.1, 4) * 0.4; return [Math.cos(w) * q * 1.3, Math.sin(w) * q * 0.7]; })), 0, 0, 0, 0x7fa3b4, { snow: 0, rx: -Math.PI / 2 }));
    spin(g, [[0.16, 0], [0.24, 0.42], [0.22, 0.42], [0.2, 0.3]], C.emailBlau, { at: polar(12.6, FLOOR, 0.4), seg: 12, snow: 0 });
    // Schnee, der sich auf den kalten Rand traut, tropft
    for (let i = 0; i < 30; i++) { const a = 0.4 + (i / 30) * (TAU - 0.8), [x, , z] = polar(16.42, 0, a); icicle(g, x, 1.36, z, 0.16 + ((i * 7) % 5) * 0.06); }
  },
  parts: [
    {
      name: 'glut', at: [0, 0, 0],
      draw: (g) => {
        g.snow = 0;
        // Rand des Abzugslochs: von oben ein warmer Ring
        spin(g, [[1.99, 18.15], [1.99, 19.3]], 0, { seg: 32, flip: true, glow: -1.1, shade: (_a, y) => mix(0xff9a40, 0x9a3416, (y - 18.15) / 1.15) });
        // Glutnester auf dem Boden
        const r = makeRng(77);
        for (const w of NESTER) for (let k = 0; k < 11; k++) { const q = Math.sqrt(k / 11) * 0.95, u = k * 2.4, [x, , z] = polar(NEST, 0, w); g.ball(r.range(0.17, 0.3), x + Math.cos(u) * q * 1.2, FLOOR + 0.08 + (1 - q) * 0.3, z + Math.sin(u) * q, k % 4 === 3 ? 0x2a1a16 : [0xff7a2a, 0xd8481a, 0xff9a40][k % 3]!, { glow: k % 4 === 3 ? 0 : -0.95, sy: 0.7, ry: k }, 5); }
        // Wachs, zur Mitte hin flüssig
        spin(g, [[4.26, 3.3], [3.4, 3.38], [3.15, 3.24]], 0xffd9a0, { seg: 40, soft: true, glow: -0.8 });
        spin(g, [[3.15, 3.24], [1.3, 3.24], [0, 3.24]], 0, { seg: 40, soft: true, glow: FIRE, shade: (_a, _y, r) => mix(0xffc268, 0xf08a34, r / 3.15) });
        pipe(g, [[0, 3.2, 0], [0, 3.8, 0], [0.12, 4.3, 0.03], [0.3, 4.6, 0.05]], 0.13, 0x3a1c12, { seg: 6, glow: -0.6, caps: true });
        // Sterne, Luftlöcher, Guckloch: außen aufgesetzte Glutfelder
        const spark = (r: number) => (o: THREE.BufferGeometry) => { const p = o.getAttribute('position'), c: number[] = []; for (let i = 0; i < p.count; i++) c.push(...mix(0xffb052, 0xe8501c, Math.hypot(p.getX(i), p.getY(i)) / r).toArray()); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return o; };
        const fan = (p: readonly P2[]) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((q, i) => { const n = p[(i + 1) % p.length]!; return [0, 0, 0, n[0], n[1], 0, q[0], q[1], 0]; }), 3)); o.computeVertexNormals(); return o; };
        for (const [a, y, r] of STARS) onWall(g, spark(r)(fan(star(r * 1.03))), a, y, 0.045, 0xffffff, { glow: -1.15 });
        for (let i = 0; i < 12; i++) onWall(g, spark(0.4)(flat(circle(0.22, 0, 0, 10))), ((i + 0.5) / 12) * TAU, 17.1, 0.035, 0xffffff, { glow: FIRE });
        onWall(g, spark(0.7)(flat(circle(0.34, 0, 0, 14))), -0.42, 11.3, 0.04, 0xffffff, { glow: FIRE });
      },
    },
    {
      name: 'flamme', at: [0.25, 4.1, 0.05],
      draw: (g) => {
        g.snow = 0;
        spin(g, steps(22).map((i): P2 => { const t = i / 22; return [1.2 * Math.sin(Math.PI * t ** 0.62) ** 0.9 * (1 - 0.25 * t) + 0.04 * (1 - t), 5.9 * t]; }), 0, { seg: 20, soft: true, glow: -1.45, shade: (_a, y) => (y < 1 ? mix(0x7a3a30, 0xffb046, y) : mix(0xffc865, 0xff7a26, (y - 1) / 4.9)) });
      },
    },
    ...([-1, 1] as const).map((s) => ({
      name: s < 0 ? 'tuer-links' : 'tuer-rechts', at: [s * DOOR.half, 0, DOOR.front + 0.1] as V3,
      draw: (g: Geo) => {
        g.snow = 0;
        // Umriss vom Drehpunkt zur Mitte; drei Schlitze und ein Guckloch bleiben offen
        const W = DOOR.half - 0.04, top = Array.from({ length: 9 }, (_, i): P2 => { const x = (i / 8) * W; return [x, DOOR.spring + Math.sqrt(Math.max(0, W * W - (W - x) ** 2))]; });
        const out = [[0, FLOOR + 0.1], [W, FLOOR + 0.1], ...top.reverse()].map(([x, y]): P2 => [-s * x!, y!]), slots = [1.5, 2.5, 3.5].map((y): P2[] => bar(0.55, y, W - 0.45, y + 0.32).map(([x, q]): P2 => [-s * x, q]));
        slots.push(star(0.52, 0.5).map(([x, y]): P2 => [-s * (W * 0.56) + x, 5.7 + y]));
        put(g, plate(out, 0.16, slots), 0, 0, 0, C.eisen, { glow: -0.03 });
        for (const y of [1.1, 4.45]) { g.box(W * 0.86, 0.26, 0.08, -s * W * 0.43, y, 0.2, 0x4c555c); for (let i = 0; i < 4; i++) g.ball(0.07, -s * (0.35 + i * 0.68), y + 0.13, 0.25, C.stahl, {}, 6); }
        for (const y of [1.05, 4.4]) g.cyl(0.14, 0.14, 0.4, 0, y, 0.08, C.messing, {}, 8);
        // Griff: Holzperlen, damit sich niemand die Finger verbrennt
        g.beam([-s * (W - 0.24), 2.05, 0.42], [-s * (W - 0.24), 3.35, 0.42], 0.05, C.stahl);
        for (let i = 0; i < 4; i++) g.ball(0.17, -s * (W - 0.24), 2.25 + i * 0.3, 0.42, i % 2 ? C.creme : C.rot, {}, 8);
        for (const y of [2.05, 3.35]) g.beam([-s * (W - 0.24), y, 0.14], [-s * (W - 0.24), y, 0.42], 0.05, C.stahl);
      },
    })),
    {
      name: 'klappe', at: [0, 19.62, -2.85],
      draw: (g) => {
        // Mantelknopf mit vier Löchern: auch geschlossen sieht man, dass jemand zu Hause ist.
        const holes = [0, 1, 2, 3].map((i) => circle(0.42, Math.cos(i * Math.PI / 2 + Math.PI / 4) * 0.92, Math.sin(i * Math.PI / 2 + Math.PI / 4) * 0.92, 12));
        put(g, plate(circle(2.62, 0, 0, 32), 0.3, holes), 0, -0.24, 2.85, 0x3a4c63, { rx: -Math.PI / 2, snow: 0.12, glow: -0.02 });
        spin(g, [[2.62, -0.2], [2.95, 0], [2.95, 0.24], [2.6, 0.34], [2.25, 0.08]], 0x4a6180, { at: [0, 0, 2.85], seg: 32, soft: true, snow: 0.3, glow: -0.02 });
        for (const s of [-1, 1]) g.box(0.22, 0.2, 0.7, s * 0.6, -0.1, 0.1, C.eisen, DRY);
      },
    },
  ],
  pose: ({ glut, tuer, klappe, zeit }) => {
    const h = lerp(0.3, 1, smooth(0, 1, glut)), breath = 1 + 0.045 * Math.sin(zeit * 1.7) + 0.025 * Math.sin(zeit * 3.9 + 1);
    return {
      flamme: { sy: h * breath, sx: lerp(0.5, 1, glut) / Math.sqrt(breath), sz: lerp(0.5, 1, glut) / Math.sqrt(breath), rz: 0.035 * Math.sin(zeit * 0.9), rx: 0.03 * Math.sin(zeit * 1.13 + 2) },
      'tuer-links': { ry: -1.75 * smooth(0, 1, tuer) }, 'tuer-rechts': { ry: 1.75 * smooth(0, 1, tuer) },
      klappe: { rx: -0.85 * smooth(0, 1, klappe) },
    };
  },
  bright: (s) => ({ glut: glimmen(s), flamme: lerp(0.55, 1, clamp(s.glut)) }),
  lamps: [
    { x: 0, y: 1.2, z: 0, r: 25, color: 0xffac70, power: 0.75 },
    { x: 0, y: 2, z: 19, r: 13, color: 0xffa566, power: 0.85 },
  ],
  lampLevel: ({ glut, tuer, zeit }) => { const b = lerp(0.12, 1, clamp(glut)) * (1 + 0.03 * Math.sin(zeit * 1.7)); return [b, b * lerp(0.15, 1, clamp(tuer))]; },
  raum,
  windows: [], signs: [],
  smokes: [[0, 20.6, 0.4]],
};

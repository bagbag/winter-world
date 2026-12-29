import { TAU, clamp } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { TRITT } from '../lage.ts';
import { grid, mix, steps } from '../../flaechen.ts';
import { C, DRY, arc, circle, flat, mug, pin, pipe, plate, pleats, polar, put, rounded, route, sparrow, spin, star, straw, type P2 } from './kit.ts';

/** Einzelstücke der Werkssiedlung: Kamine, Warmleitungen aus Trinkhalmen, Wäsche, der Verteiler. */

/* --------------------------------------------------------------- Kamine */
const plain = { parts: [], pose: () => ({}), lamps: [], windows: [], signs: [] } as const;
const POTS: readonly (readonly [y: number, k: number, turn: number])[] = [[0.35, 1.1, 0], [2.05, 1, 0.5], [3.62, 0.9, 1.3], [5.05, 0.8, 2]];
const kaminTopf: Model = {
  ...plain, name: 'Kamin aus Blumentöpfen', area: { x0: -1.4, x1: 1.4, z0: -1.4, z1: 1.4, top: 7 }, smokes: [[0, 6.8, 0]],
  base: (g) => {
    g.box(2.7, 0.45, 2.7, 0, -0.1, 0, C.ziegel);
    for (const [y, k, turn] of POTS) spin(g, [[1.12, 0], [1.08, 0.5], [0.94, 0.52], [0.72, 1.72], [0.42, 1.76]].map(([r, h]): P2 => [r! * k, h! * k]), 0, { at: [0, y, 0], seg: 18, snow: 0.5, glow: 0.03, shade: (a, h) => mix([C.ton, C.tonHell, C.ziegel, C.ton][Math.round(turn * 1.5) % 4]!, C.kalk, clamp(Math.sin(a * 2 + turn * 5) * 0.4 + h * 0.08)) });
    g.cyl(0.36, 0.36, 0.2, 0, 6.38, 0, C.russ, DRY, 12);
  },
  detail: (g) => {
    for (const [y, k, turn] of POTS) g.at(0, y + 0.95 * k, 0, turn, () => { for (let i = 0; i < 3; i++) put(g, plate(circle(0.13 * k, 0, 0, 9), 0.03), Math.sin((i / 3) * TAU) * 0.86 * k, 0, Math.cos((i / 3) * TAU) * 0.86 * k, C.russ, { ry: (i / 3) * TAU, rx: -0.18, snow: 0 }); });
    sparrow(g, 0.72, 2.32, 0.55, 0.6); sparrow(g, -0.72, 3.85, 0.4, -0.8);
    for (let i = 0; i < 7; i++) g.box(0.36, 0.2, 0.06, -1.1 + (i % 4) * 0.7, -0.02 + Math.floor(i / 4) * 0.2, 1.36, i % 2 ? 0xa95a3a : 0x7e3a28, DRY);
  },
};
const kaminRolle: Model = {
  ...plain, name: 'Kamin aus Garnrollen', area: { x0: -1.6, x1: 1.6, z0: -1.6, z1: 1.6, top: 8.4 }, smokes: [[0, 8.4, 0]],
  base: (g) => {
    g.box(2.9, 0.45, 2.9, 0, -0.1, 0, C.ziegel);
    for (let i = 0; i < 3; i++) {
      const y = 0.35 + i * 2.35;
      spin(g, [[1.22, 0], [1.22, 0.24], [0.7, 0.42]], C.holz, { at: [0, y, 0], seg: 20, snow: 0.4 });
      spin(g, [[0.98, 0.34], [1.02, 1.1], [0.98, 1.92]], [0xa8562e, 0x6d7f4a, 0x7c3b4a][i]!, { at: [0, y, 0], seg: 20, soft: true, snow: 0, glow: 0.03 });
      spin(g, [[0.7, 1.86], [1.22, 2.02], [1.22, 2.3], [0.3, 2.3]], C.holz, { at: [0, y, 0], seg: 20, snow: 0.7 });
    }
    spin(g, [[0.42, 7.4], [0.42, 8.1], [0.52, 8.15], [0.52, 8.3], [0.32, 8.3], [0.32, 7.9]], C.eisen, { seg: 14, snow: 0.4 });
  },
  detail: (g) => {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) spin(g, [[0.99, -0.08], [1.07, 0], [0.99, 0.08]], [0x8f4826, 0x5c6c3e, 0x68303e][i]!, { at: [0, 0.35 + i * 2.35 + 0.45 + j * 0.22, 0], seg: 14, soft: true, snow: 0 });
    pipe(g, route([[1.05, 4, 0.2], [1.5, 3.4, 0.5], [1.4, 1.6, 0.8], [1.9, 0.05, 1.3]], 0.4, 0.5), 0.035, 0x6d7f4a, { seg: 4, snow: 0 });
    for (let i = 0; i < 12; i++) g.beam([0.98, 0.7 + i * 0.6, -0.95], [0.98, 0.7 + i * 0.6, -1.3], 0.03, C.eisen, DRY), g.beam([0.6, 0.7 + i * 0.6, -1.3], [0.98, 0.7 + i * 0.6, -1.3], 0.03, C.eisen, DRY);
  },
};
const HALM: readonly V3[] = [[0, 0.2, 0], [0, 6.9, 0], [1.5, 7.8, 0]];
const kaminHalm: Model = {
  ...plain, name: 'Kamin aus Trinkhalmen', area: { x0: -1.5, x1: 1.9, z0: -1.5, z1: 1.5, top: 8 }, smokes: [[1.7, 8, 0]],
  base: (g) => {
    spin(g, [[1.4, -0.1], [1.4, 0.35], [1.1, 0.6], [0.5, 0.6]], C.ziegel, { seg: 12 });
    straw(g, HALM, { r: 0.42, bend: 1, a: 0xc46a2e });
    straw(g, [[-0.75, 0.2, 0.4], [-0.75, 4.8, 0.4], [-0.75, 5.3, 1.3]], { r: 0.28, bend: 0.6 });
  },
  detail: (g) => {
    pleats(g, HALM, 0.42, 1);
    pleats(g, [[-0.75, 0.2, 0.4], [-0.75, 4.8, 0.4], [-0.75, 5.3, 1.3]], 0.28, 0.6);
    for (const y of [1.6, 3.8]) g.box(1.5, 0.16, 0.12, -0.35, y, 0.45, C.stahl, { snow: 0.3, ry: -0.5 });
    g.cyl(0.36, 0.36, 0.02, -0.75, 5.35, 1.32, C.russ, { snow: 0, rx: 1 }, 10);
    sparrow(g, 1.1, 8, 0, 1.5);
    g.cyl(0.35, 0.35, 0.02, 1.5, 7.81, 0, C.russ, { snow: 0, rz: -1.03 }, 12);
  },
};
export const kamine: readonly Model[] = [kaminTopf, kaminRolle, kaminHalm];

/* --------------------------------------------------------- Warmleitung */
/** Auslenkung der Wäsche in rad; ein Vorschlag aus Wind und Zeit steht in `waescheWind`. */
export type WaescheState = { readonly a: number; readonly b: number; /** Vor Schneefall wird hereingeholt. */ readonly haengt: boolean };
export const waescheWind = (wind: number, t: number): Pick<WaescheState, 'a' | 'b'> => ({ a: (0.05 + 0.3 * wind) * Math.sin(t * 1.3) + 0.25 * wind, b: (0.05 + 0.3 * wind) * Math.sin(t * 1.3 + 0.9) + 0.22 * wind });
const PIPE_Y = 2.75, HW = 5;

const cloth = (g: Geo, x: number, w: number, front: number, back: number, r: number, paint: (i: number, j: number) => number, n = 6): void => {
  // hängt über dem Rohr: vorn hinab, oben herum, hinten hinab
  const path: P2[] = [...[1, 0.8, 0.6, 0.4, 0.2].map((k): P2 => [r + 0.02 + 0.03 * k, -front * k]), ...steps(6).map((k): P2 => { const a = (k / 6) * Math.PI; return [Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02)]; }), ...[0.25, 0.5, 0.75, 1].map((k): P2 => [-r - 0.02 - 0.03 * k, -back * k])];
  grid(g, steps(n, x - w / 2, x + w / 2), steps(path.length - 1), (u, k) => [u, path[k]![1], path[k]![0] + (path[k]![1] < 0 ? Math.sin(u * 7) * 0.035 : 0)], 0, { snow: 0, both: true, cell: paint });
};
/** Jede Ecke um `k` von der Mitte der Figur weg */
const weiter = (p: readonly P2[], k: number): P2[] => {
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  return p.map(([a, b]): P2 => [a + Math.sign(a - cx) * k, b + Math.sign(b - cy) * k]);
};
/** Kleidungsstück als flache Form, mit zwei Klammern vorn am Rohr */
const pinned = (g: Geo, x: number, p: readonly P2[], color: number, r: number, clips: readonly number[], trim?: readonly (readonly [readonly P2[], number])[]): void => {
  put(g, plate(p, 0.045), x, -r - 0.02, r + 0.02, color, DRY);
  // Besatz 5 mm über den Stoff hinaus, sonst liegen Kanten und Seiten aufeinander
  for (const [q, c] of trim ?? []) put(g, plate(weiter(q, 0.005), 0.06), x, -r - 0.02, r + 0.013, c, DRY);
  for (const k of clips) g.box(0.07, 0.24, 0.1, x + k, -r - 0.12, r + 0.045, C.holz, DRY);
};
const SOCK: readonly P2[] = [[-0.15, 0], [0.15, 0], [0.15, -0.55], [0.42, -0.72], [0.4, -0.92], [0.02, -0.95], [-0.15, -0.75]];
const UNION: readonly P2[] = [[-0.42, 0], [0.42, 0], [0.92, -0.62], [0.72, -0.78], [0.4, -0.42], [0.42, -1.72], [0.1, -1.72], [0, -0.98], [-0.1, -1.72], [-0.42, -1.72], [-0.4, -0.42], [-0.72, -0.78], [-0.92, -0.62]];
const MITT: readonly P2[] = [[-0.16, 0], [0.14, 0], [0.16, -0.24], [0.3, -0.22], [0.3, -0.36], [0.17, -0.42], [0.12, -0.62], [-0.04, -0.68], [-0.17, -0.58]];
const JUMPER: readonly P2[] = [[-0.5, 0], [-0.16, 0], [0, -0.1], [0.16, 0], [0.5, 0], [0.98, -0.72], [0.74, -0.86], [0.5, -0.5], [0.5, -1.15], [-0.5, -1.15], [-0.5, -0.5], [-0.74, -0.86], [-0.98, -0.72]];

const LOADS: Readonly<Record<'socken' | 'decken', readonly [(g: Geo, r: number) => void, (g: Geo, r: number) => void]>> = {
  socken: [
    (g, r) => {
      // Sieben Socken, drei Paare
      for (const [x, c, d] of [[-3.75, 0xc8302a, C.creme], [-3.1, 0xc8302a, C.creme], [-2.45, C.petrol, 0xe0b088], [-1.8, C.petrol, 0xe0b088]] as const) pinned(g, x, SOCK, c, r, [0], [[[[-0.15, 0], [0.15, 0], [0.15, -0.14], [-0.15, -0.14]], d], [[[0.27, -0.63], [0.42, -0.72], [0.4, -0.92], [0.24, -0.935]], d]]);
      pinned(g, -0.6, UNION, 0xc85a4a, r, [-0.35, 0.35], [[[[-0.03, -0.12], [0.03, -0.12], [0.03, -0.9], [-0.03, -0.9]], C.creme]]);
    },
    (g, r) => {
      for (const [x, c, d] of [[1, 0x6d7f4a, C.creme], [1.65, 0x6d7f4a, C.creme], [2.5, 0xd6a244, 0x7c3b4a]] as const) pinned(g, x, SOCK, c, r, [0], [[[[-0.15, 0], [0.15, 0], [0.15, -0.14], [-0.15, -0.14]], d], [[[0.27, -0.63], [0.42, -0.72], [0.4, -0.92], [0.24, -0.935]], d]]);
      for (const x of [3.35, 3.85]) pinned(g, x, MITT, C.rot, r, [0], [[[[-0.165, 0], [0.145, 0], [0.15, -0.12], [-0.165, -0.12]], C.creme]]);
    },
  ],
  decken: [
    (g, r) => {
      cloth(g, -2.9, 1.9, 1.55, 1.1, r, (i, j) => (j === 0 || j === 13 ? C.creme : (i + j) % 2 ? 0x3c5a72 : 0xd9cfb4), 8);
      pinned(g, -0.8, JUMPER, 0x5e6b3c, r, [-0.4, 0.4], [[[[-0.5, -0.5], [0.5, -0.5], [0.5, -0.62], [-0.5, -0.62]], C.creme], [[[-0.5, -0.74], [0.5, -0.74], [0.5, -0.8], [-0.5, -0.8]], C.rot], [star(0.13).map(([a, b]): P2 => [a, b - 0.3]), C.creme]]);
    },
    (g, r) => {
      cloth(g, 1.1, 0.9, 1.2, 0.8, r, (i, j) => (i === 1 || i === 4 ? C.rot : j === 1 || j === 12 ? C.rot : C.creme));
      cloth(g, 3, 1.5, 1.35, 1.35, r, (i, j) => ([0xa8562e, 0xf0dcb0, 0x7c3b4a, 0xe0b088] as const)[(i + (j >> 1)) % 4]!);
    },
  ],
};

/** Zehn Einheiten Warmleitung entlang x, Stöße bündig bei ±5. */
export function warmleitung(load: keyof typeof LOADS | 'leer'): Model<WaescheState> {
  const r = 0.34, sets = load === 'leer' ? [] : LOADS[load];
  return {
    name: `Warmleitung (${load})`, area: { x0: -HW, x1: HW, z0: -1.1, z1: 1.1, top: 3.7 },
    base: (g) => {
      straw(g, [[-HW, PIPE_Y, 0], [HW, PIPE_Y, 0]], { r, step: 0.8 });
      // Böcke aus Wäscheklammern: Sie halten das Rohr im Maul.
      for (const x of [-4.2, 4.2]) {
        for (const s of [-1, 1]) { g.beam([x, -0.1, s * 0.85], [x, 1.5, s * 0.22], 0.17, C.holz, { snow: 0 }); g.beam([x, 1.45, s * 0.24], [x, PIPE_Y + 0.3, s * 0.44], 0.15, C.holz, { snow: 0.3 }); }
        g.cyl(0.2, 0.2, 0.62, x, 1.2, 0, C.stahl, { snow: 0, rz: 0, rx: Math.PI / 2 }, 9);
      }
      // Tritt für alle, die kleiner sind als ihre Wäsche
      if (load === 'decken') g.box(0.7, TRITT.y, 0.5, TRITT.x, 0, TRITT.z, C.holz, { snow: 0.2 });
    },
    detail: (g) => {
      for (const x of [-HW + 0.08, HW - 0.08]) ringX(g, x, r);
      for (const x of [-4.2, 4.2]) for (let k = 0; k < 4; k++) ringX(g, x - 0.18 + k * 0.12, 0.2, 1.51, C.stahl, 0.03, 8);
      const birds = load === 'leer' ? [-2.4, -2, -1.62, 0.9, 2.6] : load === 'socken' ? [0.1, 0.45, 4.6] : [-4.6, 0.2, 2];
      birds.forEach((x, i) => sparrow(g, x, PIPE_Y + r - 0.02, 0, [0.2, -0.3, 0.1, 2.9, -0.2, 0.5, -0.5][i % 7]!));
      if (load === 'leer') {
        // Wärmeplatz: ein Brett unter dem Rohr, zwei Kissen, vergessener Kakao
        g.box(3, 0.12, 0.7, 0.2, 0.44, 0.75, C.holz, { snow: 0 });
        for (const x of [-1, 1.4]) g.box(0.18, 0.46, 0.6, x, 0, 0.75, C.ziegel, DRY);
        for (const [x, c] of [[-0.6, C.rot], [0.5, 0x3c5a72]] as const) g.ball(0.32, x, 0.6, 0.75, c, { snow: 0, sy: 0.4 }, 8);
        mug(g, 1.45, 0.56, 0.75, C.creme);
      } else {
        g.at(-1.6, 0, 1, 0.3, () => {
          spin(g, [[0.38, 0], [0.5, 0.42], [0.46, 0.42], [0.4, 0.2], [0, 0.2]], 0xc9a45c, { seg: 14, snow: 0.1 });
          for (let i = 0; i < 6; i++) g.ball(0.17, Math.cos(i * 1.1) * 0.2, 0.36 + (i % 2) * 0.07, Math.sin(i * 1.1) * 0.2, [C.creme, C.rot, 0x3c5a72, C.creme, 0x6d7f4a, 0xe0b088][i]!, { snow: 0, sy: 0.6 }, 6);
        });
      }
      // Am Stoß tropft es, darum steht dort ein Topf
      spin(g, [[0.16, 0], [0.22, 0.3], [0.24, 0.3], [0.2, 0.22], [0, 0.22]], C.ton, { at: [4.75, 0, 0.1], seg: 10, snow: 0 });
    },
    parts: sets.map((draw, i) => ({ name: `waesche-${i ? 'b' : 'a'}`, at: [0, PIPE_Y, 0] as V3, draw: (g: Geo) => draw(g, r + 0.02) })),
    pose: ({ a, b, haengt }): Record<string, Pose> => ({ 'waesche-a': { rx: -a, show: haengt }, 'waesche-b': { rx: -b, show: haengt } }),
    lamps: [], windows: [], signs: [], smokes: [],
  };
}
/** Muffe um ein Rohr entlang x */
function ringX(g: Geo, x: number, r: number, y = PIPE_Y, color: number = C.messing, t = 0.09, seg = 12): void {
  const p: readonly P2[] = [[r, -t], [r + t, 0], [r, t]];
  grid(g, steps(seg, 0, TAU), [2, 1, 0], (a, k) => [x + p[k]![1], y + Math.sin(a) * p[k]![0], Math.cos(a) * p[k]![0]], color, { snow: 0, closed: true });
}

/* ----------------------------------------------------------- Rohrbogen */
const HOOP: readonly V3[] = [[-HW, PIPE_Y, 0], [-3.9, PIPE_Y, 0], [-3.9, 6.2, 0], [3.9, 6.2, 0], [3.9, PIPE_Y, 0], [HW, PIPE_Y, 0]];
/** Überführung über Weg oder Straße: 6,8 breit und 5,7 hoch frei. Passt an die Enden der Warmleitung. */
export const rohrbogen: Model = {
  ...plain, name: 'Rohrbogen', area: { x0: -HW, x1: HW, z0: -0.7, z1: 0.7, top: 7.2 }, smokes: [],
  lamps: [{ x: 0, y: 5.2, z: 0, r: 7, color: C.warm, power: 0.8 }],
  base: (g) => {
    straw(g, HOOP, { r: 0.34, bend: 0.75 });
    for (const s of [-1, 1]) { g.box(0.8, 1.9, 0.8, s * 3.9, -0.1, 0, C.ziegel, DRY); g.box(1, 0.2, 1, s * 3.9, 1.8, 0, C.tonHell, { snow: 0.4 }); g.cyl(0.22, 0.28, 0.75, s * 3.9, 1.9, 0, C.eisen, DRY, 8); }
  },
  detail: (g) => {
    pleats(g, HOOP, 0.34, 0.75);
    for (const s of [-1, 1]) for (let j = 0; j < 6; j++) for (const f of [-1, 1]) for (let i = 0; i < 2; i++) g.box(0.34, 0.24, 0.05, s * 3.9 - 0.2 + i * 0.4 - (j % 2 ? 0.05 : -0.05), 0.02 + j * 0.3, f * 0.41, (i + j) % 2 ? 0xa95a3a : 0x7e3a28, DRY);
    // Laterne: Glöckchen mit Licht
    g.beam([0, 5.9, 0], [0, 5.45, 0], 0.025, C.eisen, DRY);
    spin(g, [[0.36, 4.98], [0.4, 4.94], [0.28, 5.2], [0.16, 5.42], [0, 5.46]], 0xe2b64c, { seg: 14, soft: true, both: true, snow: 0.2, glow: 0.15 });
    g.ball(0.14, 0, 4.98, 0, C.warm, { snow: 0, glow: 1.8 }, 8);
    [-2.6, -2.25, -1.3, 1.7, 2.1].forEach((x, i) => sparrow(g, x, 6.52, 0, [0.3, -0.2, 3.3, 0.1, -0.4][i]!));
    // Höhenangabe, gemessen mit dem Bäcker
    g.at(3.9, 1.3, 0.46, 0, () => { put(g, plate(rounded(0.62, 0.62, 0.1), 0.04), 0, 0, 0, C.creme, DRY); put(g, flat([[-0.13, -0.24], [0.13, -0.24], [0.09, 0.02], [-0.09, 0.02]]), 0, 0, 0.05, C.tinte, DRY); put(g, flat(circle(0.075, 0, 0.09, 9)), 0, 0, 0.05, C.tinte, DRY); put(g, flat(circle(0.1, 0, 0.2, 9)), 0, 0, 0.055, C.rot, DRY); });
  },
};

/* ------------------------------------------------------------ Verteiler */
const WHEELS: readonly (readonly [a: number, y: number, c: number])[] = [[0, 2.5, C.rot], [Math.PI / 2, 2.05, 0x3f78b8], [Math.PI, 2.5, C.petrol], [-Math.PI / 2, 2.05, 0xd6a244]];
/** Rohr auf der Dose, vom Deckel aus gerechnet. Es bläst mit den Kaminen, deshalb steht es in kaminbild.ts. */
export const dosenrohr = (g: Geo): void => pipe(g, route([[-0.6, 0, 0], [-0.6, 1.3, 0], [0.35, 1.8, 0]], 0.5, 1), 0.22, C.messing, { seg: 9, caps: true, snow: 0.3 });
export type VerteilerState = { /** Druck 0 … 1 */ readonly druck: number; /** Stellung der Räder in rad */ readonly rad: number; /** Was ein Tipp je Rad dazudreht */ readonly dreh: readonly number[] };
/** Mitte der Siedlung: Eine Konservendose verteilt Wärme in vier Richtungen. Anschlüsse bei ±5 auf x und z, wie die Warmleitung. */
export const verteiler: Model<VerteilerState> = {
  name: 'Verteiler', area: { x0: -HW, x1: HW, z0: -HW, z1: HW, top: 6.6 },
  base: (g) => {
    spin(g, [[2.9, -0.1], [2.9, 0.3], [2.7, 0.4], [0, 0.4]], C.ziegel, { seg: 24, snow: 0.2 });
    // Gewellte Dose mit Etikett
    spin(g, [[1.7, 0.4], [1.78, 0.5], [1.7, 0.6], [1.7, 1], [1.74, 1.06], [1.7, 1.12]], C.alu, { seg: 28, snow: 0, glow: 0.03 });
    spin(g, [[1.72, 1.12], [1.72, 3.7]], 0x7c3b4a, { seg: 28, snow: 0, glow: 0.05 });
    spin(g, [[1.7, 3.7], [1.74, 3.76], [1.7, 3.82], [1.7, 4.2], [1.8, 4.3], [1.72, 4.4], [1.55, 4.3], [0, 4.3]], C.alu, { seg: 28, snow: 0.8 });
    WHEELS.forEach(([a], i) => g.at(0, 0, 0, a - Math.PI / 2, () => straw(g, [[1.6, PIPE_Y, 0], [HW, PIPE_Y, 0]], { r: 0.34, a: i % 2 ? C.petrol : 0xc46a2e })));
  },
  detail: (g) => {
    // Etikett: Suppe steht drauf, Wärme ist drin
    for (const a of [0.75, -2.4]) {
      const on = (x: number, y: number, o = 0.03): V3 => polar(1.72 + o, 2.45 + y, a + x / 1.72);
      grid(g, steps(8, -0.95, 0.95), [-0.85, 0.85], (x, y) => on(x, y, 0.02), C.creme, DRY);
      grid(g, steps(6, -0.6, 0.6), [-0.45, -0.05], (x, y) => on(x * (y < -0.2 ? 0.7 : 1), y), C.rot, DRY);
      for (const s of [-0.3, 0, 0.3]) for (let k = 0; k < 4; k++) grid(g, [0, 0.07], [0, 0.16], (x, y) => on(s + x + Math.sin(k * 1.8 + (y ? 1.8 : 0)) * 0.06, 0.05 + k * 0.15 + y), 0xc46a2e, DRY);
    }
    for (const y of [1.12, 3.68]) spin(g, [[1.735, -0.05], [1.735, 0.05]], 0xd6a244, { at: [0, y, 0], seg: 28, snow: 0 });
    for (const [a] of WHEELS) g.at(0, 0, 0, a, () => { for (const z of [2.2, 4.85]) spinZ(g, z, 0.34); g.beam([0, PIPE_Y + 0.3, 3.1], [0, PIPE_Y + 0.85, 3.1], 0.07, C.messing, DRY); });
    // Druckuhr
    g.at(0, 0, 0, Math.PI / 4, () => { g.beam([0, 3.4, 1.6], [0, 3.4, 2.05], 0.1, C.messing, DRY); g.cyl(0.52, 0.52, 0.16, 0, 3.32, 2.1, C.messing, { snow: 0, rx: Math.PI / 2 }, 18); put(g, flat(circle(0.44, 0, 0, 18)), 0, 3.4, 2.19, C.creme, DRY); for (let i = 0; i < 9; i++) { const w = Math.PI * 1.2 - (i / 8) * Math.PI * 1.4; put(g, flat([[0.3, -0.018], [0.4, -0.018], [0.4, 0.018], [0.3, 0.018]]), 0, 3.4, 2.2, i > 6 ? C.rot : C.tinte, { snow: 0, rz: w }); } });
    // Rundbank auf dem warmen Sockel
    for (let k = 0; k < 4; k++) { const a = k * (Math.PI / 2) + 0.42; arc(g, 2.05, 2.62, 0.76, 0.86, a, a + 0.74, C.holz, { snow: 0, seg: 5 }); for (const b of [a + 0.08, a + 0.66]) g.box(0.12, 0.38, 0.4, ...polar(2.34, 0.4, b) as [number, number, number], C.holzDunkel, { ry: b, snow: 0 }); }
    pin(g, 1.2, 4.3, -0.9, 0.7, C.rot);
    sparrow(g, 0.7, 4.3, 0.5, 0.7); sparrow(g, 1.05, 4.3, 0.15, 1.1); sparrow(g, -0.9, 4.3, 0.9, -0.6, 0.8);
  },
  parts: [
    ...WHEELS.map(([a, , c], i) => ({
      name: `rad-${i}`, at: polar(3.1, PIPE_Y + 0.85, a),
      draw: (g: Geo) => {
        // Kronkorken als Handrad
        g.snow = 0.2;
        spin(g, [[0.52, -0.16], [0.44, 0.02], [0.32, 0.08], [0, 0.08]], c, { seg: 42, wave: (w) => 1 + 0.05 * Math.cos(w * 21) });
        put(g, flat(star(0.2)), 0, 0.09, 0, C.creme, { rx: -Math.PI / 2, snow: 0 });
      },
    })),
    { name: 'zeiger', at: [Math.sin(Math.PI / 4) * 2.215, 3.4, Math.cos(Math.PI / 4) * 2.215] as V3, draw: (g) => put(g, flat([[-0.08, -0.03], [0.34, 0], [-0.08, 0.03]]), 0, 0, 0, C.rot, DRY) },
  ],
  pose: ({ druck, rad, dreh }) => ({ ...Object.fromEntries([1, -0.7, 0.4, -1].map((k, i) => [`rad-${i}`, { ry: rad * k + dreh[i]! }])), zeiger: { ry: Math.PI / 4, rz: Math.PI * 1.2 - clamp(druck) * Math.PI * 1.4 } }),
  lamps: [{ x: 2, y: 3.4, z: 2, r: 6, color: C.warm, power: 0.5 }], windows: [], signs: [], smokes: [[0.6, 6.3, 0]],
};
/** Muffe um ein Rohr entlang z */
function spinZ(g: Geo, z: number, r: number, t = 0.09): void {
  const p: readonly P2[] = [[r, -t], [r + t, 0], [r, t]];
  grid(g, steps(12, 0, TAU), steps(2), (a, k) => [Math.cos(a) * p[k]![0], PIPE_Y + Math.sin(a) * p[k]![0], z + p[k]![1]], C.messing, { snow: 0, closed: true });
}

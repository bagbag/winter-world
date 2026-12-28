/** Leiterbild der Platine in Klemmenau: Bahnen, Lötaugen und weißer Aufdruck als Linien. */
import { makeRng, noise2 } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { landRoads } from './network.ts';
import { chips, traces } from './places.ts';
import { BOARD, BOARD_RIM, boardInset } from './shapes.ts';

export const COPPER = { half: 0.5, thin: 0.16, pad: 1.05, hole: 0.42 } as const;
/** Abstand der Bahnen eines Bündels */
const LANES = [-6, -3, 0, 3, 6];
const away = (p: XZ, a: XZ, b: XZ): number => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
const toLine = (p: XZ, l: readonly XZ[]): number => l.reduce((d, q, i) => (i ? Math.min(d, away(p, l[i - 1]!, q)) : d), Infinity);
/** Parallele mit spitzen Ecken: Die Knicke bleiben 45 Grad. */
function beside(l: readonly XZ[], off: number): XZ[] {
  const n = l.slice(1).map((b, i) => { const a = l[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] as const; });
  return l.map((p, i): XZ => {
    const a = n[Math.max(0, i - 1)]!, b = n[Math.min(n.length - 1, i)]!, k = off / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}
/** Stücke einer Linie, auf denen `keep` gilt; kürzere als `least` entfallen */
export function pieces(l: readonly XZ[], keep: (p: XZ) => boolean, least = 0): XZ[][] {
  const out: XZ[][] = [];
  let run: XZ[] = [];
  const end = () => {
    run = run.filter((q, i) => !i || Math.hypot(q[0] - run[i - 1]![0], q[1] - run[i - 1]![1]) > 1e-3);
    if (run.length > 1 && run.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - run[i]![0], q[1] - run[i]![1]), 0) > least) out.push(run);
    run = [];
  };
  l.slice(1).forEach((b, i) => {
    const a = l[i]!, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const p: XZ = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (!keep(p)) end();
      // Zwischenpunkte einer Geraden zählen nicht, nur ihr laufendes Ende
      else if (k > 1 && run.length > 1) run[run.length - 1] = p;
      else run.push(p);
    }
    if (run.length) run.push(b);
  });
  end();
  return out;
}
const lines: XZ[][] = [], pads: XZ[] = [];
traces.forEach((t, i) => {
  // Trifft ein Bündel auf ein früheres, endet es davor in Lötaugen: Gekreuzte Bahnen wären ein Kurzschluss.
  for (const off of LANES) for (const p of pieces(beside(t, off), (q) => boardInset(...q) > 4 && traces.slice(0, i).every((o) => toLine(q, o) > 8.6), 1.5)) {
    lines.push(p);
    pads.push(p[0]!, p.at(-1)!);
  }
});
/** Rahmen: eine Bahn rundum, 2 Einheiten vom Rand */
const rim: XZ[] = (() => {
  const out: XZ[] = [], r = BOARD_RIM.r - 2;
  for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let k = 0; k <= 12; k++) { const w = ((a + k / 12) * Math.PI) / 2; out.push([BOARD.x + sx * BOARD_RIM.w + Math.cos(w) * r, BOARD.z + sz * BOARD_RIM.d + Math.sin(w) * r]); }
  return [...out, out[0]!];
})();
/** Felder kleiner Lötaugen, wo keine Bahn läuft */
const field = new Set<string>(), key = (x: number, z: number): string => `${x}/${z}`;
for (let x = 143.5; x < 366; x += 7) for (let z = -52.5; z < 56; z += 7)
  if (noise2(Math.floor(x / 42) * 3.1, Math.floor(z / 28) * 5.7) > 0.5 && boardInset(x, z) > 4 && traces.every((t) => toLine([x, z], t) > 9)) pads.push([x, z]), field.add(key(x, z));
/** Zwischen den Lötaugen: dünne Bahnen und Bauteile, die nur aufgedruckt sind. Eine feste Folge, damit die Platine immer dieselbe ist. */
const thin: XZ[][] = [], drawn: XZ[][] = [], labels: (readonly [text: string, x: number, z: number])[] = [];
{
  const rng = makeRng(2412);
  let count = 0;
  for (const k of field) {
    const [x, z] = k.split('/').map(Number) as [number, number], what = rng(), right = field.has(key(x + 7, z)), down = field.has(key(x, z + 7)), slant = field.has(key(x + 7, z + 7));
    // Kein Bauteil über dem Umriss eines Schaltkreises
    const open = chips.every(([cx, cz, w, d]) => Math.abs(x + 3.5 - cx) > w / 2 + 6 || Math.abs(z - 0.8 - cz) > d / 2 + 4);
    if (right && what < 0.3) {
      if (!open) continue;
      // Widerstand oder Spule: Anschluss, Kasten, Anschluss
      drawn.push([[x + 1.4, z], [x + 2, z]], [[x + 5, z], [x + 5.6, z]], [[x + 2, z - 0.7], [x + 5, z - 0.7], [x + 5, z + 0.7], [x + 2, z + 0.7], [x + 2, z - 0.7]]);
      labels.push([`${what < 0.2 ? 'R' : 'C'}${++count}`, x + 2.2, z - 2.2]);
    } else if (slant && what < 0.6) thin.push([[x, z], [x + 2, z], [x + 7, z + 5], [x + 7, z + 7]]);
    else if (down && what < 0.8) thin.push([[x, z], [x, z + 7]]);
    else if (right) thin.push([[x, z], [x + 7, z]]);
  }
}
export const thinLines: readonly (readonly XZ[])[] = thin;
export const copperLines: readonly (readonly XZ[])[] = [rim, ...lines];
export const copperPads: readonly XZ[] = pads;

/** Strichschrift für den Aufdruck, je Zeichen Züge auf einem Feld von 2 × 3 */
const GLYPHS: Readonly<Record<string, readonly (readonly XZ[])[]>> = {
  R: [[[0, 3], [0, 0], [2, 0], [2, 1.5], [0, 1.5]], [[0.8, 1.5], [2, 3]]], E: [[[2, 0], [0, 0], [0, 3], [2, 3]], [[0, 1.5], [1.6, 1.5]]], V: [[[0, 0], [1, 3], [2, 0]]],
  2: [[[0, 0], [2, 0], [2, 1.5], [0, 1.5], [0, 3], [2, 3]]], 4: [[[0, 0], [0, 1.5], [2, 1.5]], [[2, 0], [2, 3]]], 1: [[[0.4, 0.6], [1, 0], [1, 3]]], 0: [[[0, 0], [2, 0], [2, 3], [0, 3], [0, 0]]], 3: [[[0, 0], [2, 0], [2, 3], [0, 3]], [[0.5, 1.5], [2, 1.5]]], 5: [[[2, 0], [0, 0], [0, 1.5], [2, 1.5], [2, 3], [0, 3]]],
  6: [[[2, 0], [0, 0], [0, 3], [2, 3], [2, 1.5], [0, 1.5]]], 7: [[[0, 0], [2, 0], [0.8, 3]]], 8: [[[0, 0], [2, 0], [2, 3], [0, 3], [0, 0]], [[0, 1.5], [2, 1.5]]], 9: [[[2, 1.5], [0, 1.5], [0, 0], [2, 0], [2, 3], [0, 3]]], C: [[[2, 0], [0, 0], [0, 3], [2, 3]]], '.': [[[0.8, 2.7], [1.1, 3]]],
};
const text = (s: string, x: number, z: number, k: number): XZ[][] => [...s].flatMap((c, i) => (GLYPHS[c] ?? []).map((l) => l.map(([u, v]): XZ => [x + (i * 3 + u) * k, z + v * k])));
/** Neben jeder Landstraße. Strich auf einer Straße gilt dem Shader als Fahrbahnmarkierung. */
export const offRoad = ([x, z]: XZ, free = 2.9): boolean => landRoads.every((r) => r.pencil || r.path.nearest(x, z).d > free);
const clear = (p: XZ): boolean => offRoad(p) && lines.every((l) => toLine(p, l) > 1.1) && thin.every((l) => toLine(p, l) > 0.6) && pads.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.35);
/** Aufdruck: Umrisse der Schaltkreise und der Stand der Platine. Unter Straßen und Kupfer bleibt er weg. */
export const silk: readonly (readonly XZ[])[] = [
  ...chips.flatMap(([x, z, w, d]): XZ[][] => { const a = w / 2 + 2, b = d / 2 + 2; return [[[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b], [x - a, z - b]]]; }),
  ...drawn, ...labels.flatMap(([t, x, z]) => text(t, x, z, 0.36)), ...text('REV 24.12', 205, 54, 0.75),
].flatMap((l) => pieces(l, clear));

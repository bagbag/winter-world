import { TAU } from '../../core/math.ts';
import type { Form } from '../../sim/feuerwerk.ts';

/** Bilder aus Funken: Linien in einem Feld von −1 bis 1, dazu ihre Farbe. */
type P = readonly [x: number, y: number];
export type Punkt = { readonly x: number; readonly y: number; readonly c: readonly [number, number, number] };
type Zug = { readonly weg: readonly P[]; readonly c: Punkt['c']; /** Funken auf der Länge 1 */ readonly dicht?: number };

const kurve = (n: number, f: (t: number) => P): readonly P[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const bogen = (x: number, y: number, rx: number, ry: number, von = 0, bis = TAU): readonly P[] => kurve(40, (t) => [x + Math.cos(von + (bis - von) * t) * rx, y + Math.sin(von + (bis - von) * t) * ry]);

/** Setzt die Funken in gleichem Abstand, sonst zerfiele die Linie in Klumpen und Lücken. */
function setze(züge: readonly Zug[]): readonly Punkt[] {
  const out: Punkt[] = [];
  for (const { weg, c, dicht = 24 } of züge) {
    const s = [0];
    for (let i = 1; i < weg.length; i++) s.push(s[i - 1]! + Math.hypot(weg[i]![0] - weg[i - 1]![0], weg[i]![1] - weg[i - 1]![1]));
    const len = s.at(-1)!, n = Math.max(1, Math.round(len * dicht));
    let k = 0;
    for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) / n) * len;
      while (k < weg.length - 2 && s[k + 1]! < at) k++;
      const u = (at - s[k]!) / Math.max(1e-6, s[k + 1]! - s[k]!), a = weg[k]!, b = weg[k + 1]!;
      out.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, c });
    }
  }
  return out;
}

const ROT = [1, 0.1, 0.16] as const, ROSA = [1, 0.3, 0.5] as const, GOLD = [1, 0.5, 0.1] as const, GRÜN = [0.2, 1, 0.3] as const, TANNE = [0.05, 0.95, 0.2] as const, EIS = [0.3, 0.62, 1] as const, BRAUN = [0.8, 0.28, 0.06] as const, WEISS = [0.9, 0.85, 0.8] as const;
const dreh = (weg: readonly P[], a: number): readonly P[] => weg.map(([x, y]): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
/** Fünf Zacken, eine genau nach oben */
const zacken = (k: number, y0 = 0): readonly P[] => Array.from({ length: 11 }, (_, i): P => { const a = (i / 10) * TAU, r = k * (i % 2 ? 0.42 : 1); return [Math.sin(a) * r, y0 + Math.cos(a) * r]; });
/** Drei Stockwerke, jedes ragt unter dem nächsten hervor */
const ast: readonly P[] = [[0.1, 0.66], [0.38, 0.26], [0.2, 0.28], [0.58, -0.2], [0.3, -0.18], [0.8, -0.74]];
const herz = (k: number): readonly P[] => kurve(80, (t) => {
  const a = t * TAU;
  return [k * Math.sin(a) ** 3, k * (0.12 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16)];
});
/** Kopf mit Ohren in einem Zug, vom rechten Ohr unten herum zum linken und über den Scheitel zurück */
const OHR: readonly P[] = [[0.3, 0.6], [0.72, 1.04], [0.86, 0.36]];
const kopf: readonly P[] = [...OHR, ...bogen(0, -0.1, 0.95, 0.76, 0.45, -Math.PI - 0.45), ...OHR.map(([x, y]): P => [-x, y]).reverse(), [0, 0.67], [0.3, 0.6]];
export const FORMEN: Readonly<Record<Form, readonly Punkt[]>> = {
  stern: setze([{ weg: zacken(1.08), c: GOLD, dicht: 26 }, { weg: zacken(0.6), c: WEISS, dicht: 20 }]),
  flocke: setze(Array.from({ length: 6 }, (_, i): Zug[] => {
    const a = (i / 6) * TAU, z = (von: number, l: number): Zug[] => [-1, 1].map((s) => ({ weg: dreh([[0, von], [s * l * 0.8, von + l * 0.6]], a), c: EIS, dicht: 21 }));
    return [{ weg: dreh([[0, 0.05], [0, 1.04]], a), c: WEISS, dicht: 22 }, ...z(0.3, 0.24), ...z(0.6, 0.34)];
  }).flat()),
  baum: setze([
    { weg: [...ast.map(([x, y]): P => [-x, y]), ...[...ast].reverse()], c: TANNE, dicht: 25 },
    { weg: [[-0.13, -0.76], [-0.13, -1], [0.13, -1], [0.13, -0.76]], c: BRAUN, dicht: 22 },
    { weg: zacken(0.24, 0.9), c: GOLD, dicht: 26 },
    ...([[-0.12, 0.3, ROT], [0.2, -0.02, GOLD], [-0.25, -0.12, ROSA], [0.1, -0.44, ROT], [-0.42, -0.54, GOLD], [0.5, -0.56, ROSA]] as const).map(([x, y, c]): Zug => ({ weg: bogen(x, y, 0.055, 0.055), c, dicht: 22 })),
  ]),
  herz: setze([{ weg: herz(1), c: ROT, dicht: 26 }, { weg: herz(0.62), c: ROSA, dicht: 20 }]),
  katze: setze([
    { weg: kopf, c: GOLD, dicht: 25 },
    ...[-1, 1].flatMap((s): Zug[] => [
      { weg: bogen(s * 0.38, 0.14, 0.17, 0.19), c: GRÜN, dicht: 24 },
      { weg: [[s * 0.38, 0.23], [s * 0.38, 0.05]], c: WEISS, dicht: 22 },
      { weg: [[s * 0.48, 0.66], [s * 0.68, 0.84], [s * 0.74, 0.56]], c: ROSA, dicht: 20 },
      { weg: [[s * 0.42, -0.24], [s * 1.22, -0.12]], c: WEISS, dicht: 14 },
      { weg: [[s * 0.42, -0.36], [s * 1.2, -0.44]], c: WEISS, dicht: 14 },
      { weg: bogen(s * 0.14, -0.34, 0.14, 0.13, s > 0 ? -Math.PI : 0, s > 0 ? 0 : -Math.PI), c: GOLD, dicht: 22 },
    ]),
    { weg: [[-0.09, -0.16], [0.09, -0.16], [0, -0.27], [-0.09, -0.16]], c: ROSA, dicht: 26 },
  ]),
};

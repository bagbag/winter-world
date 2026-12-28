import { TAU, clamp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';

/**
 * Der Zeichenstift malt zweimal am Tag ein Bild auf den leeren Bogen und radiert es wieder aus. Ohne three.
 * Was gerade steht, folgt allein aus Tag und Stunde, deshalb stimmt es auch nach einem Zeitsprung.
 */
export const FELD = { x: 331, z: 222.6, w: 40, d: 21 } as const;
/** Hier wartet er zwischen zwei Bildern, neben dem Schild. */
export const ABSTELL: XZ = [FELD.x - 21.5, FELD.z + 7];
/** Länge eines Strichstücks */
export const STUECK = 1.15;
type P2 = readonly [x: number, y: number];

const bogen = (x: number, y: number, rx: number, ry: number, von = 0, bis = 360, n = 20): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((von + ((bis - von) * i) / n) * TAU) / 360; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
/** Weiche Linie durch die Punkte */
function weich(p: readonly P2[], zu = false): P2[] {
  const n = p.length, at = (i: number): P2 => (zu ? p[(i + n) % n]! : p[Math.min(n - 1, Math.max(0, i))]!), out: P2[] = [];
  for (let i = 0; i < (zu ? n : n - 1); i++) for (let k = 0; k < 6; k++) {
    const t = k / 6, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const f = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  return [...out, at(zu ? 0 : n - 1)];
}
const stern = (x: number, y: number, r: number): P2[] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
const spiegel = (p: readonly P2[]): P2[] => p.map(([x, y]) => [-x, y]);

/** Linienzüge um die Mitte des Felds, y nach oben. Größe höchstens 38 × 19. */
const katze: P2[][] = [
  bogen(0, -0.8, 9.2, 7.6, 148, 392, 30), bogen(0, -0.8, 9.2, 7.6, 70, 110, 5),
  [[-7.8, 3.2], [-7.9, 9.3], [-3.2, 6.4]], [[3.2, 6.4], [7.9, 9.3], [7.8, 3.2]],
  bogen(-3.5, 1, 1.2, 1.7, 0, 360, 12), bogen(3.5, 1, 1.2, 1.7, 0, 360, 12), [[-1, -2], [1, -2], [0, -3], [-1, -2]],
  bogen(-1.6, -3.2, 1.6, 1.5, 180, 360, 8), bogen(1.6, -3.2, 1.6, 1.5, 180, 360, 8),
  ...[[-1.4, 0.6], [-2.6, -2.4], [-3.8, -5.4]].flatMap(([a, b]): P2[][] => { const p: P2[] = [[6.2, a!], [17.5, b!]]; return [spiegel(p), p]; }),
];
const lok: P2[][] = [
  [[-16, -5], [-16, 8], [-6, 8], [-6, 2.6], [10, 2.6], [10, -5], [-16, -5]], [[-13.6, 2.4], [-13.6, 5.6], [-8.6, 5.6], [-8.6, 2.4], [-13.6, 2.4]],
  [[5, 2.6], [4.3, 6.6], [8.3, 6.6], [7.6, 2.6]], bogen(-0.8, 2.6, 1.7, 1.7, 0, 180, 7), [[10, -2.4], [14.5, -6.4], [10, -6.4]],
  ...[-12, -5.4, 3.6].map((x) => bogen(x, -6.2, 2.7, 2.7, 0, 360, 14)), bogen(10.6, 8, 1.3, 1.2, 0, 360, 9), bogen(14.8, 7.7, 1.9, 1.6, 0, 360, 11),
];
const wal: P2[][] = [
  weich([[-15, 1.5], [-13, -5.4], [-4, -8.4], [6, -7], [12, -2.6], [14.6, 2.6], [11.4, 3], [7.6, 0.4], [3, 2.6], [-4, 4.4], [-11, 4.2]], true),
  weich([[14, 2.6], [12, 6.4], [9.4, 7.4]]), weich([[14, 2.6], [17, 5.6], [18.6, 5.2]]), bogen(-10.4, -0.2, 1.1, 1.3, 0, 360, 10), weich([[-14.4, -2.6], [-11, -4], [-7.6, -3.2]]),
  weich([[-6, 4.8], [-6.2, 7.6], [-8.4, 9.2], [-10.4, 7.6]]), weich([[-6, 4.8], [-5.6, 7.6], [-3.4, 9.2], [-1.6, 7.6]]), weich([[-18.5, -8], [-16, -7], [-13.6, -8.2], [-11.2, -9.2]]), weich([[8, -9.2], [11, -8], [14, -9], [17, -8]]),
];
const rakete: P2[][] = [
  weich([[-8, 3.4], [2, 4], [9, 2.8], [14.4, 0], [9, -2.8], [2, -4], [-8, -3.4]]), [[-8, 3.4], [-8, -3.4]], bogen(5, 0, 1.7, 1.7, 0, 360, 12),
  [[-2.4, 3.9], [-8.4, 8.2], [-8, 3.4]], [[-2.4, -3.9], [-8.4, -8.2], [-8, -3.4]], [[-8.6, 2.2], [-13.6, 3.2], [-11.4, 1], [-17.6, 0], [-11.4, -1], [-13.6, -3.2], [-8.6, -2.2]],
  stern(13.6, 7, 2.2), stern(4, 8, 1.5), stern(15.4, -6.8, 1.7), stern(-16, 7.4, 1.6),
];
const drache: P2[][] = [
  weich([[-18, -4], [-11, -1.6], [-6, 2.2], [1, 3.4], [6.4, 1.6], [9.4, 6], [12.4, 8.6], [16.6, 7.8], [17, 5.8], [13, 5.2], [11.4, 0.6], [7.6, -4.4]]),
  [[7.6, -4.4], [7.2, -8.8], [3.8, -8.8], [3.6, -5]], weich([[3.6, -5], [-0.6, -5.6], [-5, -4.8]]), [[-5, -4.8], [-5.2, -8.8], [-8.6, -8.8], [-8.8, -4.4]], weich([[-8.8, -4.4], [-13, -4.6], [-18, -4]]),
  bogen(13.4, 7, 0.7, 0.7, 0, 360, 6), [[-8, 0.8], [-7.4, 4.6], [-4.6, 2.9], [-3, 6.4], [-0.6, 3.4], [2, 6.2], [3.4, 2.9]],
];
const schneemann: P2[][] = [
  bogen(0, -5, 4.6, 4.2, 128, 412, 22), bogen(0, 1.5, 3, 2.7, 130, 410, 18), bogen(0, 6, 2.1, 1.9, 0, 360, 14), [[-2.8, 7.6], [2.8, 7.6]], [[-1.7, 7.6], [-1.7, 9.6], [1.7, 9.6], [1.7, 7.6]], [[0, 6.1], [2.9, 5.5], [0, 5.4]],
  [[-2.8, 2.2], [-8, 5.2]], [[-6.4, 4.3], [-7.8, 3]], [[2.8, 2.2], [8, 5.2]], [[6.4, 4.3], [6.6, 6.2]],
  ...[-14, 14].map((x): P2[] => [[x - 0.6, -9], [x - 0.6, -7], [x - 4, -7], [x - 1.4, -2.6], [x - 2.8, -2.6], [x, 3], [x + 2.8, -2.6], [x + 1.4, -2.6], [x + 4, -7], [x + 0.6, -7], [x + 0.6, -9]]), stern(-14, 7, 1.5), stern(14, 7, 1.5),
];
/** Was es wird, steht auf dem Schild. Sicher ist er sich nie. */
export const MOTIVE = [
  { text: 'Wird eine Katze. Vermutlich', zuege: katze }, { text: 'Wird eine Lok. Oder Suppe', zuege: lok }, { text: 'Wird ein Wal. Papier reicht knapp', zuege: wal },
  { text: 'Wird eine Rakete. Bitte Abstand', zuege: rakete }, { text: 'Wird ein Drache. Ein kleiner', zuege: drache }, { text: 'Wird ein Schneemann. Hält besser', zuege: schneemann },
] as const;

/** Strichstück: Mitte, Richtung, Länge und von wo bis wo auf dem Weg es entsteht */
export type Strich = { readonly x: number; readonly z: number; readonly ry: number; readonly l: number; readonly ab: number; readonly bis: number };
type Knick = { readonly x: number; readonly z: number; readonly s: number; readonly malt: boolean };
export type Weg = { readonly striche: readonly Strich[]; readonly knicke: readonly Knick[]; readonly len: number };
/** Weg des Stifts: vom Abstellplatz durch alle Linien und zurück. Leerfahrten mit gehobener Spitze gehen doppelt so schnell. */
function weg(zuege: readonly (readonly P2[])[]): Weg {
  const striche: Strich[] = [], knicke: Knick[] = [{ x: ABSTELL[0], z: ABSTELL[1], s: 0, malt: false }];
  let s = 0;
  const zu = (x: number, z: number, malt: boolean): void => {
    const a = knicke.at(-1)!, l = Math.hypot(x - a.x, z - a.z), ab = s;
    if (l < 1e-4) return;
    s += malt ? l : l / 2;
    knicke.push({ x, z, s, malt });
    if (malt) striche.push({ x: (a.x + x) / 2, z: (a.z + z) / 2, ry: Math.atan2(a.z - z, x - a.x), l, ab, bis: s });
  };
  for (const zug of zuege) {
    const p = zug.map(([x, y]): P2 => [FELD.x + x, FELD.z - y]);
    zu(p[0]![0], p[0]![1], false);
    // Lange Geraden werden zu mehreren Stücken, sehr kurze Stücke zusammengefasst.
    let last = p[0]!;
    p.slice(1).forEach((q, i) => {
      const l = Math.hypot(q[0] - last[0], q[1] - last[1]);
      if (l < 0.6 && i < p.length - 2) return;
      const n = Math.max(1, Math.round(l / STUECK));
      for (let k = 1; k <= n; k++) zu(last[0] + ((q[0] - last[0]) * k) / n, last[1] + ((q[1] - last[1]) * k) / n, true);
      last = q;
    });
  }
  zu(ABSTELL[0], ABSTELL[1], false);
  return { striche, knicke, len: s };
}
export const WEGE: readonly Weg[] = MOTIVE.map((m) => weg(m.zuege));

/** Stunden: malen von … bis, radieren von … bis. Das zweite Bild bleibt über Nacht und leuchtet. */
const FRUEH = { malt: [7, 10.9], weg: [11.9, 13.4] } as const, SPAET = { malt: [13.7, 17.4], weg: [5.2, 6.4] } as const, WENDE = 0.3;
export type Bild = {
  /** Nummer in MOTIVE */ readonly motiv: number;
  /** Zu sehen ist der Weg von `ab` bis `bis`, 0…1. */ readonly ab: number; readonly bis: number;
  /** 0 Mine unten … 1 Radiergummi unten */ readonly gummi: number;
};
const anteil = (h: number, [a, b]: readonly [number, number]): number => clamp((h - a) / (b - a));
export function bild(day: number, h: number): Bild {
  const nachts = h < SPAET.weg[1] + WENDE, frueh = !nachts && h < FRUEH.weg[1] + WENDE, n = nachts ? day * 2 - 1 : frueh ? day * 2 : day * 2 + 1;
  const weg = nachts ? SPAET.weg : frueh ? FRUEH.weg : null, malt = nachts ? null : frueh ? FRUEH.malt : SPAET.malt;
  return {
    motiv: ((n % MOTIVE.length) + MOTIVE.length) % MOTIVE.length, ab: weg ? anteil(h, weg) : 0, bis: malt ? anteil(h, malt) : 1,
    gummi: weg ? smooth(weg[0] - WENDE, weg[0], h) - smooth(weg[1], weg[1] + WENDE, h) : 0,
  };
}
/** Ob er gerade malt oder radiert */
export const malt = ({ ab, bis }: Bild): boolean => (ab > 0 && ab < 1) || bis < 1;
/** Wo die Spitze steht und wie weit sie gehoben ist */
export function stiftAt({ motiv, ab, bis }: Bild): { x: number; z: number; hebt: number } {
  const { knicke, len } = WEGE[motiv]!, s = (ab > 0 && ab < 1 ? ab : bis < 1 ? bis : 0) * len;
  const i = Math.max(1, knicke.findIndex((k) => k.s >= s)), a = knicke[i - 1]!, b = knicke[i]!, k = clamp((s - a.s) / (b.s - a.s));
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, hebt: b.malt || s <= 0 ? 0 : smooth(a.s, a.s + 0.6, s) - smooth(b.s - 0.6, b.s, s) };
}

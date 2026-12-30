import { smooth } from '../../../core/math.ts';
import { wirkt, type Lage } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { KLUMPENLAUF } from './griffe.ts';
import { C, DECK, WARE, dry, gable, mark, ring, saddle, scatter, still, times } from './kit.ts';

/**
 * Salzturm: steht auf der Rampe neben dem Stellplatz des Räumers. Der Rüssel lässt das Salz in dessen Mulde rutschen.
 * Ursprung auf dem Boden zwischen den Beinen. Unter 3 bleibt außer den Beinen alles frei, dort fliegen Päckchen.
 */
const X = 0.9, Z = 0.6, LOW = 3.05, SILL = 3.75, TOP = 4.62;
const BIN = { x: 1.05, z0: -1.15, z1: 0.75 } as const, MID = (BIN.z0 + BIN.z1) / 2;
/** Drehpunkt des Rüssels, Länge und Neigung beim Laden */
const HINGE: V3 = [0, 3.12, 0.72], CHUTE = 1.18, SLOPE = 0.62;

/** Trichter: vier schräge Bleche vom Kasten zum Auslauf */
function funnel(g: Geo): void {
  const steps = 7;
  times(steps, (i) => {
    const t = (i + 0.5) / steps, w = BIN.x * 2 * t + 0.5 * (1 - t), z0 = BIN.z0 * t + 0.32 * (1 - t), z1 = BIN.z1 * t + 0.74 * (1 - t);
    g.box(w, (SILL - LOW) / steps + 0.005, z1 - z0, 0, LOW + (i * (SILL - LOW)) / steps, (z0 + z1) / 2, i % 2 ? C.holz : 0xa87844, { snow: 0 });
  });
}
const RUHT: Tipp = { tipps: [], klumpen: [-Infinity, -Infinity], jetzt: 0, unten: 0, ruhig: false };
export type Salt = { /** Vorrat 0…1 */ readonly fill: number; /** Rüssel gesenkt 0…1 */ readonly down: number; readonly tipp?: Tipp };
/** `unten`: Höhe, auf der das Salz landet */
export type Tipp = Pick<Lage, 'tipps'> & { /** Wann jeder der beiden Klumpen zuletzt loskam */ readonly klumpen: readonly number[]; readonly jetzt: number; readonly unten: number; readonly ruhig: boolean };
const KRÜMEL = 12, KLUMPEN = 0.62;
/** Ende des gesenkten Rüssels */
const MUND = { y: HINGE[1] - Math.sin(SLOPE) * CHUTE, z: HINGE[2] + Math.cos(SLOPE) * CHUTE };
/** Rutscht über den Rüssel und fällt dann. Jeder Krümel läuft im Kreis, solange das Salz kommt. */
function krümel(i: number, { tipps, jetzt, unten, ruhig }: Tipp): Pose {
  const lauf = 1.1, u = (jetzt / lauf + i / KRÜMEL) % 1, los = jetzt - u * lauf;
  if (!tipps.some((p) => los - p.zeit > 0.25 && los - p.zeit < (p.nr % 3 ? 2.6 : 0.5)) || (ruhig && i % 3)) return { show: false };
  const s = Math.min(1, u / 0.35), f = Math.max(0, u * lauf - 0.35 * lauf), y = MUND.y - 4.9 * f * f;
  return { show: y > unten, x: (scatter(i) - 0.5) * 0.34, y: y + (1 - s) * (HINGE[1] - MUND.y) + 0.08, z: HINGE[2] + s * (MUND.z - HINGE[2]) + f * 1.1, rx: jetzt * 6 + i };
}
/** Drei Hüpfer: in die Mulde oder auf die Straße, zur Seite hinunter, noch einmal. Danach zerfällt er. */
function klumpen(n: number, { klumpen, jetzt, unten, ruhig }: Tipp): Pose {
  const t = jetzt - klumpen[n]!;
  if (!(t > 0.7 && t < KLUMPENLAUF)) return { show: false };
  const wege = [[0.7, 0, MUND.y + 0.2, MUND.z], [1.35, 0.3, unten + 0.4, 2.5], [2.15, 3.2, 0.45, 2.7], [2.95, 5.4, 0.45, 2.7], [3.6, 6.8, 0.45, 2.7]] as const;
  const i = Math.max(0, wege.findLastIndex((w) => t >= w[0])), a = wege[i]!, b = wege[i + 1] ?? a, u = b === a ? 0 : (t - a[0]) / (b[0] - a[0]);
  const hoch = (ruhig ? 0.4 : 1) * [0.1, 1.6, 0.8, 0.3, 0][i]! * 4 * u * (1 - u), da = smooth(0.7, 0.95, t) * (1 - smooth(3.9, KLUMPENLAUF, t));
  return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u + hoch, z: a[3] + (b[3] - a[3]) * u, rz: -(a[1] + (b[1] - a[1]) * u) / KLUMPEN, sx: da, sy: da, sz: da };
}
export const salt: Model<Salt> = {
  ...still,
  name: 'Salzturm',
  area: { x0: -1.4, x1: 1.4, z0: -1.85, z1: 1.95, top: 5.75 },
  base: (g) => {
    for (const x of [-X, X]) for (const z of [-Z, Z]) g.box(0.17, SILL - DECK, 0.17, x, DECK, z, C.holzDunkel, { snow: 0 });
    funnel(g);
    // Kasten: hinten und an den Seiten Bohlen, vorn ein Fenster auf das Salz
    g.box(BIN.x * 2 - 0.06, TOP - SILL - 0.01, 0.08, 0, SILL, BIN.z0 + 0.04, C.holz, { snow: 0 });
    for (const s of [-1, 1]) {
      g.box(0.08, TOP - SILL - 0.01, BIN.z1 - BIN.z0 - 0.02, s * (BIN.x - 0.04), SILL, MID, C.holz, { snow: 0 });
      g.box(0.15, TOP - SILL + 0.005, 0.1, s * (BIN.x - 0.06), SILL - 0.01, BIN.z1 - 0.035, C.creme, { snow: 0 });
      g.at(0, TOP, s > 0 ? BIN.z1 - 0.06 : BIN.z0 + 0.06, 0, () => gable(g, BIN.x, 0.72, 0, 0, 0, 0.08, C.brett, { snow: 0 }));
    }
    g.box(BIN.x * 2 - 0.2, 0.24, 0.09, 0, SILL, BIN.z1 - 0.045, C.creme, { snow: 0 });
    g.box(BIN.x * 2 - 0.12, 0.02, BIN.z1 - BIN.z0 - 0.12, 0, SILL + 0.005, MID, WARE.salz, { snow: 0 });
    saddle(g, 'z', BIN.z0 - 0.25, BIN.z1 + 0.22, 0, BIN.x + 0.24, TOP - 0.14, TOP + 0.76);
  },
  detail: (g) => {
    dry((f) => {
      // Diagonalen in den Beinen, nur vorn und an den Seiten, der Weg der Päckchen bleibt frei
      for (const s of [-1, 1]) {
        f.beam([s * X, DECK + 1.25, -Z], [s * X, LOW - 0.05, Z], 0.045, C.holzDunkel);
        f.beam([s * X, SILL - 0.75, Z], [s * (X - 0.55), SILL - 0.12, Z], 0.045, C.holzDunkel);
        // Bohlenfugen und Eisenbänder
        times(4, (i) => f.box(0.012, 0.012, BIN.z1 - BIN.z0, s * (BIN.x + 0.002), SILL + 0.17 + i * 0.17, MID, C.holzDunkel));
        for (const z of [-0.8, 0.35]) f.box(0.03, TOP - SILL, 0.07, s * (BIN.x + 0.012), SILL, z, C.dunkel);
        times(4, (i) => f.box(0.06, 0.06, 0.06, s * X, DECK + 0.02 + i * 0.5, Z + 0.09, C.dunkel));
      }
      // Gitter vor dem Salz
      times(6, (i) => f.box(0.03, TOP - SILL - 0.22, 0.03, -0.75 + i * 0.3, SILL + 0.22, BIN.z1 - 0.05, C.dunkel));
      // Füllstand: voll, halb, und unten ein trauriges Gesicht
      f.box(0.18, 0.84, 0.03, BIN.x - 0.07, SILL + 0.02, BIN.z1 + 0.025, C.papier);
      times(5, (i) => mark(f, i % 2 ? 0.07 : 0.12, 0.016, BIN.x - 0.07, SILL + 0.12 + i * 0.16, BIN.z1 + 0.043, C.dunkel));
      // Schneeflocke im Giebel, aus sechs Besenstielen
      times(3, (i) => f.box(0.045, 0.56, 0.03, 0, TOP + 0.02, BIN.z1 + 0.01, C.weiss, { rz: (i * Math.PI) / 3 }));
      times(6, (i) => {
        const a = (i * Math.PI) / 3, x = Math.sin(a) * 0.2, y = TOP + 0.3 + Math.cos(a) * 0.2;
        for (const q of [-1, 1]) f.box(0.03, 0.13, 0.028, x + Math.sin(a + q * 0.8) * 0.045, y - 0.065 + Math.cos(a + q * 0.8) * 0.045, BIN.z1 + 0.012, C.weiss, { rz: -a - q * 0.8 });
      });
      // Aufzugbalken zum Gleis: Kübel kommen aus dem Waggon herauf
      f.box(0.12, 0.14, 0.75, 0, TOP + 0.28, BIN.z0 - 0.2, C.holzDunkel);
      f.cyl(0.1, 0.1, 0.07, 0, TOP + 0.12, BIN.z0 - 0.46, C.dunkel, { rz: Math.PI / 2 }, 12);
      f.beam([0, TOP + 0.1, BIN.z0 - 0.52], [0, 3.72, BIN.z0 - 0.52], 0.012, 0xc9a65c);
      ring(f, 0.1, 0.012, 0, 3.68, BIN.z0 - 0.52, C.dunkel);
      f.cyl(0.16, 0.12, 0.26, 0, 3.36, BIN.z0 - 0.52, C.stahl, {}, 12);
      f.ball(0.14, 0, 3.61, BIN.z0 - 0.52, WARE.salz, { sy: 0.45 }, 8);
      // Luke, durch die der Kübel kippt
      f.box(0.6, 0.6, 0.05, 0, SILL + 0.22, BIN.z0 - 0.01, C.tor);
      f.box(0.5, 0.06, 0.05, 0, SILL + 0.5, BIN.z0 - 0.03, C.creme);
      // Leiter
      for (const s of [-1, 1]) f.beam([-X - 0.14, DECK, 0.1 + s * 0.17], [-BIN.x - 0.06, SILL + 0.6, 0.1 + s * 0.17], 0.02, C.senf);
      times(11, (i) => f.box(0.03, 0.03, 0.34, -X - 0.14 - i * 0.007, DECK + 0.25 + i * 0.27, 0.1, C.senf));
      // Lampe über dem Rüssel
      f.beam([0.62, SILL + 0.1, BIN.z1], [0.62, SILL + 0.16, 1.15], 0.02, C.dunkel);
      f.cyl(0.04, 0.15, 0.12, 0.62, SILL + 0.02, 1.15, C.eisen, {}, 12);
      f.ball(0.065, 0.62, SILL + 0.02, 1.15, C.birne, { glow: 3.6 }, 8);
    })(g);
    // Rosa Krümel auf der Rampe
    times(16, (i) => g.ball(0.035 + scatter(i) * 0.05, (scatter(i + 40) - 0.5) * 1.4, DECK + 0.005, 0.1 + (scatter(i + 80) - 0.5) * 0.9, WARE.salz, { sy: 0.5, snow: 0 }, 5));
  },
  parts: [
    { name: 'vorrat', at: [0, SILL + 0.02, MID], draw: dry((g) => {
      times(15, (i) => {
        const a = i * 2.4, r = Math.sqrt(i / 15) * 0.72;
        g.ball(0.42 - r * 0.2, Math.cos(a) * r * 0.95, 0.24 - r * 0.18, Math.sin(a) * r * 0.82, i % 3 ? WARE.salz : 0xf6bcc7, { sy: 0.9 }, 7);
      });
      g.box(1.9, 0.26, 1.7, 0, 0, 0, WARE.salz);
    }) },
    { name: 'zeiger', at: [BIN.x - 0.07, SILL + 0.12, BIN.z1 + 0.06], draw: dry((g) => void g.box(0.17, 0.05, 0.02, 0, -0.025, 0, C.tor)) },
    ...Array.from({ length: KRÜMEL }, (_, i) => ({ name: `krümel${i}`, at: [0, 0, 0] as V3, draw: dry((g) => void g.ball(0.11 + scatter(i + 7) * 0.08, 0, 0, 0, i % 3 ? WARE.salz : 0xf6bcc7, {}, 6)) })),
    ...[0, 1].map((n) => ({ name: `klumpen${n}`, at: [0, 0, 0] as V3, draw: dry((g) => {
      g.ball(KLUMPEN * 0.85, 0, 0, 0, WARE.salz, {}, 9);
      times(9, (i) => { const a = i * 2.4, h = 1 - (i + 0.5) / 4.5, r = Math.sqrt(1 - h * h) * 0.42; g.ball(0.26, Math.cos(a) * r, h * 0.42, Math.sin(a) * r, i % 2 ? 0xf6bcc7 : WARE.salz, {}, 6); });
    }) })),
    { name: 'rüssel', at: HINGE, draw: dry((g) => {
      g.box(0.46, 0.04, CHUTE, 0, -0.05, CHUTE / 2, C.stahl);
      for (const s of [-1, 1]) g.box(0.04, 0.2, CHUTE, s * 0.23, -0.05, CHUTE / 2, C.stahl);
      g.box(0.38, 0.02, CHUTE - 0.1, 0, -0.012, CHUTE / 2 - 0.05, WARE.salz);
      g.box(0.54, 0.24, 0.05, 0, -0.07, CHUTE * 0.6, C.tor);
      g.cyl(0.05, 0.05, 0.6, 0, -0.3, 0, C.dunkel, { rz: Math.PI / 2 }, 8);
    }) },
  ],
  pose: ({ fill, down: laden, tipp = RUHT }) => {
    const { tipps, jetzt, ruhig } = tipp, q = tipps.at(-1), t = q ? jetzt - q.zeit : Infinity, stau = q !== undefined && q.nr % 3 === 0;
    const down = Math.max(laden, wirkt(tipps, jetzt, (z) => smooth(0, 0.25, z) * (1 - smooth(3.4, 4.6, z))));
    // Der Zeiger fällt mit jedem Tipp und kommt gleich zurück. Verstopft bebt der Rüssel, bis der Klumpen herausploppt.
    const leer = fill * (1 - 0.8 * wirkt(tipps, jetzt, (z) => smooth(0.2, 1.6, z) * (1 - smooth(3.6, 5.2, z)))), bebt = stau && !ruhig && t < 0.8 ? 0.07 * Math.sin(t * 60) : 0;
    const out: Record<string, Pose> = {
      vorrat: { sy: 0.25 + leer * 0.95, x: bebt * 0.6 }, zeiger: { y: leer * 0.64 },
      rüssel: { rx: SLOPE * down - 0.5 * (1 - down) + bebt }, klumpen0: klumpen(0, tipp), klumpen1: klumpen(1, tipp),
    };
    times(KRÜMEL, (i) => { out[`krümel${i}`] = krümel(i, tipp); });
    return out;
  },
  lamps: [{ x: 0.5, y: 3.7, z: 1.6, r: 3.6, color: C.warm, power: 0.7 }],
};

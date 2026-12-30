import type { XZ } from '../../../core/path.ts';
import { clamp, smooth } from '../../../core/math.ts';
import { PLATZ } from './fest.ts';
import { HALL, STAGE, from } from './lage.ts';
import { spielt, type Punkt, type Rolle, type Tun } from './truppe.ts';

/**
 * Der gezeichnete Brunnen am Rathaus. Wer vorsichtig darauf tritt, steht auf Papier. Wer mit Anlauf hineinspringt, landet im Wasser, und dann
 * sprudelt er. Drei Kinder baden darin; ein Herr weiß genau, dass das nur eine Zeichnung ist, geht darüber, und es bleibt sein Hut.
 * Alles hier folgt aus der Sekunde des Ablaufs, ohne three.
 */
export const BRUNNEN = { x: HALL.x + PLATZ.brunnen.x, z: HALL.z + 9.6 + PLATZ.brunnen.z, r: PLATZ.brunnen.r } as const;
export const DAUER = 66;
/** So tief stehen sie im Wasser: die Kinder bis zum Bauch in ihrem Reif. Vom Herrn schaut erst einmal nur der Hut heraus. */
const TIEF = -0.34, HERRTIEF = -0.5, UNTER = -1.08;
const b = (x: number, z: number): XZ => [BRUNNEN.x + x, BRUNNEN.z + z];
/** Hinein und hinaus dauert ein Sprung so lange. */
const SPRUNG = 0.8;
const [K0, K1, K2, H] = [b(3.3, 3.4), b(1.6, 4.3), b(-0.5, 4.3), b(-4.8, 4)];
/** Anlauf bis zum Rand, hinein, irgendwann heraus und zurück */
const badet = (platz: XZ, rand: XZ, drin: XZ, hinein: number, hinaus: number): readonly Punkt[] => [
  [hinein - 1.3, ...platz], [hinein, ...rand], [hinein + SPRUNG, ...drin, TIEF, 1.3], [hinaus, ...drin, TIEF], [hinaus + SPRUNG, ...rand, 0, 0.9], [hinaus + 2.2, ...rand], [hinaus + 3.8, ...platz], [DAUER, ...platz],
];
const tropft = (hinaus: number): Tun => [hinaus + SPRUNG, hinaus + 2.2, 'schüttelt', 'lacht'];
export const EINS = 14, ZWEI = 18.2, DREI = 20.4, FÄLLT = 34;
const lachen: readonly Tun[] = [[FÄLLT + 1, FÄLLT + 6, 'lach', 'lacht']];
/** Hier baden sie, jedes in seinem Schwimmreif. */
export const REIFEN: readonly XZ[] = [b(1.1, 0.85), b(0.1, 1.4), b(-0.9, 1)];
export const KINDER: readonly Rolle[] = [
  {
    // Prüft zuerst, ob der Brunnen echt ist, und steht auf dem Papier.
    wege: [[0, ...K0], [1, ...K0], [3, ...b(1.6, 1.9)], [5.2, ...b(1.6, 1.9)], [6.4, ...b(0.4, 0.5)], [9.8, ...b(0.4, 0.5)], [12, ...K0], ...badet(K0, b(1.7, 1.6), REIFEN[0]!, ZWEI, 45)],
    tut: [[3, 5.2, 'beugt', 'staunt'], [6.4, 8.4, 'stampft', 'froh'], [8.4, 9.8, 'zuckt', 'staunt'], [15, 16.4, 'schreck', 'staunt'], [ZWEI + SPRUNG, 27, 'jubel', 'lacht'], ...lachen, tropft(45)],
  },
  {
    wege: [[0, ...K1], ...badet(K1, b(0.6, 2.35), REIFEN[1]!, EINS, 43)],
    tut: [[3.4, 8.4, 'schau', 'staunt'], [EINS + SPRUNG, 27, 'jubel', 'lacht'], ...lachen, tropft(43)],
  },
  {
    wege: [[0, ...K2], ...badet(K2, b(-1.1, 2.1), REIFEN[2]!, DREI, 47)],
    tut: [[8.4, 11, 'lach', 'lacht'], [15, 16.4, 'schreck', 'staunt'], [16.4, 18.8, 'jubel', 'lacht'], [DREI + SPRUNG, 27, 'jubel', 'lacht'], ...lachen, tropft(47)],
  },
];
/** Geht gerade hinein, klettert drüben am Rand heraus und klopft später noch einmal nach: wieder Papier. */
export const HERR: Rolle = {
  wege: [[0, ...H], [25, ...H], [28, ...b(-2.5, 0.2)], [32.6, ...b(-2.5, 0.2)], [FÄLLT, ...b(-1.5, -0.1)], [FÄLLT + 0.35, ...b(-1.4, -0.1), UNTER], [38, ...b(-1.4, -0.1), UNTER], [38.5, ...b(-1.4, -0.1), HERRTIEF], [49, ...b(-1.4, -0.1), HERRTIEF], [49 + SPRUNG, ...b(-2.5, 0.2), 0, 0.8], [60, ...b(-2.5, 0.2)], [63, ...H], [DAUER, ...H]],
  tut: [[0, 25, 'steh', 'ruhig'], [28, 29.8, 'beugt', 'ruhig'], [29.8, 31.2, 'zuckt', 'ruhig'], [31.2, 32.6, 'zeigt', 'ruhig'], [38, 41.2, 'verdutzt', 'staunt'], [41.2, 44, 'lach', 'lacht'], [49 + SPRUNG, 51.4, 'schüttelt', 'staunt'], [54, 57, 'stampft', 'staunt'], [57, 60, 'zuckt', 'staunt']],
};
/** Wo es wann spritzt und wie sehr */
export const PLATSCHER: readonly (readonly [t: number, x: number, z: number, stark: number])[] = ([[EINS + SPRUNG, 0.1, 1.4, 1], [ZWEI + SPRUNG, 1.1, 0.85, 1], [DREI + SPRUNG, -0.9, 1, 1], [23, 0.1, 1.4, 0.4], [24.6, 1.1, 0.85, 0.4], [26, -0.9, 1, 0.4], [FÄLLT + 0.1, -1.4, -0.1, 1.5], [38.1, -1.4, -0.1, 0.7]] as const).map(([t, x, z, s]) => [t, ...b(x, z), s]);
const TROCKEN = 52;
/** Wie weit das Wasser offen ist, 0…1: Mit dem ersten Sprung geht es auf, wenn alle draußen sind, wieder zu. */
export const offen = (t: number): number => smooth(EINS + SPRUNG - 0.15, EINS + SPRUNG + 0.2, t) * (1 - smooth(TROCKEN, TROCKEN + 1.2, t));
/** So lange läuft auf einen Tipp ein Ring hinaus und zurück, in Sekunden. */
export const BLUBB = 1.1;
/** Von da bis da steht das erste Kind auf dem Papier. */
const BETRITT = 5.3, VERLÄSST = 10.7;
/** Wie weit ein Tipp das Wasser öffnen darf, 0…1: ganz, solange niemand auf dem Papier steht. Zu ist es, bevor jemand darauftritt. */
export const darfAuf = (t: number): number => 1 - smooth(BETRITT - 1.3, BETRITT - 0.1, t) * (1 - smooth(VERLÄSST, VERLÄSST + 0.8, t));
export const strahl = (t: number): number => smooth(EINS + SPRUNG + 0.2, EINS + SPRUNG + 1.6, t) * (1 - smooth(TROCKEN - 1, TROCKEN + 0.6, t));
export type Auftritt = { readonly x: number; readonly y: number; readonly z: number; readonly heading: number; readonly pose: string; readonly mood: Tun[3] };
export function auftritt(rolle: Rolle, t: number): Auftritt {
  const { x, y, z, lauf, hopp, tut } = spielt(rolle, t), zur = Math.atan2(BRUNNEN.x - x, BRUNNEN.z - z), eilt = rolle !== HERR && t > 12;
  if (hopp) return { x, y, z, heading: lauf ?? zur, pose: 'jubel', mood: 'lacht' };
  // Im Wasser schauen alle zu den Zuschauern hinaus.
  return { x, y, z, heading: lauf ?? (y < -0.1 ? clamp((x - BRUNNEN.x) * 0.3, -0.5, 0.5) : zur), pose: lauf === null ? tut?.[2] ?? 'steh' : eilt && y === 0 && t < 22 ? 'renn' : 'geh', mood: tut?.[3] ?? 'froh' };
}
/** Hinter die Bühne, da ist Umkleide. */
export const HEIM: readonly XZ[] = [from(STAGE, -1, 5.4), from(STAGE, -5.4, 2.6), from(STAGE, -5.2, -3.6), from(STAGE, 0, -3.6)];

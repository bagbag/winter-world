import type { Scape, Voice } from '../scape.ts';
import type { TakeName } from '../takes.ts';

type Uhr = {
  /** Sekunden von Schlag zu Schlag */
  readonly takt: number;
  readonly phase: number;
  readonly take: TakeName;
  readonly rate: number; readonly gain: number;
  /** Platz im Schaufenster: links, Mitte, rechts */
  readonly platz: 0 | 1 | 2;
};
/** Jede geht genau, nur jede anders. Von der Standuhr bis zum Wecker, der es eilig hat. */
const UHREN: readonly Uhr[] = [
  { takt: 1.18, phase: 0, take: 'uhr', rate: 0.62, gain: 0.34, platz: 0 },
  { takt: 0.86, phase: 0.31, take: 'uhr', rate: 0.86, gain: 0.26, platz: 2 },
  { takt: 0.61, phase: 0.17, take: 'uhr', rate: 1.12, gain: 0.2, platz: 1 },
  { takt: 0.47, phase: 0.4, take: 'holz', rate: 1.7, gain: 0.09, platz: 0 },
  { takt: 0.37, phase: 0.08, take: 'zahn', rate: 1.35, gain: 0.08, platz: 2 },
  { takt: 0.263, phase: 0.21, take: 'uhr', rate: 1.9, gain: 0.09, platz: 1 },
  { takt: 0.72, phase: 0.55, take: 'relais', rate: 1.5, gain: 0.07, platz: 0 },
];
export type Gang = 'verschieden' | 'gleich';
/** Gemeinsamer Takt, wenn alle gleich gehen */
export const GLEICHTAKT = 0.75;
/** Drei Schlagwerke. Verschieden melden sie sich nacheinander, gleich ergeben sie einen Akkord. */
const SCHLAG: readonly { readonly midi: number; readonly at: number; readonly platz: 0 | 1 | 2 }[] = [
  { midi: 84, at: 2.3, platz: 2 }, { midi: 77, at: 3.7, platz: 0 }, { midi: 81, at: 5.2, platz: 1 },
];
const SCHLAG_GLEICH = 4 * GLEICHTAKT;
export const UHREN_KLÄNGE: readonly TakeName[] = [...new Set(UHREN.map((u) => u.take)), 'klangstab'];

/** Die Uhren in Herrn Eiligs Schaufenster. Drei Plätze am Mischpult genügen für alle. */
export class Uhren {
  gang: Gang | null = null;
  private readonly scape: Scape;
  private plätze: readonly Voice[] = [];
  private start = 0;
  private n: number[] = [];
  private läutet = 0;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  stelle(gang: Gang | null): void {
    if (gang === this.gang) return;
    for (const v of this.plätze) this.scape.close(v, 0.35);
    this.plätze = [];
    this.gang = gang;
    if (!gang) return;
    const h = this.scape.w.people.eilig.home!, s = Math.sin(h.ry), c = Math.cos(h.ry);
    this.plätze = [-1.7, 0, 1.7].flatMap((u) => this.scape.open({ at: [h.door[0] + c * u, h.y + 1.3, h.door[1] - s * u], near: 9, reach: 34, gain: 2 }) ?? []);
    this.start = this.scape.now + 0.12;
    this.n = UHREN.map(() => 0);
    this.läutet = 0;
  }
  tick(now: number, until: number): void {
    if (this.plätze.length < 3) return;
    const gleich = this.gang === 'gleich', { bank } = this.scape.kit;
    UHREN.forEach((u, i) => {
      const takes = bank.take(u.take), takt = gleich ? GLEICHTAKT : u.takt;
      for (let t; (t = this.start + (gleich ? 0 : u.phase) + this.n[i]! * takt) < until; this.n[i]!++) {
        if (t < now || !takes) continue;
        // Tick und Tack: die beiden Aufnahmen oder zwei Höhen derselben
        const tack = this.n[i]! % 2, zwei = u.take === 'uhr';
        this.plätze[u.platz]!.strip.play(takes[zwei ? tack : 0]!, t, u.gain * (gleich ? 0.75 : 1), u.rate * (zwei || !tack ? 1 : 0.9));
      }
    });
    for (let s; (s = SCHLAG[this.läutet]) && this.start + (gleich ? SCHLAG_GLEICH : s.at) < until; this.läutet++)
      this.plätze[s.platz]!.strip.tone('klangstab', s.midi, Math.max(now + 0.005, this.start + (gleich ? SCHLAG_GLEICH : s.at)), 0.1);
  }
}

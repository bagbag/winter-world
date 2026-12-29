import type { ThingId } from '../../../contract.ts';
import { smooth } from '../../../core/math.ts';
import type { Lage } from '../../../sim/griffe.ts';

/*
 * Die Kugel an der Pfeife, wenn jemand sie antippt: Sie wächst, bekommt ein Gesicht, wird zu groß und macht plopp.
 * Dann hängt nur noch das Gesicht in der Luft und merkt es einen Augenblick zu spät. Ohne three, denn auch Perle liest hier mit.
 */
export const KUGEL: ThingId = 'ding:glaskugel';
export const SEKUNDEN = 9;
/** Halbmesser in Ruhe und nach jedem Tipp einer Runde */
export const KLEIN = 0.17, GROSS = [0.72, 0.98, 1.42] as const;
/** So lange hält die größte noch aus. Der Klang in sound.ts richtet sich danach. */
export const HÄLT = 1.2;

export type Blase = {
  /** 0…1: Wie weit die Pfeife schon hier ist statt bei Perles eigener Arbeit */ readonly da: number;
  readonly r: number;
  /** Sekunden seit dem letzten Atemstoß */ readonly stoß: number;
  /** 0…1 bis zum Plopp */ readonly bangt: number;
  /** Sekunden, seit der Pinsel an dieser Kugel malt, sonst -1 */ readonly gemalt: number;
  /** Sekunden seit dem letzten Plopp */ readonly geplatzt: number;
};
const feder = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-5 * t) * Math.cos(9 * t));

/** Drei Tipps sind eine Runde. Wer schneller tippt, als die Kugel platzt, bläst danach schon an der nächsten. */
export function blase({ tipps }: Pick<Lage, 'tipps'>, jetzt: number): Blase | null {
  const letzter = tipps.at(-1), erster = tipps[0];
  if (!letzter || !erster) return null;
  const platzt = (nr: number): number => (nr > 0 ? (tipps.find((q) => q.nr === nr)?.zeit ?? -Infinity) + HÄLT : -Infinity);
  const zuvor = Math.floor((letzter.nr - 1) / 3) * 3, wartet = jetzt < platzt(zuvor), nr = wartet ? zuvor : letzter.nr;
  const runde = Math.floor((nr - 1) / 3) * 3, anfang = platzt(runde), knall = platzt(runde + 3), offen = jetzt - letzter.zeit;
  const seit = (i: number): number => { const q = tipps.find((p) => p.nr === runde + i); return q && q.nr <= nr ? jetzt - Math.max(q.zeit, anfang) : -1; };
  const da = (erster.nr > 1 ? 1 : smooth(0, 0.3, jetzt - erster.zeit)) * (1 - smooth(SEKUNDEN - 1.2, SEKUNDEN, offen));
  if (jetzt >= knall && nr >= runde + 3) return { da, r: KLEIN * smooth(0.9, 1.5, jetzt - knall), stoß: Infinity, bangt: 0, gemalt: -1, geplatzt: jetzt - knall };
  // Tippt niemand mehr, geht ihr langsam die Luft aus.
  const welkt = 1 - smooth(SEKUNDEN - 3.4, SEKUNDEN - 1.6, offen);
  const r = KLEIN + welkt * GROSS.reduce((s, g, i) => s + (g - (GROSS[i - 1] ?? KLEIN)) * feder(seit(i + 1)), 0);
  return { da, r, stoß: offen, bangt: smooth(0.1, HÄLT, seit(3)), gemalt: welkt > 0.02 ? seit(2) : -1, geplatzt: jetzt - anfang };
}
/** Mitte der Kugel über dem Boden der Werkstatt. Je größer, desto höher hält sie die Pfeife: über die Holzform und die Vitrine hinweg. */
export const höhe = (r: number, pfeife: number): number => Math.max(pfeife, 0.65 + 1.05 * r + 1.5 * Math.max(0, r - 0.8));

import type { ThingId } from '../../../contract.ts';
import { lerp, smooth } from '../../../core/math.ts';

/*
 * Der Wunschkasten vor der Post auf einen Tipp hin. Erster: Er schluckt einen Brief, und der saust durch den Looping. Zweiter: Er hat Schluckauf, und jemand lugt heraus.
 * Dritter: Der Briefwichtel fährt selbst mit, landet kopfüber im Dachschnee und springt zurück in den Kasten.
 * Ohne three. Bild und Klang lesen beide hier.
 */
export const KASTENPOST: ThingId = 'ding:wunschkasten';
export type Kunst = 'brief' | 'hicks' | 'fahrt';
export const kunst = (nr: number): Kunst => (['brief', 'hicks', 'fahrt'] as const)[(nr - 1) % 3]!;
/** Sekunden ab dem Tipp. Der Brief: steckt im Schlitz, fährt los, fällt auf den Haufen, der Haufen liegt wieder still. */
export const BRIEF = { drin: 0.6, los: 0.75, an: 3, ende: 4 } as const;
/** Der Kasten hickst, dann lugt jemand heraus. */
export const HICKS = [0.12, 0.8, 1.5] as const;
export const LUGT = { ab: 1.9, bis: 5.2 } as const;
/** Der Wichtel: fährt los, ploppt aus dem Rohr, steckt, kommt frei, springt ab, ist daheim. */
export const FAHRT = { los: 0.45, plopp: 3, steckt: 3.75, frei: 6.3, steht: 6.9, springt: 8.4, daheim: 9.1, ende: 9.4 } as const;
export const MERKT = 10.4;
/** So weit durchs Rohr kommt der Wichtel, 0…1; danach geht es nach unten in den Sortierraum, dort passt er nicht durch. */
export const RAUS = 0.84;
/** Wie weit etwas im Rohr ist, 0…1. Vor dem Looping holt es Schwung. */
export const imRohr = (t: number, ab: number, an: number): number => { const u = Math.min(1, Math.max(0, (t - ab) / (an - ab))); return lerp(u, u * u, 0.35); };
/** Wie weit die Klappe offen steht, 0…1 */
export function klappe(art: Kunst, t: number): number {
  const auf = (ab: number, bis: number): number => smooth(ab, ab + 0.12, t) * (1 - smooth(bis - 0.1, bis, t));
  if (art === 'brief') return auf(0, BRIEF.drin + 0.1);
  if (art === 'hicks') return Math.max(...HICKS.map((h) => auf(h, h + 0.4)), auf(LUGT.ab, LUGT.bis));
  return Math.max(auf(0, FAHRT.los + 0.1), auf(FAHRT.daheim - 0.35, FAHRT.daheim + 0.1));
}

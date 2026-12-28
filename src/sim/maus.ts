import { smooth } from '../core/math.ts';
import { BLINZELT } from '../regions/klemmenau/katzenwarte/auftritte.ts';
import { besuchsart } from './stories/katze.ts';
import type { World } from './world.ts';

/** Sekunden nach dem Auftauchen der Katze: Sie lugt hervor, huscht davon und ist weg. Der Schalter fällt erst danach (`BESUCH.abwehr.schreck`). */
const DA = 9, HUSCHT = 15, FORT = 16.4;
/** Solange die Katze da ist, steht ihr Nest leer. */
const AUS_DEM_NEST = 2, INS_NEST = 32;

/** -1, solange die Maus nichts mit der Katze zu tun hat. Nur beim ersten Besuch wagt sie sich ans Pult. */
const besuch = (w: World): number => (w.events.t.katze! >= 0 && besuchsart(w) === 'abwehr' ? w.events.t.katze! : -1);

/** `seit` in `w.time`: Beginn dieser Lage. Nur aus dem Besuch der Katze gerechnet, gemerkt wird nichts. */
export function mausAmPult(w: World): { readonly lage: 'fort' | 'da' | 'huscht'; readonly seit: number } {
  const t = besuch(w), beginn = w.time - t;
  return t < DA ? { lage: 'fort', seit: -Infinity } : t < HUSCHT ? { lage: 'da', seit: beginn + DA } : t < FORT ? { lage: 'huscht', seit: beginn + HUSCHT } : { lage: 'fort', seit: beginn + FORT };
}
/** Während die Katze am Keks schläft: Die Maus klettert herauf, knabbert und hält still, sobald ein Auge aufgeht. */
const KOMMT = 14, SATT = 56;
export function mausAmKeks(w: World): { readonly lage: 'fort' | 'knabbert' | 'starr' | 'geht'; readonly t: number } {
  const a = w.events.auftritt, t = a?.was === 'keks' ? a.t : -1;
  if (t < KOMMT || t > SATT + 1.4) return { lage: 'fort', t: 0 };
  return t < SATT ? { lage: t > BLINZELT[0] && t < BLINZELT[1] + 0.6 ? 'starr' : 'knabbert', t: t - KOMMT } : { lage: 'geht', t: t - SATT };
}
/** 1: liegt im Nest. Dazwischen schlüpft sie hinaus oder wieder hinein. */
export function mausImNest(w: World): number {
  const t = besuch(w);
  // Bis zum Keks ist es weit.
  if (w.events.auftritt?.was === 'keks') {
    const k = w.events.auftritt.t;
    return 1 - smooth(KOMMT - 9, KOMMT - 7.8, k) * (1 - smooth(SATT + 9, SATT + 10.6, k));
  }
  return t < 0 ? 1 : 1 - smooth(AUS_DEM_NEST, AUS_DEM_NEST + 1.2, t) * (1 - smooth(INS_NEST, INS_NEST + 1.6, t));
}

import type { ThingId } from '../contract.ts';
import { fassAn, griff, vorgeführt } from '../sim/griffe.ts';
import type { World } from '../sim/world.ts';
import { things } from '../world/places.ts';
import { griffe } from './all-griffe.ts';

/**
 * Das Ding antwortet, als hätte es jemand angetippt, aber niemand war es: Bild, Klang und Blicke sind dieselben, die einmalige Wirkung (`tut`) bleibt aus,
 * also keine Meldung, kein Fund, kein Stromausfall. `mal` ist der wievielte Tipp in Folge.
 * Fasst es gerade ein Kind an oder geht es nicht, geschieht nichts und die Antwort ist false.
 */
export function führVor(w: World, id: ThingId, mal: number): boolean {
  const g = griffe.get(id), ding = things.find((t) => t.id === id);
  if (!g || !ding || g.nein?.(w) || griff(w, id).mal !== mal - 1 || (mal > 1 && !vorgeführt(w, id))) return false;
  fassAn(w, id, g.wo?.(w)[0] ?? ding.at, g, true);
  return true;
}
/** Ruht das Ding wieder, und wie lange dauert eine Antwort, in s? */
export const vorführung = (w: World, id: ThingId): { readonly ruht: boolean; readonly dauer: number } => ({ ruht: griff(w, id).mal === 0, dauer: griffe.get(id)?.sekunden ?? 0 });

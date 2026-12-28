import type { Answer, Spot } from '../../contract.ts';
import type { World } from '../../sim/world.ts';
import { daneben } from '../mittendrin/quelle.ts';
import type { Eye } from './types.ts';

/** Um diesen Winkel darf man den kleinen Knopf verfehlen. */
const NACHSICHT = 0.2;

/** Der rote Knopf im Bus: Er klingelt, und die Tafel sagt, dass der Bus gleich hält. Das tut er an jeder Haltestelle, der Knopf verspricht also nichts Falsches. */
export function mitKnopf(w: World, train: string, out: Eye | null, klingelt: (at: Spot) => void, hupt: () => Answer): Eye | null {
  const knöpfe = out?.knöpfe, bus = knöpfe && w.traffic.cars.find((c) => `fahrzeug:auto-${c.id}` === train);
  if (!out || !knöpfe || !bus) return out;
  out.rat = 'Drück den roten Knopf.';
  out.tipp = (s) => {
    const k = knöpfe.find((q) => daneben(s, q.x, q.y, q.z, 0.03) < NACHSICHT);
    // Daneben getippt: Auch das tut etwas.
    if (!k) return hupt();
    klingelt(k);
    const { tour } = bus;
    if (!tour || tour.timer >= 0) return { ok: true, when: 'sofort', text: 'Ding! Wir halten schon.' };
    tour.ruf = true;
    return { ok: true, when: 'sofort', text: 'Ding! Wir halten gleich.' };
  };
  return out;
}

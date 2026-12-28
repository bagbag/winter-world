import type { Draw, InteriorPlan, Level, Site } from '../contract.ts';
import type { Model, V3 } from '../model.ts';
import { before, place, type Placed } from '../place.ts';

/** Innenraum eines Bauwerks, getrennt von seiner Außenhaut. Alle Orte lokal wie im Modell. */
export type Raum = {
  readonly plan: readonly InteriorPlan[];
  /** Haut, große Möbel und alles, worauf jemand sitzt */
  readonly fest: Draw;
  /** Kleines für die Nähe, nur durch die offene Front zu sehen */
  readonly nah: Draw;
  /** Bewegte Teile des Modells, die drinnen stehen */
  readonly bewegt: readonly string[];
};

/** `place` für ein Bauwerk mit Innenraum: Drinnen gilt das Raumlicht, außen Straße und Schnee. */
export function placeRaum<S>(site: Site, model: Model<S>, raum: Raum, at: V3, ry = 0, lit?: string | Level): Placed<S> {
  const stube = site.interior(raum.plan.map((p) => ({ ...p, at, ry }))), hier = (d: Draw): Draw => stube((g) => g.at(...at, ry, () => d(g)));
  hier(raum.fest)(site.g);
  site.near(at[0], at[2], hier(raum.nah), { seen: before(at, ry) });
  return place(site, { ...model, parts: model.parts.map((t) => (raum.bewegt.includes(t.name) ? { ...t, draw: stube(t.draw) } : t)) }, at, ry, lit);
}

import type { Draw, LampPlan, Level, Sight, Site } from '../contract.ts';
import type { LampSpot, Model } from '../model.ts';
import { place, type Placed } from '../place.ts';
import { punkt, type Stand } from './ort.ts';

/** Wie `place`, mit den Nahdetails in Häppchen (`nah`), damit es beim Heranfahren nicht ruckelt */
export function setzen<S>(site: Site, model: Model<S>, { x, y, z, ry }: Stand, o: { readonly lit?: string | Level; readonly sight?: Sight; /** eigene Sicht der bewegten Teile */ readonly teile?: Sight; readonly nah?: readonly Draw[] } = {}): Placed<S> {
  for (const n of o.nah ?? [model.detail]) site.near(x, z, (g) => g.at(x, y, z, ry, () => n(g)), o.sight);
  return place(site, { ...model, detail: () => {} }, [x, y, z], ry, o.lit, o.teile ?? o.sight);
}
/** Lampen eines Bauwerks, die einer eigenen Regel oder keinem Netz folgen */
export function lampen(site: Site, at: Stand, spots: readonly LampSpot[], regel: Pick<LampPlan, 'q' | 'on'>): void {
  for (const l of spots) {
    const [x, z] = punkt(at, l.x, l.z);
    site.lamp({ x, z, r: l.r, color: l.color, power: l.power, ...regel });
  }
}

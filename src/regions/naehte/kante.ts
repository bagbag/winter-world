/** Kanten aus Körpern: Ein Querschnitt läuft an einer Linie entlang. Links der Laufrichtung ist außen, wo der Werkstoff endet. */
import { clamp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { Geo, Opt } from '../../view/geo.ts';
import { heightAt } from '../../world/layout.ts';
import { grid, steps } from '../flaechen.ts';
import type { V3 } from '../model.ts';
import { landRoads, ring } from '../../world/table/index.ts';
import { frei } from '../wegband.ts';
import { along } from '../wollweiden/schafweide/strick.ts';

export type Punkt = ReturnType<typeof along>[number];
/** Stück eines Querschnitts: Abstand nach außen, Höhe über dem Boden, Farbe bis zum nächsten. `bei` nimmt den Boden an anderer Stelle, für senkrechte Wände. */
export type Rand = { readonly raus: number; readonly hoch: number; readonly farbe: number; readonly bei?: number };

/** Punkt neben der Linie: `raus` nach außen, `längs` in Laufrichtung */
export const neben = ({ p, dx, dz }: Punkt, raus: number, längs = 0, hoch = 0, bei = raus): V3 => {
  const x = p[0] + dz * raus + dx * längs, z = p[2] - dx * raus + dz * längs;
  return [x, heightAt(p[0] + dz * bei + dx * längs, p[2] - dx * bei + dz * längs) + hoch, z];
};
/** Teilt eine Linie in Stücke zu höchstens `stück` Schritten, ohne Straße und Gleis. Nachbarn teilen sich den Punkt am Stoß. */
export function züge(line: readonly XZ[], schritt: number, stück = 16, offen: (x: number, z: number) => boolean = frei): Punkt[][] {
  const out: Punkt[][] = [];
  let l: Punkt[] = [];
  const ab = (): void => { if (l.length > 1) out.push(l); };
  for (const p of along(line, schritt, heightAt)) {
    if (!offen(p.p[0], p.p[2])) { ab(); l = []; continue; }
    l.push(p);
    if (l.length > stück) { ab(); l = [p]; }
  }
  ab();
  return out;
}
/** 0 an Fahrbahn und Gleis, 1 ab `weit` Einheiten daneben: So läuft eine weiche Kante dort flach aus. */
export const auslauf = (x: number, z: number, weit = 3): number => clamp(Math.min(ring.nearest(x, z).d - 1.9, ...landRoads.map((r) => r.path.nearest(x, z).d - 2.75)) / weit);
/** Zieht den Querschnitt, von innen nach außen aufgezählt. `hart` lässt jede Fläche für sich stehen, sonst ist er rund. `höhe` staucht ihn je Punkt. */
export function profil(g: Geo, l: readonly Punkt[], q: readonly Rand[], o: Opt & { readonly hart?: boolean; readonly höhe?: (x: number, z: number) => number } = {}): void {
  const auf = l.map(({ p }) => o.höhe?.(p[0], p[2]) ?? 1);
  const ziehe = (r: readonly Rand[]): void => grid(g, steps(l.length - 1), steps(r.length - 1), (i, k) => neben(l[i]!, r[k]!.raus, 0, r[k]!.hoch * auf[i]! - 0.06 * (1 - auf[i]!), r[k]!.bei), 0, { ...o, cell: (_, k) => r[k]!.farbe });
  if (!o.hart) return ziehe(q);
  for (let i = 1; i < q.length; i++) ziehe([q[i - 1]!, q[i]!]);
}

/** Wo zwischen den Orten etwas liegen darf: abseits von Wegen, Gleis, Straße, Bauten und den Plätzen der Bewohner. */
import type { XZ } from '../../../core/path.ts';
import { houses, walk } from '../../../world/layout.ts';
import { blocks } from '../../../world/places.ts';
import { distanceTo, landRoads, ring } from '../../../world/table/index.ts';
import { BALG, OFEN, toLocal, toTable } from '../lage.ts';
import { BUNKER, HAUL } from '../grosser-ofen/takt.ts';
import { life } from '../life.ts';
import { plots } from '../plots.ts';

type Leg = readonly [XZ, XZ];
const near = (x: number, z: number, [[ax, az], [bx, bz]]: Leg): number => {
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const here = ([x, z]: XZ): boolean => x > 200 && z < -70;
/** Fußwege, dazu alle Wege zu Sitz- und Arbeitsplätzen */
const legs: readonly Leg[] = [
  ...walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i): Leg => [l.pts[i]!, b]))),
  ...Object.values(life.districts).flatMap((d) => d.offers ?? []).flatMap((o) => (typeof o.room === 'number' ? [] : o.room)).flatMap((s) => { const p = [...(s.via ?? []), s.at]; return p.map((b, i): Leg => [p[Math.max(0, i - 1)]!, b]); }),
  // Gleis des Sandwagens
  [toTable(OFEN, BUNKER.x, BUNKER.z), toTable(OFEN, BUNKER.x - HAUL, BUNKER.z)] as Leg,
].filter(([a, b]) => here(a) || here(b));
const solid = [...blocks, ...houses].filter((b) => here([b.x, b.z]));

/** Ist um x, z im Umkreis `r` nichts, das stört? `yard`: auch auf den Grundstücken der Areale */
export function frei(x: number, z: number, r: number, yard = false): boolean {
  if (ring.nearest(x, z).d < 2.4 + r || landRoads.some((q) => q.path.nearest(x, z).d < 2.9 + r)) return false;
  if (yard ? Math.hypot(...toLocal(OFEN, x, z)) < 16.4 + r || Math.hypot(x - BALG.x, z - BALG.z) < 5 : plots.some((p) => p.ground.some((b) => distanceTo(b, x, z) < r + 0.5))) return false;
  if (solid.some((b) => { const [u, v] = toLocal(b, x, z); return Math.abs(u) < b.w / 2 + r + 0.3 && Math.abs(v) < b.d / 2 + r + 0.3; })) return false;
  return legs.every((l) => near(x, z, l) > 1.1 + r);
}

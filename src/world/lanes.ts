/** Fahrspuren aller Straßen: erst die der Stadt, dann die der Landstraßen. Beide hängen an den Wendeschleifen der Stadt zusammen. */
import { Path, bezier, pose, type XZ } from '../core/path.ts';
import { landRoads, ringCrossings } from './table/index.ts';
import { heightAt, roadsAcross } from './terrain.ts';
import { LANE_OFF, arms, crossingDefs, roads, trimOf, type RoadEdge } from './town.ts';

export type Lane = {
  id: number; path: Path; edge: RoadEdge; dir: 1 | -1; from: string; to: string; conn: boolean; next: Lane[];
  /** Außerhalb der Stadt */
  land: boolean;
  /** Zebrastreifen am Ende bzw. am Anfang der Spur */
  zebraEnd: number; zebraStart: number;
  /** Bahnübergänge der Reihe nach, `i` ist ihr Platz in `World.gates` */
  crossings: { i: number; s: number }[];
};
export const lanes: Lane[] = [];

const way = (id: string): Path => roadsAcross[landRoads.findIndex((r) => r.id === id)]!;
const wald = way('wald'), fork = wald.nearest(-178, 1).s;
const land = (id: string, a: string, b: string, path: Path): RoadEdge => ({ id: `land/${id}`, a, b, walks: false, loop: a === b, path });
/** `kW` und `kE`: Hier mündet das Land in die Wendeschleifen, sie sind die Kreisel am Stadtrand. */
const across: readonly RoadEdge[] = [
  land('wald', 'kW', 'jWald', wald.offset(0, 0, fork)), land('waldrand', 'jWald', 'jWeide', wald.offset(0, fork)),
  land('südwest', 'jWeide', 'jSchaf', way('südwest')), land('kehre-südwest', 'jSchaf', 'jSchaf', way('kehre-südwest')),
  land('nordwest', 'jWald', 'jEsel', way('nordwest')), land('nord', 'jEsel', 'jGlut', way('nord')), land('nordost', 'jGlut', 'jKlem', way('nordost')),
  land('ost', 'kE', 'jKlem', way('ost')), land('südost', 'jKlem', 'jFest', way('südost')), land('kehre-südost', 'jFest', 'jFest', way('kehre-südost')),
];
/** Am Eselsohr knickt die Straße spitz ab, dort holt man weiter aus. Auf der Schleife ist die Mündung kurz, damit davor und dahinter ein Gespann Platz hat. */
const MOUTH = 2.2;
const trim = (n: string, loop: boolean): number => (n[0] === 'k' ? (loop ? MOUTH : 3.5) : n[0] === 'j' ? (loop ? 4 : n === 'jEsel' ? 11 : 5.4) : trimOf(n));

const zebraAt = (e: RoadEdge, start: boolean): number => Object.values(arms).flat().find((a) => a.edge === e && a.atStart === start)?.zebra ?? -1;
const gates = [
  ...crossingDefs.map(({ road, x, z }, i) => ({ road, x, z, i })),
  ...ringCrossings.map(({ road, x, z }, k) => ({ road: `land/${road}`, x, z, i: crossingDefs.length + k })),
];
/** Die Spur liegt auf dem Boden, den man sieht. */
function drape(p: Path): void {
  for (let i = 0; i < p.n; i++) p.ys[i] = heightAt(p.xs[i]!, p.zs[i]!);
}
function lay(e: RoadEdge, dir: 1 | -1, a: string, b: string, from: number, to: number, isLand: boolean): void {
  let path = e.path.offset(e.loop ? 0 : LANE_OFF * dir, from, to);
  if (dir < 0) path = path.reversed();
  if (isLand) drape(path);
  const crossings = gates.filter((g) => g.road === e.id).map((g) => ({ i: g.i, s: path.nearest(g.x, g.z).s })).sort((p, q) => p.s - q.s);
  lanes.push({ id: lanes.length, path, edge: e, dir, from: dir > 0 ? a : b, to: dir > 0 ? b : a, conn: false, next: [], land: isLand, zebraEnd: zebraAt(e, dir < 0), zebraStart: zebraAt(e, dir > 0), crossings });
}
for (const e of [...roads, ...across]) {
  const isLand = !roads.includes(e), end = e.path.len, mouth = !isLand && e.loop ? (e.a === 'tW' ? 'kW' : 'kE') : null;
  if (mouth) {
    // Die Schleife zerfällt an der Mündung in Ein- und Ausfahrt.
    const { a } = e, road = across.find((r) => r.a === mouth)!.path, { s } = e.path.nearest(road.xs[0]!, road.zs[0]!);
    lay(e, 1, a, mouth, trim(a, true), s - MOUTH, isLand);
    lay(e, 1, mouth, a, s + MOUTH, end - trim(a, true), isLand);
  } else for (const dir of e.loop ? ([1] as const) : ([1, -1] as const)) lay(e, dir, e.a, e.b, trim(e.a, e.loop), end - trim(e.b, e.loop), isLand);
}
{
  const p = pose(), q = pose();
  for (const a of lanes.slice()) for (const b of lanes.slice()) {
    if (a.conn || b.conn || a.to !== b.from) continue;
    // Auf der Straße wendet niemand, und in der Schleife fährt niemand ein zweites Mal herum.
    if (a.edge === b.edge && !(a.edge.loop && a.to[0] === 'k')) continue;
    a.path.at(a.path.len, p);
    b.path.at(0, q);
    const d = Math.hypot(q.x - p.x, q.z - p.z) * 0.45, pts: XZ[] = [];
    for (let i = 0; i <= 16; i++) pts.push(bezier([p.x, p.z], [p.x + p.dx * d, p.z + p.dz * d], [q.x - q.dx * d, q.z - q.dz * d], [q.x, q.z], i / 16));
    const path = new Path(pts);
    if (a.land || b.land) drape(path);
    const c: Lane = { id: lanes.length, path, edge: a.edge, dir: 1, from: a.to, to: a.to, conn: true, next: [b], land: a.land || b.land, zebraEnd: -1, zebraStart: -1, crossings: [] };
    lanes.push(c);
    a.next.push(c);
  }
}

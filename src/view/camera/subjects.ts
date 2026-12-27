/** Ziele, denen die Kamera folgen kann: wo sie sind, wie groß sie sind und, wo die Strecke feststeht, wo sie bald sein werden. */
import { pose, type Pose } from '../../core/path.ts';
import type { Elf } from '../../sim/workshop.ts';
import type { EdgeId } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { railFront, railLake, railTown } from '../../world/layout.ts';

export type Point = { x: number; y: number; z: number };
export type Subject = {
  readonly key: string;
  /** Halbe Breite und halbe Höhe dessen, was zu sehen sein soll */
  readonly wide: number; readonly tall: number;
  /** Steht der Weg fest? Sonst schätzt ihn die Kamera aus der Bewegung. */
  readonly known: boolean;
  /** Mitte des Ziels in `ahead` Sekunden. false: gerade nicht zu sehen (im Haus, im Zug). */
  readonly at: (ahead: number, out: Point) => boolean;
};

const LEN: Record<EdgeId, number> = { front: railFront.len, lake: railLake.len, town: railTown.len };
const TRACK = { front: railFront, lake: railLake, town: railTown };
export function trainAt(w: World, id: number, back: number, ahead: number, out: Pose): Pose {
  const t = w.rail.trains[id]!, over = t.s - back + t.v * ahead - LEN[t.edge];
  // Hinter dem Ende der Kante geht es auf der nächsten weiter.
  return over > 0 ? TRACK[w.rail.nextEdge(t, t.edge)].at(over, out) : w.rail.point(t, back - t.v * ahead, out);
}
export function carAt(w: World, id: number, ahead: number, out: Pose): Pose {
  const c = w.traffic.cars[id]!;
  if (c.parked || c.v * ahead < 0.05) return w.traffic.pose(c, out);
  let s = c.s - c.len / 2 + c.v * ahead, lane = c.lane;
  if (s < 0) return w.traffic.pose(c, out);
  for (const n of c.route) {
    if (s <= lane.path.len) break;
    s -= lane.path.len;
    lane = n;
  }
  return lane.path.at(Math.min(s, lane.path.len), out, c.lat);
}

const o = pose();
const put = (out: Point, x: number, y: number, z: number): true => {
  out.x = x;
  out.y = y;
  out.z = z;
  return true;
};
/** Figuren gehen auf Zuruf; ihren Weg schätzt die Kamera aus der Bewegung. */
export function person(p: { readonly id: number; x: number; y: number; z: number; visible: boolean; size: number; kind: string }): Subject {
  const fox = p.kind === 'fuchs', tall = fox ? 0.35 : 0.6 * p.size;
  return { key: `figur:${p.id}`, known: false, wide: fox ? 0.45 : 0.28, tall, at: (_, out) => put(out, p.x, p.y + tall, p.z) && p.visible };
}
export const elf = (e: Elf): Subject => ({ key: `wichtel:${e.id}`, known: false, wide: 0.28, tall: 0.6 * e.size, at: (_, out) => put(out, e.x, e.y + 0.6 * e.size, e.z) && e.visible });
export const car = (w: World, id: number): Subject => ({ key: `auto:${id}`, known: true, wide: 1.3, tall: 0.75, at: (t, out) => (carAt(w, id, t, o), put(out, o.x, 0.9, o.z)) });
/** Bei Zügen steht der zweite Wagen in der Mitte, so sind Lok und Anfang des Zugs im Bild. */
export function train(w: World, id: number): Subject {
  const t = w.rail.trains[id]!, c = t.cars[Math.min(1, t.cars.length - 1)]!;
  return { key: `zug:${id}`, known: true, wide: 2.2, tall: 0.9, at: (a, out) => (trainAt(w, id, c.back + c.len / 2, a, o), put(out, o.x, 1.2, o.z)) };
}

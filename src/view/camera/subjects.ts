/** Ziele, denen die Kamera folgen kann: wo sie sind, wie groß sie sind und, wo die Strecke feststeht, wo sie bald sein werden. */
import { Events } from '../../sim/events.ts';
import { pose, type Pose } from '../../core/path.ts';
import type { Elf } from '../../sim/workshop.ts';
import type { Person } from '../../sim/people.ts';
import type { EdgeId } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { railFront, railLake, railTown } from '../../world/layout.ts';

export type Point = { x: number; y: number; z: number };
/** Fahrweg eines Zugs: der Punkt `voraus` vor der Lokspitze (negativ: dahinter) in `ahead` Sekunden, dx/dz in Fahrtrichtung. `mitte`: so weit hinter der Spitze liegt das Ziel */
export type Gleis = { readonly at: (voraus: number, ahead: number, out: Pose) => void; readonly v: number; readonly mitte: number };
export type Subject = {
  readonly key: string;
  /** Halbe Breite und halbe Höhe dessen, was zu sehen sein soll */
  readonly wide: number; readonly tall: number;
  /** Steht der Weg fest? Sonst schätzt ihn die Kamera aus der Bewegung. */
  readonly known: boolean;
  /** Mitte des Ziels in `ahead` Sekunden. false: gerade nicht zu sehen (im Haus, im Zug). */
  readonly at: (ahead: number, out: Point) => boolean;
  /** Nur für Züge und wer darin sitzt: So findet die Kamera durch die Tunnel. */
  readonly gleis?: () => Gleis | null;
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
  let s = c.s - c.body / 2 + c.v * ahead, lane = c.lane;
  if (s < 0) return w.traffic.pose(c, out);
  for (const n of c.route) {
    if (s <= lane.path.len) break;
    s -= lane.path.len;
    lane = n;
  }
  return lane.path.at(Math.min(s, lane.path.len), out, c.lat);
}

const o = pose(), q = { ...pose(), dy: 0 };
const put = (out: Point, x: number, y: number, z: number): true => {
  out.x = x;
  out.y = y;
  out.z = z;
  return true;
};
/**
 * Bei Figuren zählen Kopf und Brust: Die Beine verdeckt oft schon die Theke, an der sie stehen.
 * Figuren gehen auf Zuruf; ihren Weg schätzt die Kamera aus der Bewegung.
 */
const figure = (key: string, p: { x: number; y: number; z: number; visible: boolean; size: number }, pose: () => 'aufrecht' | 'liegt' | 'tier'): Subject => ({
  key, known: false, wide: 0.26, tall: 0.28, at: (_, out) => put(out, p.x, p.y + { aufrecht: 0.84, liegt: 0.35, tier: 0.42 }[pose()] * p.size, p.z) && p.visible,
});
export function person(p: Person): Subject {
  const f = figure(`figur:${p.id}`, p, () => (p.kind === 'fuchs' ? 'tier' : 'aufrecht'));
  // Fahrgäste der Seilbahn zeichnet die Gondel; ihre Lage bleibt trotzdem die der Figur.
  return { ...f, at: (t, out) => f.at(t, out) || p.aboard === 'seilbahn' };
}
export const elf = (e: Elf): Subject => figure(`wichtel:${e.id}`, e, () => (e.pose === 'liegt' ? 'liegt' : 'aufrecht'));
export const car = (w: World, id: number): Subject => ({ key: `auto:${id}`, known: true, wide: 1.3, tall: 0.75, at: (t, out) => (carAt(w, id, t, o), put(out, o.x, o.y + 0.9, o.z)) });
/** Zug des Großen Rings, `n` ist seine Stelle im Fahrplan */
export function ringTrain(w: World, n: number): Subject {
  const { v } = w.ring.trains[n]!, k = Math.min(1, v.cars.length - 1);
  return { key: `ring:${n}`, known: true, wide: 2.2, tall: 0.9, at: (a, out) => { const { line, v } = w.ring.trains[n]!; return (line.carPose(v, k, q, v.v * a), put(out, q.x, q.y + 1.2, q.z)); }, gleis: () => {
    const { line, v } = w.ring.trains[n]!, c = v.cars[k]!;
    return { v: v.v, mitte: c.back + c.len / 2, at: (d, a, out) => void line.path.at(v.s + v.len / 2 + v.v * a + d, out) };
  } };
}
/** Das Geschenk mit dem goldenen Stern. Nach der Ankunft bleibt der Blick noch an der Haustür. */
export const gift = (w: World): Subject => ({ key: 'geschenk', known: false, wide: 0.8, tall: 0.8, at: (_, out) => {
  const p = w.workshop.wunsch.ort;
  return !!p && put(out, p.x, p.y, p.z);
} });
export const balloon = (w: World): Subject => ({ key: 'ballon', known: true, wide: 3, tall: 5, at: (_, out) => {
  const { x, y, z, on } = Events.balloon(w.hour);
  return on > 0 && put(out, x, y + 4, z);
} });
/** Schlüssel eines Fahrzeugs bei Kamera und Hindernissen: `zug:0`, `ring:1`, `auto:12` */
export function bodyKey(w: World, id: string): string {
  const n = w.ring.trains.findIndex(({ v }) => v.id === id);
  return n < 0 ? id.slice('fahrzeug:'.length).replace('-', ':') : `ring:${n}`;
}
/** Bei Zügen steht der zweite Wagen in der Mitte, so sind Lok und Anfang des Zugs im Bild. */
export function train(w: World, id: number): Subject {
  const t = w.rail.trains[id]!, c = t.cars[Math.min(1, t.cars.length - 1)]!;
  return { key: `zug:${id}`, known: true, wide: 2.2, tall: 0.9, at: (a, out) => (trainAt(w, id, c.back + c.len / 2, a, o), put(out, o.x, 1.2, o.z)), gleis: () => ({ v: t.v, mitte: c.back + c.len / 2, at: (d, a, out) => void trainAt(w, id, -d, a, out) }) };
}

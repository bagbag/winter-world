/** Weg des Kurzen Freitags: aus der Geschenkefabrik durch die Stadt, über den Südbogen auf den Großen Ring und über den Nordbogen zurück. Ein einziger geschlossener Weg über beide Netze. */
import { Path, pose, type XZ } from '../core/path.ts';
import { LINK_IN, LINK_OUT, SIDING_S, SIDING_W, S_WORKSHOP, railFront, railLake, railTown, sidingOffset } from './town.ts';
import { ring } from './table/network.ts';

export type Section = 'front' | 'lake' | 'town' | 'ring' | 'hinaus' | 'herein';
/** Stück des Wegs: `u` zählt auf dem ganzen Umlauf, `s` auf dem Gleis, das dort liegt. */
export type Part = { readonly on: Section; readonly u0: number; readonly u1: number; readonly s0: number; readonly s1: number };
export type Tour = { readonly path: Path; readonly parts: readonly Part[] };

const RAILS: Record<Section, Path> = { front: railFront, lake: railLake, town: railTown, ring, hinaus: LINK_OUT.path, herein: LINK_IN.path };
/** Wie der Päckchenzug nimmt er beide Ausweichen und lässt die Personenzüge vorbei. */
const aside = (s: number): number => sidingOffset(SIDING_W, s) + sidingOffset(SIDING_S, s);

/** Beginn und Reihenfolge sind bei beiden Fassungen gleich, nur das letzte Stück ist ein anderes: um den See oder durch den Stadtbogen. */
export function tour(last: 'lake' | 'town'): Tour {
  const bends = [SIDING_W, SIDING_S].flatMap((d) => [d.from, d.from + d.ramp, d.to - d.ramp, d.to]);
  const cuts = [LINK_IN.to, ...bends, railFront.len];
  const plan: readonly (readonly [Section, number, number])[] = [
    ['front', 0, LINK_OUT.from], ['hinaus', 0, LINK_OUT.path.len], ['ring', LINK_OUT.to, LINK_IN.from], ['herein', 0, LINK_IN.path.len],
    ...cuts.slice(1).map((s, i) => ['front', cuts[i]!, s] as const), [last, 0, RAILS[last].len],
  ];
  const pts: XZ[] = [], o = pose(), parts: Part[] = [];
  let u = 0;
  for (const [on, s0, s1] of plan) {
    const u0 = u, n = Math.ceil((s1 - s0) / 0.5);
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      RAILS[on].at(s, o, on === 'front' ? aside(s) : 0);
      const was = pts.at(-1), d = was ? Math.hypot(o.x - was[0], o.z - was[1]) : 0;
      if (was && d < 0.02) continue;
      u += d;
      pts.push([o.x, o.z]);
    }
    parts.push({ on, u0, u1: u, s0, s1 });
  }
  // Der Weg schließt sich selbst, der letzte Punkt ist der erste.
  pts.pop();
  const path = new Path(pts, true), r = parts.find((p) => p.on === 'ring')!;
  for (let i = 0; i < path.n; i++) {
    const at = i * path.step;
    if (at > r.u0 && at < r.u1) path.ys[i] = ring.at(onPart(r, at), o).y;
  }
  return { path, parts };
}
/** Bogenlänge auf dem Gleis des Stücks; über seine Enden hinaus gerade weitergezählt */
export const onPart = (p: Part, u: number): number => p.s0 + ((u - p.u0) * (p.s1 - p.s0)) / (p.u1 - p.u0);
export const onTour = (p: Part, s: number): number => p.u0 + ((s - p.s0) * (p.u1 - p.u0)) / (p.s1 - p.s0);
/** Hier lädt er, auf dem Gleis der Laderampe. */
export const RAMP: XZ = (() => { const o = railFront.at(S_WORKSHOP, pose(), aside(S_WORKSHOP)); return [o.x, o.z]; })();

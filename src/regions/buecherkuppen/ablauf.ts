import { clamp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { Hold, Person, Pose } from '../../sim/people.ts';
import type { Acting, Offer, OfferId, Script, Stand as Platz } from '../../sim/visit.ts';
import { punkt, type Stand } from './ort.ts';

/* Bausteine für die Tagesläufe der Region. Ohne three: Die Simulation lädt sie. */

/** Platz im System eines Bauwerks. `lift` zählt ab dem begehbaren Boden, beim Sitzen ist es die Sitzhöhe weniger 0,3. */
export const platz = (s: Stand, at: XZ, face: XZ, o: { readonly via?: readonly XZ[]; readonly lift?: number; readonly sitz?: number } = {}): Platz =>
  ({ at: punkt(s, ...at), face: punkt(s, ...face), ...(o.via && { via: o.via.map((v) => punkt(s, ...v)) }), ...(o.lift !== undefined && { lift: o.lift }), ...(o.sitz !== undefined && { sitz: o.sitz }) });
/** Arbeitsplatz: Es kommt nur, wer ihn im Tagesplan hat, und bleibt bis zum nächsten Schritt. */
export const ARBEIT = { appeal: () => 0, stay: [900, 900] } as const satisfies Partial<Offer>;
/** Nur für Große */
export const GROSSE = (p: Person): number => (p.kind === 'kind' ? 0 : 1);

/** Wie `a.stay`, hört aber auf, sobald es Zeit ist zu gehen. Eine begonnene Begegnung geht vor. */
export function* bleib(p: Person, a: Acting, sec: number, note: string, pose: Pose, face: XZ): Script {
  for (const go = a.stay(p, sec, note, pose, face); !go.next().done && (p.scene || !a.over(p)); ) yield;
  p.pose = 'steh';
}
/** Wie `a.stay`, meldet dabei den Fortschritt 0…1 an ein Teil, das mitläuft. */
export function* dauert(p: Person, a: Acting, sec: number, note: string, pose: Pose, face: XZ, each: (q: number) => void): Script {
  const from = a.world.time;
  for (const go = a.stay(p, sec, note, pose, face); !go.next().done; ) {
    each(clamp((a.world.time - from) / sec));
    yield;
  }
  each(1);
}
/** Wie `a.line`, meldet dabei den Fortschritt 0…1. */
export function* unterwegs(p: Person, a: Acting, to: XZ, each: (q: number) => void): Script {
  const { x, z } = p, way = Math.hypot(to[0] - x, to[1] - z) || 1;
  for (const go = a.line(p, to); !go.next().done; ) {
    each(clamp(Math.hypot(p.x - x, p.z - z) / way));
    yield;
  }
  each(1);
}
export function* entlang(p: Person, a: Acting, pts: readonly XZ[]): Script {
  for (const q of pts) yield* a.line(p, q);
}
/** Was jemand der Reihe nach tut, bis es Zeit ist zu gehen */
export type Tat = { readonly sec: number; readonly note: string; readonly pose: Pose; readonly hold?: Hold; readonly mood?: Person['mood'] };
export function* reihum(p: Person, a: Acting, face: XZ, taten: readonly Tat[]): Script {
  for (let i = 0; !a.over(p); i++) {
    const t = taten[i % taten.length]!;
    p.hold = t.hold ?? '';
    p.mood = t.mood ?? 'ruhig';
    yield* bleib(p, a, t.sec, t.note, t.pose, face);
  }
  p.hold = '';
}
/** Agathe fragt. Ohne Gegenüber wartet sie, das kommt vor. */
export const interview = (gast: OfferId): NonNullable<Offer['script']> => function* (p, a, stand) {
  for (let i = 0; !a.over(p); i++) {
    const da = a.world.people.visits.at(gast).some((q) => q.pose === 'sitz');
    p.hold = 'brief';
    yield* bleib(p, a, 5, da ? ['schreibt mit. Fast wörtlich', 'fragt nach. Es klang zu gut', 'notiert, was stimmt. Es ist wenig'][i % 3]! : 'wartet auf jemanden mit einer Meinung', 'sitz', stand!.face);
  }
  p.hold = '';
};

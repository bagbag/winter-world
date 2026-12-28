/** Was Pläne und Ansicht in Klemmenau über die Leute wissen: Plätze an Bauwerken, wer wo zupackt, was alle tun, wenn die Katze kommt. */
import { smooth } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { Person, Pose } from '../../sim/people.ts';
import type { Acting, Offer, OfferId, Script, Stand } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';
import { QUARTERS } from '../../world/quarters.ts';
import { BESUCH } from './katzenwarte/haltungen.ts';
import { KATZENKOPF } from './katzenwarte/lage.ts';
import { punkt, type Fuß } from './lage.ts';

/** Stromviertel der Region */
export const EIGEN = QUARTERS.indexOf('Klemmenau');

/** Platz an einem Bauwerk, alles von dessen Fuß aus */
export const platzAn = (o: Fuß, at: XZ, face: XZ, via: readonly XZ[] = [], lift = 0): Stand => ({ at: punkt(o, ...at), face: punkt(o, ...face), via: via.map((v) => punkt(o, ...v)), lift });

/**
 * 0…1: Hat jemand von diesem Angebot die Hand am Gerät? Steigt auf dem letzten halben Schritt, deshalb ruckt nichts.
 * `y` ist die Höhe des Bodens dort. Ohne Bewohner bleibt alles liegen.
 */
export function nahe(w: World, id: OfferId, o: Fuß, at: XZ, wer: (p: Person) => boolean = () => true, y = 0): number {
  const [x, z] = punkt(o, ...at);
  let k = 0;
  for (const p of w.people.visits.rooms.get(id)?.seats ?? []) if (p?.visible && Math.abs(p.lift - y) < 1 && wer(p)) k = Math.max(k, 1 - smooth(0.1, 0.6, Math.hypot(p.x - x, p.z - z)));
  return k;
}

/** Sekunden seit Beginn ihres Besuchs, sonst −1 */
export const katze = (w: World): number => w.events.t.katze!;
/** Bleibt, bis die Zeit um ist, der Tag weitergeht oder die Katze kommt oder geht. */
export function* bleib(p: Person, a: Acting, sekunden: number, note: string, pose: Pose, face?: XZ): Script {
  const w = a.world, bis = w.time + sekunden, da = katze(w) >= 0;
  while (w.time < bis && !a.over(p) && katze(w) >= 0 === da) yield* a.stay(p, 0.3, note, pose, face);
}

/** Texte zu ihrem Besuch: Sie kommt, sie schaut, das Licht ist aus, sie blinzelt, sie geht. */
export type Regung = readonly [kommt: string, schaut: string, dunkel: string, blinzelt: string, geht: string];
const { da: DA, schreck: AUS, fort: FORT, blinzeln } = BESUCH.abwehr, BLINZELN = blinzeln[0]!;
/** Sieht ihr zu, solange sie da ist. Niemand läuft davon, niemand fängt ein Gespräch an. Wer sitzt, bleibt sitzen.
 * Auch der nächste Schritt im Tagesplan wartet, außer `weg` ruft: So kommt Ohmke zum Reparieren. */
export function* zuschauen(p: Person, a: Acting, [kommt, schaut, dunkel, blinzelt, geht]: Regung, sitzt: boolean, face: XZ = KATZENKOPF, weg: () => boolean = () => false): Script {
  const w = a.world, hold = p.hold, tu = function* (note: string, pose: Pose): Script {
    for (const _ of a.stay(p, 0.3, note, sitzt ? 'sitz' : pose, face)) {
      p.ready = -1;
      yield;
    }
  };
  while (katze(w) >= 0 && !weg()) {
    const t = katze(w), finster = w.power.level[EIGEN]! < 0.5;
    if (t >= AUS && finster) p.hold = 'kerze';
    p.mood = t < DA ? 'ruhig' : t < AUS + 2 ? 'staunt' : t > BLINZELN && t < BLINZELN + 2.7 ? 'müde' : 'froh';
    if (t < DA) yield* tu(kommt, 'steh');
    else if (t < BLINZELN) yield* tu(t >= AUS && finster ? dunkel : schaut, 'schau');
    // Langsam zurückblinzeln: Die halb geschlossenen Augen kommen von „müde“.
    else if (t < FORT - 2) yield* tu(blinzelt, 'schau');
    else yield* tu(geht, 'wink');
  }
  p.mood = 'ruhig';
  p.hold = hold;
}
/** Verweilen mit Blick für die Katze. `ausweichen` ist der Platz, von dem aus man ihr zusieht, wenn der eigene ihr gehört. */
export const verweilen = (pose: Pose, regung: Regung, ausweichen?: (s: Stand) => XZ): NonNullable<Offer['script']> =>
  function* (p, a, s) {
    const note = p.note, platz = s!, weg = ausweichen?.(platz);
    while (!a.over(p)) {
      if (katze(a.world) < 0) yield* bleib(p, a, 60, note, pose, platz.face);
      else {
        if (weg) {
          p.lift = 0;
          yield* a.line(p, weg);
        }
        yield* zuschauen(p, a, regung, pose === 'sitz' && !weg);
        if (weg) {
          yield* a.line(p, platz.at);
          p.lift = platz.lift ?? 0;
        }
      }
    }
  };
/** Von Werk und Siedlung aus sieht man nur ihre Ohren. */
export const FERN: Regung = [
  'hört die Glocke von drüben', 'sieht zwei Ohren am Horizont. Beide gehören zusammen', 'hat die Kerze seit dem letzten Mal in der Tasche',
  'blinzelt langsam zurück. Das gehört sich so', 'winkt den Ohren nach',
];

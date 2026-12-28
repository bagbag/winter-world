import type { XZ } from '../core/path.ts';
import { S_STATION, railLake, trafos, zebras } from '../world/layout.ts';
import { nearestStop, type Vehicle } from '../sim/traffic.ts';
import type { Stand } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';
import { LEGS, legNo } from '../sim/workshop.ts';
import type { Parcel } from '../sim/parcels.ts';

/**
 * Die Aufstellung vor dem ersten Bild, wie im Theater: Wer die Geschichte trägt, steht bereit, danach geschieht alles wirklich.
 * So hängt kein Augenblick davon ab, wie sich die übrige Welt im Vorlauf entwickelt hat.
 */

/** Woraus rail.ts die Bremsfahrt rechnet: v² = 1,7 × Weg bis zum Halt. Der Test der Kapitel merkt, wenn sich das ändert. */
const BREMSE = 1.7;
/** So lange dauert eine Fahrt des Karussells, wie in market.ts. */
export const FAHRT = 25;
/** So viel länger als sonst steht der Güterzug, in s. */
const GÜTER_WARTET = 60;
/** Farbton der Bahn und ihres Papiers, wie sein Schal */
const ROT = 0;
/** So weit vor ihrem Ziel stehen Volta und der Lieferwagen bereit. */
const VOLTAS_WEG = 8, PÄCKCHEN_WEG = 12;

/** Wer gerade mitfährt, bleibt sitzen. Sonst stiege er am Bahnsteig aus einem Zug, der gleich ganz woanders ist. */
function bleibtSitzen(w: World): void {
  for (const p of w.people.list) if (p.aboard && p !== w.people.eilig) Object.assign(p, { script: null, day: null });
}

/** Der Schienenbus hält in `sek` Sekunden am Bahnhof, bis dahin sieht man ihn einfahren. Wer ihm im Weg wäre, fährt weit weg am See. */
export function zugHält(w: World, sek: number): void {
  const { trains, zones } = w.rail, bus = trains.find((t) => t.kind === 'schienenbus')!;
  // Die Wurzel des Wegs nimmt beim Bremsen gleichmäßig ab.
  const weg = ((sek * Math.sqrt(BREMSE)) / 2 + Math.sqrt(0.12)) ** 2, v = Math.sqrt(BREMSE * weg);
  if (v > bus.vmax) throw new RangeError(`So lange bremst der Zug nicht: ${sek} s`);
  bleibtSitzen(w);
  // Die Vögel sitzen auf dem Bahnhofsdach und fliegen auf, sobald er abfährt.
  Object.assign(w.flock, { from: 'bahnhof', to: 'bahnhof', since: null });
  let see = railLake.len * 0.35;
  for (const t of trains) {
    // Der Güterzug steht an seinen Halten auf dem Ausweichgleis und lädt. Er lässt dem Schienenbus die Ausfahrt.
    if (t.kind === 'güter' && t.stop) {
      t.timer = -GÜTER_WARTET;
      continue;
    }
    if (t === bus) Object.assign(t, { edge: 'front', prev: 'lake', s: S_STATION + t.len / 2 - weg, v });
    else {
      Object.assign(t, { edge: 'lake', prev: 'front', s: see, v: t.vmax });
      see += 70;
    }
    Object.assign(t, { state: 'fährt', timer: 0, stop: null, done: new Set(t === bus || t.kind === 'güter' ? ['kragenknopf'] : []) });
    for (const z of zones) if (z.holder === t.id) z.holder = -1;
  }
}

/** Hält Autos von den Zebrastreifen bei diesen Punkten fern, als stünde dort schon jemand. `wieder` gibt sie zurück. */
export function zebraFrei(w: World, orte: readonly XZ[], wieder = false): void {
  for (const [x, z] of orte) {
    const weit = (q: { x: number; z: number }): number => Math.hypot(q.x - x, q.z - z);
    w.traffic.zebraPeds[zebras.reduce((a, b) => (weit(b) < weit(a) ? b : a)).id]! += wieder ? -1 : 1;
  }
}

/** Das Karussell dreht sich schon und fährt noch `sek` Sekunden. Wer aufgestiegen ist, reitet mit. */
export function karussellFährt(w: World, sek: number): void {
  Object.assign(w.market.carousel, { phase: 'fahrt', t: FAHRT - sek, v: 0.62 });
}

/** Der Strom ist schon fort: In der Stadt ist es dunkel, und niemand hat etwas repariert. */
export function stromFort(w: World): void {
  w.power.blackout();
  for (const { q } of trafos) {
    w.power.failed[q] = true;
    w.power.level[q] = 0;
  }
}

/** Stellt ein Auto auf die Straße, `weit` vor die Stelle, an der es bei diesem Ort hält. */
function hinstellen(c: Vehicle, x: number, z: number, weit: number): void {
  const { lane, s } = nearestStop(x, z), stopAt = { lane, s: s - weit };
  Object.assign(c, { ...stopAt, stopAt, trail: [], route: [], v: 0, lat: 0, latGoal: 0, parked: false });
}

/** Volta wartet schon in ihrem Wagen kurz vor dem Trafo im Viertel `q` und fährt los, sobald `wann` eintritt. */
export function voltaBereit(w: World, q: number, wann: () => boolean): void {
  const auto = w.traffic.cars.find((c) => c.kind === 'elektro')!, trafo = trafos.find((t) => t.q === q)!;
  hinstellen(auto, trafo.x, trafo.z, VOLTAS_WEG);
  auto.script = (function* () {
    while (!wann()) yield;
    yield* w.power.electrician(auto);
  })();
}

/** Der Lieferwagen biegt gleich zu Herrn Eilig ein und bringt ihm die rote Bahn. Sonst ist kein Päckchen unterwegs, das ihn aufhielte. */
export function päckchenKommt(w: World): void {
  const { parcels, traffic, people } = w, haus = people.eilig.home!, [wagen, ...andere] = traffic.cars.filter((c) => c.kind === 'lieferwagen');
  parcels.wishes = [];
  parcels.delivered.delete(haus.id);
  parcels.list = [{ ...parcels.list[0]!, house: haus.id, state: 'halle', slot: 0, carrier: -1, from: null, t: 1, age: 0, round: parcels.round, kind: 'bahn', hue: ROT, paper: true, ribbon: true, oops: false }];
  hinstellen(wagen!, haus.door[0], haus.door[1], PÄCKCHEN_WEG);
  wagen!.script = parcels.van(wagen!);
  // Der zweite Wagen nähme ihm das Päckchen sonst weg.
  for (const c of andere) c.script = (function* () {})();
}

/** Niemand sonst ist am Bahnhof, sonst steht er im Weg, wenn die Kamera dicht an Herrn Eilig ist. */
export function bahnhofLeer(w: World): void {
  const { list, eilig } = w.people;
  bleibtSitzen(w);
  for (const p of list) if (p !== eilig && !p.aboard && p.x > -29 && p.x < 3 && p.z > 37.5 && p.z < 47) {
    // Gibt Bank und Wartestand frei.
    p.script?.return();
    Object.assign(p, { script: null, day: null, visible: false });
  }
}

/** Der Hebel dieses Viertels liegt um. Solange einer liegt, löst auch die Pfote keinen weiteren Ausfall aus. */
export function hebelKippt(w: World, q: number): void {
  w.power.failed[q] = true;
}

/** Jetzt fällt der Strom in der ganzen Stadt aus, das Marktviertel zuerst. */
export function gehtAus(w: World): void {
  const { power } = w;
  if (trafos.every((t) => power.failed[t.q])) return;
  const schon = [...power.failed];
  power.failed.fill(false);
  power.blackout();
  schon.forEach((f, q) => (power.failed[q] = f));
}

/** Die rote Bahn für Herrn Eilig, solange sie in der Fabrik oder auf dem Band ist */
export const roteBahn = (w: World): Parcel | undefined => w.parcels.list.find((p) => p.house === w.people.eilig.home!.id && p.kind === 'bahn');
/** Die rote Bahn liegt gleich an der Station am Ende dieses Abschnitts, oder am Anfang eines Abschnitts ohne Station. Andere Kartons sind nicht im Weg. */
export function bahnAn(w: World, abschnitt: string): void {
  const { parcels, people } = w, leg = legNo(abschnitt), { station, track } = LEGS[leg]!, haus = people.eilig.home!.id;
  const bahn = roteBahn(w) ?? { ...parcels.list[0]!, id: -1, house: haus, slot: 0, belt: 0, carrier: -1, from: null, t: 1, age: 0, round: parcels.round, kind: 'bahn', hue: ROT, paper: true, ribbon: true, oops: true };
  parcels.wishes = parcels.wishes.filter((id) => id !== haus);
  parcels.list = [...parcels.list.filter((p) => p !== bahn && p.house !== haus && p.state !== 'werk'), Object.assign(bahn, { state: 'werk' as const, leg, d: station ? track.len : 0, u: 0 })];
}
/** Fertig gepackt liegt sie auf dem Band zum Zug, `weg` nach dem Aufzug. */
export function bahnAufsBand(w: World, weg: number): void {
  bahnAn(w, 'a5');
  Object.assign(roteBahn(w)!, { state: 'band', belt: weg, oops: false });
  w.parcels.list = w.parcels.list.filter((p) => p.state !== 'band' || p.kind === 'bahn');
}
/** Der Schäfer sitzt schon an seinem Zählrahmen und fängt bei eins an. */
export function schäferZählt(w: World): void {
  const p = w.people.list.find((q) => q.name === 'Schäfer Zwirn')!;
  p.script?.return();
  p.script = (function* () {
    yield* w.people.visits.visit(p, 'wollweiden/schafweide:zählen', () => false, true);
  })();
}
/** Auf den Bahnsteigbänken bleibt nur ein Platz frei, der bei `x`. Sonst sucht Herr Eilig sich irgendeinen aus. */
export function bankFrei(w: World, x: number): void {
  const { offer, seats } = w.people.visits.rooms.get('stadt/bahnhof:bank')!, plätze = offer.room as readonly Stand[];
  const weit = (i: number): number => Math.abs(plätze[i]!.at[0] - x), frei = seats.reduce((a, _, i) => (weit(i) < weit(a) ? i : a), 0);
  seats.forEach((_, i) => (seats[i] = i === frei ? null : w.people.eilig));
}

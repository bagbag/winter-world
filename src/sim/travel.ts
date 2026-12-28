import { pose, type XZ } from '../core/path.ts';
import { network } from '../regions/network.ts';
import { trips, type Halt, type Trip } from '../regions/reisen.ts';
import { doorNode, poi, walk } from '../world/layout.ts';
import type { LineVehicle } from './line.ts';
import type { People, Person } from './people.ts';
import type { Attempt, Script } from './visit.ts';

/**
 * Reisen mit dem Großen Ring. Alle Züge fahren in dieselbe Richtung, deshalb dauert hin und zurück mindestens eine Runde und der Besuch über Nacht.
 * Einen Termin gibt es nicht: Los geht, wer wach daheim ist, wenn der Zug bald kommt. Gespeichert wird keine Reise. Nach Laden oder Zeitsprung sind alle daheim.
 */
const DAY = 660, HOUR = DAY / 24;
/** So viele sind höchstens zugleich fort. So lange bleibt man nach einer Reise daheim, und so lange, wenn man am Halt umkehren musste. */
const AWAY = 2, REST = 3 * DAY, RETRY = DAY / 4;
/** Reserve am Halt in Sekunden, wenigstens und höchstens. Danach wird bis `PATIENCE` gewartet. */
const EARLY = 10, LONG = 55, PATIENCE = 150;
/** Abstand von der Gleismitte beim Warten und beim Einsteigen */
const WAIT = 2.7, STEP = 1.7;
/** Alle steigen in den letzten Wagen: Weiter vorn steht der Zug an den Halten hinter der Schranke. */
const CAR = 3;

type Journey = { readonly trip: Trip; readonly host: Person; /** Eigener Platz neben den anderen */ readonly spot: number; next: number };

export class Travel {
  /** Wer gerade verreist ist */
  readonly away = new Set<Person>();
  private readonly people: People;
  private readonly at = { ...pose(), dy: 0 };

  constructor(people: People) {
    this.people = people;
  }
  /** Erst aufrufen, wenn alle Regionen leben. */
  settle(): void {
    const P = this.people, V = P.visits;
    for (const trip of trips) {
      const [p, host] = [trip.who, trip.host].map((n) => P.list.find((q) => q.name === n));
      if (!p?.home || !host?.home || !p.day) continue;
      if (p.day.call) throw new Error(`${p.name} wird daheim gebraucht und kann nicht verreisen`);
      for (const [q, halt] of [[p, trip.from], [host, trip.to]] as const) if (P.distance(doorNode[q.home!.id]!, poi[halt.node]!) === Infinity) throw new Error(`Reise von ${p.name}: kein Weg von ${q.home!.name} zum Halt ${halt.node}`);
      const h = host.home;
      if (!V.doors.has(h.key)) V.door(h.key, doorNode[h.id]!, h.door, h.ry, h);
      const j: Journey = { trip, host, spot: (trips.indexOf(trip) - (trips.length - 1) / 2) * 0.8, next: 0 };
      p.day = { ...p.day, call: { due: () => this.due(p, j), run: () => this.run(p, j) } };
    }
  }
  /** Zug, in dem dieser hier gerade sitzt */
  train(p: Person): LineVehicle | undefined {
    return p.aboard ? this.people.w.ring.line.vehicles.find((v) => v.name === p.aboard) : undefined;
  }

  private get express(): LineVehicle | undefined {
    return this.people.w.ring.line.vehicles.find((v) => v.cars.some((c) => c.kind === 'wagen'));
  }
  private get storm(): boolean {
    return this.people.w.weather.kind === 'sturm';
  }
  /** Kommt der Zug so, dass man jetzt losgehen sollte? */
  private soon(p: Person, node: number, halt: Halt): boolean {
    const v = this.express;
    if (!v || this.storm) return false;
    const spare = this.people.w.ring.line.eta(v, halt.place) - this.people.distance(node, poi[halt.node]!) / p.pace;
    return spare > EARLY && spare < LONG;
  }
  private due(p: Person, j: Journey): boolean {
    return p.inside && p.awake && this.people.w.time >= j.next && this.away.size < AWAY && this.people.between(6, 20) && this.soon(p, doorNode[p.home!.id]!, j.trip.from);
  }

  private *run(p: Person, j: Journey): Script {
    const P = this.people, w = P.w, { trip } = j;
    let rest = RETRY;
    this.away.add(p);
    try {
      p.note = trip.go;
      yield* P.goOut(p);
      p.hold = 'koffer';
      if (yield* this.ride(p, j, trip.from, trip.to)) {
        rest = REST;
        w.chronicle.log('reise', `${p.name} ist verreist und besucht ${j.host.name}. Der Koffer war größer als der Plan.`, 3);
        do yield* this.stay(p, j);
        while (!(yield* this.ride(p, j, trip.to, trip.from)));
      }
      p.note = 'ist wieder da und trägt den Koffer heim';
      yield* P.goHome(p);
    } finally {
      this.away.delete(p);
      j.next = w.time + rest;
      p.hold = '';
    }
  }

  /** Zum Halt, warten, einsteigen, fahren, aussteigen. false: Der Zug kam nicht oder es stürmt, und er steht wieder am ersten Wegpunkt. */
  private *ride(p: Person, { spot }: Journey, from: Halt, to: Halt): Attempt {
    const P = this.people, w = P.w, line = w.ring.line, v = this.express!, start = poi[from.node]!, note = p.note;
    yield* P.walkTo(p, start);
    const beside = (halt: Halt, off: number): XZ => {
      const o = line.carPose(v, CAR, this.at, this.stop(halt) - v.s), n = walk[poi[halt.node]!]!;
      const side = Math.sign((n.x - o.x) * -o.dz + (n.z - o.z) * o.dx) * off;
      return [o.x - o.dz * side + o.dx * spot, o.z + o.dx * side + o.dz * spot];
    };
    const place = beside(from, WAIT), door = beside(from, STEP), open = () => v.state === 'hält' && line.stopOf(v)?.place === from.place, till = w.time + PATIENCE;
    yield* P.line(p, [...(from.via ?? []), place], p.pace);
    p.note = 'wartet mit dem Koffer auf den Zug';
    yield* P.stay(p, () => (open() && v.timer > 1.5) || this.storm || w.time > till, door);
    // Wer erst kurz vor der Abfahrt kommt, erreicht die Tür nicht mehr.
    const catches = open() && v.timer < 9;
    if (catches) yield* P.line(p, [door], p.pace);
    if (!catches || !open()) {
      p.note = this.storm ? 'kehrt bei dem Sturm lieber um' : 'hat den Zug verpasst und nimmt den nächsten';
      yield* P.line(p, [...[...(from.via ?? [])].reverse(), [walk[start]!.x, walk[start]!.z]], p.pace);
      return false;
    }
    p.visible = false;
    p.speed = 0;
    p.aboard = v.name;
    p.note = note;
    try {
      while (!(v.state === 'hält' && line.stopOf(v)?.place === to.place && v.timer > 1.5 + (p.id % 3))) {
        const o = line.carPose(v, CAR, this.at);
        [p.x, p.z] = [o.x, o.z];
        p.heading = p.goal = Math.atan2(o.dx, o.dz);
        P.float(p, o.y);
        yield;
      }
    } finally {
      p.aboard = '';
      p.lift = 0;
    }
    [p.x, p.z] = beside(to, STEP);
    p.node = poi[to.node]!;
    p.visible = true;
    p.fade = 4;
    const n = walk[p.node]!;
    yield* P.line(p, [beside(to, WAIT), ...[...(to.via ?? [])].reverse(), [n.x, n.z]], p.pace);
    return true;
  }
  /** Wo der Zug an diesem Halt steht, als Weg auf dem Ring */
  private stop(halt: Halt): number {
    const [x, z] = network.lines[0]!.stops.find((q) => q.place === halt.place)!.at;
    return this.people.w.ring.line.path.nearest(x, z).s;
  }

  /** Zu Gast: hinter der Tür, tags ab und zu draußen, bis der Zug zurück bald kommt. */
  private *stay(p: Person, { trip, host }: Journey): Script {
    const P = this.people, V = P.visits, w = P.w, key = host.home!.key, door = doorNode[host.home!.id]!, region = `${host.circle.region}/`;
    const leave = () => this.soon(p, door, trip.to), until = w.time + 2 * HOUR;
    for (;;) {
      p.note = `ist zu Besuch bei ${host.name}`;
      yield* P.walkTo(p, door);
      yield* V.enter(p, key);
      p.hold = '';
      const rest = w.time + p.circle.visit.range(2.5, 5) * HOUR, busy = () => w.time < rest || this.storm || !P.between(8.5, 18);
      while (!(leave() && w.time > until) && busy()) {
        p.awake = P.between(6.5, 22);
        p.note = `ist verreist und kommt ${this.back(p, trip)} zurück. ${p.awake ? `Gerade ${trip.there}` : `Schläft bei ${host.name} auf dem Sofa`}`;
        yield* w.wait(1);
      }
      const off = leave() && w.time > until;
      p.awake = true;
      p.note = off ? 'fährt wieder nach Hause' : `sieht sich an, wie ${host.name} wohnt`;
      p.hold = off ? 'koffer' : '';
      yield* V.leave(p);
      if (off) return;
      // Zurück im Haus sein, bevor der Zug naht
      yield* V.visit(p, ['schauen', 'sitzen', 'essen'], () => this.storm || w.ring.line.eta(this.express!, trip.to.place) < 4 * HOUR, false, region);
    }
  }
  /** Mit dem nächsten Zug heim: heute, morgen oder übermorgen? */
  private back(p: Person, trip: Trip): string {
    const w = this.people.w, line = w.ring.line, v = this.express!, there = line.eta(v, trip.to.place), home = line.eta(v, trip.from.place), round = line.path.len / v.vmax;
    // Kommt der Zug zuerst daheim vorbei, hat er noch eine Runde vor sich.
    const days = Math.floor((w.hour + (home > there ? home : home + round) / HOUR) / 24);
    return ['heute', 'morgen', 'übermorgen'][days] ?? 'in ein paar Tagen';
  }
}

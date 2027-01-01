import { approach, clamp } from '../core/math.ts';
import { pose, type Path, type Pose } from '../core/path.ts';
import { LINK_IN, LINK_OUT, SIDING_S, SIDING_W, S_STATION, S_WORKSHOP, crossingDefs, poi, quarterOf, railFront, railLake, railTown, sidingOffset } from '../world/layout.ts';
import { ringStops } from '../world/table/network.ts';
import type { World } from './world.ts';

export type EdgeId = 'front' | 'lake' | 'town';
export type CarKind = 'dampflok' | 'tender' | 'wagen' | 'gepäck' | 'elok' | 'güter' | 'schlusslicht' | 'triebwagen';
export type RailCar = { kind: CarKind; len: number; back: number };
export type Route = 'auto' | 'see' | 'stadt';
export type Train = {
  id: number; kind: 'personen' | 'güter' | 'schienenbus'; name: string; cars: RailCar[]; len: number;
  edge: EdgeId; s: number; prev: EdgeId; v: number; vmax: number;
  state: 'fährt' | 'hält' | 'abfahrbereit' | 'wartet'; timer: number;
  /** Bogenlänge des nächsten Halts auf 'front' oder null, wenn schon erledigt */
  done: Set<string>; stop: string | null; note: string;
};
/** Ein Zug, der auf eigenem Weg durch die Stadt kommt (freitag.ts). `Rail` fährt ihn nicht, sichert ihn aber wie die eigenen. */
export type Guest = Train & {
  /** Weg bis zu seinem nächsten Halt */
  left: number;
  /** Wohin er am Abzweig Süd fährt */
  via: EdgeId;
  /** Er kommt gerade vom Ring: Vor dieser Stelle auf 'front' geht ihn niemand etwas an. */
  joins: number;
  /** Er biegt zum Ring ab: Hinter dieser Stelle auf 'front' geht ihn niemand etwas an. */
  leaves: number;
  /** Steht den anderen im Weg. Beim Einfädeln erst, wenn sein Heck ein Stück im Abschnitt ist: Bis dahin hält ihn der Abschnitt frei. */
  solid: boolean;
};
type Zone = { name: string; parts: [EdgeId, number, number][]; holder: number };
export type Crossing = { closed: boolean; bar: number; warn: number; peds: number; busy: boolean };

const TRACK: Record<EdgeId, Path> = { front: railFront, lake: railLake, town: railTown };
const GAP = 0.5;
const ACC = 1;
const F = railFront.len;
/** Pause zwischen Abfahrbereit und Anfahren */
const READY = 3.2;
const KNOPF = ringStops.find((s) => s.name === 'Kragenknopf')!;
/** `s` für die Zugmitte auf 'front', `power` ist das Stromviertel seiner Signale. Am Kragenknopf liegen Stadtgleis und Ring nebeneinander. */
const STOPS: Record<string, { s: number; dwell: number; power: number }> = {
  kragenknopf: { s: railFront.nearest(KNOPF.x, KNOPF.z).s, dwell: 8, power: quarterOf('streichholzwald') },
  bahnhof: { s: S_STATION, dwell: 17, power: 2 }, werkstatt: { s: S_WORKSHOP, dwell: 9, power: 5 }, güterhalle: { s: S_STATION, dwell: 9, power: 2 },
};
/** Wie ein Schild den Halt nennt */
const NAMES: Readonly<Record<string, string>> = { kragenknopf: 'Kragenknopf', bahnhof: 'Bahnhof', werkstatt: 'Werkstatt', güterhalle: 'Güterhalle' };
/** Halte in Fahrtrichtung. Der Kragenknopf zählt erst, wenn es ihn gibt. */
const HALL = poi['streichholzwald/kragenknopf:bahnsteig'] === undefined ? [] : ['kragenknopf'];
const PEOPLE = [...HALL, 'bahnhof'], PARCELS = [...HALL, 'werkstatt', 'güterhalle'];
const plan = (t: Train): readonly string[] => (t.kind === 'güter' ? PARCELS : PEOPLE);

/** Ab hier berühren sich Wagen auf Bogen und Stadtgleis, und bis hier. */
export const JOIN = LINK_IN.to - (LINK_IN.path.len - LINK_IN.meet), LEAVE = LINK_OUT.from + LINK_OUT.free;
/** So nah vor dem Übergang schließt ein Zug die Schranke. */
const NEAR = 36;

/** Der Übergang selbst, so weit ein Wagen darauf steht */
const ÜBERGANG = crossingDefs.map(({ track, sTrack }): Zone['parts'] => [[track, sTrack - 2.6, sTrack + 2.6]]);

export class Rail {
  readonly w: World;
  trains: Train[] = [];
  route: Route = 'auto';
  crossings: Crossing[] = crossingDefs.map(() => ({ closed: false, bar: 0, warn: 0, peds: 0, busy: false }));
  departures = 0;
  /** Züge, die vor dem Übergang warten, bis dahinter Platz ist */
  private readonly waits: readonly Set<number>[] = crossingDefs.map(() => new Set());
  zones: Zone[] = [
    { name: 'Einmündung Nord', parts: [['lake', railLake.len - 14, railLake.len], ['town', railTown.len - 14, railTown.len], ['front', 0, 7]], holder: -1 },
    { name: 'Abzweig Süd', parts: [['front', F - 3.5, F], ['lake', 0, 16], ['town', 0, 16]], holder: -1 },
    ...[SIDING_W, SIDING_S].flatMap((sd): Zone[] => [
      { name: 'Weiche Einfahrt', parts: [['front', sd.from - 1, sd.from + sd.ramp]], holder: -1 },
      { name: 'Weiche Ausfahrt', parts: [['front', sd.to - sd.ramp, sd.to + 1]], holder: -1 },
    ]),
    { name: 'Weiche vom Ring', parts: [['front', JOIN, LINK_IN.to + 1]], holder: -1 },
    { name: 'Weiche zum Ring', parts: [['front', LINK_OUT.from - 1, LEAVE]], holder: -1 },
  ];
  /** Der Kurze Freitag, solange er in der Stadt ist oder auf einem der Bögen */
  guest: Guest | null = null;

  constructor(w: World) {
    this.w = w;
    const mk = (kind: Train['kind'], name: string, cars: [CarKind, number][], edge: EdgeId, s: number, vmax: number) => {
      let back = 0;
      const list = cars.map(([k, len]) => {
        const c = { kind: k, len, back };
        back += len + GAP;
        return c;
      });
      this.trains.push({ id: this.trains.length, kind, name, cars: list, len: back - GAP, edge, s, prev: edge === 'front' ? 'lake' : 'front', v: 0, vmax, state: 'fährt', timer: 0, done: new Set(kind === 'güter' ? ['kragenknopf'] : []), stop: null, note: '' });
    };
    mk('personen', 'Winterexpress', [['dampflok', 5.6], ['tender', 2.6], ['wagen', 6.4], ['wagen', 6.4], ['gepäck', 5.6]], 'front', 230, 7);
    mk('güter', 'Päckchenzug', [['elok', 5.6], ['güter', 5], ['güter', 5], ['güter', 5], ['schlusslicht', 3.4]], 'front', 150, 5.6);
    mk('schienenbus', 'Roter Brummer', [['triebwagen', 7.2]], 'lake', 60, 7.6);
    for (const t of this.trains) for (const z of this.zones) if (this.overlaps(t, z.parts)) z.holder = t.id;
  }

  private uses(t: Train, s: number): number {
    return t.kind === 'güter' ? sidingOffset(SIDING_W, s) + sidingOffset(SIDING_S, s) : 0;
  }

  /** Punkt `d` Einheiten hinter der Zugspitze. */
  point(t: Train, d: number, out: Pose): Pose {
    let e = t.edge, s = t.s - d;
    if (s < 0) {
      e = t.prev;
      s += TRACK[e].len;
    }
    return TRACK[e].at(s, out, e === 'front' ? this.uses(t, s) : 0);
  }

  private a = pose();
  private b = pose();
  carPose(t: Train, i: number, out: Pose): Pose {
    const c = t.cars[i]!;
    const f = this.point(t, c.back + c.len * 0.2, this.a), r = this.point(t, c.back + c.len * 0.8, this.b);
    out.x = (f.x + r.x) / 2;
    out.z = (f.z + r.z) / 2;
    out.y = 0;
    const l = Math.hypot(f.x - r.x, f.z - r.z) || 1;
    out.dx = (f.x - r.x) / l;
    out.dz = (f.z - r.z) / l;
    return out;
  }

  nextEdge(t: Train, from: EdgeId, route = this.route): EdgeId {
    if (from !== 'front') return 'front';
    if (t === this.guest) return this.guest.via;
    if (route === 'see') return 'lake';
    if (route === 'stadt') return 'town';
    return t.kind === 'schienenbus' ? 'town' : 'lake';
  }

  /** Abstand von der Zugspitze zu einer Stelle voraus auf dem Fahrweg, sonst Infinity. */
  private ahead(t: Train, e: EdgeId, s: number): number {
    if (t === this.guest && e === 'front' && (s < this.guest.joins || s > this.guest.leaves)) return Infinity;
    if (t.edge === e && s >= t.s) return s - t.s;
    const n = this.nextEdge(t, t.edge);
    return n === e ? TRACK[t.edge].len - t.s + s : Infinity;
  }

  private overlaps(t: Train, parts: Zone['parts'], pad = 0): boolean {
    const tail = t.s - t.len;
    return parts.some(([e, a, b]) => {
      if (t.edge === e && t.s > a - pad && tail < b + pad) return true;
      return tail < 0 && t.prev === e && TRACK[e].len > a - pad && TRACK[e].len + tail < b + pad;
    });
  }

  private pending(t: Train): { name: string; dist: number } | null {
    if (t === this.guest) return { name: '', dist: this.guest.left };
    for (const n of plan(t)) {
      if (t.done.has(n)) continue;
      const d = this.ahead(t, 'front', STOPS[n]!.s + t.len / 2);
      if (d < Infinity) return { name: n, dist: d };
    }
    return null;
  }

  /** Halt, an dem der Zug steht oder den er als Nächstes anfährt, und der Weg bis dorthin; Infinity, solange er noch vor einer anderen Kurve liegt */
  next(t: Train): { readonly name: string; readonly dist: number } {
    if (t.state === 'hält' && t.stop) return { name: NAMES[t.stop]!, dist: 0 };
    const p = this.pending(t);
    return { name: NAMES[p?.name || (plan(t).find((n) => !t.done.has(n)) ?? plan(t)[0]!)]!, dist: p?.dist ?? Infinity };
  }
  /** Der Päckchenzug steht an der Umladehalle und nimmt Waren mit. */
  get collecting(): boolean {
    return this.trains.some((t) => t.kind === 'güter' && t.stop === 'kragenknopf' && t.state === 'hält');
  }

  /** Züge, die gerade in der Stadt fahren, samt Gast */
  private get all(): readonly Train[] {
    return this.guest ? [...this.trains, this.guest] : this.trains;
  }
  /** Wem ein Abschnitt gerade gehört */
  holder(zone: number): Train | undefined {
    const id = this.zones[zone]?.holder ?? -1;
    return id === this.guest?.id ? this.guest : this.trains[id];
  }
  /** Sekunden, bis Schranke `i` für den nächsten Zug schließt, der auf dem Weg dahin nicht mehr hält; Infinity, wenn keiner kommt. */
  closesIn(i: number): number {
    const { track, sTrack } = crossingDefs[i]!;
    let best = Infinity;
    for (const t of this.all) {
      const near = this.ahead(t, track, sTrack), stop = this.pending(t);
      if (t.state !== 'hält' && !(stop && stop.dist < near) && !this.waits[i]!.has(t.id)) best = Math.min(best, Math.max(0, near - NEAR) / t.vmax);
    }
    return best;
  }

  step(dt: number): void {
    const all = this.all;
    for (const t of this.trains) this.drive(t, dt);
    this.crossings.forEach((c, i) => {
      const def = crossingDefs[i]!;
      c.busy = c.peds > 0 || this.w.traffic.onCrossing(i);
      let want = false;
      for (const t of all) {
        if (t.state !== 'hält' && !this.waits[i]!.has(t.id)) {
          const near = this.ahead(t, def.track, def.sTrack), stop = near < NEAR && t.state !== 'abfahrbereit' ? this.pending(t) : null;
          if (near < NEAR && !(stop && stop.dist < near)) want = true;
        }
        if (this.overlaps(t, ÜBERGANG[i]!)) want = true;
      }
      c.closed = want;
      c.warn = want ? c.warn + dt : 0;
      // Die Schranke senkt sich erst, wenn niemand mehr darunter steht.
      c.bar = want ? (c.warn > 1.6 && !c.busy ? approach(c.bar, 1, dt / 1.6) : c.bar) : approach(c.bar, 0, dt / 1.8);
    });
  }

  /** Jeder Zug voraus mit dem Weg bis vier Einheiten vor sein Ende, soweit man es sieht */
  private *leaders(t: Train): Generator<readonly [o: Train, gap: number]> {
    for (const o of this.all) {
      if (o === t || (o === this.guest && !this.guest.solid)) continue;
      for (const back of [0, o.len]) {
        // Ist die Spitze schon auf dem Bogen, zählt nur noch das Heck.
        if (!back && o === this.guest && o.edge === 'front' && o.s > this.guest.leaves) continue;
        let e = o.edge, s = o.s - back;
        if (s < 0) {
          e = o.prev;
          s += TRACK[e].len;
        }
        const d = this.ahead(t, e, s);
        if (d > 60) continue;
        const beside = e === 'front' && (o.kind === 'güter') !== (t.kind === 'güter') && [SIDING_W, SIDING_S].some((sd) => s > sd.from && s < sd.to);
        if (!beside) yield [o, d - 4];
      }
    }
  }
  /** Weg, nach dem der Zug spätestens zum Stehen kommt, weil vor ihm einer hält oder auf seiner Weiche stehen bleibt. Der eigene Halt zählt nur für die, die ihm folgen. */
  private queue(t: Train, depth = 0): number {
    let best = Infinity;
    if (depth > 4) return best;
    const rest = (o: Train) => (o.state === 'fährt' ? Math.min(this.pending(o)?.dist ?? Infinity, this.queue(o, depth + 1)) : 0);
    for (const [o, gap] of this.leaders(t)) if (gap < best) best = Math.min(best, gap + rest(o));
    for (const z of this.zones) {
      const o = z.holder < 0 || z.holder === t.id ? undefined : this.all.find((q) => q.id === z.holder);
      if (o) for (const [e, a, b] of z.parts) {
        const gap = this.ahead(t, e, a) - 1.2;
        if (gap > 60 || gap > best) continue;
        // So weit muss er noch, bis sein letzter Wagen die Weiche verlassen hat.
        const front = this.ahead(o, e, b), out = o.len + (front < Infinity ? front : b - o.s - (o.edge === e ? 0 : TRACK[e].len));
        if (rest(o) < out) best = gap;
      }
    }
    return best;
  }

  /** Wie weit die Zugspitze darf: Abschnitte, Vordermann, Schranken. Belegt dabei die Abschnitte in Bremsweite und gibt durchfahrene frei. */
  room(t: Train): number {
    const p = this.pending(t);
    let limit = Infinity;
    const reach = (t.v * t.v) / (2 * ACC) + 9;
    for (const z of this.zones) {
      if (z.holder === t.id) continue;
      let d = Infinity;
      for (const [e, a] of z.parts) d = Math.min(d, this.ahead(t, e, a));
      if (d > reach + 2) continue;
      if (z.holder < 0 && d < reach && !(p && p.dist < d)) z.holder = t.id;
      else limit = Math.min(limit, d - 1.2);
    }
    for (const z of this.zones) {
      if (z.holder !== t.id || this.overlaps(t, z.parts)) continue;
      if (!z.parts.some(([e, a]) => this.ahead(t, e, a) < reach + 30)) z.holder = -1;
    }
    for (const [, gap] of this.leaders(t)) limit = Math.min(limit, gap);
    crossingDefs.forEach((def, i) => {
      const d = this.ahead(t, def.track, def.sTrack - 2.8);
      const c = this.crossings[i]!;
      // Wer dahinter nicht ganz Platz hätte, wartet davor und lässt die Schranke offen: Bei Stromausfall käme sonst Elektrikerin Volta nicht hinüber und alle stünden für immer.
      const full = d < 40 && this.queue(t) < d + 5.6 + t.len;
      if (full) this.waits[i]!.add(t.id);
      else this.waits[i]!.delete(t.id);
      if (d < 40 && (full || !(c.closed && c.bar > 0.95 && !c.busy))) limit = Math.min(limit, d - 0.5);
    });
    return limit;
  }

  private drive(t: Train, dt: number): void {
    let limit = Infinity;
    t.note = '';
    if (t.state === 'hält') {
      t.v = 0;
      t.timer += dt;
      const st = STOPS[t.stop!]!;
      const power = this.w.power.level[st.power]! > 0.5;
      const busy = t.stop === 'werkstatt' ? this.w.parcels.loading(t, dt) : t.stop === 'güterhalle' ? this.w.parcels.unloading(t, dt) : false;
      t.note = !power ? 'wartet auf Strom für die Signale' : busy ? (t.stop === 'werkstatt' ? 'lädt Päckchen' : 'entlädt Päckchen') : t.kind === 'güter' && t.stop === 'kragenknopf' ? 'nimmt Waren mit' : 'steht am Bahnsteig';
      const late = this.w.people.grace && t.stop === 'bahnhof' && this.w.people.eilig.visible && !this.w.people.away;
      if (late) t.note = 'wartet auf Herrn Eilig';
      if (t.timer > st.dwell && !busy && power && !late) {
        t.state = 'abfahrbereit';
        t.timer = 0;
      }
      return;
    }
    if (t.state === 'abfahrbereit') {
      t.timer += dt;
      t.note = 'gleich geht es los';
      if (t.timer < READY) return;
      t.done.add(t.stop!);
      if (t.stop === 'bahnhof') {
        this.departures++;
        this.w.emit('abfahrt', t.id);
      }
      t.stop = null;
      t.state = 'fährt';
    }
    // Erst nach dem Abhaken des Halts, sonst hielte der Zug an derselben Stelle gleich noch einmal.
    const p = this.pending(t);
    if (p) limit = Math.min(limit, p.dist);

    limit = Math.min(limit, this.room(t));
    const target = Math.min(t.vmax, Math.sqrt(2 * ACC * 0.85 * Math.max(0, limit)));
    t.v = target < t.v ? Math.max(target, t.v - ACC * 1.6 * dt) : Math.min(target, t.v + ACC * 0.75 * dt);
    if (limit <= 0.02) t.v = 0;
    t.s += Math.min(t.v * dt, Math.max(0, limit));
    if (p && p.dist < 0.12) {
      t.state = 'hält';
      t.stop = p.name;
      t.timer = 0;
      if (p.name === 'bahnhof') this.w.emit('ankunft', t.id);
      return;
    }
    t.note = t.v < 0.1 ? 'wartet vor dem Signal' : t.edge === 'front' ? 'rollt durch die Stadt' : t.edge === 'lake' ? 'umrundet See und Berg' : 'nimmt die Stadtkurve';
    const L = TRACK[t.edge].len;
    if (t.s >= L) {
      const n = this.nextEdge(t, t.edge);
      t.s -= L;
      t.prev = t.edge;
      t.edge = n;
      if (n !== 'front') {
        t.done.clear();
        // Ohne neue Ware fährt der Päckchenzug an der Umladehalle durch. Entschieden wird das hier, weit davor, damit er nie scharf bremst.
        if (t.kind === 'güter' && !this.w.ring.freight.ready) t.done.add('kragenknopf');
      }
    }
  }

  /** Sekunden bis zur nächsten Einfahrt am letzten Halt des Fahrplans, bei Personenzügen also am Bahnhof. Grob geschätzt, Halte davor zählen mit. */
  eta(t: Train): number {
    const list = plan(t), last = list[list.length - 1]!;
    if (t.state === 'hält' && t.stop === last) return 0;
    if (t.done.has(last)) return Infinity;
    const way = (n: string) => this.ahead(t, 'front', STOPS[n]!.s + t.len / 2);
    let pause = 0;
    for (const n of list) {
      if (n === last || t.done.has(n)) continue;
      if (n === t.stop) pause += t.state === 'hält' ? Math.max(0, STOPS[n]!.dwell - t.timer) + READY : READY - t.timer;
      else if (way(n) < Infinity) pause += STOPS[n]!.dwell + READY;
    }
    return way(last) / Math.max(2, clamp(t.vmax * 0.85, 2, 9)) + pause;
  }
}

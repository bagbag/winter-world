import { TAU, smooth } from '../core/math.ts';
import { pose, type Path, type Pose, type XZ } from '../core/path.ts';
import type { CarKind } from './rail.ts';

export type LineStop = { readonly place: string; readonly at: XZ; readonly dwell: number };
/** `start` ist die Bogenlänge, auf der die Fahrzeugmitte beginnt. */
export type LineTrain = {
  readonly id: string; readonly name: string; readonly cars: readonly (readonly [CarKind | 'boot', number])[]; readonly speed: number; readonly start: number;
};
export type LineCar = { readonly kind: CarKind | 'boot'; readonly len: number; readonly back: number };
export type LineVehicle = {
  readonly id: string; readonly name: string; readonly cars: readonly LineCar[]; readonly len: number; readonly vmax: number;
  /** Lage der Fahrzeugmitte auf dem Umlauf, siehe Line */
  s: number; v: number; push: number;
  /** Nummer der nächsten Marke und der Weg bis dahin */
  next: number; left: number;
  state: 'fährt' | 'hält' | 'wendet' | 'abfahrbereit'; timer: number;
};
/** Waagerechte Richtung (dx, dz) hat die Länge 1, dy ist der Anstieg je Einheit davon. */
export type CarPose = Pose & { dy: number };
export type SavedVehicle = Pick<LineVehicle, 'id' | 's' | 'v' | 'push' | 'next' | 'left' | 'state' | 'timer'> & { readonly berths: readonly string[] };
/** Belegte Anleger: Ort → Fahrzeug. Mehrere Linien teilen sich eine Tafel. */
export type Berths = Map<string, string>;

/** Stelle, an der jedes Fahrzeug anhält: Halt, Wendepunkt oder beides */
type Mark = { readonly u: number; readonly stop: LineStop | null; readonly turn: boolean };

const COUPLING = 0.5;
const SPACING = 4;
const ACC = 0.75;
const JERK = 0.5;
/** Geplante und größte Verzögerung */
const SLOW = 0.85;
const BRAKE = 1.6;
/** Auf dem letzten Stück fällt das Tempo mit dem Weg (v = Weg), damit nichts mit einem Ruck steht. */
const SOFT = SLOW;
const SNAP = 0.03;
const READY = 3.2;
const TURN = 7;

const speedFor = (room: number): number => (room < SOFT ? room : Math.sqrt(2 * SLOW * (room - SOFT / 2)));
/** Weg bis zum sanften Stand */
export const brakeWay = (v: number): number => (v < SOFT ? v : (v * v) / (2 * SLOW) + SOFT / 2);
const brakeTime = (v: number): number => Math.max(0, v - SOFT) / SLOW + Math.log(Math.max(1, Math.min(v, SOFT) / SNAP));
/** Zeit und Weg, um von `u` auf `v` zu kommen */
function speedUp(u: number, v: number): { t: number; way: number } {
  const g = v - u, ramp = ACC / JERK, gain = (ACC * ramp) / 2;
  if (g < gain) {
    const t = Math.sqrt((2 * g) / JERK);
    return { t, way: u * t + (JERK * t ** 3) / 6 };
  }
  const w = u + gain;
  return { t: ramp + (g - gain) / ACC, way: u * ramp + (JERK * ramp ** 3) / 6 + (v * v - w * w) / (2 * ACC) };
}
/** Fahrzeit über `way` bis zum Stand, mit Tempo `v` beginnend */
function legTime(way: number, v: number, vmax: number): number {
  if (brakeWay(v) >= way) return brakeTime(speedFor(way));
  let lo = v, hi = vmax;
  if (speedUp(v, vmax).way + brakeWay(vmax) > way) {
    for (let i = 0; i < 24; i++) {
      const p = (lo + hi) / 2;
      if (speedUp(v, p).way + brakeWay(p) > way) hi = p;
      else lo = p;
    }
  } else lo = vmax;
  const up = speedUp(v, lo);
  return up.t + brakeTime(lo) + (way - up.way - brakeWay(lo)) / Math.max(lo, SNAP);
}

/**
 * Linie ohne Weichen: Großer Ring und Boote.
 *
 * Der Umlauf ist auf geschlossenem Weg dessen Länge. Auf offener Strecke zählt er hin und zurück (2 x Länge) und
 * wird erst für die Lage im Raum gefaltet; an beiden Enden wird gewendet. Dort fährt genau ein Fahrzeug aus einem Teil.
 */
export class Line {
  readonly path: Path;
  readonly vehicles: readonly LineVehicle[];
  readonly round: number;
  private readonly marks: readonly Mark[];
  private readonly berths: Berths | null;

  /** `path` bringt sein Höhenprofil mit; auf geschlossenem Weg muss es am Anfang und Ende gleich hoch sein. */
  constructor(path: Path, stops: readonly LineStop[], trains: readonly LineTrain[], berths: Berths | null = null) {
    this.path = path;
    this.berths = berths;
    const L = path.len;
    this.round = path.closed ? L : 2 * L;
    if (path.closed && !stops.length) throw new Error('Linie: ein geschlossener Weg braucht mindestens einen Halt');
    if (!path.closed && (trains.length !== 1 || trains[0]!.cars.length !== 1)) throw new Error('Linie: auf offener Strecke fährt genau ein Fahrzeug aus einem Teil');

    const marks: Mark[] = [];
    let first: LineStop | null = null, last: LineStop | null = null;
    for (const stop of stops) {
      const u = path.nearest(stop.at[0], stop.at[1]).s;
      if (path.closed) marks.push({ u: u % L, stop, turn: false });
      else if (u < path.step) first = stop;
      else if (u > L - path.step) last = stop;
      else marks.push({ u, stop, turn: false }, { u: 2 * L - u, stop, turn: false });
    }
    if (!path.closed) marks.push({ u: 0, stop: first, turn: true }, { u: L, stop: last, turn: true });
    this.marks = marks.sort((a, b) => a.u - b.u);

    this.vehicles = trains.map((t) => {
      let back = 0;
      const cars = t.cars.map(([kind, len]) => {
        const c = { kind, len, back };
        back += len + COUPLING;
        return c;
      });
      const s = path.closed ? this.wrap(t.start) : t.start;
      const ahead = this.marks.map((m) => this.wrap(m.u - s)), left = Math.min(...ahead);
      return { id: t.id, name: t.name, cars, len: back - COUPLING, vmax: t.speed, s, v: 0, push: 0, next: ahead.indexOf(left), left, state: 'fährt', timer: 0 };
    });
    for (const v of this.vehicles) {
      if (this.room(v) < 0) throw new Error(`Linie: ${v.id} steht beim Start zu dicht am Vordermann`);
      if (v.left > SNAP) continue;
      if (!this.berth(v)) throw new Error(`Linie: Startplatz von ${v.id} ist schon belegt`);
      this.arrive(v);
    }
  }

  private wrap(u: number): number {
    const r = u % this.round;
    return r < 0 ? r + this.round : r;
  }
  /** Freier Weg bis zum nötigen Abstand hinter dem Vordermann */
  private room(v: LineVehicle): number {
    let r = Infinity;
    for (const o of this.vehicles) if (o !== v) r = Math.min(r, this.wrap(o.s - v.s) - (o.len + v.len) / 2 - SPACING);
    return r;
  }

  /** `limit` sagt je Fahrzeug, wie weit seine Spitze noch darf (Schranke, Strom, Ladung); ohne Einwand Infinity. */
  step(dt: number, limit: (v: LineVehicle) => number = () => Infinity): void {
    for (const v of this.vehicles) {
      const m = this.marks[v.next]!;
      v.timer += dt;
      if (v.state === 'hält') {
        if (v.timer < m.stop!.dwell) continue;
        v.timer = 0;
        if (m.turn) v.state = 'wendet';
        else this.leave(v);
      } else if (v.state === 'wendet') {
        if (v.timer >= TURN) this.leave(v);
      } else if (v.state === 'abfahrbereit') {
        if (v.timer >= READY) v.state = 'fährt';
      } else {
        const free = this.berth(v) ? v.left : v.left - this.apart(v);
        this.drive(v, Math.max(0, Math.min(free, this.room(v), limit(v))), dt);
        if (v.left < SNAP) this.arrive(v);
      }
      this.release(v);
    }
  }

  private drive(v: LineVehicle, room: number, dt: number): void {
    const want = Math.min(v.vmax, speedFor(room));
    if (want < v.v) {
      v.push = 0;
      v.v = Math.max(want, v.v - BRAKE * dt);
    } else {
      v.push = Math.min(ACC, v.push + JERK * dt);
      v.v = Math.min(want, v.v + v.push * dt);
    }
    const d = Math.min(v.v * dt, room);
    v.s = this.wrap(v.s + d);
    v.left -= d;
  }
  private arrive(v: LineVehicle): void {
    const m = this.marks[v.next]!;
    v.s = m.u;
    v.left = v.v = v.push = v.timer = 0;
    v.state = m.stop ? 'hält' : 'wendet';
  }
  private leave(v: LineVehicle): void {
    v.state = this.marks[v.next]!.stop ? 'abfahrbereit' : 'fährt';
    v.timer = 0;
    v.left = this.toNext(v.next);
    v.next = (v.next + 1) % this.marks.length;
  }
  /** Weg von Marke `i` zur folgenden; bei nur einer Marke ein ganzer Umlauf */
  private toNext(i: number): number {
    return this.wrap(this.marks[(i + 1) % this.marks.length]!.u - this.marks[i]!.u) || this.round;
  }

  /* ---------------------------------------------------------------- Anleger */

  /** So weit bleibt ein Boot von einem belegten Anleger weg; erst dahinter gibt es seinen eigenen frei. */
  private apart(v: LineVehicle): number {
    return v.len + 3;
  }
  /** Belegt den Anleger der nächsten Marke, sobald das Boot in Bremsweite ist; false, wenn er vergeben ist. */
  private berth(v: LineVehicle): boolean {
    const stop = this.marks[v.next]!.stop;
    if (!this.berths || !stop) return true;
    const holder = this.berths.get(stop.place);
    if (holder === undefined && v.left < brakeWay(v.vmax) + this.apart(v) + 2) this.berths.set(stop.place, v.id);
    return holder === undefined || holder === v.id;
  }
  private readonly here = pose();
  private release(v: LineVehicle): void {
    if (!this.berths || v.state !== 'fährt') return;
    this.at(v.s, this.here);
    for (const { stop } of this.marks)
      if (stop && stop !== this.marks[v.next]!.stop && this.berths.get(stop.place) === v.id && Math.hypot(stop.at[0] - this.here.x, stop.at[1] - this.here.z) > this.apart(v)) this.berths.delete(stop.place);
  }

  /* ------------------------------------------------------------------- Lage */

  private at(u: number, out: Pose): Pose {
    return this.path.at(this.path.closed || u < this.path.len ? u : 2 * this.path.len - u, out);
  }
  private readonly a = pose();
  private readonly b = pose();
  /** Mitte und Richtung von Wagen `i`; `ahead` schiebt ihn auf geschlossenem Weg um diese Strecke voraus */
  carPose(v: LineVehicle, i: number, out: CarPose, ahead = 0): CarPose {
    const c = v.cars[i]!;
    if (this.path.closed) {
      // Der Wagen liegt auf zwei Drehgestellen
      const head = v.s + ahead + v.len / 2 - c.back;
      const f = this.at(head - c.len * 0.2, this.a), r = this.at(head - c.len * 0.8, this.b), l = Math.hypot(f.x - r.x, f.z - r.z) || 1;
      out.x = (f.x + r.x) / 2;
      out.y = (f.y + r.y) / 2;
      out.z = (f.z + r.z) / 2;
      out.dx = (f.x - r.x) / l;
      out.dz = (f.z - r.z) / l;
      out.dy = (f.y - r.y) / l;
      return out;
    }
    this.at(v.s, out);
    // Bis das Wenden fertig ist, zeigt der Bug noch in die Ankunftsrichtung.
    const turning = this.marks[v.next]!.turn && (v.state === 'hält' || v.state === 'wendet');
    const done = turning ? (v.state === 'wendet' ? smooth(0, TURN, v.timer) : 0) : 1;
    const a = (v.s < this.path.len ? 0 : TAU / 2) + (done - 1) * (TAU / 2), cos = Math.cos(a), sin = Math.sin(a);
    const { dx, dz } = out;
    out.dx = dx * cos - dz * sin;
    out.dz = dz * cos + dx * sin;
    out.dy = 0;
    return out;
  }

  /* ----------------------------------------------------------------- Auskunft */

  /** Halt, an dem das Fahrzeug steht oder den es als Nächstes anfährt; null vor einem bloßen Wendepunkt */
  stopOf(v: LineVehicle): LineStop | null {
    return this.marks[v.next]!.stop;
  }

  /**
   * Sekunden bis zur nächsten Ankunft an `place`, 0 während des Halts dort, Infinity ohne diesen Halt.
   * Schätzung: Vordermann, belegte Anleger und Schranken zählen nicht.
   */
  eta(v: LineVehicle, place: string): number {
    let i = v.next, t = 0, way = v.left, speed = v.v;
    const pause = (m: Mark) => (m.stop ? m.stop.dwell + READY : 0) + (m.turn ? TURN : 0);
    const pass = () => {
      way = this.toNext(i);
      i = (i + 1) % this.marks.length;
      speed = 0;
    };
    const m = this.marks[i]!;
    if (v.state === 'hält' && m.stop!.place === place) return 0;
    if (v.state === 'hält' || v.state === 'wendet') {
      t = pause(m) - v.timer - (v.state === 'wendet' && m.stop ? m.stop.dwell : 0);
      pass();
    } else if (v.state === 'abfahrbereit') t = READY - v.timer;
    for (let k = 0; k < this.marks.length; k++) {
      const n = this.marks[i]!;
      t += legTime(way, speed, v.vmax);
      if (n.stop?.place === place) return t;
      t += pause(n);
      pass();
    }
    return Infinity;
  }

  /** Weg von der Spitze bis zur Stelle `s`; negativ, solange der Zug darüber oder höchstens `behind` dahinter ist. Nur für geschlossene Wege. */
  ahead(v: LineVehicle, s: number, behind = 0): number {
    const d = this.wrap(s - v.s - v.len / 2);
    return d > this.round - v.len - behind ? d - this.round : d;
  }
  /** Für Übergänge, siehe Track in crossing.ts. Nur für geschlossene Wege. */
  margin(s: number, half: number): number {
    let t = Infinity;
    for (const v of this.vehicles) {
      const d = this.ahead(v, s, half) - half;
      if (d <= 0) return 0;
      if (v.state === 'hält' || v.left < d) continue;
      // Hinter einem stehenden Vordermann kommt er nicht bis zur Stelle.
      if (this.room(v) < d && this.leader(v).v === 0) continue;
      t = Math.min(t, Math.max(0, d - brakeWay(v.vmax)) / v.vmax);
    }
    return t;
  }
  private leader(v: LineVehicle): LineVehicle {
    let best = v, d = Infinity;
    for (const o of this.vehicles) {
      const k = this.wrap(o.s - v.s);
      if (o !== v && k < d) {
        d = k;
        best = o;
      }
    }
    return best;
  }

  /* -------------------------------------------------------------- Speichern */

  save(): SavedVehicle[] {
    return this.vehicles.map(({ id, s, v, push, next, left, state, timer }) => ({
      id, s, v, push, next, left, state, timer, berths: this.berths ? [...this.berths].filter(([, who]) => who === id).map(([place]) => place) : [],
    }));
  }
  /** Übernimmt den Stand nur im Ganzen. Passt er nicht zu Weg, Halten oder Fahrzeugen, bleibt alles wie es ist und das Ergebnis ist false. */
  load(saved: readonly SavedVehicle[]): boolean {
    if (saved.length !== this.vehicles.length) return false;
    const old = this.save();
    const put = (list: readonly SavedVehicle[]) => {
      for (const v of this.vehicles) {
        const { berths, ...k } = list.find((q) => q.id === v.id)!;
        Object.assign(v, k);
        if (!this.berths) continue;
        for (const [place, who] of this.berths) if (who === v.id) this.berths.delete(place);
        for (const p of berths) this.berths.set(p, v.id);
      }
    };
    for (const v of this.vehicles) {
      const k = saved.find((q) => q.id === v.id), m = k && this.marks[k.next];
      if (!k || !m || ![k.s, k.v, k.push, k.left, k.timer].every(Number.isFinite) || k.v < 0 || k.v > v.vmax || k.left < 0) return false;
      const off = this.wrap(k.s + k.left - m.u);
      if (Math.min(off, this.round - off) > 0.01) return false;
      if (k.state === 'hält' ? !m.stop || k.left > 0 : k.state === 'wendet' ? !m.turn || k.left > 0 : k.state !== 'fährt' && k.state !== 'abfahrbereit') return false;
    }
    put(saved);
    if (this.vehicles.every((v) => this.room(v) > -0.01)) return true;
    put(old);
    return false;
  }
}

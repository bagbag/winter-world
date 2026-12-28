import { pose } from '../core/path.ts';
import { floorAt, walk } from '../world/layout.ts';
import { FABRIK, type Freitag } from './freitag.ts';
import type { CarPose } from './line.ts';
import type { World } from './world.ts';
import type { Person } from './people.ts';

export type V3 = readonly [x: number, y: number, z: number];
export type Gabe = {
  readonly kind: 'päckchen' | 'brief' | 'sack';
  /** Welches der acht Päckchen, danach richtet sich die Farbe */
  readonly n: number;
  readonly from: V3;
  /** Fortschritt des Sprungs, ab 1 ist es angekommen; zählt danach weiter */
  t: number;
  /** Wer es in den Händen hält */
  who: Person | null;
  /** Wo es sonst hinspringt: fester Platz oder Wagen des Zugs */
  readonly to: V3 | number;
};
/** So viele Päckchen passen in den Wagen, eins je Halt. */
export const PLACES = 8;
/** Mitte des Päckchens Nummer `n` im Wagen, z nach vorn */
export const place = (n: number): V3 => [n % 2 ? 0.36 : -0.36, 1.32, (Math.floor(n / 2) - 1.5) * 1];
/** Vorrat auf der Laderampe der Fabrik, neben dem Förderband */
export const stock = (n: number): V3 => [-80 + (n % 4) * 0.8, n < 4 ? 1.05 : 1.7, 54.75];
/** Zwischen zwei Päckchen beim Laden; so lange braucht ein neues, bis es auf der Rampe steht. */
const EVERY = 1.15, FRESH = 62, HOP = 0.9;
/** So weit reicht jemand herüber, der dort wartet, und jemand, der vorbeigeht. Weiter als `REACH` vom Wagen bringt der Zugführer nichts hin. */
const NEAR = 9, PASS = 2, REACH = 8, BESIDE = 1.2;
/** So lange, gemessen in Sprüngen, steht der Sack mit den Wunschzetteln auf der Rampe. */
export const SACK = 90;

/** Was am Morgen darüber in der Zeitung steht, jeden Tag etwas anderes */
const letters = (n: number, day: number): string => n === 1 ? 'Der Kurze Freitag brachte einen Wunschzettel in die Fabrik. Er war sehr lang.' : [
  `Der Kurze Freitag brachte ${n} Wunschzettel in die Fabrik. Auf einem stand nur: „Wie immer, bitte.“`,
  `Der Kurze Freitag brachte ${n} Wunschzettel in die Fabrik. Einer war an ihn selbst gerichtet, er pfiff verlegen.`,
  `Der Kurze Freitag brachte ${n} Wunschzettel in die Fabrik. Auf dem kürzesten steht „Schnee“. Das war leicht.`,
  `Der Kurze Freitag brachte ${n} Wunschzettel in die Fabrik. Einer ist noch vom letzten Jahr und stimmt noch immer.`,
][day % 4]!;

/** Päckchen und Wunschzettel des Kurzen Freitags: von der Rampe in den Wagen und an den Halten zu jemandem, der dort ohnehin wartet. Ist niemand da, steht das Päckchen am Bahnsteig, bis jemand kommt. */
export class Gaben {
  readonly list: Gabe[] = [];
  /** Vorrat auf der Rampe; der Nachkomma-Teil ist das Päckchen, das gerade dazukommt. */
  stock = PLACES;
  private readonly freitag: Freitag;
  private last = 0;
  private deed = 0;
  private readonly o: CarPose = { ...pose(), dy: 0 };
  /** Platz am Bahnsteig je Halt */
  private readonly spots = new Map<string, V3 | null>();

  constructor(freitag: Freitag) {
    this.freitag = freitag;
  }
  /** Punkt im Wagen `car` in der Welt */
  private inside(car: number, [x, y, z]: V3): V3 {
    const { line, train } = this.freitag, o = line.carPose(train, car, this.o);
    return [o.x + o.dz * x + o.dx * z, o.y + y, o.z - o.dx * x + o.dz * z];
  }
  /** Wo es gerade ist */
  at(g: Gabe): V3 {
    const to: V3 = g.who ? this.hands(g.who) : typeof g.to === 'number' ? this.inside(g.kind === 'päckchen' ? 1 : 2, g.kind === 'päckchen' ? place(g.to) : [0, 1.3, 0.95]) : g.to;
    if (g.t >= 1) return to;
    const e = g.t * g.t * (3 - 2 * g.t), f = g.from;
    return [f[0] + (to[0] - f[0]) * e, f[1] + (to[1] - f[1]) * e + Math.sin(e * Math.PI) * 0.9, f[2] + (to[2] - f[2]) * e];
  }
  private hands(p: Person): V3 {
    return [p.x + Math.sin(p.heading) * 0.4, p.y + 0.42 * p.size, p.z + Math.cos(p.heading) * 0.4];
  }
  /** Neben dem Fußweg am Wagen; null, wo keiner hinführt, wie auf der Brücke. */
  private spot(halt: string): V3 | null {
    let s = this.spots.get(halt);
    if (s === undefined) {
      const o = this.freitag.line.carPose(this.freitag.train, 1, this.o), far = (n: { x: number; z: number }) => Math.hypot(n.x - o.x, n.z - o.z), n = walk.reduce((a, b) => (far(a) < far(b) ? a : b)), d = far(n);
      const [x, z] = [n.x + ((o.x - n.x) / d) * BESIDE, n.z + ((o.z - n.z) / d) * BESIDE];
      this.spots.set(halt, (s = d < REACH ? [x, floorAt(x, z), z] : null));
    }
    return s;
  }
  /** Wer hier sitzt oder schaut, oder auf dem Heimweg vorbeikommt, und die Hände frei hat */
  private waiting(w: World, [x, , z]: V3): Person | null {
    let best: Person | null = null, bd = NEAR;
    for (const p of w.people.list) {
      if (!p.visible || !p.day || p.carry || p.scene || p.hold !== '') continue;
      const d = Math.hypot(p.x - x, p.z - z), sits = p.pose === 'sitz' || p.pose === 'schau';
      if (d < bd && (sits ? !w.people.visits.over(p) : p.pose === 'geh' && !p.aim && d < PASS)) best = p, bd = d;
    }
    return best;
  }
  private give(g: Gabe, p: Person): void {
    g.who = p;
    p.carry = true;
    p.note = 'hat ein Päckchen vom Kurzen Freitag bekommen und schüttelt es vorsichtig';
  }

  step(dt: number, w: World): void {
    const { freitag: f, list } = this, { train: v, line } = f, halt = v.state === 'hält' ? line.stopOf(v)!.place : null;
    this.stock = Math.min(PLACES, this.stock + dt / FRESH);
    for (const g of list) {
      const was = g.t;
      g.t += dt / HOP;
      if (was < 1 && g.t >= 1 && typeof g.to === 'number') {
        if (g.kind === 'päckchen') f.aboard++;
        else f.letters++;
      }
    }
    // Weg ist, was im Wagen liegt, was jemand ins Haus getragen hat und der Sack, sobald ihn die Wichtel geholt haben.
    for (let i = list.length - 1; i >= 0; i--) {
      const g = list[i]!;
      if (g.who && (!g.who.visible || !g.who.carry)) g.who.carry = false;
      else if (g.t < 1 || (typeof g.to !== 'number' && (g.kind !== 'sack' || g.t < SACK))) continue;
      list.splice(i, 1);
    }
    if (!halt) {
      this.deed = 0;
      if (w.time > this.last + 1) {
        this.last = w.time;
        for (const g of list) if (!g.who && g.kind === 'päckchen' && g.t >= 1) {
          const at = this.at(g), p = this.waiting(w, at);
          if (!p) continue;
          list.splice(list.indexOf(g), 1);
          const next: Gabe = { kind: 'päckchen', n: g.n, from: at, t: 0, who: null, to: at };
          this.give(next, p);
          list.push(next);
          break;
        }
      }
      return;
    }
    if (halt === FABRIK) {
      if (this.deed === 0 && v.timer > 1.5) {
        this.deed = 1;
        if (f.letters) {
          w.chronicle.log('freitag', letters(f.letters, w.day), 4);
          f.letters = 0;
          list.push({ kind: 'sack', n: 0, from: this.inside(2, [0, 1.3, 0.95]), t: 0, who: null, to: [-84.2, 1.05, 54.75] });
        }
      }
      const way = list.filter((g) => g.kind === 'päckchen' && typeof g.to === 'number').length, n = f.aboard + way;
      if (this.deed > 0 && n < PLACES && this.stock >= 1 && v.timer > 2.2 + (this.deed - 1) * EVERY) {
        this.deed++;
        const top = Math.floor(this.stock) - 1;
        this.stock = top;
        list.push({ kind: 'päckchen', n, from: stock(top), t: 0, who: null, to: n });
      }
      return;
    }
    const home = this.spot(halt);
    if (!home) return;
    if (this.deed === 0 && v.timer > 2) {
      this.deed = 1;
      if (f.aboard && !list.some((g) => g.to === home && !g.who)) {
        const n = --f.aboard, p = this.waiting(w, home), g: Gabe = { kind: 'päckchen', n, from: this.inside(1, place(n)), t: 0, who: null, to: home };
        if (p) this.give(g, p);
        list.push(g);
      }
    } else if (this.deed === 1 && v.timer > 6 && f.letters < PLACES) {
      this.deed = 2;
      const g = list.find((q) => q.to === home && q.kind === 'päckchen'), from = g ? this.at(g) : home;
      list.push({ kind: 'brief', n: 0, from: [from[0], from[1] + 0.5, from[2]], t: 0, who: null, to: 0 });
    }
  }
}

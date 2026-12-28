import type { XZ } from '../core/path.ts';
import { floorAt, houses, inRect, railMain, railTown, roads } from '../world/layout.ts';
import { lamps } from '../world/lamps.ts';
import { blocks } from '../world/places.ts';
import { seated, type People, type Person, type Pose } from './people.ts';
import type { Script } from './visit.ts';

type Kind = 'gruß' | 'schwatz' | 'hilfe' | 'nachbarn';
/** Eine Begegnung. `at` sind die Plätze der Beteiligten, null heißt: bleibt, wo er ist. */
export type Scene = { readonly kind: Kind; readonly who: Person[]; readonly at: (XZ | null)[]; readonly x: number; readonly z: number; readonly dur: number; t: number; here: number; done: number; over: boolean };

/** So viele Begegnungen laufen je Kreis höchstens zugleich, damit es ruhig bleibt. */
const MOST = 7;
/** Auf dem Markt ist Betrieb genug. */
const market = (p: Person): boolean => p.x > -27.8 && p.x < 3.8 && p.z > -5.8 && p.z < 15.8;
const solid = [...blocks.filter((b) => b.solid), ...lamps.map(({ x, z }) => ({ x, z, ry: 0, w: 0.3, d: 0.3 }))];
/** Feste Bauten nach Feldern. Jeder steht in allen Feldern, die er mit `REACH` Abstand berühren kann. */
const CELL = 8, REACH = 1, fields = new Map<number, typeof solid>(), fieldOf = (a: number, b: number): number => a * 4096 + b;
for (const s of solid) {
  const r = (s.w + s.d) / 2 + 2 * REACH;
  for (let a = Math.floor((s.x - r) / CELL); a <= Math.floor((s.x + r) / CELL); a++)
    for (let b = Math.floor((s.z - r) / CELL); b <= Math.floor((s.z + r) / CELL); b++) fields.set(fieldOf(a, b), [...(fields.get(fieldOf(a, b)) ?? []), s]);
}
/** Steht hier, mit `room` Abstand, ein fester Bau? */
export const built = (x: number, z: number, room: number): boolean =>
  (room > REACH ? solid : (fields.get(fieldOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [])).some((b) => inRect(b, x, z, room));
/** Darf man hier stehen, ohne im Weg, auf der Fahrbahn oder in einem Bau zu sein? `y` ist die Höhe des Wegs: Wo der Boden anders liegt, ist eine Kante oder Wasser. */
const clear = (x: number, z: number, y: number): boolean =>
  Math.abs(floorAt(x, z) - y) < 0.4 && !built(x, z, 0.35) &&
  !houses.some((h) => inRect(h, x, z, 0.7)) && roads.every((r) => r.path.nearest(x, z).d > 3) && railMain.nearest(x, z).d > 2.4 && railTown.nearest(x, z).d > 2.4;
const gap = (a: Person, b: Person): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Grüßen, plaudern, zusammen weitergehen, aufhelfen. Beginnt nur bei Leuten, die gerade unterbrochen werden dürfen (`ready`). */
export class Meetings {
  scenes: Scene[] = [];
  /** Zahl je Art seit Weltbeginn */
  readonly count: Record<Kind | 'geleit', number> = { gruß: 0, schwatz: 0, hilfe: 0, nachbarn: 0, geleit: 0 };
  private readonly people: People;
  private next = 0;

  constructor(people: People) {
    this.people = people;
  }

  step(dt: number): void {
    const w = this.people.w;
    for (const s of this.scenes) {
      s.t += dt;
      // Kommt einer nicht, fängt es trotzdem an und endet bald.
      if (s.t > s.dur + 4) s.over = true;
    }
    if (this.scenes.some((s) => s.over)) this.scenes = this.scenes.filter((s) => !s.over);
    if (w.time < this.next || w.weather.kind === 'sturm') return;
    this.next = w.time + 0.4;
    // Wer keinen Tagesplan hat, ist im Dienst.
    const free = this.people.list.filter((p) => p.day && p.ready >= w.time - dt * 1.5 && !p.scene && !p.carry && !market(p));
    for (let i = 0; i < free.length; i++)
      for (let k = i + 1; k < free.length; k++) {
        const a = free[i]!, b = free[k]!;
        if (a.circle !== b.circle || a.scene || b.scene || Math.abs(a.x - b.x) > 2.6 || Math.abs(a.z - b.z) > 2.6 || Math.abs(a.y - b.y) > 0.6) continue;
        this.pair(a, b);
      }
  }

  private pair(a: Person, b: Person): void {
    const w = this.people.w, rng = a.circle.meet, d = gap(a, b), going = a.pose === 'geh' && b.pose === 'geh';
    if (going && !a.mate && !b.mate && a.aim && a.aim === b.aim && d < 2.4 && Math.cos(a.goal - b.goal) > 0.8) return this.join(a, b);
    if (a.social > w.time || b.social > w.time || this.scenes.filter((s) => s.who[0]!.circle === a.circle).length >= MOST || a.mate || b.mate) return;
    let mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (this.scenes.some((s) => Math.hypot(s.x - mx, s.z - mz) < 3)) return;
    if (!going) {
      if (a.pose === 'geh' || b.pose === 'geh' || d > 1.5 || d < 0.4) return;
      if (rng() < 0.4) this.start('nachbarn', [a, b], [null, null], mx, mz, rng.range(7, 16));
      else a.social = b.social = w.time + 12;
      return;
    }
    if (Math.cos(a.goal - b.goal) > -0.5 || d > 2.3) return;
    const r = rng(), slip = w.weather.snowfall > 0.15 ? 0.14 : 0.04;
    if (r > 0.8) {
      // Man muss nicht mit jedem reden.
      a.social = b.social = w.time + 9;
      return;
    }
    const ux = (b.x - a.x) / (d || 1), uz = (b.z - a.z) / (d || 1);
    if (r < 0.42) return this.start('gruß', [a, b], [null, null], mx, mz, 1.9);
    // Zum Reden tritt man zur Seite.
    for (const k of [0.85, -0.85])
      if ([-0.46, 0, 0.46].every((q) => clear(mx - uz * k + ux * q, mz + ux * k + uz * q, floorAt(mx, mz)))) {
        mx -= uz * k;
        mz += ux * k;
        break;
      }
    // Nicht dort, wo schon jemand steht oder gleich jemand seinen Platz einnimmt
    if (this.people.visits.standsNear(mx, mz, 0.95) || this.people.list.some((q) => q !== a && q !== b && q.visible && q.pose !== 'geh' && Math.hypot(q.x - mx, q.z - mz) < 0.95)) return;
    const kind = r < 0.42 + slip ? 'hilfe' : 'schwatz', q = 0.46;
    this.start(kind, [a, b], [[mx - ux * q, mz - uz * q], [mx + ux * q, mz + uz * q]], mx, mz, kind === 'hilfe' ? 8 : rng.range(8, 19));
  }
  private start(kind: Kind, who: Person[], at: (XZ | null)[], x: number, z: number, dur: number): void {
    const s: Scene = { kind, who, at, x, z, dur, t: 0, here: 0, done: 0, over: false };
    for (const p of who) p.scene = s;
    this.scenes.push(s);
    this.count[kind]++;
  }
  private join(a: Person, b: Person): void {
    a.mate = b;
    b.mate = a;
    this.count.geleit++;
  }

  /** Der Anteil einer Figur. Läuft in ihrem eigenen Ablauf, also endet er auch mit ihm. */
  *play(p: Person): Script {
    const P = this.people, w = P.w, s = p.scene!, i = s.who.indexOf(p), other = s.who[1 - i]!, note = p.note, mood = p.mood, pose = p.pose, goal = p.goal;
    const sits = seated(pose);
    let done = false;
    const face = () => {
      if (!sits) p.goal = Math.atan2(other.x - p.x, other.z - p.z);
    };
    const act = (q: Pose) => {
      if (!sits) p.pose = q;
    };
    try {
      const at = s.at[i];
      if (at) {
        const limit = w.time + 2.5;
        for (const run = P.line(p, [at], 1.2); w.time < limit && !run.next().done; ) yield;
      }
      p.speed = 0;
      act('steh');
      face();
      s.here++;
      while (s.here < 2 && !s.over && s.t < 3) yield;
      if (s.over) return;
      if (s.here >= 2 && i === s.who.length - 1) s.t = 0;
      yield;
      if (s.kind === 'gruß') {
        yield* w.wait(i * 0.35);
        act('wink');
        yield* w.wait(1.1);
        act('steh');
        yield* w.wait(0.25);
      } else if (s.kind === 'hilfe') {
        if (i === 0) {
          p.note = 'ist ausgerutscht. Alles noch dran';
          p.pose = 'hinfall';
          yield* w.wait(4.3);
        } else {
          p.note = 'hilft auf die Beine';
          p.pose = 'schau';
          yield* w.wait(1.6);
          p.pose = 'arbeit';
          yield* w.wait(2.7);
        }
        p.pose = 'lach';
        p.mood = 'lacht';
        yield* w.wait(1.6);
        p.pose = i ? 'steh' : 'wink';
        yield* w.wait(0.9);
      } else {
        p.note = `plaudert mit ${other.name}`;
        p.mood = 'froh';
        // Einer redet, einer hört zu; am Ende lachen beide.
        while (!s.over && s.t < s.dur - 2.2) {
          face();
          act(Math.floor(s.t / 3.4) % 2 === i ? 'plauder' : 'steh');
          yield;
        }
        act('lach');
        p.mood = 'lacht';
        if (i === 0) w.emit('lachen', p.id);
        yield* w.wait(1.5);
        if (s.kind === 'schwatz' && i === 0 && !s.over && this.invite(p, other)) p.note = `geht mit ${other.name} weiter`;
      }
      done = true;
    } finally {
      // Geht einer vorzeitig, steht der andere nicht allein da.
      if (!done || ++s.done >= s.who.length) s.over = true;
      p.scene = null;
      p.social = w.time + p.circle.meet.range(28, 70);
      p.mood = mood;
      p.pose = pose;
      p.goal = goal;
      if (!p.note.startsWith('geht mit')) p.note = note;
    }
  }

  /** Einer von beiden kommt mit, wenn er nichts Festes vorhat und am Ziel noch Platz ist. */
  private invite(a: Person, b: Person): boolean {
    const rng = a.circle.meet;
    if (rng() > 0.55) return false;
    for (const [lead, mate] of rng() < 0.5 ? [[a, b], [b, a]] as const : [[b, a], [a, b]] as const) {
      if (!lead.aim || !this.people.visits.wants(mate, lead.aim)) continue;
      mate.aim = lead.aim;
      this.join(lead, mate);
      return true;
    }
    return false;
  }
}

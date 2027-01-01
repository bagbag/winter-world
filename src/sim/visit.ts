import type { Rng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { plans } from '../regions/all-plans.ts';
import type { DistrictId } from '../regions/contract.ts';
import { doorNode, poi, walk, type House } from '../world/layout.ts';
import type { RegionKey } from '../world/table/regions.ts';
import { SITZ } from './sitz.ts';
import type { Hold, People, Person, Pose } from './people.ts';
import type { World } from './world.ts';

/**
 * Besuche: was es an einem Ort zu tun gibt, sind Daten (`Offer`), was jemand am Tag vorhat, ebenso (`PlanStep`).
 * Wählen, Hingehen, Platz belegen, Tun und Freigeben stehen einmal hier.
 */
/** Eine Zahl heißt: bis zu dieser Weltzeit geschieht nichts (`World.wait`). */
export type Script = Generator<number | void, void, void>;
/** Wie `Script`, meldet am Ende aber, ob es geklappt hat. */
export type Attempt = Generator<number | void, boolean, void>;
export type OfferKind = 'essen' | 'kaufen' | 'schauen' | 'spielen' | 'sitzen' | 'feiern' | 'helfen';
/** „stadt/see:bank“: Region, Areal, Angebot */
export type OfferId = `${string}/${string}:${string}`;
/** Wer zusammenlebt. Jeder Kreis würfelt für sich, begegnet nur sich selbst und sucht sich nur daheim etwas aus, außer der Tagesplan nennt mit `around` ein fremdes Areal. So ändert eine neue Region nichts an den Leuten der anderen. */
export type Circle = { readonly region: RegionKey; /** Aussehen und Aufbruch */ readonly self: Rng; readonly visit: Rng; readonly meet: Rng };
/** Name eines Wegpunktes in `poi` */
export type NodeName = string;
/** Platz für genau eine Figur. `via` sind Zwischenpunkte ab dem Wegpunkt, `lift` ist die Höhe über dem Boden (Rampe, Tritt). Wer sitzt, nennt stattdessen mit `sitz`, wie hoch die Sitzfläche liegt; ohne Angabe ist es ein Stuhl. */
export type Stand = { readonly at: XZ; readonly face: XZ; readonly via?: readonly XZ[]; readonly lift?: number; readonly sitz?: number; /** Der Hund sitzt auf der anderen Seite, weil auf seiner etwas steht. */ readonly swap?: true };
/** So weit hebt der Platz die Figur über den Boden. */
export const hub = (s: Pick<Stand, 'lift' | 'sitz'> | null | undefined): number => (s?.sitz !== undefined ? s.sitz - SITZ : s?.lift ?? 0);
export type Offer = {
  readonly id: OfferId; readonly kind: OfferKind;
  /** Mehrere Eingänge: der nächste gilt */
  readonly node: NodeName | readonly NodeName[];
  /** Einzelplätze oder nur eine Höchstzahl, wenn `script` oder ein Innenraum die Leute aufnimmt */
  readonly room: readonly Stand[] | number;
  readonly pose?: Pose;
  /** In der Hand: auf dem Hinweg, während des Aufenthalts, auf dem Heimweg */
  readonly bring?: Hold; readonly hold?: Hold; readonly take?: Hold;
  /** Aufenthalt in Sekunden. Endet früher, wenn der Ort schließt, Sturm aufzieht oder der Tagesplan weitergeht. */
  readonly stay: readonly [min: number, max: number];
  readonly notes: readonly [string, ...string[]];
  readonly hours?: readonly [from: number, to: number];
  readonly open?: (w: World) => boolean;
  /** 0 heißt: nichts für diese Figur. Ohne Angabe 1. */
  readonly appeal?: (p: Person, w: World) => number;
  /** Findet hinter dieser Tür statt (`door`): unsichtbar, `room` ist eine Höchstzahl. Auch bei Sturm offen. */
  readonly inside?: string;
  /** Unter Dach: Bei Sturm geht es weiter. */
  readonly roofed?: true;
  /** Statt Stehen und Bleiben. Läuft bis `a.over(p)` und endet am eigenen Stand oder am Wegpunkt. Weg, Platz und Rückgabe macht trotzdem der Kern. */
  readonly script?: (p: Person, a: Acting, stand: Stand | null) => Script;
};
/** `at: HOME` ist die eigene Haustür. Ein genanntes Angebot gilt einmal, Arten gelten so lange, bis der nächste Schritt beginnt. */
export type PlanStep = { readonly hour: number; readonly text: string } & (
  | { readonly at: NodeName; readonly pose?: Pose; readonly hold?: Hold; readonly asleep?: boolean }
  | {
      readonly visit: OfferId | readonly OfferKind[];
      /** `text` stimmt schon auf dem Hinweg („geht zur Andacht“). Sonst erscheint er erst am Ort („hat Unterricht“), unterwegs steht das Ziel. */
      readonly unterwegs?: true;
      /** Nur in diesem Areal suchen: „stadt/see“ */
      readonly around?: string;
    }
);
export const HOME = 'heim';
/** So viele Stunden vor der Öffnung lohnt sich der Aufbruch. Wer weiter weg wohnt, darf früher los. */
const AHEAD = 3;
/** Ordnet einen Tagesplan nach der Uhr. Wer mit der Nachtschicht anfängt (22, 3, 9), wird nur gedreht. Springt die Uhr sonst zurück, ist unklar, was gemeint war. */
export function inOrder(name: string, steps: readonly PlanStep[]): readonly PlanStep[] {
  const k = steps.findIndex((s, i) => i > 0 && s.hour < steps[i - 1]!.hour), day = k < 0 ? steps : [...steps.slice(k), ...steps.slice(0, k)];
  if (day.some((s, i) => i > 0 && s.hour < day[i - 1]!.hour)) throw new Error(`${name}: Der Tagesplan springt in der Uhrzeit zurück (${steps.map((s) => s.hour).join(', ')}). Erlaubt ist das nur einmal, über Mitternacht`);
  return day;
}
/** Geht vor dem Tagesplan, sobald `due` gilt: der Laternenumzug. */
export type Call = { readonly due: () => boolean; readonly run: () => Script; /** Er ist mitten darin: Auch ein Sprung der Uhr holt ihn nicht heraus. */ readonly bleibt?: () => boolean };
/** Tür zu einem Innenraum. Heraus kommt man einzeln. */
export type Door = { readonly key: string; readonly at: XZ; readonly ry: number; readonly node: number; readonly house: House | null; free: number };
/** Bausteine für eigene Abläufe eines Angebots */
export interface Acting {
  readonly world: World;
  walk(p: Person, to: NodeName): Script;
  line(p: Person, to: XZ, speed?: number): Script;
  stay(p: Person, seconds: number, note: string, pose?: Pose, face?: XZ): Script;
  home(p: Person): Script;
  visit(p: Person, what: OfferId | readonly OfferKind[]): Attempt;
  /** Zeit zu gehen: Aufenthalt vorbei, Ort zu, Sturm oder nächster Schritt im Tagesplan */
  over(p: Person): boolean;
}
type Room = { readonly offer: Offer; readonly nodes: readonly number[]; readonly seats: (Person | null)[]; readonly going: Set<Person>; /** Weltzeit des letzten Gasts */ last: number };

/** Stunden, gern über Mitternacht */
export const within = (h: number, [a, b]: readonly [number, number]): boolean => (a < b ? h >= a && h < b : h >= a || h < b);
/** Weltstunde in Sekunden; world.ts rechnet mit 660 Sekunden je Tag */
export const HOUR = 660 / 24;
/** So lange bleibt am selben Ort ein Satz stehen, in Sekunden: von, bis */
const SAYS = [22, 38] as const;
/** Das Ziel für unterwegs: der erste Ort des Areals */
const bound = (id: OfferId): string => {
  const area = id.slice(0, id.indexOf(':')), name = plans[area.split('/')[0] as RegionKey]?.districts[area as DistrictId]?.places[0]?.name;
  return name ? `geht los. Ziel: ${name}` : 'ist unterwegs';
};
/** So viel mehr zieht ein Platz an, der seit einem Tag leer ist */
const QUIET = 5;

function* inside(over: () => boolean, says: () => void): Script {
  for (; !over(); says()) yield;
}

export class Visits implements Acting {
  readonly world: World;
  readonly rooms = new Map<OfferId, Room>();
  readonly doors = new Map<string, Door>();
  /** Dieselben Türen nach Hausnummer */
  readonly houseDoors = new Map<number, Door>();
  private readonly people: People;
  private readonly ends = new Map<Person, () => boolean>();
  private readonly gebeten = new Map<Person, number>();
  /** Für sie wartet so lange auch der nächste Schritt im Tagesplan. */
  private readonly gefilmt = new Map<Person, number>();

  constructor(people: People) {
    this.people = people;
    this.world = people.w;
  }

  /* ------------------------------------------------------------ Angebote */

  door(key: string, node: number, at: XZ, ry: number, house: House | null = null): void {
    const d: Door = { key, at, ry, node, house, free: 0 };
    this.doors.set(key, d);
    if (house) this.houseDoors.set(house.id, d);
  }
  add(...offers: readonly Offer[]): void {
    for (const o of offers) {
      const nodes = [o.node].flat().map((n) => poi[n] ?? -1);
      if (this.rooms.has(o.id)) throw new Error(`Angebot doppelt: ${o.id}`);
      if (nodes.some((n) => n < 0)) throw new Error(`Angebot ${o.id}: Wegpunkt ${o.node} fehlt`);
      if (o.inside !== undefined && (!this.doors.has(o.inside) || typeof o.room !== 'number')) throw new Error(`Angebot ${o.id}: Innenraum braucht eine Tür und eine Höchstzahl`);
      this.rooms.set(o.id, { offer: o, nodes, seats: Array<Person | null>(typeof o.room === 'number' ? o.room : o.room.length).fill(null), going: new Set(), last: -Infinity });
    }
  }
  private room(id: OfferId): Room {
    const r = this.rooms.get(id);
    if (!r) throw new Error(`Angebot ${id} gibt es nicht`);
    return r;
  }
  /** Liegt im Umkreis `r` der Platz eines Angebots? */
  standsNear(x: number, z: number, r: number): boolean {
    for (const { offer } of this.rooms.values()) if (typeof offer.room !== 'number' && offer.room.some((s) => Math.hypot(s.at[0] - x, s.at[1] - z) < r)) return true;
    return false;
  }
  /** Wer an diesem Angebot gerade einen Platz hat */
  at(id: OfferId): Person[] {
    return this.room(id).seats.filter((p) => p !== null);
  }
  /** Wie viele Leute sind hinter dieser Tür? */
  crowd(key: string): number {
    let n = 0;
    for (const p of this.people.list) if (p.within === key) n++;
    return n;
  }
  /** Hält das Wetter niemanden ab? */
  private dry(o: Offer): boolean {
    return o.inside !== undefined || !!o.roofed || this.world.weather.kind !== 'sturm';
  }
  isOpen(o: Offer): boolean {
    const w = this.world;
    return (!o.hours || within(w.hour, o.hours)) && this.dry(o) && (!o.open || o.open(w));
  }
  /** Offen, bis man ankommt: Wer einen Termin hat, geht schon vorher los. */
  private soon(o: Offer, ahead = AHEAD): boolean {
    const w = this.world;
    return this.isOpen(o) || (!!o.hours && (o.hours[0] - w.hour + 24) % 24 <= ahead && this.dry(o) && (!o.open || o.open(w)));
  }
  private ahead(p: Person, r: Room): number {
    const d = this.nearest(p, r)[1];
    return d < Infinity ? Math.max(AHEAD, d / p.pace / HOUR + 0.5) : AHEAD;
  }
  private nearest(p: Person, r: Room): [node: number, dist: number] {
    let best = r.nodes[0]!, bd = Infinity;
    for (const n of r.nodes) {
      const d = this.people.distance(p.node, n);
      if (d < bd) [best, bd] = [n, d];
    }
    return [best, bd];
  }

  /** Stunden, bis `p` daheim im Bett sein will */
  private bedtime(p: Person): number {
    const { steps } = p.day ?? {}, h = this.world.hour;
    return !steps || !p.home ? Infinity : Math.min(...steps.map((s) => ('at' in s && s.asleep ? (((s.hour - h) % 24) + 24) % 24 : Infinity)));
  }
  /** `here`: Er steht nach einem Zeitsprung sofort am Ziel, der Weg dorthin kostet keine Zeit. */
  private choose(p: Person, what: OfferId | readonly OfferKind[], tried: ReadonlySet<Room>, here: boolean, around = ''): Room | null {
    if (typeof what === 'string') {
      const r = this.room(what);
      return tried.has(r) || !this.soon(r.offer, this.ahead(p, r)) ? null : r;
    }
    const list: [Room, number][] = [], left = this.bedtime(p);
    let sum = 0;
    for (const r of this.rooms.values()) {
      const o = r.offer;
      if (!what.includes(o.kind) || !o.id.startsWith(around || `${p.circle.region}/`) || tried.has(r) || !this.isOpen(o)) continue;
      const a = o.appeal ? o.appeal(p, this.world) : 1;
      if (!(a > 0) || r.seats.reduce((n, s) => n + (s ? 0 : 1), 0) <= r.going.size) continue;
      const [node, d] = this.nearest(p, r);
      const way = here ? 0 : d;
      // Wer von dort nicht rechtzeitig ins Bett käme, geht nicht hin.
      if (left < Infinity && (way + this.people.distance(node, doorNode[p.home!.id]!)) / p.pace / HOUR > left) continue;
      if (d === Infinity || (o.hours && !within((this.world.hour + (here ? 0 : way / p.pace / HOUR + 0.3)) % 24, o.hours))) continue;
      // Wo lange niemand war, zieht es eher jemanden hin.
      const k = (a / (1 + d / 40)) * (p.last === o.id ? 0.2 : 1) * (1 + QUIET * Math.min(1, (this.world.time - r.last) / (24 * HOUR)));
      list.push([r, k]);
      sum += k;
    }
    let q = p.circle.visit() * sum;
    for (const [r, k] of list) if ((q -= k) <= 0) return r;
    return list.at(-1)?.[0] ?? null;
  }

  /** Belegt einen freien Platz; den Rückgabewert im `finally` freigeben. */
  claim(p: Person, id: OfferId): { stand: Stand | null; free: () => void } | null {
    return this.seat(p, this.room(id));
  }
  private seat(p: Person, r: Room): { stand: Stand | null; free: () => void } | null {
    const open = r.seats.flatMap((s, i) => (s ? [] : [i]));
    if (!open.length) return null;
    const i = p.circle.visit.pick(open);
    r.seats[i] = p;
    r.last = this.world.time;
    return { stand: typeof r.offer.room === 'number' ? null : r.offer.room[i]!, free: () => void (r.seats[i] === p && (r.seats[i] = null)) };
  }

  /** Käme jemand, der gerade nichts Festes vorhat, dorthin mit? */
  wants(p: Person, id: OfferId): boolean {
    const r = this.room(id), s = p.day?.steps[p.day.starts ? this.step(p) : 0];
    if (!p.aim || p.aim === id || !s || !('visit' in s) || typeof s.visit === 'string') return false;
    return this.isOpen(r.offer) && (r.offer.appeal?.(p, this.world) ?? 1) > 0 && r.seats.filter((q) => !q).length > r.going.size;
  }

  /* -------------------------------------------------------------- Besuch */

  /** `here`: Nach einem Zeitsprung steht er schon dort. false: zu, voll, unerreichbar oder `end` kam dazwischen. */
  *visit(p: Person, what: OfferId | readonly OfferKind[], end: () => boolean = () => false, here = false, around = '', step?: PlanStep): Attempt {
    const tried = new Set<Room>();
    for (let miss = 0; miss < 2 && !end(); ) {
      const guest = p.aim && !tried.has(this.room(p.aim)) && this.soon(this.room(p.aim).offer) ? this.room(p.aim) : null;
      const r = guest ?? this.choose(p, what, tried, here, around);
      if (!r) return false;
      // Mitten in einen Ort, der erst noch öffnet, kann niemand springen: Er geht von daheim los.
      here &&= this.isOpen(r.offer);
      if (!here) yield* this.people.goOut(p);
      // Auf dem Hinweg darf eine Bekanntschaft das Ziel ändern (meet.ts).
      p.aim = r.offer.id;
      if (!here) p.note = step && 'unterwegs' in step ? step.text : bound(p.aim);
      try {
        if (yield* this.go(p, r, end, here, step, step && typeof what === 'string' && !('unterwegs' in step) ? step.text : '')) {
          p.last = r.offer.id;
          return true;
        }
        // Unterwegs hat ihn jemand woandershin mitgenommen.
        if (p.aim !== r.offer.id) continue;
      } finally {
        if (p.aim === r.offer.id) p.aim = null;
      }
      here = false;
      tried.add(r);
      miss++;
    }
    return false;
  }

  private *go(p: Person, r: Room, end: () => boolean, here: boolean, step: PlanStep | undefined, text: string): Attempt {
    // Mit `step` kommt der Ruf aus `live`: Darüber hört niemand zu.
    const lauf = (s: Script, says?: () => void): Script => this.direkt(p, s, says, !!step), P = this.people, w = this.world, o = r.offer, [node] = this.nearest(p, r), ahead = this.ahead(p, r);
    const stop = () => end() || !this.soon(o, ahead) || p.aim !== o.id;
    if (o.bring) p.hold = o.bring;
    if (!here) {
      r.going.add(p);
      try {
        yield* lauf(P.walkTo(p, node, p.pace, stop));
      } finally {
        r.going.delete(p);
        P.part(p);
      }
      if (p.node !== node || stop()) return this.empty(p, o);
    }
    const free = () => (this.isOpen(o) ? this.seat(p, r) : null);
    let place = free();
    if (!place && !here) {
      const open = this.isOpen(o), until = w.time + (open ? 15 : 45);
      p.note = open ? 'wartet, bis etwas frei wird' : 'wartet, bis es losgeht';
      yield* P.beside(p, 1);
      while (!stop() && !(place = free()) && w.time < until) yield* P.stay(p, 0.5);
      if (!place) yield* P.line(p, [this.spot(node)], p.pace);
    }
    if (!place) return this.empty(p, o);
    const s = place.stand, back: XZ[] = [...(s?.via ?? [])].reverse();
    try {
      const till = w.time + p.circle.visit.range(...o.stay) * (here ? p.circle.visit.range(0.3, 1) : 1), over = () => w.time >= Math.max(till, this.gebeten.get(p) ?? 0) || end() || !this.isOpen(o);
      this.ends.set(p, over);
      const first = p.circle.visit.pick(o.notes), says = this.sayings(p, [first, ...o.notes.filter((n) => n !== first), text].filter((n) => n));
      says();
      if (here) yield* P.appear(p, node, s?.at ?? this.spot(node), s?.face ?? this.spot(node));
      if (o.inside !== undefined) {
        yield* this.enter(p, o.inside, here);
        p.hold = '';
        if (o.script) yield* lauf(o.script(p, this, null), says);
        else yield* lauf(inside(over, says));
        yield* this.leave(p);
      } else {
        if (p.pet) p.pet.side = s?.swap ? -1 : 1;
        if (s && !here) yield* P.line(p, [...(s.via ?? []), s.at], p.pace);
        p.lift = hub(s);
        if (o.hold !== undefined || !o.script) p.hold = o.hold ?? '';
        if (o.script) yield* lauf(o.script(p, this, s), says);
        else yield* lauf(P.stay(p, () => (says(), over()), s?.face, o.pose ?? (o.kind === 'sitzen' ? 'sitz' : 'schau')));
        p.lift = 0;
        p.mood = 'ruhig';
        if (o.hold !== undefined || !o.script) p.hold = '';
        if (s) yield* P.line(p, [...back, this.spot(node)], p.pace);
      }
      if (o.take) p.hold = o.take;
      return true;
    } finally {
      place.free();
      this.ends.delete(p);
      this.gebeten.delete(p);
      this.gefilmt.delete(p);
      if (p.pet) p.pet.side = 1;
      p.within = '';
      p.mood = 'ruhig';
    }
  }
  /** Wie `yield* s`. Nur weckt `People.step` dann gleich `s` und nicht in jedem Schritt erst alle darüber. Ohne `gleich` bleibt es beim langen Weg: Dann hört darüber jemand zu, der nicht mit `yield*` wartet.
   *  `says`: Ein eigener Ablauf behält die Sätze des Ortes, solange er selbst nichts sagt. */
  private *direkt(p: Person, s: Script, says?: () => void, gleich = true): Script {
    let said = p.note;
    const danach = says && ((): void => {
      if (p.note !== said) return;
      says();
      said = p.note;
    });
    if (gleich) p.innen = { script: p.script, lauf: s, danach };
    try {
      for (const step of s) {
        danach?.();
        yield step;
      }
    } finally {
      if (gleich) p.innen = null;
    }
  }
  /** Sagt der Reihe nach, was es hier zu sagen gibt. Wer gerade mit jemandem beschäftigt ist, behält seinen Satz. */
  private sayings(p: Person, list: readonly string[]): () => void {
    let k = -1, next = -1;
    return () => {
      if (this.world.time < next || p.scene) return;
      k = (k + 1) % list.length;
      next = this.world.time + SAYS[0] + ((p.id * 7) % (SAYS[1] - SAYS[0]));
      p.note = list[k] ?? '';
    };
  }
  private empty(p: Person, o: Offer): boolean {
    if (o.bring && p.hold === o.bring) p.hold = '';
    return false;
  }
  private spot(node: number): XZ {
    return [walk[node]!.x, walk[node]!.z];
  }

  /** Durch die Tür, bis man nicht mehr zu sehen ist */
  *enter(p: Person, key: string, here = false): Script {
    const d = this.doors.get(key)!;
    if (here) p.alpha = 0;
    else {
      yield* this.people.line(p, [d.at], p.pace);
      p.goal = d.ry + Math.PI;
      yield* this.world.wait(0.4);
    }
    p.visible = false;
    p.within = key;
  }
  *leave(p: Person): Script {
    const w = this.world, d = this.doors.get(p.within)!;
    while (w.time < d.free) yield;
    d.free = w.time + 0.8;
    [p.x, p.z] = d.at;
    p.heading = p.goal = d.ry;
    p.node = d.node;
    p.within = '';
    p.visible = true;
    p.fade = 4;
    yield* this.world.wait(0.35);
  }

  /* ---------------------------------------------------------- Tagesplan */

  /** Der Schritt, der jetzt gilt. Zu festen Terminen geht man rechtzeitig los. */
  step(p: Person): number {
    const plan = p.day!;
    if (!plan.starts) {
      const t = (plan.starts = plan.steps.map((s, i) => this.start(p, s, plan.steps[i - 1])));
      // Wer weit zu gehen hat, lässt aus, was vorher noch dran wäre.
      // Das gilt auch über Mitternacht: Der letzte Schritt weicht dem ersten des nächsten Tages.
      if (t.length > 1) t.push(Math.min(t.pop()!, t[0]! + 24 - 0.02));
      for (let i = t.length - 2; i >= 0; i--) t[i] = Math.min(t[i]!, t[i + 1]! - 0.02);
    }
    // Jeder fragt in jedem Schritt, doch die Antwort gilt bis zum nächsten Aufbruch.
    const hour = this.world.hour;
    if (plan.now && hour >= plan.now.from && hour < plan.now.to) return plan.now.step;
    let best = -1, bd = Infinity, next = 24;
    plan.starts.forEach((h, i) => {
      const d = (((hour - h) % 24) + 24) % 24;
      if (d < bd) [best, bd] = [i, d];
      next = Math.min(next, 24 - d);
    });
    // Kurz vor dem Aufbruch wird wieder genau gerechnet.
    plan.now = { step: best, from: hour, to: hour + next - 0.01 };
    return best;
  }
  /** Aufbruch von dort, wo man vorher ist: daheim oder beim letzten festen Besuch */
  private start(p: Person, s: PlanStep, prev?: PlanStep): number {
    if (!('visit' in s) || typeof s.visit !== 'string' || !p.home) return s.hour;
    const from = prev && 'visit' in prev && typeof prev.visit === 'string' ? this.room(prev.visit).nodes[0]! : doorNode[p.home.id]!, d = Math.min(...this.room(s.visit).nodes.map((n) => this.people.distance(from, n)));
    return d < Infinity ? s.hour - d / p.pace / HOUR : s.hour;
  }

  /** Lebt nach Tagesplan. `here`: Nach einem Zeitsprung ist er schon mittendrin. */
  *live(p: Person, here = false, delay = 0): Script {
    const w = this.world, P = this.people, plan = p.day!;
    yield* w.wait(delay);
    for (;;) {
      if (plan.call?.due()) {
        yield* plan.call.run();
        continue;
      }
      const i = this.step(p), s = plan.steps[i]!, end = () => (this.step(p) !== i && w.time >= (this.gefilmt.get(p) ?? 0)) || (plan.call?.due() ?? false);
      p.awake = true;
      let home = 'at' in s && s.at === HOME;
      if (!home) {
        // Zu einem Besuch tritt erst vor die Tür, wer ein Ziel hat: `visit`.
        if ('visit' in s) {
          const ok = yield* this.visit(p, s.visit, end, here, s.around && `${s.around}:`, s);
          // Zwischendurch heim: wer etwas trägt, wer seinen Termin hatte und wem gerade nichts einfällt.
          home = !end() && (!ok || typeof s.visit === 'string' || p.hold !== '' || p.carry || p.circle.visit() < 0.3);
        } else {
          if (!here) yield* P.goOut(p);
          p.note = 'ist unterwegs';
          yield* this.direkt(p, P.walkTo(p, poi[s.at]!, p.pace, end));
          if (!end()) {
            p.note = s.text;
            yield* P.beside(p, 1);
            p.hold = s.hold ?? '';
            yield* this.direkt(p, P.stay(p, end, undefined, s.pose));
            p.hold = '';
          }
        }
        here = false;
      }
      if (!home || plan.call?.due()) continue;
      here = false;
      if (!p.inside) {
        p.note = 'ist auf dem Heimweg';
        yield* this.direkt(p, P.goHome(p, end));
        // Unterwegs hat der nächste Schritt begonnen: gleich dorthin.
        if (!p.inside) continue;
      }
      p.hold = '';
      if (plan.call?.due()) continue;
      const rest = 'at' in s || typeof s.visit === 'string' ? Infinity : w.time + p.circle.visit.range(6, 22);
      p.note = 'at' in s && s.at === HOME ? s.text : w.weather.kind === 'sturm' ? 'wartet den Sturm ab' : 'macht es sich gemütlich';
      if ('at' in s && s.asleep) {
        yield* w.wait(4);
        p.awake = false;
      }
      while (!end() && w.time < rest) yield* w.wait(0.7);
      // Nicht alle auf die Sekunde gleichzeitig
      yield* w.wait(p.circle.visit.range(0, 5));
    }
  }

  /* -------------------------------------------------- Bausteine (Acting) */

  walk(p: Person, to: NodeName): Script {
    return this.people.walkTo(p, poi[to]!);
  }
  line(p: Person, to: XZ, speed = p.pace): Script {
    return this.people.line(p, [to], speed);
  }
  stay(p: Person, seconds: number, note: string, pose: Pose = 'steh', face?: XZ): Script {
    p.note = note;
    return this.people.stay(p, seconds, face, pose);
  }
  home(p: Person): Script {
    return this.people.goHome(p);
  }
  /** Bittet jemanden, der gerade irgendwo ist, noch so viele Sekunden zu bleiben. Öffnungszeit, Züge und Notfälle gehen vor, der Tagesplan auch, außer mit `trotzPlan`. */
  bleib(p: Person, sekunden: number, trotzPlan = false): void {
    if (!this.ends.has(p)) return;
    this.gebeten.set(p, this.people.w.time + sekunden);
    if (trotzPlan) this.gefilmt.set(p, this.people.w.time + sekunden);
  }
  over(p: Person): boolean {
    return this.ends.get(p)?.() ?? true;
  }
  /** So viele Sekunden könnte jemand auf seinem Platz noch bleiben, wenn man ihn bittet: bis der Ort schließt. 0: Er hat keinen, ist erst auf dem Weg oder geht gerade. */
  rest(p: Person): number {
    if (!p.aim || this.over(p)) return 0;
    const { hours } = this.room(p.aim).offer;
    return hours ? ((hours[1] - this.world.hour + 24) % 24) * HOUR : Infinity;
  }
}

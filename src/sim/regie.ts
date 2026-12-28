import { lerp } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import type { People, Person } from './people.ts';
import type { World } from './world.ts';

/**
 * Führt für ein Filmkapitel einzelne Leute und Dinge durch benannte Stationen. Beginnen lässt sich an jeder.
 * In der eigenen Welt ist hier nie etwas, und gespeichert wird nichts davon.
 * Der Film steht nie: Jeder Weg und jedes Warten auf etwas hat eine Frist, danach geht es an der Station weiter.
 */
type Script = Generator<number | void, void, void>;
/** Sekunden für einen Weg oder ein Warten auf etwas, wenn die Station nichts anderes sagt */
const FRIST = 10;
/** Wer den Weg nicht schafft, wird an der Station eingeblendet: so viel je Sekunde. */
const EIN = 4;

/** Ort und Blickrichtung wie `Person.heading` */
export type Lage = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
/** Wird in jedem Schritt neu gelesen, darf sich also bewegen: ein Nest, ein Boot, ein Hut. */
export type Anker = (w: World) => Lage;
type Station = {
  readonly name: string;
  /** Sekunden, oder bis das gilt, längstens die Frist. Ohne Angabe, bis `los` oder `stelle` ruft. An der letzten Station bleibt man immer. */
  readonly bleibt?: number | ((w: World) => boolean);
  readonly frist?: number;
  /** Einmal, sobald er oder es da ist. Darf andere rufen, nicht sich selbst. */
  readonly beginn?: (w: World) => void;
};
/** Station eines Menschen */
export type Auftritt = Station & {
  readonly ort: XZ;
  readonly schaut: XZ;
  /** Was er hier tut und hält. Was fehlt, hört auf: Er steht ruhig, mit leeren Händen, auf dem Boden. */
  readonly dort?: Partial<Pick<Person, 'pose' | 'hold' | 'mood' | 'note' | 'lift'>>;
  /** Was er auf dem Weg hierher trägt; ohne Angabe wie zuvor */
  readonly unterwegs?: Partial<Pick<Person, 'hold' | 'mood' | 'note' | 'rush'>>;
  /** Ohne Angabe sein eigenes Tempo */
  readonly tempo?: number;
  /** Umweg, etwa `line` oder `walkTo`. Das letzte Stück geht er immer gerade. */
  readonly weg?: (people: People, p: Person) => Script;
};
/** Station eines Dings, auch eines Tiers ohne eigenen Tagesplan */
export type Halt = Station & {
  readonly ort: Anker;
  /** Sekunden für den Weg hierher. Ohne Angabe ist es sofort da. */
  readonly dauer?: number;
  /**
   * Bahn für `u` von 0 bis 1, von `von` bis `nach`. Beide dürfen sich unterwegs bewegen: Beginnt und endet die Bahn sanft, ruckt auch das Lösen von einem Rennenden nicht.
   * Ohne Angabe geradeaus, gleich schnell.
   */
  readonly bahn?: (u: number, von: Lage, nach: Lage, w: World) => Lage;
  /** Für den, der es zeichnet: Haltung an der Station und auf dem Weg hierher */
  readonly haltung?: string;
  readonly unterwegs?: string;
  /** Hängt hier an diesem geführten Menschen. Wird er versetzt, ist es fort, statt in der Luft zu bleiben. */
  readonly an?: string;
};
/** `da`: angekommen, sonst auf dem Weg dorthin. `seit`: Weltzeit, seit der das gilt */
export type Stand = { readonly station: string; readonly da: boolean; readonly seit: number };
type Geführt = { readonly p: Person; readonly plan: readonly Auftritt[]; stand: Stand };
/** `von`: woher es gerade kommt. `vonAn`: an wem das hängt */
type Ding = { readonly plan: readonly Halt[]; i: number; da: boolean; seit: number; von: Anker; vonAn: string | undefined };

/** Ein Punkt am Körper: `hoch` über dem Fuß, `vor` ihm und zu seiner Linken, gemessen an einem Erwachsenen */
export const am = (p: Person, hoch: number, vor = 0, links = 0): Anker => () => {
  const s = Math.sin(p.heading), c = Math.cos(p.heading), k = p.size;
  return { x: p.x + (s * vor + c * links) * k, y: p.y + hoch * k, z: p.z + (c * vor - s * links) * k, ry: p.heading };
};
/** Geradeaus und auf dem kürzeren Weg gedreht */
export const gerade = (u: number, a: Lage, b: Lage): Lage => ({
  x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), ry: a.ry + Math.atan2(Math.sin(b.ry - a.ry), Math.cos(b.ry - a.ry)) * u,
});

export class Regie {
  private readonly w: World;
  private readonly leute = new Map<string, Geführt>();
  private readonly dinge = new Map<string, Ding>();

  constructor(w: World) {
    this.w = w;
  }
  /** Übernimmt jemanden: Was er tat, bricht ab, und sein Tagesplan ruht. Er steht sofort an der Station `ab`. */
  führe(name: string, p: Person, plan: readonly Auftritt[], ab = plan[0]!.name): void {
    p.day = null;
    this.leute.set(name, { p, plan, stand: { station: ab, da: true, seit: this.w.time } });
    this.stelle(name, ab);
  }
  /** Übernimmt ein Ding, es ist sofort an der Station `ab`. Zeichnen muss es, wer `lage` liest. */
  bewege(name: string, plan: readonly Halt[], ab = plan[0]!.name): void {
    this.dinge.set(name, { plan, i: index(plan, ab), da: true, seit: this.w.time, von: plan[0]!.ort, vonAn: undefined });
    this.stelle(name, ab);
  }
  /** Bricht ab, was gerade geschieht, und ist sofort dort. */
  stelle(name: string, station: string): void {
    this.ruf(name, station, false);
  }
  /** Bricht ab, was gerade geschieht, und macht sich von hier auf den Weg dorthin. */
  los(name: string, station: string): void {
    this.ruf(name, station, true);
  }
  /** null: wird nicht geführt oder ist fort */
  stand(name: string): Stand | null {
    const d = this.dinge.get(name);
    return d ? { station: d.plan[d.i]!.name, da: d.da, seit: d.seit } : (this.leute.get(name)?.stand ?? null);
  }
  /** Ist er oder es an dieser Station angekommen? */
  ist(name: string, station: string): boolean {
    const s = this.stand(name);
    return !!s && s.da && s.station === station;
  }
  /** Wo das Ding jetzt ist. `u`: Fortschritt des Wegs, an der Station 1. null: wird nicht geführt oder ist fort */
  lage(name: string): (Lage & Stand & { readonly u: number; readonly haltung: string }) | null {
    const d = this.dinge.get(name);
    if (!d) return null;
    const h = d.plan[d.i]!, nach = h.ort(this.w), u = d.da ? 1 : Math.max(0, Math.min(1, (this.w.time - d.seit) / h.dauer!));
    return { ...(d.da ? nach : (h.bahn ?? gerade)(u, d.von(this.w), nach, this.w)), station: h.name, da: d.da, seit: d.seit, u, haltung: (d.da ? h.haltung : h.unterwegs) ?? '' };
  }
  /** Nach den Leuten: Woran etwas hängt, hat sich dann schon bewegt. Gezählt wird ab dem Soll und nicht ab dem Schritt, so geht es bei jeder Schrittweite gleich aus. */
  step(): void {
    const { w } = this;
    for (const d of this.dinge.values())
      for (;;) {
        const h = d.plan[d.i]!;
        if (!d.da) {
          if (w.time < d.seit + h.dauer!) break;
          this.da(d, d.seit + h.dauer!);
          continue;
        }
        const ende = this.ende(h, d.seit);
        if (d.i === d.plan.length - 1 || ende === null) break;
        this.weiter(d, d.i + 1, h.ort, h.an, ende);
      }
  }
  private da(d: Ding, seit: number): void {
    Object.assign(d, { da: true, seit });
    d.plan[d.i]!.beginn?.(this.w);
  }
  private weiter(d: Ding, i: number, von: Anker, vonAn: string | undefined, seit: number): void {
    Object.assign(d, { i, von, vonAn, seit, da: false });
    if (!d.plan[i]!.dauer) this.da(d, seit);
  }
  /** Wann der Aufenthalt vorbei war; null, solange er dauert */
  private ende({ bleibt, frist = FRIST }: Station, seit: number): number | null {
    const { time } = this.w;
    if (bleibt === undefined) return null;
    if (typeof bleibt === 'number') return time >= seit + bleibt ? seit + bleibt : null;
    return bleibt(this.w) || time >= seit + frist ? time : null;
  }
  private ruf(name: string, station: string, hin: boolean): void {
    const { w } = this, g = this.leute.get(name), d = this.dinge.get(name);
    if (d) {
      const i = index(d.plan, station);
      if (hin) {
        const { x, y, z, ry } = this.lage(name)!, h = d.plan[d.i]!;
        return d.da ? this.weiter(d, i, h.ort, h.an, w.time) : this.weiter(d, i, () => ({ x, y, z, ry }), undefined, w.time);
      }
      d.i = i;
      return this.da(d, w.time);
    }
    if (!g) throw new RangeError(`„${name}“ wird nicht geführt oder ist fort`);
    const i = index(g.plan, station);
    w.people.übernimm(g.p, this.spiele(g, i, hin));
    if (hin) return void (g.stand = { station, da: false, seit: w.time });
    for (const [n, q] of this.dinge) {
      if (q.plan[q.i]!.an === name) this.dinge.delete(n);
      else if (!q.da && q.vonAn === name) {
        // Schon abgeflogen: Es fliegt von da weiter, wo er eben noch stand.
        const von = q.von(w);
        q.von = () => von;
      }
    }
    this.setze(g.p, g.plan[i]!);
    this.betritt(g, g.plan[i]!);
  }
  private setze(p: Person, { ort, schaut, dort }: Auftritt): void {
    [p.x, p.z] = ort;
    p.heading = p.goal = Math.atan2(schaut[0] - ort[0], schaut[1] - ort[1]);
    p.lift = dort?.lift ?? 0;
    this.w.people.erde(p);
  }
  private betritt(g: Geführt, { name, ort, schaut, dort, beginn }: Auftritt): void {
    Object.assign(g.p, { speed: 0, goal: Math.atan2(schaut[0] - ort[0], schaut[1] - ort[1]), pose: 'steh', hold: '', mood: 'ruhig', rush: false, lift: 0, ...dort });
    g.stand = { station: name, da: true, seit: this.w.time };
    beginn?.(this.w);
  }
  private *spiele(g: Geführt, i: number, hin: boolean): Script {
    const { plan } = g;
    for (; ; i++, hin = true) {
      const s = plan[i]!;
      if (hin) yield* this.geh(g, s);
      while (i === plan.length - 1 || this.ende(s, g.stand.seit) === null) yield;
    }
  }
  private *geh(g: Geführt, s: Auftritt): Script {
    const { w } = this, { people } = w, { p } = g, seit = w.time;
    g.stand = { station: s.name, da: false, seit };
    Object.assign(p, { lift: 0, ...s.unterwegs });
    const weg = (function* (): Script {
      if (s.weg) yield* s.weg(people, p);
      yield* people.line(p, [s.ort], s.tempo ?? p.pace);
    })();
    try {
      while (!weg.next().done) {
        if (w.time >= seit + (s.frist ?? FRIST)) {
          weg.return();
          people.löse(p);
          this.setze(p, s);
          Object.assign(p, { visible: true, alpha: 0, fade: EIN });
          break;
        }
        yield;
      }
    } finally {
      // Auch wenn er von außen abgebrochen wird, gibt der Weg seine Plätze frei.
      weg.return();
    }
    this.betritt(g, s);
  }
}
const index = (plan: readonly Station[], name: string): number => {
  const i = plan.findIndex((s) => s.name === name);
  if (i < 0) throw new RangeError(`Diese Station gibt es nicht: „${name}“`);
  return i;
};

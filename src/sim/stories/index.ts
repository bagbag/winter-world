import type { World } from '../world.ts';
import { katzen } from './katze.ts';
import { leuchtturm } from './leuchtturm.ts';
import { schal } from './schal.ts';
import { vorlaeufig } from './vorlaeufig.ts';
import { zug } from './zug.ts';

/**
 * Geschichten: Was in der Welt wirklich geschieht, wird in Kapiteln gemerkt und in Heft und Zeitung erzählt.
 * Eine Geschichte schaut nur hin. Bild und Bewohner lesen ihren Stand, sie steuert niemanden und zieht keinen Zufall.
 */
export type Facts = Readonly<Record<string, number>>;
export type Beat = { readonly day: number; readonly hour: number; readonly what: string; readonly n: number };
/** Gespeichert werden nur Schlüssel und Zahlen. Die Sätze stehen in der Geschichte und dürfen sich ändern. */
export type Progress<F extends Facts = Facts> = {
  state: string;
  /** `World.stamp` beim letzten Wechsel des Zustands */
  since: number;
  facts: { -readonly [K in keyof F]: number };
  beats: Beat[];
};
export type Telling<F extends Facts = Facts> = {
  readonly w: World; readonly s: Progress<F>;
  /** Sekunden seit dem letzten Schritt */
  readonly dt: number;
  /** Weltstunden seit Beginn des Zustands */
  readonly age: number;
  go(state: string): void;
  /** Schreibt ins Heft und, außer bei `quiet`, in die nächste Zeitung. */
  tell(what: string, n?: number, quiet?: boolean): void;
};
export type Tale<F extends Facts = Facts> = {
  readonly id: string; readonly title: string;
  /** Figuren mit vollem Namen, Orte als „ort:…“. Wen es gerade nicht gibt, den lässt das Heft weg. */
  readonly who: readonly string[];
  /** Thema in der Zeitung */
  readonly kind: string;
  /** Anfangswerte aller Zahlen */
  readonly facts: F;
  /** Leben die Orte und Leute, von denen sie erzählt? Sonst ruht sie und behält ihren Stand. */
  readonly awake: (w: World) => boolean;
  /** Was je Zustand geschieht. Der erste ist der Anfang. */
  readonly states: Readonly<Record<string, (t: Telling<F>) => void>>;
  /** Der Betrachter war `days` Tage fort, gerechnet wurde nichts davon. Höchstens ein Kapitel weiter. */
  readonly away?: (t: Telling<F>, days: number) => void;
  readonly beats: Readonly<Record<string, { readonly text: (n: number) => string; readonly at: string; readonly weight: number }>>;
  /** Offene Frage im Heft */
  readonly open: (s: Readonly<Progress<F>>) => string | null;
};

// Jede kennt nur ihre eigenen Zahlen, der Rahmen reicht sie bloß weiter.
const TALES = [schal, vorlaeufig, leuchtturm, katzen, zug] as readonly unknown[] as readonly Tale[];
/** So viele Kapitel bleiben im Heft. */
const KEEP = 8;

export type Story = { readonly id: string; readonly title: string; readonly who: readonly string[]; readonly open: string | null; readonly beats: readonly { readonly day: number; readonly hour: number; readonly text: string; readonly at: string }[] };

const fresh = (t: Tale, stamp: number): Progress => ({ state: Object.keys(t.states)[0]!, since: stamp, facts: { ...t.facts }, beats: [] });
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export class Stories {
  private readonly w: World;
  private readonly all: Map<string, Progress>;

  constructor(w: World) {
    this.w = w;
    this.all = new Map(TALES.map((t) => [t.id, fresh(t, w.stamp)]));
  }
  /** Stand einer Geschichte, für Bild und Bewohner */
  get<F extends Facts>(t: Tale<F>): Readonly<Progress<F>> {
    return this.all.get(t.id) as unknown as Progress<F>;
  }
  step(dt: number): void {
    this.each(dt, (t, k) => t.states[k.s.state]!(k));
  }
  /** Nach einer Abwesenheit, bevor die Zeitung gedruckt wird. Tag und Stunde sind schon die neuen. */
  away(days: number): void {
    this.each(0, (t, k) => t.away?.(k, days));
    this.step(0);
  }
  private each(dt: number, run: (t: Tale, k: Telling) => void): void {
    const { w } = this;
    TALES.forEach((t, i) => {
      if (!t.awake(w)) return;
      const s = this.all.get(t.id)!;
      // Die Uhr lässt sich zurückstellen.
      s.since = Math.min(s.since, w.stamp);
      run(t, {
        w, s, dt, age: w.stamp - s.since,
        go: (state) => {
          s.state = state;
          s.since = w.stamp;
        },
        tell: (what, n = 0, quiet = false) => {
          const b = t.beats[what]!;
          s.beats = [...s.beats, { day: w.day, hour: w.hour, what, n }].slice(-KEEP);
          if (!quiet) w.chronicle.log(t.kind, b.text(n), b.weight);
          w.emit('geschichte', i);
        },
      });
    });
  }

  /* -------------------------------------------------------------- Lesen */
  /** Nur, was schon geschah */
  told(): Story[] {
    return TALES.flatMap((t) => {
      const s = this.all.get(t.id)!;
      return s.beats.length ? [{ id: t.id, title: t.title, who: t.who, open: t.open(s), beats: s.beats.map((b) => ({ day: b.day, hour: b.hour, text: t.beats[b.what]!.text(b.n), at: t.beats[b.what]!.at })) }] : [];
    });
  }
  /** Geschichte, in der jemand vorkommt; `null`, solange noch nichts geschah */
  of(who: string): string | null {
    return TALES.find((t) => t.who.includes(who) && this.all.get(t.id)!.beats.length)?.id ?? null;
  }
  /** Kennung zur Nummer aus dem Ereignis „geschichte“ */
  static id(i: number): string {
    return TALES[i]!.id;
  }
  /** Geschichte zu einem Thema der Zeitung */
  static about(kind: string): string | null {
    return TALES.find((t) => t.kind === kind)?.id ?? null;
  }

  /* ---------------------------------------------------------- Speichern */
  save(): Record<string, Progress> {
    return Object.fromEntries([...this.all].map(([id, s]) => [id, { ...s, facts: { ...s.facts }, beats: [...s.beats] }]));
  }
  /** Nach Tag und Stunde rufen. Was fehlt oder nicht passt, beginnt von vorn, die übrigen Geschichten behalten ihren Stand. */
  load(raw: unknown): void {
    const saved = isRecord(raw) ? raw : {}, now = this.w.stamp;
    for (const t of TALES) {
      const s = fresh(t, now), q = Object.hasOwn(saved, t.id) ? saved[t.id] : null;
      this.all.set(t.id, s);
      if (!isRecord(q) || typeof q.state !== 'string' || !Object.hasOwn(t.states, q.state) || !isRecord(q.facts) || !Array.isArray(q.beats)) continue;
      const { facts } = q;
      // Eine Zahl, die der Stand noch nicht kennt, behält ihren Anfangswert.
      const known = Object.keys(t.facts).filter((k) => Object.hasOwn(facts, k));
      if (!known.every((k) => Number.isFinite(facts[k]))) continue;
      s.state = q.state;
      s.since = Number.isFinite(q.since) ? Math.min(q.since as number, now) : now;
      for (const k of known) s.facts[k] = facts[k] as number;
      s.beats = q.beats.filter((b): b is Beat => isRecord(b) && [b.day, b.hour, b.n].every(Number.isFinite) && typeof b.what === 'string' && Object.hasOwn(t.beats, b.what))
        .map(({ day, hour, what, n }) => ({ day, hour, what, n })).slice(-KEEP);
    }
  }
}

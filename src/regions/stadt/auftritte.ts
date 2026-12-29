import type { ThingId } from '../../contract.ts';
import { perWorld } from '../../core/per-world.ts';
import { griff } from '../../sim/griffe.ts';
import type { World } from '../../sim/world.ts';

/** Ein Auftritt: Beginn in `w.time`, der wievielte seiner Runde, durch welchen Tipp, und von wo jemand zusah (Tischkoordinaten, null: niemand). */
export type Auftritt = { readonly ab: number; readonly stufe: 0 | 1 | 2; readonly nr: number; readonly von: readonly [x: number, z: number] | null };
type Länge = (a: Pick<Auftritt, 'ab' | 'stufe'>) => number;
export type Bühne = {
  readonly id: ThingId;
  /** Für `Griff.stets` */
  readonly stets: (w: World, mal: number) => void;
  /** Die letzten vier, der jüngste zuletzt; er darf noch bevorstehen. In Ruhe leer. */
  readonly folge: (w: World) => readonly Auftritt[];
  /** Was dieser Tipp ausgelöst hat. null: Der nächste Auftritt steht schon an, mehr merkt sich niemand. */
  readonly durch: (w: World, nr: number) => Auftritt | null;
  /** Der Satz zu diesem Tipp: einer je Stufe, `sonst` für einen Tipp zu viel */
  readonly satz: (w: World, nr: number, je: readonly [string, string, string], sonst: string) => string;
};
/**
 * Griffe, bei denen ein Auftritt zu Ende spielt, bevor der nächste beginnt: Drei sind eine Runde, `dauer` sagt, wie lange nach seinem Beginn der nächste warten muss.
 * Kommt der nächste Tipp später als `runde`, fängt es von vorn an, auch wenn der Griff noch ausklingt.
 * Wer schneller tippt, stellt höchstens einen an. Gemerkt wird je Welt, denn `Lage.tipps` vergisst bei langem Trommeln den Anfang.
 */
export function bühne(id: ThingId, dauer: Länge, runde: Länge = () => Infinity): Bühne {
  const buch = perWorld(id, () => ({ folge: [] as readonly Auftritt[] }));
  const durch = (w: World, nr: number): Auftritt | null => buch(w).folge.findLast((a) => a.nr === nr) ?? null;
  return {
    id, durch,
    stets: (w, mal) => {
      const s = buch(w), alt = mal === 1 ? [] : s.folge, v = alt.at(-1), frei = v ? v.ab + dauer(v) : w.time, { x, z, present } = w.viewer;
      if (v && v.ab > w.time) return;
      s.folge = [...alt, { ab: Math.max(w.time, frei), stufe: (v && w.time - v.ab < runde(v) ? (v.stufe + 1) % 3 : 0) as 0 | 1 | 2, nr: mal, von: present ? ([x, z] as const) : null }].slice(-4);
    },
    folge: (w) => (griff(w, id).seit === Infinity ? [] : buch(w).folge),
    satz: (w, nr, je, sonst) => { const a = durch(w, nr); return a ? je[a.stufe] : sonst; },
  };
}

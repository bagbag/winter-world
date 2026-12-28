import { impulse, laut, mumble, type Laut, type Mood, type Persona } from './dsp.ts';

export type Order =
  | { what: 'mumble'; who: Persona; mood: Mood; seed: number }
  | { what: 'laut'; art: Laut }
  | { what: 'impulse'; sec: number; dark: number; early: [number, number][]; seed: number };
export type Ware = { sr: number; data: Float32Array<ArrayBuffer>[] };

const MURMUR_RATE = 24000;
/** Rechnet eine Bestellung aus; im Worker wie im Hauptfaden dasselbe Ergebnis. */
export function forge(o: Order, rate: number): Ware {
  if (o.what === 'impulse') return { sr: rate, data: impulse(rate, o.sec, o.dark, o.early, o.seed) };
  if (o.what === 'laut') return { sr: MURMUR_RATE, data: [laut(MURMUR_RATE, o.art)] };
  return { sr: MURMUR_RATE, data: [mumble(MURMUR_RATE, o.who, o.mood, o.seed)] };
}

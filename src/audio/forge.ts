import { makeRng } from '../core/math.ts';
import { SAMPLES, STRINGS, finish, impulse, mumble, type Mood, type Persona } from './dsp.ts';

export type Order =
  | { what: 'sample' | 'string'; name: string; v: number }
  | { what: 'mumble'; who: Persona; mood: Mood; seed: number; melody?: [number, number][] }
  | { what: 'impulse'; sec: number; dark: number; early: [number, number][]; seed: number };
export type Ware = { sr: number; data: Float32Array<ArrayBuffer>[] };

const MURMUR_RATE = 24000;
/** Rechnet eine Bestellung aus; im Worker wie im Hauptfaden dasselbe Ergebnis. */
export function forge(o: Order, rate: number): Ware {
  if (o.what === 'impulse') return { sr: rate, data: impulse(rate, o.sec, o.dark, o.early, o.seed) };
  if (o.what === 'mumble') return { sr: MURMUR_RATE, data: [mumble(MURMUR_RATE, o.who, o.mood, o.seed, o.melody)] };
  const s = (o.what === 'sample' ? SAMPLES : STRINGS)[o.name];
  if (!s) throw new Error(`Unbekannter Klang „${o.name}“`);
  const sr = s.sr ?? rate;
  let h = o.v + 1;
  for (const c of o.name) h = Math.imul(h, 31) + c.charCodeAt(0);
  return { sr, data: [finish(s.render(sr, makeRng(h), o.v), sr, s.peak, s.loop)] };
}

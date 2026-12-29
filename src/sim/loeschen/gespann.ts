import { clamp, lerp, smooth } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import type { Person } from '../people.ts';
import type { World } from '../world.ts';
import { wegZu } from './wege.ts';

/** Was jemand am Seil zum Feuer zieht und danach wieder an seinen Platz bringt: Haspels Schlitten und der Spritzenwagen. */
export type Stellplatz = {
  readonly x: number; readonly z: number; readonly ry: number;
  /** So lang ist das Seil, von der Mitte aus. */ readonly seil: number;
  /** Hier fasst man an, wenn es an seinem Platz steht; so zieht man es heraus, und so wieder hinein. Der letzte Punkt ist der Griff. */ readonly griff: XZ; readonly heraus: readonly XZ[]; readonly herein: readonly XZ[];
  /** Wer so nah daran steht, geht über diesen Punkt hin. */ readonly über?: { readonly at: XZ; readonly nah: number };
};
/** `bei`: welcher Trupp es gerade hat, sonst steht es. `da`: seit wann es hier steht, `fort`: seit wann es verlassen ist */
export type Gespann = { x: number; z: number; ry: number; seil: boolean; zuletzt: number; bei: object | null; da: number; fort: number };
export const gespann = ({ x, z, ry }: Stellplatz): Gespann => ({ x, z, ry, seil: false, zuletzt: 0, bei: null, da: -Infinity, fort: Infinity });

const wickel = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Wo man das Seil fasst */
const griff = (o: Stellplatz, f: Gespann): XZ => [f.x + Math.sin(f.ry) * o.seil, f.z + Math.cos(f.ry) * o.seil];
/** Zum Seil, wo es auch steht, und mit ihm nach `ziel` */
export function holtAb(o: Stellplatz, f: Gespann, x: number, z: number, ziel: XZ): XZ[] {
  const daheim = Math.hypot(f.x - o.x, f.z - o.z) < 0.6, an = daheim ? o.griff : griff(o, f), raus = daheim ? o.heraus : [];
  return [...(daheim && o.über && Math.hypot(x - o.über.at[0], z - o.über.at[1]) < o.über.nah ? [o.über.at] : wegZu(x, z, an, 1.4)), an, ...raus, ...wegZu(...(raus.at(-1) ?? an), ziel, 0.9), ziel];
}
export const lang = (pts: readonly XZ[], von: XZ): number => pts.reduce((l, p, n) => l + Math.hypot(p[0] - (pts[n - 1] ?? von)[0], p[1] - (pts[n - 1] ?? von)[1]), 0);
/** `e` übernimmt es für `trupp`. true: Er hat es noch am Seil und dreht einfach um. */
export function übernimmt(o: Stellplatz, f: Gespann, trupp: object, e: Person): boolean {
  f.seil = !!f.bei && Math.hypot(e.x - f.x, e.z - f.z) < o.seil * 1.9;
  Object.assign(f, { bei: trupp, fort: Infinity });
  return f.seil;
}
/** Hat er das Seil in der Hand? Jeden Schritt fragen, solange er es holt. */
export function fasst(o: Stellplatz, f: Gespann, e: Person): boolean {
  const [x, z] = griff(o, f);
  return (f.seil ||= Math.hypot(e.x - x, e.z - z) < 0.35);
}
/** Es folgt am Seil und holt weich auf. Steht er still, bleibt auch es stehen. */
export function folgt(w: World, o: Stellplatz, f: Gespann, e: Person): void {
  const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz), dt = Math.min(1 / 30, w.time - f.zuletzt), zug = Math.min((d - o.seil) * (1 - Math.exp(-20 * dt)), (e.speed * 1.5 + 1) * dt);
  f.zuletzt = w.time;
  if (zug > 0) (f.x += (dx / d) * zug), (f.z += (dz / d) * zug);
  if (d > 0.3) f.ry += clamp(wickel(Math.atan2(dx, dz) - f.ry) * 9, -6, 6) * dt;
}
export const stelltAb = (w: World, f: Gespann): void => void Object.assign(f, { bei: null, seil: false, zuletzt: w.time, fort: Infinity });
/** Auf dem Heimweg, je Schritt: Er zieht es, lässt am Platz los, oder sein Tag ging anderswo weiter; dann taucht es unter und steht wieder daheim. Die Rückgabe ist, wie sehr es zu sehen ist. */
export function heimwärts(w: World, o: Stellplatz, f: Gespann, e: Person): number {
  if (e.visible && e.hold === 'zugseil') {
    folgt(w, o, f, e);
    if (Math.hypot(e.x - o.griff[0], e.z - o.griff[1]) < 0.3) (e.hold = ''), stelltAb(w, f);
    return 1;
  }
  f.fort = Math.min(f.fort, w.time);
  const da = 1 - smooth(0, 0.5, w.time - f.fort);
  if (w.time - f.fort > 0.5) Object.assign(f, { x: o.x, z: o.z, ry: o.ry, da: w.time }), stelltAb(w, f);
  return da;
}
/** Steht es an seinem Platz, rückt es noch gerade. Die Rückgabe sind die Sekunden seit dem letzten Mal. */
export function steht(w: World, o: Stellplatz, f: Gespann): number {
  const dt = Math.min(1, Math.max(0, w.time - f.zuletzt)), k = 1 - Math.exp(-4 * dt);
  Object.assign(f, { zuletzt: w.time, x: lerp(f.x, o.x, k), z: lerp(f.z, o.z, k), ry: f.ry + wickel(o.ry - f.ry) * k });
  return dt;
}

import { griff, type Tipp } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { FLOTTE } from '../flotte.ts';
import { CRANE } from './masse.ts';

/* Der Spielwürfel am Kran: Welche Zahl fällt, steht mit dem Tipp fest. Satz, Bild und Ton lesen sie hier. Ohne three. */
export const WUERFEL = 'ding:kranwuerfel';
export type Zahl = 1 | 2 | 3 | 4 | 5 | 6;
/** Sekunden nach dem Tipp: Er liegt still, und er hüpft zurück an den Kran. Danach ruht der Griff. */
export const LIEGT = 1.95, HEIM = 7.4, SEKUNDEN = 8.6;
/** So lange nach dem Aufsetzen einer Sechs tutet das Boot, zweimal */
export const TUTET = [0.4, 1.25] as const;

const roh = (t: Tipp): number => Math.floor(Math.abs(Math.sin(t.zeit * 91.7 + 3.1)) * 7919) % 6;
/** Jeder dritte Wurf ist eine Sechs, die beiden davor sind verschieden. */
export function zahl(tipps: readonly Tipp[], i: number): Zahl {
  const t = tipps[i]!, vor = tipps[i - 1];
  if (t.nr % 3 === 0) return 6;
  const r = roh(t);
  return ((t.nr % 3 === 2 && vor && r === roh(vor) ? (r + 1) % 6 : r) + 1) as Zahl;
}
/** Der jüngste Wurf, null in Ruhe */
export function wurf(w: World): { readonly zahl: Zahl; readonly nr: number; readonly zeit: number } | null {
  const { tipps } = griff(w, WUERFEL), t = tipps.at(-1);
  return t ? { zahl: zahl(tipps, tipps.length - 1), nr: t.nr, zeit: t.zeit } : null;
}
/** Das Boot, das bei einer Sechs tutet: das nächste, auch wenn es weit draußen ist */
export function boot(w: World): { readonly x: number; readonly z: number } {
  const weit = (p: { readonly x: number; readonly z: number }): number => Math.hypot(p.x - CRANE[0], p.z - CRANE[2]);
  return FLOTTE.map((f) => f.linie.wo(w)).reduce((a, b) => (weit(b) < weit(a) ? b : a));
}

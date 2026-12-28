import { clamp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import { BILDER } from './masse.ts';

/** `seit`: Weltzeit, zu der es sich zuletzt in Bewegung setzte */
export type Bild = { auf: boolean; seit: number };
/** Was auf den Seiten geschieht. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const buch = perWorld('buecherkuppen/aufklappbuch', () => ({
  bilder: BILDER.map((): Bild => ({ auf: false, seit: -Infinity })),
  /** Es wird vorgelesen: In der Burg brennt Licht. */
  liest: false,
}));
export function klappe(w: World, i: number, auf: boolean): void {
  const b = buch(w).bilder[i]!;
  if (b.auf !== auf) Object.assign(b, { auf, seit: w.time });
}
/** 0 liegt flach, 1 steht; `t` Sekunden nach dem Beginn. Beim Aufklappen federt es nach, zu legt es sich gemächlich. */
export function aufrecht(auf: boolean, t: number): number {
  if (t === Infinity || t <= 0) return auf === t > 0 ? 1 : 0;
  return auf ? 1 - Math.exp(-4.2 * t) * Math.cos(7.5 * t) : 1 - smooth(0, 1.3, clamp(t, 0, 1.3));
}
/** Die große Leselampe brennt vom Dunkelwerden, bis auch die Letzten heimgegangen sind. */
export const lampenlicht = (w: World): number => (w.daylight < 0.45 && w.hour > 12 && w.hour < 22.4 ? 1 : 0);

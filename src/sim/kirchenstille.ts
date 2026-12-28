import { perWorld } from '../core/per-world.ts';
import type { World } from './world.ts';

/*
 * In der Kirchenbank darf man leise etwas anstoßen: Die Orgel spielt einen Akkord, und alle Kerzen werden einen Augenblick heller.
 * Eine Kirchenmaus kommt auf die Bank, bei jedem weiteren Mal eines ihrer Geschwister. Beim fünften Mal läutet dazu die große Glocke. Nichts davon wird gespeichert.
 */
export const MÄUSE = 3;
const buch = perWorld('kirchenstille', () => ({ nr: 0, seit: -Infinity }));

/** Rückgabe: das wievielte Mal */
export function klingt(w: World): number {
  const b = buch(w);
  b.seit = w.time;
  return ++b.nr;
}
/** `leuchtet` 0 … 1: um so viel heller sind die Kerzen; `mäuse`: so viele sind aus ihrem Loch gekommen */
export function stille(w: World): { readonly nr: number; readonly seit: number; readonly leuchtet: number; readonly mäuse: number } {
  const { nr, seit: ab } = buch(w), seit = Math.min(60, w.time - ab);
  return { nr, seit, leuchtet: nr ? Math.min(1, seit / 0.35) * Math.exp(-Math.max(0, seit - 0.35) * 0.55) : 0, mäuse: Math.min(nr, MÄUSE) };
}

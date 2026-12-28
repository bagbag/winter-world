import { smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import { HÜGEL } from './lage.ts';

/*
 * Kurz bevor die Herde sich hinlegt, gähnt der Hügel, und das steckt an: erst die Schafe neben ihm, dann die ganze Weide, dann die Leute bis hinüber ins Dorf.
 * Nur in der eigenen Welt. Gerechnet wird in `w.time`, damit es auch bei angehaltener Uhr zu Ende geht.
 */
const VON = 19.1, BIS = 19.4;
/** So lange gähnt der Hügel, ein Schaf und ein Mensch */
export const DAUER = { hügel: 4.4, schaf: 2.9, krümel: 3.4, mensch: 2.6 } as const;
/** Bis das Erste angesteckt ist, und je Einheit Weg */
const ERSTES = 1.9, JE_EINHEIT = 0.1, WEITE = 95;
/** Nach so vielen Sekunden hat auch der Letzte ausgegähnt. */
const ALLE = 14;
const stand = perWorld('wollweiden/land/gähnen', () => ({ beginn: -Infinity, bereit: true }));

/** Sekunden, seit der Hügel zu gähnen anfing. Lange her oder nie: unendlich */
export function gähntSeit(w: World): number {
  const s = stand(w), drin = w.hour >= VON && w.hour < BIS;
  if (!w.events.auto) return Infinity;
  if (!drin) s.bereit = true;
  // Während die Uhr über Stunden vorspult, gähnt niemand.
  else if (s.bereit && w.dayRate < 7) Object.assign(s, { beginn: w.time, bereit: false });
  const t = w.time - s.beginn;
  return t < ALLE ? t : Infinity;
}
/** Seit wann jemand an dieser Stelle mitgähnt. Noch nicht: negativ, zu weit weg oder vorbei: unendlich */
export function angesteckt(w: World, x: number, z: number): number {
  const t = gähntSeit(w), weit = t === Infinity ? Infinity : Math.hypot(x - HÜGEL.x, z - HÜGEL.z);
  return weit > WEITE ? Infinity : t - ERSTES - JE_EINHEIT * Math.max(0, weit - 14);
}
/** Krümel hält am längsten durch. Dann gähnt er so lange wie kein anderes Schaf. */
export const KRÜMEL_GÄHNT = 7.6;
/** Wie weit der Mund offen ist, 0…1 */
export const weit = (seit: number, dauer: number): number => (seit <= 0 || seit >= dauer ? 0 : smooth(0, dauer * 0.35, seit) * (1 - smooth(dauer * 0.68, dauer, seit)));

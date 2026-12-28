import { clamp } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Spot } from '../contract.ts';
import { heightAt } from '../world/layout.ts';
import type { World } from './world.ts';

/*
 * Die große Tanne am Bach. Geschüttelt wird sie wie jeder Baum (`Ask` „baum“). In ihr wohnt aber jemand, und jedes Mal kommt etwas anderes heraus.
 * Ohne Schütteln geschieht nichts, und nichts davon wird gespeichert.
 */
/** Einer der Bäume aus `plantTrees`: Sein Bild macht regions/stadt/westwald/schuettelbaum.ts, damit er sich bewegen kann. */
export const BAUM = { x: -88.8, z: -21, s: 1.05 } as const;
/** Reihum: Die Eule schaut heraus, das Eichhörnchen wirft einen Zapfen, eine Mütze fällt, die Eule trägt sie, alles rutscht auf einmal */
export const FOLGE = ['eule', 'zapfen', 'mütze', 'eulenmütze', 'lawine'] as const;
export type Kommt = (typeof FOLGE)[number];
/** Sekunden, die es mindestens zu sehen ist, bevor das Nächste kommt */
const DAUER = 1.6;
const buch = perWorld('schüttelbaum', () => ({ nr: 0, seit: -Infinity, stoß: -Infinity }));

/** Steht dieser Fuß da, wo der Baum steht? */
export const istBaum = (p: { readonly x: number; readonly z: number }): boolean => Math.hypot(p.x - BAUM.x, p.z - BAUM.z) < 0.5;
export const baumFuß = (): Spot => ({ x: BAUM.x, y: heightAt(BAUM.x, BAUM.z), z: BAUM.z });
/** Jemand hat ihn geschüttelt. Kommt gerade etwas heraus, wackelt er nur. Rückgabe: was jetzt kommt */
export function schüttle(w: World): Kommt | null {
  const b = buch(w);
  b.stoß = w.time;
  if (w.time - b.seit < DAUER) return null;
  b.seit = w.time;
  b.nr++;
  return FOLGE[(b.nr - 1) % FOLGE.length]!;
}
/** Was gerade zu sehen ist. Zeiten in Sekunden, höchstens 60. */
export function baumstand(w: World): { readonly kommt: Kommt | null; readonly seit: number; readonly stoß: number; readonly nr: number } {
  const b = buch(w);
  return { kommt: b.nr ? FOLGE[(b.nr - 1) % FOLGE.length]! : null, seit: clamp(w.time - b.seit, 0, 60), stoß: clamp(w.time - b.stoß, 0, 60), nr: b.nr };
}

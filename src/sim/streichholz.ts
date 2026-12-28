import { perWorld } from '../core/per-world.ts';
import type { Spot } from '../contract.ts';
import { WACHE } from '../regions/streichholzwald/feuerwache/plan.ts';
import { KOPF, hölzer, type Holz } from '../world/wald.ts';
import type { World } from './world.ts';

/**
 * Streichhölzer zum Antippen: Erst raucht eines, dann glüht es, dann brennt es. Hier steht nur, wann was mit welchem Holz geschah;
 * Bild, Ton und Brandwart Löschke (`loeschke.ts`) leiten alles daraus ab. Ein Feuer springt nie über und nimmt nichts mit: Nach dem Löschen
 * trägt das Holz eine Weile eine Mütze. Gespeichert wird nichts, und ohne Tipp geschieht hier nichts.
 */

/** So lange raucht und glüht es ohne einen weiteren Tipp. Eine Flamme wartet, bis jemand löscht. */
const RAUCHT = 10, GLÜHT = 18;
/** So lange bleibt die Mütze oben, und so lange hüpft sie. */
const MÜTZE = 240;
export const HÜPFT = 0.9;
/** So lange fliegt eine Mütze zu ihrem Kopf hinauf. */
export const WURF = 0.8;
export type Stufe = 0 | 1 | 2 | 3;
type Brand = {
  /** Welche Stufe zuletzt angezündet wurde, und wann. Bei „alle“ liegt das noch in der Zukunft. */ stufe: Stufe; zeit: number;
  /** Ab wann die Flamme aus ist */ aus: number;
  /** Wann die Mütze oben ankommt und woher sie kam */ mütze: number; her: Spot | null;
  /** Letzter Tipp auf die Mütze */ hüpft: number;
};
const buch = perWorld('streichholz', () => ({ brand: new Map<number, Brand>(), alle: -Infinity }));
const neu = (): Brand => ({ stufe: 0, zeit: -Infinity, aus: Infinity, mütze: Infinity, her: null, hüpft: -Infinity });

/** Was mit einem Holz gerade ist. `seit`: Sekunden in dieser Stufe; `aus`: Sekunden seit dem Löschen; `mütze`: seit sie oben ist, negativ im Flug, sonst null */
export type Lage = { readonly stufe: Stufe; readonly seit: number; readonly aus: number; readonly mütze: number | null; readonly hüpft: number; readonly her: Spot | null };
const KALT: Lage = { stufe: 0, seit: 0, aus: Infinity, mütze: null, hüpft: Infinity, her: null };
function lies(w: World, b: Brand): Lage {
  const seit = w.time - b.zeit, m = w.time - b.mütze;
  const stufe = seit < 0 || w.time >= b.aus || (b.stufe === 1 && seit > RAUCHT) || (b.stufe === 2 && seit > GLÜHT) ? 0 : b.stufe;
  return { stufe, seit, aus: Math.max(0, w.time - b.aus) || Infinity, mütze: m > -WURF && m < MÜTZE ? m : null, hüpft: w.time - b.hüpft, her: b.her };
}
export const lage = (w: World, i: number): Lage => { const b = buch(w).brand.get(i); return b ? lies(w, b) : KALT; };
/** Alle, mit denen etwas ist. Wo alles vorbei ist, wird vergessen. */
export function* brände(w: World): Generator<readonly [number, Lage]> {
  const { brand } = buch(w);
  for (const [i, b] of brand) {
    const l = lies(w, b);
    if (!l.stufe && l.mütze === null && l.aus > 20 && l.hüpft > HÜPFT && w.time > b.zeit && !(b.mütze > w.time && b.mütze < Infinity)) brand.delete(i);
    else yield [i, l];
  }
}
export const kopf = (h: Holz): Spot => ({ x: h.x, y: h.y + KOPF * h.s, z: h.z });
/** Welches Holz an dieser Stelle steht, sonst -1 */
export const holzBei = (at: { readonly x: number; readonly z: number }): number => hölzer().findIndex((h) => Math.abs(h.x - at.x) < 0.3 && Math.abs(h.z - at.z) < 0.3);
const behütet = (w: World, i: number): boolean => hölzer()[i]!.mütze || (lage(w, i).mütze ?? -1) >= 0;

/** Ein Tipp auf ein Holz. `ball`: Es brennt schon, jetzt hilft der Tipper löschen. */
export function tippt(w: World, i: number): 'mütze' | 'raucht' | 'glüht' | 'brennt' | 'ball' {
  const { brand } = buch(w), b = brand.get(i) ?? neu(), { stufe, mütze } = lage(w, i);
  brand.set(i, b);
  if (behütet(w, i)) {
    b.hüpft = w.time;
    return 'mütze';
  }
  if (stufe === 3 || mütze !== null) return 'ball';
  Object.assign(b, { stufe: stufe + 1, zeit: w.time, aus: Infinity, mütze: Infinity, her: null });
  return (['raucht', 'glüht', 'brennt'] as const)[stufe]!;
}
/** Löscht es jetzt. Danach raucht es noch kurz, das macht das Bild. */
export function löscht(w: World, i: number): void {
  const b = buch(w).brand.get(i);
  if (b && lies(w, b).stufe) b.aus = w.time, w.emit('holz-aus', i);
}
/** Ein Schneeball ist hier gelandet. true: Er hat eines gelöscht. */
export function ballLöscht(w: World, at: Spot): boolean {
  for (const [i, l] of brände(w)) {
    const h = hölzer()[i]!;
    if (!l.stufe || Math.hypot(h.x - at.x, h.z - at.z) > 1.3 || at.y > h.y + (KOPF + 1.4) * h.s) continue;
    löscht(w, i);
    return true;
  }
  return false;
}
/** Wirft eine Mütze von `her` hinauf. */
export function bemützt(w: World, i: number, her: Spot): void {
  const { brand } = buch(w), b = brand.get(i) ?? neu();
  brand.set(i, Object.assign(b, { mütze: w.time + WURF, her }));
}

/* ------------------------------------------------------------------- Alle auf einmal */

/** Die Flammen laufen von der Wache aus durch den Wald und werden vom Rand her wieder gelöscht. Ganz zuletzt raucht noch eines. */
export const ALLE = { an: 1, hin: 13, zurück: 27, her: 46, ende: 88 } as const;
const fern = (h: Holz): number => Math.hypot(h.x - WACHE[0], h.z - WACHE[2]);
/** Sekunden seit dem Beginn, sonst -1 */
export const alle = (w: World): number => { const t = w.time - buch(w).alle; return t < ALLE.ende ? t : -1; };
/** Das letzte Holz, das noch raucht, wenn alle schon jubeln: Es steht frei am Weg zur Wache, jeder sieht es. */
let frei = -1;
export function letztes(): number {
  if (frei < 0) hölzer().forEach((h, i) => { if (!h.mütze && (frei < 0 || vorn(h) < vorn(hölzer()[frei]!))) frei = i; });
  return frei;
}
const vorn = (h: Holz): number => Math.hypot(h.x + 252.5, h.z + 19.3);
export function zündeAlle(w: World): boolean {
  if (alle(w) >= 0) return false;
  const s = buch(w), l = hölzer(), weit = Math.max(...l.map(fern));
  s.alle = w.time;
  s.brand.clear();
  l.forEach((h, i) => {
    const d = fern(h) / weit, an = w.time + ALLE.an + d * ALLE.hin, aus = w.time + ALLE.zurück + (i === letztes() ? 1 : 1 - d) * ALLE.her;
    // Wessen Mütze angewachsen ist, der brennt nicht: Sie hüpft, wenn die Welle vorbeikommt. Löschkes Mützen gehen dabei verloren, sonst bliebe ein zweites Mal der Wald dunkel.
    s.brand.set(i, h.mütze ? { ...neu(), hüpft: an } : { ...neu(), stufe: 3, zeit: an, aus, mütze: i === letztes() ? Infinity : aus + 0.4 + WURF });
  });
  return true;
}
/** Wann die Flamme dieses Holzes bei „alle“ ausgeht, in `w.time` */
export const ausUm = (w: World, i: number): number => buch(w).brand.get(i)?.aus ?? Infinity;

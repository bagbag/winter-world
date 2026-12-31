import type { Own, Prefs, Quality } from './contract.ts';

/** Reihenfolge und Wahl der Detailstufen; was sie bedeuten, steht in `QUALITY` (view/engine.ts). Lädt mit dem Startbild, darf also nichts Großes einbinden. */

/** Von sparsam nach schön */
export const STUFEN: readonly Quality[] = ['niedrig', 'mittel', 'hoch'];
export const AUFLÖSUNGEN: readonly Own['pixel'][] = [...STUFEN, 'voll'];
export const gleich = (q: Quality): Own => ({ pixel: q, shadow: q, parts: q, effects: q });
/** `um` Stufen tiefer. „voll“ zählt wie „hoch“: Zwei Stufen tiefer ist deshalb immer „niedrig“, mehr versucht `rückkehr` nicht. */
export const sparsam = (q: Own['pixel'], um: number): Quality => STUFEN[Math.max(0, STUFEN.indexOf(q === 'voll' ? 'hoch' : q) - um)]!;
/** Was eine Wahl zeichnet, um so viele Stufen sparsamer. `auto` ist die Stufe, auf der die Automatik gerade steht, sie hat das Sparen schon eingerechnet. */
export function gemeint({ quality, own }: Wahl, auto: Quality, um = 0): Own {
  if (quality === 'auto') return gleich(auto);
  const o = quality === 'eigene' ? own! : gleich(quality);
  return um ? { pixel: sparsam(o.pixel, um), shadow: sparsam(o.shadow, um), parts: sparsam(o.parts, um), effects: sparsam(o.effects, um) } : o;
}

export type Wahl = Pick<Prefs, 'quality' | 'own'>;
/** Aus dem Speicher. Unbekanntes wird zu „Automatisch“, `own` gilt nur vollständig. */
export function liesWahl(p: { readonly quality?: unknown; readonly own?: unknown }): Wahl {
  const o = (p.own ?? {}) as Record<keyof Own, never>, q = p.quality as Quality;
  const own = AUFLÖSUNGEN.includes(o.pixel) && [o.shadow, o.parts, o.effects].every((v) => STUFEN.includes(v)) ? { pixel: o.pixel, shadow: o.shadow, parts: o.parts, effects: o.effects } : null;
  return { quality: STUFEN.includes(q) || (p.quality === 'eigene' && own) ? q : 'auto', own };
}
export const gleicheWahl = (a: Wahl, b: Wahl): boolean => a.quality === b.quality && (a.quality !== 'eigene' || JSON.stringify(a.own) === JSON.stringify(b.own));
/** „Mittel“ lässt nur weg, was man nicht sieht, und gilt deshalb als dasselbe wie „hoch“. */
export const gleicheTeile = (a: Quality, b: Quality): boolean => (a === 'niedrig') === (b === 'niedrig');
/**
 * Eine Reihe ändern, ausgehend von dem, was gerade gezeichnet wird. Sieht das Ergebnis aus wie eine Stufe, ist es diese Stufe, und die letzte eigene Mischung bleibt gemerkt.
 * `ratio` wie in `UiHost.grafik`: Auf vielen Bildschirmen ergeben mehrere Auflösungen dasselbe Bild.
 */
export function ändere<K extends keyof Own>(jetzt: Own, reihe: K, v: Own[K], ratio: (o: Own) => number): Partial<Wahl> {
  const own = { ...jetzt, [reihe]: v }, q = own.shadow, stufe = gleich(q);
  return own.effects === q && gleicheTeile(own.parts, q) && ratio(own) === ratio(stufe) ? { quality: q } : { quality: 'eigene', own };
}
/** Die Stufe, auf der alle Reihen stehen, sonst null */
export const einig = (o: Own): Quality | null => STUFEN.find((q) => Object.values(o).every((v) => v === q)) ?? null;

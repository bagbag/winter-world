import type { Own, Prefs, Quality } from './contract.ts';

/** Reihenfolge und Wahl der Detailstufen; was sie bedeuten, steht in `QUALITY` (view/engine.ts). Lädt mit dem Startbild, darf also nichts Großes einbinden. */

/** Von sparsam nach schön */
export const STUFEN: readonly Quality[] = ['niedrig', 'mittel', 'hoch'];
export const AUFLÖSUNGEN: readonly Own['pixel'][] = [...STUFEN, 'voll'];
/** Woraus eine Stufe besteht: je Reihe der gleichnamige Wert, der auch im Grafikmenü steht. Nur die Auflösung ist schon auf „Mittel“ voll: Nichts sieht man so deutlich. */
export const gleich = (q: Quality): Own => ({ pixel: q === 'niedrig' ? q : 'hoch', shadow: q, parts: q, effects: q });
/** `um` Stufen tiefer. „voll“ zählt wie „hoch“: Zwei Stufen tiefer ist deshalb immer „niedrig“, mehr versucht `rückkehr` nicht. */
export const sparsam = (q: Own['pixel'], um: number): Quality => STUFEN[Math.max(0, STUFEN.indexOf(q === 'voll' ? 'hoch' : q) - um)]!;
/** Was eine Wahl zeichnet, um so viele Stufen sparsamer. `auto` ist, wo die Automatik gerade steht, sie hat das Sparen schon eingerechnet. */
export function gemeint({ quality, own }: Wahl, auto: Own, um = 0): Own {
  if (quality === 'auto') return auto;
  if (quality !== 'eigene') return gleich(sparsam(quality, um));
  const o = own!;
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
/** „mittel“ zeichnet nah und in der Stadt dieselben Teile wie „hoch“, im Menü ist es deshalb dieselbe Taste. */
export const gleicheTeile = (a: Quality, b: Quality): boolean => (a === 'niedrig') === (b === 'niedrig');
/**
 * Eine Reihe ändern, ausgehend von dem, was gerade gezeichnet wird. Sieht das Ergebnis aus wie eine Stufe, ist es diese Stufe, und die letzte eigene Mischung bleibt gemerkt.
 * `ratio` wie in `UiHost.grafik`: Auf vielen Bildschirmen ergeben mehrere Auflösungen dasselbe Bild. Steht die Automatik zwischen zweien, wird es die nähere.
 */
export function ändere<K extends keyof Own>(jetzt: Own, reihe: K, v: Own[K], ratio: (o: Own) => number): Partial<Wahl> {
  const { dichte, ...fest } = jetzt, fern = (pixel: Own['pixel']) => Math.abs(ratio({ ...fest, pixel }) - ratio(jetzt));
  const own = { ...fest, ...(dichte && { pixel: AUFLÖSUNGEN.reduce((a, b) => (fern(b) < fern(a) ? b : a)) }), [reihe]: v };
  const q = STUFEN.find((s) => { const o = gleich(s); return own.effects === o.effects && own.shadow === o.shadow && gleicheTeile(own.parts, o.parts) && ratio(own) === ratio(o); });
  return q ? { quality: q } : { quality: 'eigene', own };
}
/** Die Stufe, aus der alle Reihen stammen, sonst null */
export const einig = (o: Own): Quality | null => STUFEN.find((q) => (Object.keys(o) as (keyof Own)[]).every((k) => o[k] === gleich(q)[k])) ?? null;

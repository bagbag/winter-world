import type { Prefs, Store } from './contract.ts';
import { ENGLISCH_FERTIG, sprache, stelle, t, type Sprache, type Texte } from './sprache/index.ts';

/** Was schon vor dem ersten Bild gilt: Speicher, Detailstufe und Sprache. Lädt mit der Startkarte, darf also nichts Großes einbinden. */

/** Ohne Speicher (privates Fenster) läuft die Welt trotzdem, sie erinnert sich nur nicht. */
export const store: Store = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // siehe oben
    }
  },
};

/** Nur in der Entwicklungsfassung: `?sprache=en` (oder `de`) zeigt den Umschalter schon, bevor alles übersetzt ist. */
const ansicht = import.meta.env.DEV ? new URLSearchParams(location.search).get('sprache') : null;
export const zweisprachig = ENGLISCH_FERTIG || ansicht !== null;

const WAHL = 'tischrand.wahl';
function gemerkt(): Partial<Prefs> {
  try {
    return (JSON.parse(store.getItem(WAHL) ?? 'null') as Partial<Prefs> | null) ?? {};
  } catch {
    // Unlesbares gilt als nichts gewählt.
    return {};
  }
}
export function chosen(): Pick<Prefs, 'quality' | 'sprache'> {
  const { quality: q, sprache: p } = gemerkt(), s = !zweisprachig ? null : ansicht || p;
  return { quality: q === 'niedrig' || q === 'mittel' || q === 'hoch' ? q : 'auto', sprache: s === 'de' || s === 'en' ? s : 'auto' };
}

const SEITE = { titel: 'Der Tisch am Rand der Welt', leinwand: 'Weihnachtliche Modellbau-Anlage' };
const gemeint = (l: Prefs['sprache']): Sprache => (l !== 'auto' ? l : !zweisprachig ? 'de' : navigator.languages.find((q) => /^(de|en)\b/i.test(q))?.toLowerCase().startsWith('de') ? 'de' : 'en');
/** Die Sprache, deren ganzes Wörterbuch gerade gilt; null, solange nur die Startkarte übersetzt ist */
let voll: Sprache | null = null, asked = 0;
function gilt(l: Sprache, texte: Texte): void {
  stelle(l, texte);
  document.documentElement.lang = l;
  document.title = t(SEITE.titel);
  document.querySelector('canvas')!.setAttribute('aria-label', t(SEITE.leinwand));
}
/** Stellt die Startkarte sofort um, mit dem kleinen Wörterbuch, das sie mitbringt. `speak` lädt danach das ganze. `merke`: als Wahl des Besuchers festhalten. */
export function vorab(l: Prefs['sprache'], klein: Texte, merke = false): void {
  if (merke) store.setItem(WAHL, JSON.stringify({ v: 2, ...gemerkt(), sprache: l }));
  voll = null;
  gilt(gemeint(l), klein);
}
/** Stellt die Anzeigesprache um. Wer zweimal schnell wählt, bekommt die letzte Wahl. false: Das Wörterbuch war nicht zu laden. */
export async function speak(l: Prefs['sprache']): Promise<boolean> {
  const mine = ++asked, want = gemeint(l);
  try {
    const { texte } = want === 'en' ? await import('./sprache/en.ts') : { texte: {} };
    if (mine === asked && want !== voll) {
      // Das deutsche Wörterbuch ist leer; steht Deutsch schon, muss sich nichts neu malen.
      if (want !== sprache() || want === 'en') gilt(want, texte);
      voll = want;
    }
    return true;
  } catch {
    return false;
  }
}

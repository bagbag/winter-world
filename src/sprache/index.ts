/**
 * Zwei Sprachen. Die Welt denkt und speichert Deutsch, übersetzt wird erst beim Anzeigen, und der deutsche Satz ist der Schlüssel.
 * Ohne Abhängigkeiten und ohne DOM. Wer es benutzen darf und wie man Text schreibt, steht in docs/sprache.md.
 */
export type Sprache = 'de' | 'en';
/** Erst wenn alles übersetzt ist, erscheint der Umschalter und gilt die Sprache des Browsers. Vorher sähen Besucher eine halb deutsche Seite. Folgt `OFFEN` in tools/sprache.mjs. */
export const ENGLISCH_FERTIG: boolean = true;
/** Muster mit {0}, {1} …; Funktion für Zahlwörter und Umbauten; null: steht im Quelltext, wird aber nie gezeigt */
export type Eintrag = string | ((...teile: string[]) => string) | null;
export type Texte = Readonly<Record<string, Eintrag>>;

const LÜCKE = /\{\d+\}/g;
type Wert = Exclude<Eintrag, null>;
const setze = (wert: Wert, teile: readonly string[]): string => (typeof wert === 'string' ? wert.replace(/\{(\d+)\}/g, (_, i: string) => teile[Number(i)] ?? '') : wert(...teile));

/**
 * Macht aus einem Wörterbuch eine Suche: erst der ganze Satz, dann Muster, das mit dem meisten festen Text zuerst.
 * Ein Muster gilt nur, wenn auch jede Lücke bekannt oder eine Zahl ist. Sonst null, damit nie ein halb übersetzter Satz erscheint.
 * Ein Muster ohne eigenen Text („{0} {1}“) gilt nur für Namen: einzelne großgeschriebene Wörter. Sonst passte es auf jede Folge bekannter Wörter.
 */
export function sucher(texte: Texte): (deutsch: string) => string | null {
  const fest = new Map<string, Wert>(), muster: { re: RegExp; länge: number; wert: Wert }[] = [];
  for (const [k, wert] of Object.entries(texte)) {
    if (wert === null) continue;
    fest.set(k, wert);
    const stücke = k.split(LÜCKE);
    if (stücke.length > 1) muster.push({ re: new RegExp(`^${stücke.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(stücke.some((s) => s.trim()) ? '(.+?)' : '(\\p{Lu}[\\p{L}’-]*)')}$`, 'su'), länge: stücke.join('').length, wert });
  }
  muster.sort((a, b) => b.länge - a.länge);
  const suche = (s: string): string | null => {
    if (!/\p{L}/u.test(s)) return s.replace(/(\d),(\d)/g, '$1.$2');
    const ganz = fest.get(s);
    if (ganz !== undefined) return setze(ganz, []);
    // Kartenfelder („B4“), Kennzeichen („OT-1“) und Tasten („Q, E“) heißen überall gleich.
    if (/^(?:[A-Z]{1,3}-?\d+|[A-Z](?:, [A-Z])*)$/.test(s)) return s;
    for (const m of muster) {
      const teile = m.re.exec(s)?.slice(1).map(suche);
      if (teile?.every((q) => q !== null)) return setze(m.wert, teile);
    }
    return null;
  };
  return suche;
}

let aktuell: Sprache = 'de', suche = sucher({});
const merk = new Map<string, string>(), hörer = new Set<() => void>();
/** Was `t` nicht kannte und deshalb deutsch blieb */
export const fehlt = new Set<string>();

export const sprache = (): Sprache => aktuell;
/** Deutsch hinein, Anzeigesprache heraus. Nur dort rufen, wo Text sichtbar oder hörbar wird, und nur einmal. */
export function t(deutsch: string): string {
  if (aktuell === 'de' || !deutsch) return deutsch;
  let r = merk.get(deutsch);
  if (r === undefined) {
    const q = suche(deutsch);
    if (q === null) fehlt.add(deutsch);
    // Uhrzeiten und Zähler ergeben immer neue Sätze.
    if (merk.size >= 4000) merk.clear();
    merk.set(deutsch, (r = q ?? deutsch));
  }
  return r;
}
/** Wählt die Anzeigesprache. Danach malt sich neu, wer mit `beimWechsel` zuhört. */
export function stelle(l: Sprache, texte: Texte = {}): void {
  aktuell = l;
  suche = sucher(texte);
  merk.clear();
  fehlt.clear();
  for (const f of hörer) f();
}
/** Ruft `f` nach jedem Wechsel. Die Rückgabe meldet ab. */
export function beimWechsel(f: () => void): () => void {
  hörer.add(f);
  return () => void hörer.delete(f);
}
/** 1st, 2nd, 3rd … für Einträge mit Ordnungszahl */
export const nth = (n: string): string => {
  const k = Number(n), z = k % 100;
  return `${n}${z > 10 && z < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][k % 10] ?? 'th')}`;
};

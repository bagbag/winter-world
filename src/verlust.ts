import type { Order } from './contract.ts';
import type { View } from './view/camera/arc.ts';

/**
 * Wenn das Bild trotz allem ausgeht. Drei Wege führen dahin: Der Browser nimmt der Seite die Grafik weg (`webglcontextlost`), er beendet die ganze Seite,
 * weil der Speicher knapp ist, und lädt sie neu, oder das Programm bricht in jedem Bild ab. In allen Fällen geht es dort weiter, wo man war, und nach mehreren Verlusten kurz hintereinander eine Stufe sparsamer.
 */

/** Wo jemand gerade ist. `order` null: frei unterwegs. */
export type Ort = { readonly order: Order | null; readonly view: View; readonly loud: boolean };
type Hier = { readonly ort: Ort | null; readonly stand?: Stand; readonly verlust?: true };
const HIER = 'tischrand.hier', VERLUSTE = 'tischrand.verluste';
/** So lange zählt ein Verlust für den nächsten mit */
const KURZ = 5 * 60_000;

/** Gilt nur für diesen Tab und übersteht das Neuladen. */
function lies<T>(k: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(k) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function schreib(k: string, v: unknown): void {
  try {
    if (v === null) sessionStorage.removeItem(k);
    else sessionStorage.setItem(k, JSON.stringify(v));
  } catch {
    // Ohne Speicher beginnt der nächste Besuch wieder auf dem Startbild.
  }
}
const letzte = (): number[] => (lies<number[]>(VERLUSTE) ?? []).filter((t) => Date.now() - t < KURZ);
/** `beimLaden` zählt doppelt: Dieselbe Last noch einmal scheiterte meist genauso, und nach dem zweiten Verlust binnen zwei Minuten verweigert Chrome der Seite die Grafik. */
const zähle = (beimLaden: boolean): void => schreib(VERLUSTE, [...letzte(), ...Array<number>(beimLaden ? 2 : 1).fill(Date.now())]);

/** Wohin es nach dem Neuladen zurückgeht, wie viele Stufen sparsamer, und ob es noch lohnt, von selbst weiterzumachen */
export type Rückkehr = { readonly ort: Ort | null; readonly sparsamer: number; readonly aufgeben: boolean };
/** Einmal beim Laden rufen. Liegt noch ein Ort da, den niemand weggeräumt hat, wurde die Seite mitten im Bild beendet. */
export function rückkehr(): Rückkehr {
  const hier = lies<Hier>(HIER), ort = hier?.ort ?? null;
  if (hier && !hier.verlust) {
    zähle(!!hier.stand?.schritt);
    if (hier.stand) hefte('beendet', hier.stand);
  }
  const n = letzte().length, aufgeben = n > 3;
  // Von selbst noch einmal hülfe kaum. Wer es dann selbst noch einmal versucht, bleibt sparsam und bekommt genau diesen Versuch.
  if (aufgeben) schreib(VERLUSTE, letzte().slice(-3));
  schreib(HIER, aufgeben ? { ort, verlust: true } : null);
  return { ort, sparsamer: Math.max(0, n - 1), aufgeben };
}

/** Was schiefging. `verlust`: Grafik weg. `beendet`: ganze Seite vom Gerät beendet. `fehler`: Das Programm bricht in jedem Bild ab. `ungültig`, `leer`: siehe `Engine.probe`. */
type Fall = 'verlust' | 'beendet' | 'fehler' | 'ungültig' | 'leer';
/** Ein Eintrag für die Fehlersuche am Gerät, zu sehen mit `?diagnose`. Er bleibt dort, verschickt wird nichts. */
type Akte = Stand & { readonly was: Fall; readonly am: string; readonly text?: string };
/** Woran die Seite beim Laden gerade arbeitet. Die Zahl zählt die Halte darin, so zeigt sich die Stelle genauer. */
export type Schritt = 'vorlauf' | 'übersetzen' | 'karten' | 'erstes-bild' | 'startbild' | `${'aufbau' | 'probe'}-${number}`;
/** Sekunden seit dem Laden, fertige Bilder, Detailstufe und Ort in ganzen Einheiten. `schritt` nur bis zum ersten fertigen Bild */
type Stand = { readonly schritt?: Schritt; readonly sek: number; readonly bilder: number; readonly stufe: string; readonly x: number; readonly z: number };
const AKTEN = 'tischrand.akten';
export function akten(): Akte[] {
  try {
    return JSON.parse(localStorage.getItem(AKTEN) ?? '[]') as Akte[];
  } catch {
    return [];
  }
}
function hefte(was: Fall, s: Stand, text?: string): void {
  try {
    localStorage.setItem(AKTEN, JSON.stringify([{ ...s, was, am: new Date().toISOString().slice(5, 16), ...(text && { text: text.slice(0, 120) }) }, ...akten()].slice(0, 6)));
  } catch {
    // Ohne Speicher gibt es keine Fehlersuche, die Welt läuft trotzdem.
  }
}

/**
 * Passt auf das Bild auf. `ort` sagt, wo man ist, null auf dem Startbild. `weg` läuft im Augenblick des Verlusts: anhalten, sichern, Bescheid sagen. Danach lädt die Seite neu.
 * Zurück kommt, was die Bildschleife meldet: jedes fertige Bild, und was `Engine.probe` auffiel.
 */
export function wache(canvas: HTMLCanvasElement, ort: () => Ort | null, weg: () => void, stufe: () => string): { schritt(s: Schritt): void; bild(): void; auffällig(was: 'ungültig' | 'leer'): void } {
  let verlust = false, bilder = 0, zuletzt = 0, fehler = '', gemeldet = false, schritt: Schritt | null = 'aufbau-0';
  const stand = (o = ort()): Stand => ({ ...(schritt && { schritt }), sek: Math.round(performance.now() / 1000), bilder, stufe: stufe(), x: Math.round(o?.view.x ?? 0), z: Math.round(o?.view.z ?? 0) });
  const verloren = (was: Fall, text?: string): void => {
    if (verlust) return;
    verlust = true;
    // Wer beim Laden die App wechselt, dem nimmt das Gerät die Grafik auch ohne zu große Last.
    zähle(!!schritt && !document.hidden);
    hefte(was, stand(), text);
    schreib(HIER, { ort: ort(), verlust: true });
    weg();
    // Erst den Hinweis malen lassen, dann neu laden.
    setTimeout(() => location.reload(), 300);
  };
  const merke = (): void => (verlust ? undefined : schreib(HIER, document.hidden ? null : { ort: ort(), stand: stand() }));
  // Wer die Seite verlässt oder weglegt, verliert nichts. Im Hintergrund räumt das iPhone Seiten nach Belieben ab.
  setInterval(() => {
    // Bricht jedes Bild mit einem Fehler ab, steht die Welt still, während die Knöpfe weitergehen. Ein einzelner Fehler stört nicht.
    if (fehler && bilder && bilder === zuletzt && !document.hidden) return verloren('fehler', fehler);
    zuletzt = bilder;
    fehler = '';
    merke();
  }, 2000);
  document.addEventListener('visibilitychange', merke);
  addEventListener('error', (e) => (fehler = e.message));
  addEventListener('pagehide', () => verlust || schreib(HIER, null));
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    verloren('verlust');
  });
  merke();
  return {
    // Sofort merken: Während eines langen Schritts kommt der Zeitgeber nicht dran.
    schritt: (s) => {
      schritt = s;
      merke();
    },
    bild: () => {
      bilder++;
      schritt = null;
    },
    auffällig: (was) => {
      if (!gemeldet) hefte(was, stand());
      gemeldet = true;
    },
  };
}

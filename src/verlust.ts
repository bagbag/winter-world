import type { Order } from './contract.ts';
import type { Quality } from './view/engine.ts';
import type { View } from './view/camera/arc.ts';

/**
 * Wenn das Bild trotz allem ausgeht. Zwei Wege führen dahin: Der Browser nimmt der Seite die Grafik weg (`webglcontextlost`), oder er beendet die ganze Seite,
 * weil der Speicher knapp ist, und lädt sie neu. In beiden Fällen geht es dort weiter, wo man war, und nach mehreren Verlusten kurz hintereinander eine Stufe sparsamer.
 */

/** Wo jemand gerade ist. `order` null: frei unterwegs. */
export type Ort = { readonly order: Order | null; readonly view: View; readonly loud: boolean };
type Hier = { readonly ort: Ort | null; readonly verlust?: true };
const HIER = 'tischrand.hier', VERLUSTE = 'tischrand.verluste';
/** So lange zählt ein Verlust für den nächsten mit */
const KURZ = 5 * 60_000;
const STUFEN: readonly Quality[] = ['niedrig', 'mittel', 'hoch'];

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
    // Ohne Speicher beginnt der nächste Besuch wieder auf der Startkarte.
  }
}
const letzte = (): number[] => (lies<number[]>(VERLUSTE) ?? []).filter((t) => Date.now() - t < KURZ);
const zähle = (): void => schreib(VERLUSTE, [...letzte(), Date.now()]);

/** Wohin es nach dem Neuladen zurückgeht, wie viele Stufen sparsamer, und ob es noch lohnt, von selbst weiterzumachen */
export type Rückkehr = { readonly ort: Ort | null; readonly sparsamer: number; readonly aufgeben: boolean };
/** Einmal beim Laden rufen. Liegt noch ein Ort da, den niemand weggeräumt hat, wurde die Seite mitten im Bild beendet. */
export function rückkehr(): Rückkehr {
  const hier = lies<Hier>(HIER), ort = hier?.ort ?? null;
  if (hier && !hier.verlust) zähle();
  const n = letzte().length, aufgeben = n > 3;
  // Beim vierten Mal hat auch die sparsamste Stufe nicht geholfen. Wer es dann selbst noch einmal versucht, bleibt sparsam und bekommt genau diesen Versuch.
  if (aufgeben) schreib(VERLUSTE, letzte().slice(-3));
  schreib(HIER, aufgeben ? { ort, verlust: true } : null);
  return { ort, sparsamer: Math.max(0, n - 1), aufgeben };
}
export const sparsam = (q: Quality, um: number): Quality => STUFEN[Math.max(0, STUFEN.indexOf(q) - um)]!;

/**
 * Passt auf die Grafik auf. `ort` sagt, wo man ist, null auf der Startkarte. `weg` läuft im Augenblick des Verlusts: anhalten, sichern, Bescheid sagen. Danach lädt die Seite neu.
 */
export function wache(canvas: HTMLCanvasElement, ort: () => Ort | null, weg: () => void): void {
  let verlust = false;
  const merke = (): void => (verlust ? undefined : schreib(HIER, document.hidden ? null : { ort: ort() }));
  // Wer die Seite verlässt oder weglegt, verliert nichts. Im Hintergrund räumt das iPhone Seiten nach Belieben ab.
  setInterval(merke, 2000);
  document.addEventListener('visibilitychange', merke);
  addEventListener('pagehide', () => verlust || schreib(HIER, null));
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (verlust) return;
    verlust = true;
    zähle();
    schreib(HIER, { ort: ort(), verlust: true });
    weg();
    // Erst den Hinweis malen lassen, dann neu laden.
    setTimeout(() => location.reload(), 300);
  });
}

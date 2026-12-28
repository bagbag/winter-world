import type { Geo } from '../../../view/geo.ts';
import { C, type Flaeche, type P2, feld, kreis, netz, rahmen, strich, vieleck } from './kit.ts';
import { titel } from './schrift.ts';

/* -------------------------------------------------------- Das Blatt */
export const HOCH = 1.38;
const RAND = 0.07;
const zeilen = (g: Geo, f: Flaeche, x: number, y: number, w: number, h: number, n: number, layer: number, dick: number, seed: number): void => {
  const step = h / n;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1 || (i * 7 + seed * 3) % 6 === 5;
    feld(g, f, x, y + i * step + step * 0.2, w * (last ? 0.45 + ((i * 13 + seed * 5) % 10) / 25 : 1), step * dick, C.satz, layer);
  }
};
/** Kleine Bilder ohne Worte: für Meldungen, Zettelwand und Vorhersage. Feld 1 × 1, Ursprung oben links. */
export type Motiv = 'wurst' | 'pfote' | 'drache' | 'auge' | 'schnee' | 'berg' | 'flieger';
export function motiv(g: Geo, f: Flaeche, m: Motiv, x: number, y: number, s: number, layer: number, color: number = C.tinte): void {
  const p = (q: readonly P2[]): P2[] => q.map(([a, b]) => [x + a * s, y + b * s]);
  const v = (q: readonly P2[], c = color, l = 0) => vieleck(g, f, p(q), c, layer + l);
  const l = (a: P2, b: P2, w: number, c = color, k = 0) => strich(g, f, p([a])[0]!, p([b])[0]!, w * s, c, layer + k);
  if (m === 'wurst') {
    v([[0.1, 0.42], [0.2, 0.36], [0.5, 0.5], [0.8, 0.36], [0.9, 0.42], [0.86, 0.6], [0.5, 0.74], [0.14, 0.6]], 0xa3552c);
    for (const a of [0.32, 0.5, 0.68]) l([a - 0.05, 0.64], [a + 0.05, 0.52], 0.04, C.tinte, 1);
  } else if (m === 'pfote') {
    v(kreis(0.5, 0.64, 0.2, 9, 0.16));
    for (const [a, b] of [[0.24, 0.42], [0.41, 0.28], [0.59, 0.28], [0.76, 0.42]] as const) v(kreis(a, b, 0.085, 7, 0.11));
  } else if (m === 'drache') {
    v([[0.06, 0.4], [0.2, 0.26], [0.36, 0.3], [0.44, 0.5], [0.5, 0.12], [0.62, 0.3], [0.72, 0.12], [0.78, 0.46], [0.96, 0.32], [0.88, 0.62], [0.7, 0.72], [0.7, 0.88], [0.6, 0.88], [0.58, 0.74], [0.44, 0.74], [0.42, 0.88], [0.32, 0.88], [0.32, 0.6], [0.26, 0.46], [0.1, 0.5]], 0x3d6b45);
    v(kreis(0.24, 0.35, 0.03, 5), C.druckHell, 1);
    v([[0.06, 0.44], [-0.1, 0.36], [-0.04, 0.46], [-0.12, 0.54]], 0xd0702a, 1);
  } else if (m === 'auge') {
    v([[0.04, 0.5], [0.28, 0.28], [0.5, 0.22], [0.72, 0.28], [0.96, 0.5], [0.72, 0.72], [0.5, 0.78], [0.28, 0.72]]);
    v(kreis(0.5, 0.5, 0.22, 12), C.druckHell, 1);
    v(kreis(0.5, 0.5, 0.12, 10), C.tinte, 2);
  } else if (m === 'schnee') for (const a of [0, 1, 2]) {
    const c = Math.cos((a * Math.PI) / 3) * 0.42, d = Math.sin((a * Math.PI) / 3) * 0.42;
    l([0.5 - c, 0.5 - d], [0.5 + c, 0.5 + d], 0.09);
  } else if (m === 'berg') {
    v([[0, 1], [0, 0.75], [0.3, 0.3], [0.5, 0.6], [0.7, 0.42], [1, 0.8], [1, 1]], C.tinte);
    v(kreis(0.76, 0.22, 0.1, 8), C.druckHell);
  } else v([[0.05, 0.3], [0.95, 0.45], [0.3, 0.62], [0.36, 0.85], [0.24, 0.6]]);
}

export type BlattOpt = {
  /** 0 nur Flächen, 1 Zeilen, 2 mit Platz für die Titelschrift, die `blattTitel` in `schrift` setzt */
  readonly stufe: 0 | 1 | 2;
  /** Titelseite wie im Heft: Titelkopf, doppelte Linie, Aufmacher, Vorhersage im Kasten, zwei Spalten, Anzeige */
  readonly titelseite?: boolean;
  readonly seed?: number;
  readonly aufmacher?: Motiv;
  /** Platz für eine echte Schlagzeile lassen */
  readonly frei?: boolean;
  /** Papier mitzeichnen */
  readonly papier?: boolean;
};
/** Ein Zeitungsblatt der Breite w, Höhe w · HOCH. Derselbe Aufbau wie die Zeitung im Heft (`ui/book.ts`). */
export function blatt(g: Geo, f0: Flaeche, x: number, y: number, w: number, o: BlattOpt): void {
  const f: Flaeche = (a, b, h) => f0(x + a * w, y + b * w, h), seed = o.seed ?? 1, S = o.stufe;
  if (o.papier) feld(g, f, 0, 0, 1, HOCH, C.druckHell, 0);
  const m = RAND, B = 1 - 2 * m, n = S ? 1 : 0;
  if (!o.titelseite) {
    // Innenseite: Überschrift, Bild, drei Spalten
    feld(g, f, m, 0.07, B * (0.6 + (seed % 4) * 0.12), 0.06, C.tinte, 1);
    const c = (B - 0.08) / 3, k = seed % 3;
    for (let i = 0; i < 3; i++) {
      const x0 = m + i * (c + 0.04), pic = i === k;
      if (pic) feld(g, f, x0, 0.2, c, 0.36, C.bild, 1, { snow: 0, ny: 2 });
      zeilen(g, f, x0, pic ? 0.62 : 0.2, c, pic ? 0.66 : 1.08, (pic ? 4 : 6) + n * (pic ? 3 : 5), 1, 0.5, seed + i);
    }
    return;
  }
  if (S !== 2) feld(g, f, m + 0.06, 0.075, B - 0.12, 0.085, C.tinte, 1);
  feld(g, f, m, 0.225, B, 0.014, C.tinte, 1);
  feld(g, f, m, 0.248, B, 0.006, C.tinte, 1);
  if (!o.frei) for (const [i, q] of [[0, 1], [1, 0.72]] as const) feld(g, f, m, 0.285 + i * 0.075, B * q, 0.05, C.tinte, 1);
  // Vorhersage: für alle, die nicht lesen
  rahmen(g, f, m, 0.46, B, 0.19, 0.01, C.tinte, 1);
  if (S) motiv(g, f, 'schnee', m + 0.04, 0.475, 0.16, 1);
  zeilen(g, f, m + 0.26, 0.5, B - 0.34, 0.12, 2, 1, 0.45, seed);
  const c = (B - 0.06) / 2;
  if (S) feld(g, f, 0.498, 0.69, 0.005, 0.44, C.satz, 1);
  const pic = 0.24;
  feld(g, f, m, 0.69, c, pic, C.bild, 1, { snow: 0, ny: 2 });
  if (S === 2) motiv(g, f, o.aufmacher ?? 'berg', m + (c - pic) / 2 + 0.01, 0.7, pic - 0.02, 2, C.druckHell);
  zeilen(g, f, m, 0.96, c, 0.17, 2 + n, 1, 0.5, seed);
  zeilen(g, f, m + c + 0.06, 0.69, c, 0.44, 5 + n * 2, 1, 0.5, seed + 2);
  rahmen(g, f, m, 1.17, B, 0.14, 0.008, C.tinte, 1);
  if (S === 2) rahmen(g, f, m + 0.016, 1.186, B - 0.032, 0.108, 0.005, C.tinte, 1);
  zeilen(g, f, m + 0.14, 1.2, B - 0.28, 0.08, 1 + n, 1, 0.45, 0);
}
/** Der Titelkopf zu einem Blatt der Stufe 2 mit denselben Maßen. Gehört in `schrift`, damit er mit der Sprache wechselt. */
export const blattTitel = (g: Geo, f0: Flaeche, x: number, y: number, w: number): void => titel(g, (a, b, h) => f0(x + a * w, y + b * w, h), RAND, 0.108, 1 - 2 * RAND, C.tinte, 1, w > 0.9);
/** Papierflieger, Nase nach +z */
export function flieger(g: Geo, x: number, y: number, z: number, ry: number, rx: number, s: number): void {
  const c = Math.cos(rx), t = Math.sin(rx), k = Math.cos(ry), l = Math.sin(ry);
  const f: Flaeche = (a, b, h) => { const Y = h * c - b * t, Z = b * c + h * t; return [x + (a * k + Z * l) * s, y + Y * s, z + (Z * k - a * l) * s]; };
  for (const q of [-1, 1]) {
    const p: number[] = [...f(0, 0.6, 0), ...f(q * 0.34, -0.5, 0.06), ...f(q * 0.05, -0.5, 0), ...f(0, 0.6, 0), ...f(q * 0.05, -0.5, 0), ...f(0, -0.45, -0.2)];
    const r: number[] = [];
    for (let i = 0; i < p.length; i += 9) r.push(...p.slice(i, i + 3), ...p.slice(i + 6, i + 9), ...p.slice(i + 3, i + 6));
    netz(g, [...p, ...r], C.druckHell, { snow: 0.2 });
  }
}

/**
 * Fels als Kachel für die einfachen Shader: Klüfte in drei Größen, Bänke und Schichten wie `rockRise` in ground.ts, aber einmal vorab gerechnet. Rechts ist Osten oder
 * Süden, oben ist oben. r: Was hier vorspringt, bleibt kahl, 0,5 ist neutral. g: Helligkeit durch `HELL` geteilt. b und a: Neigung nach rechts und oben, durch `STEIL` geteilt.
 */
export const KANTE = 12, HELL = 0.8, STEIL = 4;

export function felsKachel(n: number): Uint8Array {
  const zufall = (x: number, y: number, s: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** Rauschen mit `a` mal `b` Zellen je Kachel, an den Rändern nahtlos; x und y laufen von 0 bis 1. */
  const rauschen = (x: number, y: number, a: number, b: number, s: number): number => {
    x *= a, y *= b;
    const i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q), um = (k: number, m: number): number => ((k % m) + m) % m;
    const at = (k: number, l: number): number => zufall(um(k, a), um(l, b), s), o = at(i, j), r = at(i, j + 1);
    return o + (at(i + 1, j) - o) * u + (r + (at(i + 1, j + 1) - r) * u - o - (at(i + 1, j) - o) * u) * v;
  };
  /** Kantige Scherben, `m` je Seite: Jeder Punkt gehört zur nächsten Mitte und hat deren Wert. Glattes Rauschen gäbe der Schneekante runde Löcher. */
  const scherbe = (x: number, y: number, m: number, s: number): number => {
    const i = Math.floor(x * m), j = Math.floor(y * m); let nah = 9, wert = 0;
    for (let l = j - 1; l <= j + 1; l++) for (let k = i - 1; k <= i + 1; k++) {
      const a = (k + m) % m, b = (l + m) % m, d = (k + zufall(a, b, s) - x * m) ** 2 + (l + zufall(a, b, s + 1) - y * m) ** 2;
      if (d < nah) nah = d, wert = zufall(a, b, s + 2);
    }
    return wert;
  };
  const glatt = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const kluft = (r: number): number => Math.sqrt((r - 0.5) ** 2 + 0.004), W = Math.PI * 2;
  const hoch = new Float32Array(n * n), bank = new Float32Array(n * n), lage = new Float32Array(n * n), fleck = new Float32Array(n * n), out = new Uint8Array(n * n * 4);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    // Verbogen, sonst liefen die Klüfte auf dem Gitter des Rauschens.
    const x0 = (i + 0.5) / n, y0 = (j + 0.5) / n, x = x0 + 0.030 * Math.sin(W * (2 * y0 + 0.1)) + 0.05 * (rauschen(x0, y0, 13, 13, 12) - 0.5), y = y0 + 0.034 * Math.sin(W * (2 * x0 + 0.3)) + 0.05 * (rauschen(x0, y0, 13, 13, 13) - 0.5);
    const t = y0 * 8 + (rauschen(x0, y0, 3, 3, 1) - 0.5) * 3 + (rauschen(x0, y0, 7, 7, 2) - 0.5) * 0.6, f = t - Math.floor(t);
    bank[k] = glatt(0, 0.22, f) * (1 - f) * 0.36 * glatt(0.5, 0.8, rauschen(x0, y0, 4, 7, 3));
    hoch[k] = -kluft(rauschen(x, y, 9, 8, 4)) * 1.5 - kluft(rauschen(x, y, 25, 22, 5)) * 0.55 - kluft(rauschen(x, y, 74, 68, 6)) * 0.22;
    lage[k] = rauschen(0.5, t / 8, 1, 7, 7) * 0.6 + rauschen(0.5, t / 8, 1, 25, 8) * 0.4;
    fleck[k] = rauschen(x0, y0, 10, 10, 9);
  }
  const e = n / KANTE / 2, byte = (v: number): number => Math.min(255, Math.max(0, v * 255 + 0.5));
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const o = ((j + 1) % n) * n + i, u = ((j + n - 1) % n) * n + i, l = j * n + ((i + n - 1) % n), m = j * n + ((i + 1) % n), auf = (hoch[o]! - hoch[u]!) * e, dx = (hoch[m]! - hoch[l]! + bank[m]! - bank[l]!) * e, dy = auf + (bank[o]! - bank[u]!) * e;
    const grus = scherbe(i / n, j / n, 38, 20) * 0.5 + scherbe(i / n, j / n, 90, 30) * 0.5, hell = (0.24 + 0.26 * glatt(0.2, 0.8, lage[k]!)) * (0.84 + 0.32 * grus) * (0.62 + 0.5 * glatt(-0.75, 0.15, hoch[k]! + bank[k]!));
    // Bänke zählen für die Schneekante nicht: Unter Schnee zögen sie dunkle Linien über den Hang.
    out.set([byte(0.5 + (0.5 - fleck[k]!) * 0.33 + auf * 0.12 + (grus - 0.5) * 0.42), byte(hell / HELL), byte(dx / STEIL / 2 + 0.5), byte(dy / STEIL / 2 + 0.5)], k * 4);
  }
  return out;
}

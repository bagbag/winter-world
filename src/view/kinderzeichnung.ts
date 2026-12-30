import type { P2 } from '../regions/buecherkuppen/bibliothek/kit.ts';
import { stiftBalken, strich, type Flaeche } from '../regions/buecherkuppen/bibliothek/kit.ts';
import type { Geo } from './geo.ts';

/** Das Bild von Falz: zwei halten sich an der Hand, jeder trägt eine Lampe. So stehen Falz und Komma am Schluss wirklich da. */
export const BLATT = { w: 1.16, h: 0.84 } as const;
const F = { tinte: 0x2d3a4e, orange: 0xe8742a, blau: 0x3f8a92, rot: 0xc8302a, gelb: 0xf0b92e, schnee: 0x9fc4e6 } as const;
/** Knapp über dem Papier. Später Gemaltes liegt höher, damit nichts flimmert. */
const lage = (y: number): Flaeche => (u, v) => [u, y, -v];
/** Ein Strich aus der Hand: nie ganz gerade */
function linie(g: Geo, f: Flaeche, p: readonly P2[], w: number, farbe: number): void {
  for (let i = 1; i < p.length; i++) {
    // An den Ecken ein wenig darüber hinaus, sonst klafft dort eine Lücke.
    const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!, k = (w * 0.3) / (Math.hypot(bx - ax, by - ay) || 1), ex = (bx - ax) * k, ey = (by - ay) * k;
    strich(g, f, [ax - ex, ay - ey], [bx + ex, by + ey], w * (0.88 + 0.24 * Math.abs(Math.sin(i * 7.3 + p[0]![0] * 40))), farbe);
  }
}
const kreis = (x: number, y: number, r: number, n = 18, bis = 1.03): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const a = 1.9 + (i / n) * bis * Math.PI * 2, k = r * (1 + 0.035 * Math.sin(a * 3 + x * 9));
  return [x + Math.cos(a) * k, y + Math.sin(a) * k * 1.04];
});
/** Mit Buntstift ausgemalt: Zickzack zwischen linkem und rechtem Rand */
const fuellung = (von: number, bis: number, rand: (v: number) => P2, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const v = von + ((bis - von) * i) / n, [a, b] = rand(v);
  return [i % 2 ? b : a, v];
});
type Kind = { readonly x: number; readonly s: 1 | -1; readonly jacke: number; readonly muetze: number; readonly haut: number };
/** `s`: auf welcher Seite die freie Hand mit der Lampe ist */
function kind(g: Geo, { x, s, jacke, muetze, haut }: Kind): void {
  const unten = lage(0.004), mitte = lage(0.006), oben = lage(0.008), rock = (v: number): number => 0.105 - (v + 0.17) * 0.17;
  linie(g, unten, fuellung(0.12, 0.27, (v) => { const q = Math.sqrt(Math.max(0, 0.0072 - (v - 0.195) ** 2)); return [x - q, x + q]; }, 13), 0.017, haut);
  linie(g, unten, fuellung(-0.165, 0.09, (v) => [x - rock(v) + 0.008, x + rock(v) - 0.008], 19), 0.019, jacke);
  linie(g, mitte, [[x - rock(-0.17), -0.17], [x - rock(0.1), 0.1], [x + rock(0.1), 0.103], [x + rock(-0.17), -0.168], [x - rock(-0.17) - 0.005, -0.173]], 0.014, F.tinte);
  linie(g, mitte, kreis(x, 0.195, 0.09), 0.014, F.tinte);
  // Mütze mit Bommel, über dem Umriss des Kopfs
  linie(g, oben, fuellung(0.25, 0.32, (v) => [x - 0.09 + (v - 0.25) * 0.6, x + 0.09 - (v - 0.25) * 0.6], 7), 0.018, muetze);
  linie(g, oben, kreis(x + 0.01, 0.345, 0.02, 9), 0.02, muetze);
  // Gesicht
  for (const q of [-1, 1]) linie(g, oben, kreis(x + q * 0.034, 0.21, 0.006, 6), 0.012, F.tinte);
  linie(g, oben, [[x - 0.042, 0.168], [x - 0.02, 0.15], [x + 0.004, 0.146], [x + 0.026, 0.153], [x + 0.044, 0.172]], 0.012, F.rot);
  for (const q of [-1, 1]) {
    linie(g, mitte, [[x + q * 0.045, -0.17], [x + q * 0.05, -0.3], [x + q * 0.1, -0.306]], 0.016, F.tinte);
  }
  // Freier Arm mit Lampe: ein Kasten voller Licht mit Strahlen
  const hx = x + s * 0.2, hy = 0.0;
  linie(g, mitte, [[x + s * 0.07, 0.07], [x + s * 0.14, 0.02], [hx, hy]], 0.016, F.tinte);
  linie(g, unten, fuellung(hy - 0.125, hy - 0.035, () => [hx - 0.034, hx + 0.034], 8), 0.018, F.gelb);
  linie(g, mitte, [[hx, hy], [hx - 0.04, hy - 0.03], [hx - 0.04, hy - 0.13], [hx + 0.042, hy - 0.128], [hx + 0.038, hy - 0.03], [hx, hy]], 0.012, F.tinte);
  for (const [a, b] of [[0.065, 0.0], [0.065, -0.045], [0.05, -0.09]] as const) linie(g, unten, [[hx + s * a, hy - 0.08 + b * 1.1 + 0.05], [hx + s * (a + 0.045), hy - 0.08 + b * 1.6 + 0.06]], 0.012, F.gelb);
}
/** Wo der Stift ansetzt und wohin er zieht: die letzten drei Finger, die sich um die andere Hand legen */
export const FINGER: readonly (readonly [von: P2, bis: P2])[] = [[[0.012, -0.008], [-0.062, 0.034]], [[0.004, -0.032], [-0.086, -0.028]], [[0.014, -0.056], [-0.058, -0.088]]];
export const STRICHE = { w: 0.017, y: 0.0105, farbe: F.tinte } as const;

export function kinderzeichnung(g: Geo): void {
  g.box(BLATT.w, 0.006, BLATT.h, 0, -0.004, 0, 0xfaf5e8, { snow: 0, ry: 0 });
  const f = lage(0.004), o = lage(0.006);
  // Schnee am Boden, Sterne am Himmel
  linie(g, f, Array.from({ length: 15 }, (_, i): P2 => [-0.52 + i * 0.074, -0.325 + 0.012 * Math.sin(i * 1.9)]), 0.02, F.schnee);
  linie(g, f, fuellung(-0.385, -0.345, () => [-0.5, 0.5], 5), 0.013, F.schnee);
  for (const [x, y, r] of [[-0.47, 0.32, 0.04], [0.02, 0.33, 0.05], [0.48, 0.3, 0.036], [0.36, 0.36, 0.022]] as const)
    for (let i = 0; i < 3; i++) { const a = 0.3 + (i * Math.PI) / 3; linie(g, f, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], 0.012, F.gelb); }
  kind(g, { x: -0.235, s: -1, jacke: F.orange, muetze: F.blau, haut: 0xe2ab80 });
  kind(g, { x: 0.235, s: 1, jacke: KOMMAS_JACKE, muetze: KOMMAS_MUETZE, haut: 0xa56a45 });
  // Die Arme treffen sich in der Mitte. Die linke Hand ist fertig, die rechte bekommt noch ihre Finger.
  linie(g, o, [[-0.165, 0.07], [-0.11, 0.01], [-0.062, -0.016]], 0.016, F.tinte);
  linie(g, o, [[0.165, 0.07], [0.11, 0.008], [0.068, -0.016]], 0.016, F.tinte);
  linie(g, o, kreis(-0.032, -0.026, 0.033, 12), 0.014, F.tinte);
  linie(g, o, kreis(0.036, -0.03, 0.034, 12), 0.014, F.tinte);
}
const KOMMAS_JACKE = 0xb03a78, KOMMAS_MUETZE = 0x3c7a4e;
/** Fäustling, Ärmel und Rotstift; der Ursprung ist die Stiftspitze. */
export function malhand(g: Geo): void {
  const o = { snow: 0 };
  stiftBalken(g, [0.13, 0.27, 0.05], [0, 0, 0], 0.017, F.rot, o);
  g.ball(0.062, 0.075, 0.1, 0.075, F.blau, { ...o, sx: 1.05, sy: 0.85, sz: 1.2 }, 12).ball(0.03, 0.03, 0.085, 0.035, F.blau, { ...o, sz: 1.4 }, 9);
  g.beam([0.085, 0.105, 0.13], [0.1, 0.11, 0.155], 0.055, 0xf4ead6, o).beam([0.095, 0.11, 0.15], [0.17, 0.09, 0.5], 0.06, F.orange, o);
  // Über die Kante des Bretts hinunter zur Schulter
  g.ball(0.066, 0.17, 0.09, 0.5, F.orange, o, 10).beam([0.17, 0.09, 0.5], [0.17, -0.3, 0.72], 0.068, F.orange, o);
}

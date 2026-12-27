import type { Geo } from '../../../view/geo.ts';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Part, V3 } from '../../model.ts';
import { DRY, F, druck, kreis, stapel, zug, type P2 } from './kit.ts';
import { FASSUNGEN } from './zustand.ts';

/** Tafel an der Rückwand der Stube: Mitte und Maße der Schreibfläche */
export const TAFEL = { at: [3.86, 1.56, -4.82] as V3, w: 1.72, h: 1.12 };
/** Fuß des wachsenden Notizstapels neben der Tafel */
const STAPEL: V3 = [5.02, 0.32, -4.6];

const weich = (n: number, at: (t: number) => P2): P2[] => Array.from({ length: n + 1 }, (_, i) => at(i / n));
/** Zittriger Kreis: Lupe zeichnet nach dem Gedächtnis */
const rund = (rx: number, ry: number, x = 0, y = 0, zittern = 0, n = 26): P2[] => weich(n, (t) => {
  const a = t * TAU, k = 1 + zittern * (Math.sin(a * 3 + 1) + 0.6 * Math.sin(a * 5));
  return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
});
/** Lidbogen von links nach rechts */
const bogen = (b: number, h: number, y = 0, n = 16): P2[] => weich(n, (t) => [(t - 0.5) * 2 * b, y + Math.sin(t * Math.PI) ** 0.85 * h]);

type Stift = { linie: (p: readonly P2[], c?: number, w?: number) => void; fleck: (p: readonly P2[], c: number, lage?: number) => void };
const GELB = 0xf3cf6a, BLAU = 0x86c5ee, ROSA = 0xe9a7ae, K = F.kreide;
/** Sieben Tage, sieben Augenzeugenberichte. Die letzte Fassung stimmt. */
const FASSUNG: readonly ((s: Stift) => void)[] = [
  // 1: Etwas. Groß.
  (s) => {
    s.linie(rund(0.55, 0.34, 0, 0, 0.09), K, 0.03);
    s.linie([[-0.1, 0.1], [-0.05, 0.19], [0.06, 0.19], [0.11, 0.09], [0, -0.02], [0, -0.1]], GELB, 0.035);
    s.fleck(kreis(0.026, 0, -0.18, 8), GELB);
  },
  // 2: Eine Kartoffel mit Beinen
  (s) => {
    s.linie(rund(0.36, 0.25, 0, 0.09, 0.07), K, 0.028);
    for (const x of [-0.24, -0.08, 0.09, 0.24]) s.linie([[x, -0.14], [x * 1.25, -0.32], [x * 1.25 + 0.08, -0.34]], K);
    for (const [x, y] of [[-0.14, 0.15], [0.12, 0.17], [0.02, 0]] as const) s.fleck(kreis(0.03, x, y, 8), K);
    s.linie([[-0.62, 0.38], [-0.5, 0.28]], GELB); s.linie([[0.62, 0.38], [0.5, 0.28]], GELB);
  },
  // 3: Eine freundliche Sonne
  (s) => {
    s.linie(rund(0.25, 0.25, 0, 0, 0.015), GELB, 0.03);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; s.linie([[Math.cos(a) * 0.31, Math.sin(a) * 0.31], [Math.cos(a) * 0.45, Math.sin(a) * 0.45]], GELB); }
    for (const x of [-0.09, 0.09]) s.fleck(kreis(0.025, x, 0.06, 8), K);
    s.linie(bogen(0.12, -0.08, -0.05, 8), K);
  },
  // 4: Ein Spiegelei
  (s) => {
    s.linie(rund(0.56, 0.33, 0, 0, 0.06), K, 0.03);
    s.fleck(kreis(0.17, 0.05, 0.02, 20), GELB, 1);
    s.linie(rund(0.2, 0.2, 0.05, 0.02, 0.02), K);
    s.linie([[0.12, 0.08], [0.15, 0.04]], K, 0.03);
  },
  // 5: Ein Auge, es schielt
  (s) => {
    s.linie(bogen(0.6, 0.33), K, 0.028); s.linie(bogen(0.6, -0.27), K, 0.028);
    s.linie(rund(0.21, 0.2, 0.1, 0.02, 0.03), BLAU, 0.028);
    s.fleck(kreis(0.08, 0.22, -0.02, 12), K, 1);
    for (let i = 0; i < 4; i++) s.linie([[-0.36 + i * 0.24, 0.31 - Math.abs(i - 1.5) * 0.04], [-0.42 + i * 0.28, 0.44 - Math.abs(i - 1.5) * 0.05]], K);
  },
  // 6: Fast
  (s) => {
    s.linie(bogen(0.64, 0.35), K, 0.03); s.linie(bogen(0.64, -0.29), K, 0.026); s.linie(bogen(0.56, 0.2, 0.22), K, 0.016);
    s.linie(rund(0.26, 0.26, 0, 0.03), BLAU, 0.03); s.fleck(kreis(0.11, 0, 0.03, 18), K, 1);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; s.linie([[Math.cos(a) * 0.15, 0.03 + Math.sin(a) * 0.15], [Math.cos(a) * 0.22, 0.03 + Math.sin(a) * 0.22]], BLAU, 0.014); }
    for (let i = 0; i < 7; i++) { const x = -0.45 + i * 0.15; s.linie([[x, 0.36 - x * x * 0.55], [x * 1.18, 0.48 - x * x * 0.6]], K); }
  },
  // 7: Das bist du. In der Pupille spiegelt sich die Sternwarte.
  (s) => {
    s.fleck(kreis(0.3, 0, 0.03, 28), BLAU, 1); s.fleck(kreis(0.27, 0, 0.03, 28), 0x4d97cf, 2);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; s.fleck([[Math.cos(a - 0.05) * 0.16, 0.03 + Math.sin(a - 0.05) * 0.16], [Math.cos(a) * 0.255, 0.03 + Math.sin(a) * 0.255], [Math.cos(a + 0.05) * 0.16, 0.03 + Math.sin(a + 0.05) * 0.16]], BLAU, 3); }
    s.fleck(kreis(0.155, 0, 0.03, 22), 0x0f1a24, 4);
    s.fleck([[-0.07, -0.05], [0.07, -0.05], [0.07, 0], ...weich(8, (t): P2 => [Math.cos(t * Math.PI) * 0.07, Math.sin(t * Math.PI) * 0.07]), [-0.07, 0]], GELB, 5);
    s.fleck([[-0.012, 0], [0.012, 0], [0.012, 0.066], [-0.012, 0.066]], 0x0f1a24, 6);
    s.fleck(kreis(0.045, 0.1, 0.14, 12), 0xffffff, 5);
    s.linie(bogen(0.68, 0.38), K, 0.036); s.linie(bogen(0.68, -0.31), K, 0.028); s.linie(bogen(0.6, 0.22, 0.24), K, 0.018);
    s.linie([[-0.68, 0], [-0.76, -0.05]], K, 0.03); s.fleck(kreis(0.03, 0.6, -0.01, 8), ROSA);
    for (let i = 0; i < 11; i++) { const x = -0.55 + i * 0.11; s.linie([[x, 0.39 - x * x * 0.6], [x * 1.16, 0.51 - x * x * 0.62]], K, 0.02); }
    s.linie([[-0.72, 0.36], [-0.72, 0.5]], GELB, 0.03); s.fleck(kreis(0.02, -0.72, 0.3, 8), GELB);
  },
];

/** Tafelbild und Notizstapel wachsen zusammen; sichtbar ist immer genau eine Fassung. */
export const tafelTeile: readonly Part[] = FASSUNG.map((zeichne, i) => ({
  name: `fassung${i + 1}`, at: TAFEL.at,
  draw: (g: Geo) => {
    zeichne({
      linie: (p, c = K, w = 0.022) => zug(g, p, w, 0, 0, 0.006, c, { glow: -0.12 }),
      fleck: (p, c, lage = 0) => druck(g, p, 0, 0, 0.004 + lage * 0.005, c, { glow: -0.12 }),
    });
    const rng = makeRng(311), [x, y, z] = STAPEL, [ax, ay, az] = TAFEL.at, h = 0.16 + i * 0.19;
    stapel(g, x - ax, y - ay, z - az, h, rng, true);
    if (i > 2) stapel(g, x - ax - 0.05, y - ay, z - az + 0.42, h - 0.45, rng);
    if (i > 4) g.cyl(0.055, 0.045, 0.1, x - ax, y - ay + h + 0.01, z - az, F.nacht, DRY, 10);
  },
}));
if (tafelTeile.length !== FASSUNGEN) throw new Error('Tafel und Zustand kennen verschieden viele Fassungen');
export const tafelPose = (fassung: number) => Object.fromEntries(tafelTeile.map((t, i) => [t.name, { show: i + 1 === fassung }]));

/** Rahmen, Ablage und Schwamm; früher verworfene Skizzen hängen daneben. */
export function tafelGrund(g: Geo): void {
  const [x, y, z] = TAFEL.at, { w, h } = TAFEL;
  g.box(w, h, 0.05, x, y - h / 2, z - 0.028, F.tafel, { snow: 0, glow: -0.06 });
}
export function tafelDetail(g: Geo): void {
  const [x, y, z] = TAFEL.at, { w, h } = TAFEL;
  for (const s of [-1, 1]) {
    g.box(w + 0.14, 0.07, 0.08, x, y + (s * (h + 0.07)) / 2 - 0.035, z - 0.02, F.brettDunkel, DRY);
    g.box(0.07, h, 0.08, x + (s * (w + 0.07)) / 2, y - h / 2, z - 0.02, F.brettDunkel, DRY);
  }
  g.box(w * 0.7, 0.03, 0.13, x, y - h / 2 - 0.09, z + 0.05, F.brettHell, DRY);
  g.box(0.17, 0.07, 0.09, x - 0.42, y - h / 2 - 0.06, z + 0.05, 0xd8b04c, DRY);
  for (const [i, c] of [F.kreide, GELB, BLAU, F.kreide].entries()) g.cyl(0.014, 0.014, 0.1, x + 0.05 + i * 0.12, y - h / 2 - 0.095, z + 0.05, c, { rz: Math.PI / 2, ry: 0.4 * i, snow: 0 }, 6);
}

import { t } from '../../sprache/index.ts';
import type { Geo } from '../../view/geo.ts';
import { fadenschild } from '../faden.ts';
import { HUE, lampAt, line, match, patch, sheet, signAt, still, turn, type Draw, type SignSpot, type V3, area } from './kit.ts';

/*
 * Versteckte Details. An jedem hängt ein Endchen roter Faden mit Papierschild und genau einem Wort.
 * Die Wörter gehören zum Satz aus fünfzehn Teilen, sie dürfen sich nicht ändern.
 */
/** Roter Faden von der Wand (z = 0) mit Papierschild, 0,5 breit; Schildmitte bei y = 0 */
const tag = (g: Geo, x: number, y: number, z: number): void => {
  line(g, [[x - 0.5, y + 0.62, z - 0.06], [x - 0.3, y + 0.42, z + 0.05], [x - 0.42, y + 0.3, z + 0.08], [x - 0.12, y + 0.34, z + 0.05], [x, y + 0.13, z + 0.01]], 0.018, HUE.band, { snow: 0 });
  g.box(0.52, 0.27, 0.02, x, y - 0.135, z - 0.012, HUE.cream, { snow: 0 });
};
const word = (nr: number, x: number, y: number, z: number): SignSpot => signAt(fadenschild(nr), x, y, z + 0.004, 0, 0.48, 0.23, { bg: '#f0e3c6', fg: '#7a2520', border: '', px: 300, lamp: 4, font: '"Old Standard TT", serif' });

/** Kleinbuchstaben aus Bleistiftstrichen: Vorschub und Linienzüge. Nur, was „bis hier“ in beiden Sprachen braucht. */
const STRICHE: Readonly<Record<string, readonly [vor: number, ...zuege: (readonly (readonly [number, number])[])[]]>> = {
  ' ': [0.2], b: [0.33, [[0, 0.44], [0, 0], [0.16, 0.02], [0.18, 0.2], [0, 0.24]]], i: [0.12, [[0, 0], [0, 0.24]], [[0, 0.34], [0.015, 0.34]]], s: [0.2, [[0.15, 0.23], [0.02, 0.2], [0.04, 0.13], [0.15, 0.1], [0.13, 0.01], [0, 0.02]]],
  h: [0.32, [[0, 0.44], [0, 0]], [[0, 0.2], [0.13, 0.24], [0.17, 0]]], e: [0.28, [[0.01, 0.12], [0.17, 0.13], [0.12, 0.24], [0.02, 0.18], [0.03, 0.03], [0.16, 0.02]]], r: [0.24, [[0, 0.24], [0, 0], [0, 0.17], [0.13, 0.24]]],
  u: [0.28, [[0, 0.24], [0.02, 0.03], [0.12, 0], [0.17, 0.08], [0.17, 0.24], [0.18, 0]]], p: [0.28, [[0, 0.24], [0, -0.16]], [[0, 0.2], [0.13, 0.24], [0.18, 0.12], [0.12, 0], [0, 0.02]]], t: [0.24, [[0.07, 0.4], [0.06, 0.03], [0.15, 0.01]], [[-0.02, 0.24], [0.16, 0.25]]], o: [0.28, [[0.08, 0.24], [0, 0.12], [0.07, 0], [0.17, 0.1], [0.08, 0.24]]],
};
/** Mittig unter die Streichungen, höchstens so breit wie sie */
function strichschrift(g: Geo, text: string): void {
  const zeichen = [...text].map((c) => { const q = STRICHE[c]; if (!q) throw new Error(`Bleistiftschrift kennt kein „${c}“ in „${text}“`); return q; });
  const lang = zeichen.reduce((n, [vor]) => n + vor, 0), k = Math.min(1, 1.85 / lang);
  let x = -0.09 - (lang * k) / 2;
  for (const [vor, ...zuege] of zeichen) {
    for (const p of zuege) for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1]!, [c, d] = p[i]!;
      patch(g, Math.hypot(c - a, d - b) * k + 0.03, 0.035, x + ((a + c) / 2) * k, 0.16 + ((b + d) / 2) * k, 0.03, 0x4a4a50, { rz: Math.atan2(d - b, c - a) });
    }
    x += vor * k;
  }
}

/** Nr. 1 an der Alten Kante: Bleistiftstrich „bis hier“, durchgestrichen. Hängt flach an einer Wand nach +z, 3,2 breit; Strich bei y = 0. */
export const pencilMark = still({
  name: 'Bis hier', area: area(-1.7, 1.6, 0, 0.2, 0.6),
  base: (g) => {
    patch(g, 3.2, 0.05, 0, 0, 0.03, 0x4a4a50);
    patch(g, 0.05, 0.5, -1.6, 0, 0.03, 0x4a4a50);
    patch(g, 0.05, 0.5, 1.6, 0, 0.03, 0x4a4a50);
  },
  schrift: (g) => strichschrift(g, t('bis hier')),
  detail: (g) => {
    // Zwei Streichungen
    for (const [y, a] of [[0.3, 0.1], [0.27, -0.07]] as const) patch(g, 2.1, 0.045, -0.12, y, 0.034, HUE.band, { rz: a });
    tag(g, 1.25, -0.55, 0.05);
    // Der Bleistiftstummel liegt noch da
    line(g, [[-1.5, -0.09, 0.1], [-0.95, -0.09, 0.1]], 0.05, HUE.rule, { snow: 0.3 });
    line(g, [[-0.95, -0.09, 0.1], [-0.82, -0.09, 0.1]], 0.026, 0xe8c795, { snow: 0 });
    g.box(1, 0.03, 0.16, -1.2, -0.17, 0.08, HUE.wood, { snow: 0.5 });
  },
  signs: [word(1, 1.25, -0.55, 0.05)],
});

const RAD = 2.2, GLOW = 0xffc070;
const cup = (u: number, v: number, k = 1): V3 => {
  const a = u * Math.PI * 2, b = v * 1.18;
  return [Math.cos(a) * Math.sin(b) * RAD * k, -Math.cos(b) * RAD * k + 0.9, -Math.sin(a) * Math.sin(b) * RAD * k];
};
/** Alles in der Blase bekommt einen Rest vom Licht der Lampe. */
const lit = (draw: Draw): Draw => (g) => { const was = g.glow; g.glow = -0.3; draw(g); g.glow = was; };
/** Nr. 4: Luftblase im Harz, Radius 2,2, als offene Schale; Wasserlinie bei y = 0, die Öffnung schaut nach oben und vorn. Darin ein Schreibtisch, an dem Licht brennt. */
export const deskBubble = still({
  name: 'Luftblase', area: area(-2.1, 2.1, -2.1, 2.1, 0.6),
  base: lit((g) => {
    sheet(g, 'blase', 32, 8, (u, v) => cup(u, v), 0x7fd0c4, { flip: true, snow: 0, glow: 0.28 });
    sheet(g, 'blaserand', 32, 1, (u, v) => { const p = cup(u, 1, v ? 1.045 : 0.99); return [p[0], p[1] + 0.03, p[2]]; }, 0xe2fbf5, { snow: 0, glow: 0.5, both: true });
    turn(g, [[1.35, -0.62], [0, -0.62]], 0, 0, 0, HUE.woodDark, { seg: 24, snow: 0 });
    // Tisch, leerer Stuhl, Lampe
    g.box(1.3, 0.07, 0.7, 0, 0.02, -0.3, HUE.wood, { snow: 0 });
    for (const s of [-1, 1]) for (const z of [-0.58, -0.02]) g.box(0.07, 0.64, 0.07, s * 0.58, -0.62, z, HUE.wood, { snow: 0 });
    g.box(0.42, 0.05, 0.4, 0.05, -0.28, 0.5, HUE.band, { snow: 0 });
    for (const s of [-1, 1]) for (const z of [0.34, 0.66]) g.box(0.045, 0.34, 0.045, 0.05 + s * 0.17, -0.62, z, HUE.woodDark, { snow: 0 });
    g.box(0.42, 0.42, 0.045, 0.05, -0.2, 0.68, HUE.woodDark, { snow: 0 });
    line(g, [[-0.45, 0.09, -0.45], [-0.5, 0.42, -0.5], [-0.25, 0.58, -0.38]], 0.025, HUE.brass, { snow: 0 });
    g.ball(0.085, -0.22, 0.5, -0.36, GLOW, { glow: -4, snow: 0 }, 8);
    turn(g, [[0.17, 0.5], [0.06, 0.63], [0, 0.64]], -0.22, 0, -0.36, HUE.glass, { seg: 12, snow: 0 });
    turn(g, [[0.36, 0.1], [0, 0.1]], -0.2, 0, -0.32, 0xffd9a0, { seg: 14, glow: -0.8, snow: 0, sz: 0.8 });
  }),
  detail: lit((g) => {
    // Auf dem Tisch: ein Blatt mit einem gezeichneten Tisch, Pinsel, Klebstoff, Keks
    g.box(0.36, 0.012, 0.26, 0.12, 0.1, -0.26, HUE.flour, { ry: 0.12, snow: 0 });
    patch(g, 0.18, 0.02, 0.12, 0.125, -0.28, HUE.ink, { rx: -Math.PI / 2, ry: 0.12 });
    for (const s of [-1, 1]) patch(g, 0.018, 0.08, 0.12 + s * 0.07, 0.125, -0.23, HUE.ink, { rx: -Math.PI / 2, ry: 0.12 });
    g.cyl(0.07, 0.07, 0.01, 0.48, 0.09, -0.15, 0xc98a3e, { snow: 0 }, 10);
    g.cyl(0.05, 0.06, 0.15, 0.5, 0.09, -0.48, HUE.paper, { snow: 0 }, 8);
    match(g, [0.5, 0.2, -0.48], [0.57, 0.42, -0.5], 0.012);
    line(g, [[0.48, 0.2, -0.47], [0.42, 0.4, -0.42]], 0.012, HUE.wood, { snow: 0 });
    g.cyl(0.05, 0.04, 0.1, 0.32, 0.09, -0.5, HUE.band, { snow: 0 }, 8);
    // Lichtkanten der Blase
    sheet(g, 'blasenlicht', 10, 1, (u, v) => cup(0.12 + u * 0.16, 0.82 - v * 0.05, 0.985), 0xffffff, { snow: 0, glow: 0.9, both: true });
    for (const [x, y, z, r] of [[1.25, 0.2, 0.75, 0.1], [1.42, 0.36, 0.45, 0.06], [-1.3, 0.15, 0.6, 0.07]] as const) g.ball(r, x, y, z, 0xd9fff7, { snow: 0, glow: 0.6 }, 8);
    tag(g, 0.95, -0.05, 0.75);
    line(g, [[0.2, 0.2, 0.7], [0.34, 0.42, 0.72], [0.45, 0.57, 0.69]], 0.018, HUE.band, { snow: 0 });
  }),
  lamps: [lampAt(0, 0.6, 0.1, 3.2, 0.9)],
  signs: [word(4, 0.95, -0.05, 0.75)],
});

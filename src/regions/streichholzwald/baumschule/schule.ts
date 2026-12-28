import type { Geo, Opt } from '../../../view/geo.ts';
import { jungfichte, tanne } from '../../../view/flora/conifers.ts';
import type { Model } from '../../model.ts';
import { bleistift } from '../../buecherkuppen/buecher.ts';
import { BANK, BANK_H, DACH, GLOCKE, GLOCKE_H, PULT, RIESE, TAFEL, type Schueler } from './masse.ts';

const HOLZ = 0xb9854c, DUNKEL = 0x6e4527, SCHIEFER = 0x2c3a35, KREIDE = 0xf4f1e6, MESSING = 0xd6a344, TON = 0xb5603c, BLAU = 0x2f5f8f, GELB = 0xf0b93a;
const DRY: Opt = { snow: 0 }, STOFF: Opt = { snow: 0, stuff: 'stoff' };

/** Beide Hälften des Hefts: je eine Seite Papier unter einem blauen Umschlag */
function dach(g: Geo): void {
  const { w, v0, y0, v1, y1 } = DACH, l = Math.hypot(v1 - v0, y0 - y1), rx = Math.atan2(y0 - y1, v1 - v0), m = (v0 + v1) / 2, y = (y0 + y1) / 2;
  for (const s of [-1, 1]) {
    g.box(w / 2, 0.08, l, (s * w) / 4, y + 0.06, m, BLAU, { rx, rz: -s * 0.05, snow: 0.75 }).box(w / 2 - 0.16, 0.12, l - 0.16, (s * w) / 4, y - 0.06, m, 0xfbf6e6, { rx, rz: -s * 0.05, snow: 0 });
    // Linien auf der Unterseite, man schaut beim Lernen hinauf
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; g.box(w / 2 - 0.4, 0.012, 0.03, (s * w) / 4, y0 + (y1 - y0) * t - 0.075, v0 + (v1 - v0) * t, 0x8fb2d0, { rx, rz: -s * 0.05, snow: 0 }); }
  }
  // Der Falz steht an beiden Stirnseiten 5 mm über.
  const du = 0.005 / l;
  g.beam([0, y0 + 0.1 + (y0 - y1) * du, v0 - (v1 - v0) * du], [0, y1 + 0.1 - (y0 - y1) * du, v1 + (v1 - v0) * du], 0.09, 0x24496e, { snow: 0.6 });
}
export const schule: Model = {
  name: 'baumschule', area: [{ x0: -3.4, x1: 3.4, z0: DACH.v0, z1: DACH.v1, top: 4.7 }],
  base: (g) => {
    const { w, y, h, v } = TAFEL;
    g.box(w, h, 0.1, 0, y, v, SCHIEFER, DRY);
    for (const s of [-1, 1]) g.box(0.22, h + 0.44, 0.21, s * (w / 2 + 0.05), y - 0.22, v, HOLZ, { snow: 0.1, stuff: 'holz' }).box(0.24, 4.6, 0.2, s * (w / 2 - 0.35), -0.3, v - 0.16, DUNKEL, { snow: 0.1, stuff: 'holz' });
    for (const k of [y - 0.2, y + h]) g.box(w + 0.31, 0.2, 0.19, 0, k, v, HOLZ, { snow: 0.3, stuff: 'holz' });
    dach(g);
    for (const s of [-1, 1]) bleistift(g, [s * 3.1, DACH.y1 - 0.02, DACH.v1 - 0.15], [s * 3.1, -0.1, DACH.v1 - 0.15], 0.15, s < 0 ? GELB : 0xc8352b);
    // Glockenpfosten: Lineal, damit man sieht, wer gewachsen ist
    g.box(0.34, GLOCKE_H + 0.7, 0.1, GLOCKE[0], -0.2, GLOCKE[1], 0xe9c987, { snow: 0.1 }).box(0.1, 0.1, 0.62, GLOCKE[0], GLOCKE_H + 0.3, GLOCKE[1] + 0.24, DUNKEL, { snow: 0.6 });
  },
  detail: (g) => {
    for (let i = 0; i < 28; i++) g.box(i % 5 ? 0.09 : 0.17, 0.016, 0.012, GLOCKE[0] - 0.17 + (i % 5 ? 0.045 : 0.085), 0.12 + i * 0.105, GLOCKE[1] + 0.052, 0x3a2a20, DRY);
    // Kreideleiste, Schwamm an der Schnur
    g.box(TAFEL.w - 0.3, 0.06, 0.24, 0, TAFEL.y - 0.02, TAFEL.v + 0.16, HOLZ, DRY);
    for (const [x, c] of [[-1.6, KREIDE], [-1.2, 0xf0b0b8], [1.1, 0xf5e08a]] as const) g.beam([x, TAFEL.y + 0.08, TAFEL.v + 0.18], [x + 0.26, TAFEL.y + 0.08, TAFEL.v + 0.16], 0.04, c, DRY);
    g.beam([2.35, TAFEL.y + 0.05, TAFEL.v + 0.14], [2.4, 0.42, TAFEL.v + 0.2], 0.014, KREIDE, DRY).box(0.34, 0.2, 0.16, 2.4, 0.24, TAFEL.v + 0.2, GELB, STOFF);
    // Pult: Radiergummi auf zwei Büchern, darauf Klassenbuch, Apfel und Gießkanne
    g.at(PULT[0], 0, PULT[1], 0.08, () => {
      g.box(1.2, 0.16, 0.54, 0, 0, 0, 0x4f8f5a, DRY).box(1.12, 0.15, 0.5, 0.03, 0.16, 0, 0x8a4a78, DRY).box(1.25, 0.3, 0.55, 0, 0.31, 0, 0xf2f0ea, DRY).box(0.62, 0.305, 0.56, 0.32, 0.31, 0, BLAU, DRY);
      g.box(0.36, 0.05, 0.28, -0.32, 0.61, 0.03, 0xc8352b, { snow: 0, ry: 0.2 }).ball(0.075, 0.02, 0.68, 0.08, 0xc8352b, DRY, 10).beam([0.02, 0.74, 0.08], [0.04, 0.8, 0.08], 0.01, DUNKEL, DRY);
      g.cyl(0.12, 0.14, 0.24, 0.4, 0.61, 0, MESSING, { snow: 0, stuff: 'metall' }, 12).beam([0.5, 0.68, 0], [0.72, 0.86, 0], 0.025, MESSING, { snow: 0, stuff: 'metall' }).cyl(0.06, 0.03, 0.05, 0.73, 0.84, 0, MESSING, { snow: 0, stuff: 'metall' }, 9).torus(0.1, 0.018, 0.27, 0.75, 0, MESSING, { snow: 0, stuff: 'metall' });
    });
    // Bank aus Kreide auf zwei Anspitzern
    g.at(BANK[0], 0, BANK[1], 0, () => { g.beam([-0.72, BANK_H - 0.09, 0], [0.72, BANK_H - 0.09, 0], 0.13, KREIDE, { snow: 0.05 }); for (const s of [-0.5, 0.5]) g.box(0.2, BANK_H - 0.18, 0.34, s, 0, 0, 0x8a9299, { snow: 0, stuff: 'metall' }); });
    // Lampe unterm Dach
    g.beam([0, 3.95, -2.6], [0, 3.45, -2.6], 0.015, DUNKEL, DRY).cyl(0.1, 0.34, 0.2, 0, 3.26, -2.6, 0x4f8f5a, DRY, 14).ball(0.12, 0, 3.26, -2.6, 0xffe2a8, { snow: 0, glow: 2.6, stuff: 'birne' }, 9);
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 3, z: -2.2, r: 9, power: 0.9, color: 0xffc98a }, { x: 0, y: 1.6, z: 1.4, r: 8, power: 0.45, color: 0xffd9a0 }],
  windows: [], smokes: [],
  signs: [
    { text: 'Baumschule', w: 2.6, h: 0.56, o: { bg: '#f7efdc', fg: '#24496e', px: 110 }, at: [0, DACH.y1 + 0.42, DACH.v1 + 0.1], ry: 0 },
    { text: 'Heute: Stillstehen\nTanne: 1, Fichte: 1\nChristbaum: entschuldigt\nHausaufgabe: leuchten', w: TAFEL.w - 0.1, h: TAFEL.h - 0.1, o: { bg: '#2c3a35', fg: '#f4f1e6', px: 96, border: '' }, at: [0, TAFEL.y + TAFEL.h / 2, TAFEL.v + 0.06], ry: 0 },
  ],
};
/** Schultopf mit Rand; `r` ist sein Halbmesser oben */
function topf(g: Geo, r: number, farbe: number): void { g.cyl(r * 0.94, r * 0.7, r * 1.15, 0, 0, 0, TON, DRY, 10).cyl(r * 1.08, r * 1.08, r * 0.28, 0, r * 1.05, 0, farbe, DRY, 10).cyl(r * 0.92, r * 0.92, 0.02, 0, r * 1.32, 0, 0x4a3224, DRY, 10); }
/** Kleiner Baum im Topf, Gesicht nach -z zur Tafel, Ranzen auf dem Rücken. Drehpunkt am Topfboden. */
export function schueler(g: Geo, b: Schueler): void {
  const k = b.s, y = 0.36, auge = 2.0 * k + y, vorn = 0.62 * k + 0.08;
  topf(g, 0.28, b.farbe);
  g.at(0, y, 0, b.u * 1.7, () => jungfichte(g, 0), k);
  for (const s of [-1, 1]) g.ball(0.085, s * 0.11, auge, -vorn, 0xffffff, DRY, 8).ball(0.042, s * 0.1, auge, -vorn - 0.062, 0x1d2126, DRY, 6);
  // Ranzen mit zwei Schnallen
  const h = 1.15 * k + y;
  g.box(0.42, 0.36, 0.17, 0, h, vorn + 0.2, b.farbe, { snow: 0.15 }).box(0.44, 0.2, 0.2, 0, h + 0.18, vorn + 0.21, DUNKEL, { snow: 0.25 });
  for (const s of [-0.11, 0.11]) g.box(0.05, 0.09, 0.03, s, h + 0.13, vorn + 0.31, MESSING, { snow: 0, stuff: 'metall' });
  lichter(g, k, y, 5);
}
/** Hausaufgabe: Abends leuchten sie. */
function lichter(g: Geo, k: number, y: number, n: number): void { for (let i = 0; i < n * 2; i++) { const t = (i + 0.7) / (n * 2), a = i * 2.4, r = 1.5 * (1 - t) * k; const q = 0.055 + 0.02 * k; g.box(q, q, q, Math.sin(a) * r, y + (0.7 + t * 3.3) * k, Math.cos(a) * r, [0xffd27a, 0xff8a6a, 0x9fe0ff][i % 3]!, { snow: 0, glow: 2, stuff: 'birne', ry: a, rx: 0.8 }); } }
/** Der Gastschüler: Wurzeln quellen aus dem Topf, der Ranzen sitzt wie eine Briefmarke */
export function riese(g: Geo): void {
  const k = RIESE.s, y = 0.4;
  topf(g, 0.44, RIESE.farbe);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; g.beam([Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3], [Math.sin(a) * 0.56, 0.34, Math.cos(a) * 0.56], 0.055, DUNKEL, DRY).beam([Math.sin(a) * 0.56, 0.36, Math.cos(a) * 0.56], [Math.sin(a) * 0.62, 0.02, Math.cos(a) * 0.62], 0.04, DUNKEL, DRY); }
  g.at(0, y, 0, 0.6, () => tanne(g, 0), k);
  for (const s of [-1, 1]) g.ball(0.13, s * 0.17, 3.3, -0.85, 0xffffff, DRY, 10).ball(0.065, s * 0.15, 3.28, -0.95, 0x1d2126, DRY, 8);
  g.box(0.42, 0.36, 0.17, 0, 2, 1.32, RIESE.farbe, { snow: 0.15 }).box(0.44, 0.2, 0.2, 0, 2.18, 1.33, DUNKEL, { snow: 0.25 }); for (const s of [-0.11, 0.11]) g.box(0.05, 0.09, 0.03, s, 2.13, 1.43, MESSING, { snow: 0, stuff: 'metall' });
  lichter(g, k, y, 9);
}
/** Glocke, Drehpunkt an der Aufhängung */
export const glocke = (g: Geo): void => void g.cyl(0.07, 0.15, 0.13, 0, -0.17, 0, MESSING, { snow: 0, stuff: 'metall' }, 14).cyl(0.15, 0.25, 0.2, 0, -0.36, 0, MESSING, { snow: 0, stuff: 'metall' }, 14).cyl(0.27, 0.27, 0.05, 0, -0.4, 0, MESSING, { snow: 0, stuff: 'metall' }, 14).ball(0.07, 0, -0.42, 0, DUNKEL, DRY, 8).beam([0, -0.44, 0], [0, -0.85, 0], 0.018, 0xc8352b, STOFF).ball(0.05, 0, -0.87, 0, 0xc8352b, STOFF, 7);

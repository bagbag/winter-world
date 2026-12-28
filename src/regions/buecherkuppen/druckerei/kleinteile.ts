import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { HOCH, blatt, blattTitel, motiv } from './blatt.ts';
import { C, DRY, type P2, feld, platte, tisch, wand } from './kit.ts';

/* ------------------------------------------- Bündel, Papierrolle, Kiste */
/** Verschnürtes Zeitungsbündel, 0,62 breit. Stufe 0 für die Ferne, 1 im Mittel, 2 aus der Nähe. */
export function buendel(g: Geo, stufe: 0 | 1 | 2, h = 0.36): void {
  const w = 0.62, d = w * HOCH;
  g.box(w, h, d, 0, 0, 0, C.druckHell, { snow: 0.25 });
  if (!stufe) return void g.box(w + 0.01, h + 0.005, 0.08, 0, 0, 0, C.schnur, { snow: 0.2 });
  blatt(g, tisch(-w / 2, h, -d / 2), 0, 0, w, { stufe, titelseite: true });
  const n = stufe === 2 ? 7 : 3;
  for (let i = 1; i <= n; i++) g.box(w + 0.018, 0.008, d + 0.018, (i % 2) * 0.004, (i * h) / (n + 1), 0, C.satz, DRY);
  g.box(w + 0.036, h + 0.02, 0.025, 0, -0.002, 0.06, C.schnur, DRY);
  g.box(0.025, h + 0.014, d + 0.036, 0, 0.001, 0, C.schnur, DRY);
  if (stufe === 2) for (const s of [-1, 1]) g.torus(0.06, 0.012, s * 0.06, h + 0.03, 0.06, C.schnur, { rx: 1.2, rz: s * 0.4, snow: 0 });
}
/** Titelschrift zu `buendel` der Stufe 2 */
export const buendelTitel = (g: Geo, h = 0.36): void => blattTitel(g, tisch(-0.31, h, -0.31 * HOCH), 0, 0, 0.62);
/** Papierrolle aus der Papiermühle, stehend; blaues Packpapier zeigt die Ware. */
export function papierrolle(g: Geo, stufe: 0 | 1 | 2): void {
  const seg = stufe ? 20 : 10;
  g.cyl(0.55, 0.55, 1.3, 0, 0, 0, C.druck, { snow: 0.6 }, seg);
  g.cyl(0.565, 0.565, 0.7, 0, 0.3, 0, 0x3f78b8, DRY, seg);
  if (!stufe) return;
  g.cyl(0.15, 0.15, 0.02, 0, 1.3, 0, C.karton, DRY, 12);
  g.cyl(0.1, 0.1, 0.03, 0, 1.3, 0, C.tinte, DRY, 10);
  if (stufe === 2) {
    for (const r of [0.26, 0.38, 0.48]) g.torus(r, 0.006, 0, 1.3, 0, C.satz, { rx: Math.PI / 2, snow: 0 });
    feld(g, wand(-0.17, 0.82, 0.567), 0, 0, 0.34, 0.3, C.druckHell, 1);
    motiv(g, wand(-0.17, 0.82, 0.567), 'flieger', 0.04, 0.02, 0.26, 2, 0x35506b);
  }
}
const kiste = (g: Geo, w: number, h: number, d: number): void => {
  g.box(w, h, d, 0, 0, 0, C.holzHell, { snow: 0.5 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(0.08, h + 0.01, 0.08, s * (w / 2 - 0.03), 0, t * (d / 2 - 0.03), C.holzDunkel, DRY);
  for (const y of [h * 0.33, h * 0.66]) g.box(w + 0.01, 0.025, d + 0.01, 0, y, 0, C.holzDunkel, DRY);
};

/* ----------------------------------------------- Briefkasten für Leserbriefe */
export type BriefkastenState = { /** Klappe 0 zu … 1 offen */ readonly klappe: number; readonly voll?: boolean };
/** Eine Sprechblase auf einem Bleistift: Wer etwas zu sagen hat, wirft es ein. */
export const briefkasten: Model<BriefkastenState> = {
  name: 'Briefkasten für Leserbriefe',
  area: { x0: -0.75, x1: 0.75, z0: -0.4, z1: 0.55, top: 2.35 },
  base: (g) => {
    g.cyl(0.13, 0.13, 0.92, 0, 0.18, 0, 0xd8a13a, DRY, 6);
    g.cone(0.13, 0.2, 0, 0, 0, C.holzHell, { rx: Math.PI, snow: 0 }, 6);
    g.cyl(0.36, 0.42, 0.1, 0, 0, 0, C.bleiDunkel, {}, 14);
    const r = 0.2, w = 0.66, h = 0.5, p: P2[] = [];
    for (const [cx, cy, a0] of [[w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2]] as const)
      for (let i = 0; i <= 4; i++) { const a = ((a0 + i / 4) * Math.PI) / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    p.push([-0.12, -h], [-0.34, -h - 0.3], [0.2, -h]);
    for (let i = 0; i <= 4; i++) { const a = ((3 + i / 4) * Math.PI) / 2; p.push([w - r + Math.cos(a) * r, -h + r + Math.sin(a) * r]); }
    platte(g, p, 0.5, 0, 1.6, -0.25, C.schild, { snow: 0.9 });
    platte(g, p.map(([x, y]) => [x * 0.9, y * 0.88] as const), 0.03, 0, 1.6, 0.25, C.druckHell);
  },
  detail: (g) => {
    g.box(0.86, 0.13, 0.02, 0, 1.72, 0.285, C.tinte, DRY);
    // Drei Punkte: Da kommt noch was
    for (const x of [-0.2, 0, 0.2]) g.ball(0.045, x, 1.22, 0.27, C.schild, { sz: 0.5, snow: 0 }, 8);
    g.box(0.32, 0.2, 0.012, -0.18, 1.58, 0.315, 0xf4efe4, { rx: -0.3, rz: 0.12, snow: 0 });
    g.box(0.045, 0.05, 0.02, -0.08, 1.6, 0.33, 0xc8302a, { rx: -0.3, snow: 0 });
    for (let i = 0; i < 3; i++) g.box(0.13, 0.02, 0.1, -0.05 + i * 0.05, 0.1 + i * 0.012, 0.3, 0xf4efe4, { ry: i * 0.7, snow: 0.3 });
    g.cyl(0.14, 0.14, 0.03, 0, 0.98, 0, C.messing, DRY, 12);
    for (const s of [-1, 1]) g.ball(0.04, s * 0.5, 1.72, 0.29, C.messing, DRY, 7);
  },
  parts: [{
    name: 'klappe', at: [0, 1.88, 0.31],
    draw: (g) => {
      g.box(0.92, 0.2, 0.025, 0, -0.2, 0, C.messing, DRY);
      g.box(0.3, 0.03, 0.03, 0, -0.17, 0.02, C.holzDunkel, DRY);
    },
  }],
  pose: ({ klappe }) => ({ klappe: { rx: -0.42 - klappe * 0.9 } }),
  lamps: [{ x: 0, y: 2.2, z: 0.9, r: 2.6, color: C.warm, power: 0.4 }],
  windows: [],
  signs: [{ text: 'Leserbriefe', w: 0.84, h: 0.2, o: { bg: '#eceade', fg: '#23201b', border: '', px: 260, lamp: 1, font: '"Old Standard TT", serif' }, at: [0, 1.45, 0.287], ry: 0 }],
  smokes: [],
};

/* ---------------------------------------------- Platz des Zeitungsjungen */
const KASTEN = { x: -1.15, y: 0.75, w: 1.5, z: 0.09 } as const;
export type BotenplatzState = { /** Ausschläge der Glocke, zum Beispiel 0 … 2 je Ruf */ readonly glocke: number };
/** Aushang mit der heutigen Ausgabe, daneben Kiste, Stapel und Glocke. Er steht auf der flachen Kiste. */
export const botenplatz: Model<BotenplatzState> = {
  name: 'Platz des Zeitungsjungen',
  area: { x0: -2.3, x1: 2.1, z0: -0.5, z1: 0.85, top: 3.5 },
  base: (g) => {
    const { x, y, w } = KASTEN, h = w * HOCH;
    for (const s of [-1, 1]) g.box(0.12, y + h + 0.3, 0.12, x + s * (w / 2 + 0.1), 0, -0.05, C.holzDunkel, DRY);
    g.box(w + 0.2, h + 0.2, 0.1, x, y - 0.1, -0.05, C.holz, DRY);
    feld(g, wand(x - w / 2, y + h, KASTEN.z - 0.04), 0, 0, w, h, C.druckHell, 0);
    g.roof(w + 0.7, 0.3, 0.7, x, y + h + 0.18, 0.05, C.leinen, { snow: 1 });
    g.at(0.75, 0, 0.1, 0.06, () => kiste(g, 1, 0.3, 0.8));
    g.at(1.62, 0, -0.1, -0.1, () => kiste(g, 0.62, 0.72, 0.62));
  },
  schrift: (g) => {
    const { x, y, w } = KASTEN;
    blattTitel(g, wand(x - w / 2, y + w * HOCH, KASTEN.z - 0.04), 0, 0, w);
    g.at(1.6, 0.72, -0.12, 0.2, () => buendelTitel(g, 0.28), 0.8);
  },
  detail: (g) => {
    const { x, y, w } = KASTEN, h = w * HOCH;
    blatt(g, wand(x - w / 2, y + h, KASTEN.z - 0.04), 0, 0, w, { stufe: 2, titelseite: true, frei: true, aufmacher: 'pfote', seed: 2 });
    for (const s of [-1, 1]) g.box(0.06, h + 0.06, 0.05, x + s * (w / 2 + 0.03), y - 0.03, 0.05, C.messing, DRY);
    for (const q of [y - 0.05, y + h]) g.box(w + 0.12, 0.06, 0.05, x, q, 0.05, C.messing, DRY);
    // Leuchte unter dem Dach
    g.box(w * 0.7, 0.06, 0.1, x, y + h + 0.1, 0.26, C.eisen, DRY);
    g.box(w * 0.66, 0.03, 0.07, x, y + h + 0.075, 0.26, C.licht, { glow: 2.4, snow: 0 });
    // Stapel auf der hohen Kiste, Münzteller, Handschuh auf dem Pfosten
    g.at(1.6, 0.72, -0.12, 0.2, () => buendel(g, 2, 0.28), 0.8);
    g.cyl(0.13, 0.1, 0.04, 1.34, 0.3, 0.42, C.messing, DRY, 10);
    for (let i = 0; i < 3; i++) g.cyl(0.03, 0.03, 0.012, 1.31 + i * 0.03, 0.335, 0.4 + (i % 2) * 0.05, C.stahl, DRY, 7);
    g.box(0.24, 0.296, 0.24, 1.34, 0, 0.42, C.holz, DRY);
    // Halter für die Glocke
    g.beam([0.2, 0, -0.38], [0.2, 2.05, -0.38], 0.045, C.holzDunkel, DRY);
    g.beam([0.2, 2, -0.38], [0.56, 2, -0.3], 0.03, C.eisen, DRY);
  },
  parts: [{
    name: 'glocke', at: [0.54, 1.97, -0.3],
    draw: (g) => {
      g.cyl(0.03, 0.03, 0.1, 0, -0.1, 0, C.eisen, DRY, 6);
      g.cyl(0.07, 0.17, 0.2, 0, -0.29, 0, C.messing, DRY, 14);
      g.cyl(0.17, 0.2, 0.05, 0, -0.34, 0, C.messing, DRY, 14);
      g.ball(0.05, 0, -0.36, 0, C.eisen, DRY, 7);
    },
  }],
  pose: ({ glocke }) => ({ glocke: { rz: Math.sin(glocke * Math.PI * 2) * 0.5 } }),
  lamps: [{ x: KASTEN.x, y: 2.8, z: 0.9, r: 3.6, color: C.warm, power: 0.7 }],
  windows: [],
  signs: [
    { text: 'Vermisst:\neine Bratwurst', w: KASTEN.w * 0.86, h: 0.24, o: { bg: '#eceade', fg: '#23201b', border: '', px: 220, lamp: 1, font: '"Old Standard TT", serif' }, at: [KASTEN.x, KASTEN.y + KASTEN.w * (HOCH - 0.355), KASTEN.z - 0.02], ry: 0 },
    { text: 'Extrablatt!', w: 0.8, h: 0.2, o: { bg: '#c4935a', fg: '#23201b', border: '', px: 220, font: '"UnifrakturCook", serif' }, at: [0.76, 0.15, 0.525], ry: 0.06 },
  ],
  smokes: [],
};

import type { Geo } from '../../../view/geo.ts';
import { coursesShape, onFace, snowShape, soffitShape, type Face } from '../../../view/houses/shapes.ts';
import { makeRng } from '../../../core/math.ts';
import { C, DRY, bogen, innen, kreis, leiste, mitTor, platte, put, quader, spitz, strebe, wand, zuschnitt, type P2 } from './kit.ts';
import { scheibe, type Bild } from './fenster.ts';
import { TZ, UHR, turmGrund, turmNah } from './turm.ts';

/** Schiff und Chor der Stadtkirche. Ursprung ist die Mitte der alten Kirche, das Portal schaut nach +z. */
export const ORT = { x: -22, z: -21 } as const;
export const SCHIFF = { w: 3.5, z0: -5.6, z1: 3.4, traufe: 5.35, first: 9.85 } as const;
export const CHOR = { z: -6.1, r: 2.42, traufe: 4.95, spitze: 8.5 } as const;
const MITTE = (SCHIFF.z0 + SCHIFF.z1) / 2, JOCHE = [3, 0, -3];
const FW = 1.5, FH = 3.6, FY = 1.25, KW = 1.12, KH = 3.2, KY = 1.3, TIEF = 0.24;
export const LICHT = { breit: spitz(FW, FH, 0, FY), schmal: spitz(KW, KH, 0, KY) } as const;
/** Durchgang vom Turm ins Schiff */
export const TURMBOGEN = spitz(2.3, 3.7);
export type Fenster = { readonly bild: Bild; readonly x: number; readonly z: number; readonly ry: number; readonly y: number; readonly w: number; readonly h: number };
const seite = (s: 1 | -1, bilder: readonly Bild[]): Fenster[] => bilder.map((bild, i) => ({ bild, x: s * (SCHIFF.w - TIEF), z: MITTE + JOCHE[i]!, ry: (s * Math.PI) / 2, y: FY, w: FW, h: FH }));
/** Alle bemalten Fenster, Vorderseite nach außen */
export const FENSTER: readonly Fenster[] = [
  ...seite(1, ['lok', 'schaf', 'brezel']), ...seite(-1, ['stern', 'fisch', 'schneemann']),
  ...([['mond', 0.75], ['sonne', 1], ['tanne', 1.25]] as const).map(([bild, k]) => ({ bild, x: Math.sin(k * Math.PI) * (CHOR.r - TIEF), z: CHOR.z + Math.cos(k * Math.PI) * (CHOR.r - TIEF), ry: k * Math.PI, y: KY, w: KW, h: KH })),
  ...[0, 1, 3].map((i) => ({ bild: 'rose' as const, x: Math.sin((i * Math.PI) / 2) * 2.01, z: TZ + Math.cos((i * Math.PI) / 2) * 2.01, ry: (i * Math.PI) / 2, y: UHR.nord.y - 0.4, w: 1, h: 1 })),
];
/** Glasflächen. Im Turmgiebel ist die Rose rund. */
export function glas(put: (b: ReturnType<typeof scheibe>, f: Fenster) => void): void {
  for (const f of FENSTER) put(scheibe(f.bild, f.w, f.h), f);
}

/** Maßwerk: Mittelpfosten, zwei Bahnen, darüber ein Kreis */
function maßwerk(g: Geo, w: number, h: number, y: number): void {
  const z = -TIEF + 0.01, s = h - w * 0.866, o = { ...DRY, glow: 0.05 };
  leiste(g, bogen(w - 0.06, h - 0.05, 0, y), 0.1, 0.13, z, C.werk, o);
  for (const k of [-1, 1]) leiste(g, bogen(w / 2 - 0.02, s + w * 0.28, (k * w) / 4, y, 4), 0.065, 0.1, z, C.werk, o);
  leiste(g, kreis(w * 0.2, 0, y + s + w * 0.4, 12), 0.065, 0.1, z, C.werk, { ...o, zu: true });
  for (const k of [0.3, 0.62]) g.box(w - 0.1, 0.03, 0.05, 0, y + s * k, z + 0.03, C.eisen, DRY);
}
function einfassung(g: Geo, w: number, h: number, y: number): void {
  leiste(g, bogen(w + 0.2, h + 0.13, 0, y), 0.2, 0.05, 0, C.werk, { snow: 0.3 });
  leiste(g, bogen(w + 0.52, h + 0.33, 0, y).filter(([, q]) => q > y + h * 0.5), 0.1, 0.13, 0, C.werk, { snow: 0.8 });
  g.box(w + 0.5, 0.16, 0.36, 0, y - 0.15, 0.02, C.werk);
}

const dach = (l: number): Face => ({ ry: 0, y0: SCHIFF.traufe - 0.05, z0: 4.02, y1: SCHIFF.first, z1: 0, half: [[0, l / 2], [1, l / 2]] });
const KANTE = CHOR.r + 0.32, chorDach: Face = { ry: 0, y0: CHOR.traufe - 0.02, z0: KANTE, y1: CHOR.spitze, z1: 0, half: [[0, KANTE * Math.tan(Math.PI / 8)], [1, 0]] };
/** Chorseiten: drei mit Fenster, zwei blinde am Schiff */
const CHORSEITEN = [0.5, 0.75, 1, 1.25, 1.5].map((k) => k * Math.PI), CB = CHOR.r * Math.tan(Math.PI / 8);
/** Die blinden Seiten enden an der Rückwand des Schiffs, sonst ragten Mauer, Dach und Eiszapfen in den Kirchenraum. Bereich in x von Seite i, höchstens ±b */
const chorweite = (i: number, b: number): P2 => [i === 0 ? CHOR.z - SCHIFF.z0 : -b, i === CHORSEITEN.length - 1 ? SCHIFF.z0 - CHOR.z : b];

export function grund(g: Geo): void {
  const l = SCHIFF.z1 - SCHIFF.z0, r = makeRng(77);
  for (const s of [-1, 1]) {
    g.at(s * SCHIFF.w, 0, MITTE, (s * Math.PI) / 2, () => {
      wand(g, [[-l / 2, -0.1], [l / 2, -0.1], [l / 2, SCHIFF.traufe], [-l / 2, SCHIFF.traufe]], JOCHE.map((z) => spitz(FW, FH, s > 0 ? -z : z, FY)), TIEF, C.stein, { glow: 0.05 });
      g.box(l + 0.1, 0.62, 0.16, 0, -0.1, 0, C.sockel, { snow: 0.6 });
      g.box(l + 0.2, 0.2, 0.24, 0, SCHIFF.traufe - 0.24, 0.02, C.werk);
      for (const z of JOCHE) g.at(z, 0, 0, 0, () => { maßwerk(g, FW, FH, FY); einfassung(g, FW, FH, FY); });
      for (const z of [-4.24, -1.5, 1.5, 4.24]) strebe(g, z, 5.0, 0.5, 0.62);
    });
    g.at(0, 0, MITTE, (s * Math.PI) / 2, () => {
      const f = dach(l + 0.3);
      put(g, coursesShape(f, 0.42, 0.05), 0, 0, 0, C.schiefer, { snow: 0.35 });
      put(g, soffitShape(f), 0, 0, 0, C.holz, DRY);
      put(g, snowShape(f, r, { from: 0.24, rag: 0.36, thick: 0.24, inset: 0.05, cell: 0.7 }), 0, 0, 0, C.schnee, { snow: 0.6 });
      // Gauben im Schnee
      for (const x of [-2.4, 0.9]) g.at(x, 0, 0, 0, () => {
        const [, y, z] = onFace(f, 0, 0.36);
        g.box(0.66, 0.7, 1.0, 0, y - 0.12, z - 0.42, C.schiefer, DRY);
        g.box(0.4, 0.42, 0.03, 0, y + 0.06, z + 0.09, C.licht, { glow: 0.9, snow: 0 });
        g.roof(0.98, 0.5, 1.3, 0, y + 0.55, z - 0.4, C.schiefer, { ry: Math.PI / 2, snow: 0 });
        g.roof(0.9, 0.5, 1.26, 0, y + 0.66, z - 0.41, C.schnee, { ry: Math.PI / 2 });
      });
    });
  }
  // Giebel vorn neben dem Turm und hinten über dem Chor
  for (const [z, ry] of [[SCHIFF.z1, 0], [SCHIFF.z0, Math.PI]] as const) g.at(0, 0, z, ry, () => {
    // Die Schräge folgt dem Dach. Es ragt über die Wand hinaus und liegt über ihr höher als an der Traufe.
    const oben = onFace(dach(0), 0, 1 - SCHIFF.w / 4.02)[1] - 0.06, giebel: P2[] = [[-SCHIFF.w, 0], [SCHIFF.w, 0], [SCHIFF.w, oben], [0, SCHIFF.first - 0.12], [-SCHIFF.w, oben]];
    wand(g, mitTor(giebel, ry ? spitz(4.2, 4.7) : TURMBOGEN), [], 0, C.stein, { glow: 0.05 });
    leiste(g, [[-4.02, SCHIFF.traufe - 0.06], [0, SCHIFF.first + 0.08], [4.02, SCHIFF.traufe - 0.06]], 0.24, 0.2, 0, C.werk, { snow: 0.5 });
    for (const s of [-1, 1]) g.box(1.3, 0.62, 0.1, s * 2.9, -0.1, 0, C.sockel, { snow: 0.6 });
  });
  g.cyl(0.05, 0.05, 0.7, 0, SCHIFF.first, SCHIFF.z0 - 0.05, C.gold, DRY, 6);
  platte(g, sternchen(0.32), 0.05, 0, SCHIFF.first + 0.85, SCHIFF.z0 - 0.07, C.gold, { glow: 0.5, snow: 0.2 }, true);
  // Chor: halbes Achteck unter eigenem Zeltdach
  for (const [i, ry] of CHORSEITEN.entries()) g.at(0, 0, CHOR.z, ry, () => {
    g.at(0, 0, CHOR.r, 0, () => {
      const offen = i > 0 && i < 4, [x0, x1] = chorweite(i, CB);
      const sims = (über: number, h: number, t: number, y: number, z: number, color: number, snow?: number) => { const [a, b] = chorweite(i, CB + über); g.box(b - a, h, t, (a + b) / 2, y, z, color, snow === undefined ? undefined : { snow }); };
      wand(g, [[x0, -0.1], [x1, -0.1], [x1, CHOR.traufe], [x0, CHOR.traufe]], offen ? [LICHT.schmal] : [], TIEF, C.stein, { glow: 0.05 });
      if (offen) { maßwerk(g, KW, KH, KY); einfassung(g, KW, KH, KY); }
      sims(0.03, 0.62, 0.14, -0.1, 0, C.sockel, 0.6);
      sims(0.07, 0.18, 0.22, CHOR.traufe - 0.2, 0.02, C.werk);
    });
    const weite = chorweite(i, KANTE);
    put(g, zuschnitt(coursesShape(chorDach, 0.4, 0.05), weite), 0, 0, 0, C.schiefer, { snow: 0.35 });
    put(g, zuschnitt(soffitShape(chorDach), weite), 0, 0, 0, C.holz, DRY);
    put(g, zuschnitt(snowShape(chorDach, r, { from: 0.26, rag: 0.22, thick: 0.18, inset: 0.05, cell: 0.4 }), weite), 0, 0, 0, C.schnee, { snow: 0.6 });
  });
  for (const k of [0.625, 0.875, 1.125, 1.375]) g.at(0, 0, CHOR.z, k * Math.PI, () => g.at(0, 0, CHOR.r / Math.cos(Math.PI / 8) - 0.06, 0, () => strebe(g, 0, 4.6, 0.4, 0.46)));
  g.ball(0.16, 0, CHOR.spitze + 0.2, CHOR.z, C.gold, { snow: 0.4 }, 8);
  turmGrund(g);
}
const sternchen = (r: number): P2[] => Array.from({ length: 10 }, (_, i) => [Math.sin((-i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r), Math.cos((i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r)] as const);

/** Nahdetails in Stücken: Ort zum Nachladen und Zeichner */
export const nah: readonly { readonly x: number; readonly z: number; readonly draw: (g: Geo) => void }[] = [
  ...turmNah.map((draw) => ({ x: 0, z: TZ, draw })),
  ...([-1, 1] as const).map((s) => ({ x: s * 4, z: MITTE, draw: (g: Geo): void => {
    const l = SCHIFF.z1 - SCHIFF.z0, f = JOCHE.map((z) => spitz(FW + 0.5, FH + 0.3, z, FY - 0.17)), r = makeRng(300 + s);
    g.at(s * SCHIFF.w, 0, MITTE, (s * Math.PI) / 2, () => {
      quader(g, -l / 2, l / 2, 0.55, SCHIFF.traufe - 0.26, (x, y) => !f.some((p) => innen(p, x, y)) && ![-4.24, -1.5, 1.5, 4.24].some((z) => Math.abs(x - z) < 0.22 && y < 4.6), 200 + s);
      for (const z of JOCHE) nasen(g, z, FW, FH, FY);
      for (let k = 0; k < 26; k++) g.box(0.12, 0.13, 0.12, -l / 2 + 0.2 + k * 0.344, SCHIFF.traufe - 0.37, 0.02, C.werk, DRY);
      zapfen(g, -l / 2, l / 2, SCHIFF.traufe - 0.12, 0.6, 46, r);
      // Schneewehen am Sockel
      for (const z of [-2.9, 0.1, 3.0]) g.ball(1, z + r() * 0.3, -0.04, 0.42, C.schnee, { sx: 1.05, sy: 0.24 + r() * 0.1, sz: 0.42 }, 9);
    });
    g.at(0, 0, MITTE, (s * Math.PI) / 2, () => {
      // Firstziegel und Schneefänger
      const d = dach(l + 0.3);
      for (let k = 0; k < 24; k++) { const [x, y, z] = onFace(d, -l / 2 + 0.2 + k * 0.375, 0.17, 0.1); g.box(0.035, 0.2, 0.035, x, y - 0.06, z, C.eisen, DRY); }
      const [, y, z] = onFace(d, 0, 0.17, 0.1);
      for (const q of [0.02, 0.11]) g.box(l, 0.025, 0.025, 0, y + q, z, C.eisen, { snow: 0.3 });
    });
  } })),
  { x: 0, z: CHOR.z - 1, draw: (g) => {
    const r = makeRng(411);
    for (const [i, ry] of CHORSEITEN.entries()) g.at(0, 0, CHOR.z, ry, () => g.at(0, 0, CHOR.r, 0, () => {
      const p = spitz(KW + 0.5, KH + 0.3, 0, KY - 0.17), offen = i > 0 && i < 4, [x0, x1] = chorweite(i, CB - 0.02);
      quader(g, x0, x1, 0.55, CHOR.traufe - 0.22, (x, y) => !(offen && innen(p, x, y)), 420 + i);
      if (offen) nasen(g, 0, KW, KH, KY);
      zapfen(g, x0, x1, CHOR.traufe - 0.08, 0.34, Math.round(6 * (x1 - x0)), r);
    }));
    for (const [z, ry] of [[SCHIFF.z1, 0], [SCHIFF.z0, Math.PI]] as const) g.at(0, 0, z, ry, () => quader(g, -SCHIFF.w, SCHIFF.w, 0.55, SCHIFF.first - 0.5, (x, y) => (ry ? Math.abs(x) > 2.5 || y > 5.6 : Math.abs(x) > 2.0) && y < SCHIFF.first - 0.35 - Math.abs(x) * 1.2, ry ? 440 : 441));
  } },
];
/** Nasen im Kreis des Maßwerks */
function nasen(g: Geo, x: number, w: number, h: number, y: number): void {
  const s = h - w * 0.866, cy = y + s + w * 0.4, r = w * 0.2;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    g.box(r * 0.5, 0.05, 0.07, x + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72 - 0.025, -TIEF + 0.06, C.werk, { rz: a, snow: 0 });
  }
}
function zapfen(g: Geo, x0: number, x1: number, y: number, z: number, n: number, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const l = 0.08 + r() ** 2 * 0.42;
    g.cone(0.016 + l * 0.055, -l, x0 + ((i + r()) / n) * (x1 - x0), y, z, 0xcfe3f2, DRY, 4);
  }
}

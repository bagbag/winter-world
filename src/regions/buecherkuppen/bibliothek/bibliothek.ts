import { TAU, clamp, lerp, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model, V3 } from '../../model.ts';
import { TITEL } from '../buecher.ts';
import { druck, umbruch } from '../schrift.ts';
import { flieger } from './flieger.ts';
import { C, DRY, EINBAND, blockY, bogen, buch, buchdach, dachY, deckelFlaeche, falten, platte, schneekante, stapel, sternchen, strich, windowAt, type Buchdach, type P2 } from './kit.ts';
import { F, FEUER, FLAMME, KAMIN, SAAL, UHR, galerie, leiter, regalwand, SAALNAH } from './lesesaal.ts';

/** Bibliothek Stille Auflage: Ein Buch liegt aufgeschlagen auf dem Bauch, darunter wird gelesen. */
const DACH: Buchdach = { halb: 8.4, first: 10.8, fall: 6.2, z0: -4.9, z1: 4.75, dick: 0.85, deckel: C.deckel, ruecken: C.deckelTief, schnee: 0.22 };
const V = SAAL.vorn, X = SAAL.x, SCHLOT = { x: KAMIN.x, z: -4.98 };

export type BibliothekState = {
  /** Uhrzeit 0…24 */ readonly stunde: number;
  /** Rollleiter auf der Galerie, 0 links … 1 rechts */ readonly leiter?: number;
  /** Wind 0…1 */ readonly wind?: number;
  /** Weltzeit in Sekunden für Feuer und Bändchen */ readonly zeit?: number;
};

/** Buchrücken als Wandpfeiler: steht, Rücken nach +z */
function wandbuch(g: Geo, r: ReturnType<typeof makeRng>, w: number, h: number, i: number): void {
  const c = EINBAND[(i * 3 + 1) % EINBAND.length]!;
  g.box(w - 0.05, h, 0.42, 0, 0, 0, c, { snow: 0.5 });
  g.box(w - 0.2, 0.06, 0.34, 0, h - 0.03, -0.02, C.seite, { snow: 0.6 });
  for (const y of [0.35, 0.62, h - 0.5, h - 0.8]) g.box(w - 0.03, 0.09, 0.44, 0, y, 0.01, r() < 0.6 ? C.gold : C.seite, DRY);
}

export const bibliothek: Model<BibliothekState> = {
  name: 'Bibliothek Stille Auflage',
  area: { x0: -8.6, x1: 8.6, z0: -5.7, z1: 7.4, top: 12.6 },
  base: (g) => {
    const r = makeRng(31);
    // Sockel: ein liegender Foliant, zwei schmalere als Stufen
    buch(g, 14.6, F, 9.2, 0, 0, -0.1, 0x35557a, { snow: 0.5, gold: true });
    buch(g, 3.6, 0.24, 1.1, 0, 0, 5.02, 0xb98a3a, { snow: 0.4 });
    buch(g, 4.4, 0.12, 1.1, 0, 0, 5.75, 0x3c6b52, { snow: 0.4 });
    buchdach(g, DACH);
    for (const s of [-1, 1]) sternchen(g, deckelFlaeche(DACH, s, 0.05), 4.85, 4.2, 2.2, 0.62, C.gold, { snow: 0.1 }, 6);
    // Seitenwände: innen Holz, außen stehende Bände
    for (const s of [-1, 1]) {
      g.box(0.14, blockY(DACH, X + 0.05) - F + 0.1, V - SAAL.hinten, s * (X + 0.03), F, 0, C.holz, DRY);
      for (let i = 0; i < 8; i++) g.at(s * 6.36, F, -3.42 + i * 0.98, (s * Math.PI) / 2, () => wandbuch(g, r, 0.98, 3.55 + ((i * 5) % 4) * 0.13, i + (s > 0 ? 3 : 0)));
    }
    for (let i = 0; i < 12; i++) if (i !== 3) g.at(-5.95 + i * 1.08, F, SAAL.hinten - 0.33, Math.PI, () => wandbuch(g, r, 1.08, 3.5 + ((i * 7) % 5) * 0.12, i + 5));
    // Rückwand bis unter die Seiten
    const kante: P2[] = Array.from({ length: 13 }, (_, i): P2 => { const x = X - (i / 12) * 2 * X; return [x, blockY(DACH, x) + 0.12]; });
    platte(g, [[-X, F], [X, F], ...kante], SAAL.hinten - 0.16, 0.16, C.holz, DRY);
    // Offene Front: Brüstung aus Büchern, Pfosten, Riegel
    for (const s of [-1, 1]) {
      buch(g, 4.75, 0.28, 0.42, s * 3.72, F, V - 0.02, s > 0 ? 0x6d5580 : 0x9a5a34, { snow: 0.3 });
      buch(g, 4.6, 0.22, 0.38, s * 3.72, F + 0.28, V - 0.02, s > 0 ? 0xc7b48c : 0x3c6b52, { snow: 0.6 });
      for (const [x, w] of [[1.28, 0.2], [3.7, 0.13], [6.05, 0.26]] as const) g.box(w, blockY(DACH, x) - F + 0.15, 0.2, s * x, F, V, C.holzTief, DRY);
    }
    g.box(12.2, 0.2, 0.24, 0, 3.12, V, C.holzTief, DRY);
    g.box(9.2, 0.13, 0.17, 0, 5.85, V, C.holzTief, DRY);
    g.box(0.14, blockY(DACH, 0) - 3.1, 0.17, 0, 3.2, V, C.holzTief, DRY);
    regalwand(g, DACH);
    galerie(g);
    g.box(12, 0.02, 7.7, 0, F - 0.005, 0, 0x9a6638, { snow: 0, glow: -0.1 });
    // Schornstein: ein Stapel, der warm bleibt
    for (let i = 0, y = 0; i < 21; i++) { const h = 0.5 + ((i * 7) % 4) * 0.045; buch(g, 1.35 - ((i * 3) % 4) * 0.05, h, 1.05, SCHLOT.x + ((i * 5) % 3 - 1) * 0.04, y, SCHLOT.z, EINBAND[(i * 7 + 2) % EINBAND.length]!, { ry: Math.PI + (((i * 3) % 5) - 2) * 0.03, snow: 0.3 }); y += h; if (y > 11.6) break; }
  },
  detail: (g) => {
    const r = makeRng(212);
    // Goldrahmen auf den Deckeln
    for (const s of [-1, 1]) {
      const f = deckelFlaeche(DACH, s, 0.035), L = DACH.z1 - DACH.z0;
      for (const [d, w] of [[0.42, 0.11], [0.66, 0.045]] as const) for (const [a, b] of [[[d, d], [L - d, d]], [[d, 7.3], [L - d, 7.3]], [[d, d], [d, 7.3]], [[L - d, d], [L - d, 7.3]]] as const) strich(g, f, a, b, w, C.gold, { snow: 0.1 }, 9);
      for (const u of [1.15, L - 1.15]) for (const v of [1.15, 6.7]) sternchen(g, f, u, v, 0.3, 0.09, C.gold, { snow: 0.1 });
    }
    // Titel auf den Wandbänden, von oben nach unten zu lesen
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const i = [1, 3, 5, 6][k]!, hell = [2, 8].includes(((i + (s > 0 ? 3 : 0)) * 3 + 1) % EINBAND.length), h = 3.55 + ((i * 5) % 4) * 0.13, lang = h - 1.95;
      g.at(s * 6.36, F, -3.42 + i * 0.98, (s * Math.PI) / 2, () => void druck(g, umbruch(TITEL.bibliothek[k + (s > 0 ? 4 : 0)]!, lang, 0.62), 0, 0.84 + lang / 2, 0.222, hell ? C.tinte : C.gold, { groesse: 0.36, breite: lang, rz: -Math.PI / 2 }));
    }
    // Feine Sprossen
    for (const s of [-1, 1]) for (const x of [2.1, 2.9, 4.5, 5.3]) g.box(0.045, blockY(DACH, x) - 3.2, 0.05, s * x, 3.25, V, C.holz, DRY);
    for (const [y, w] of [[4.5, 11.6], [7.15, 5.4]] as const) g.box(w, 0.045, 0.05, 0, y, V, C.holz, DRY);
    // Türflügel, weit offen
    for (const s of [-1, 1]) g.at(s * 1.24, F, V + 0.1, s * -1.95 + (s > 0 ? Math.PI : 0), () => {
      g.box(1.05, 2.6, 0.09, 0.54, 0.02, 0, C.deckel, DRY);
      for (const z of [0.05, -0.05]) for (const y of [0.2, 1.4]) g.box(0.75, 1.02, 0.02, 0.54, y, z, y > 1 ? 0xffd38a : C.deckelTief, y > 1 ? { snow: 0, glow: 0.8 } : DRY);
      for (const z of [0.07, -0.07]) { g.box(0.05, 1.02, 0.02, 0.54, 1.4, z, C.deckel, DRY).box(0.75, 0.05, 0.02, 0.54, 1.88, z, C.deckel, DRY).ball(0.05, 0.94, 1.27, z * 1.3, C.messing, DRY, 7); }
    });
    // Laternen, Gebinde und Stapel am Eingang
    for (const s of [-1, 1]) {
      g.beam([s * 1.55, 2.72, V + 0.1], [s * 1.55, 2.78, V + 0.52], 0.025, C.messing, DRY);
      g.box(0.22, 0.3, 0.22, s * 1.55, 2.34, V + 0.5, C.warm, { glow: 2.4, snow: 0 }).cone(0.2, 0.14, s * 1.55, 2.64, V + 0.5, C.eisen, { ry: Math.PI / 4, snow: 0.3 }, 4).box(0.25, 0.04, 0.25, s * 1.55, 2.31, V + 0.5, C.eisen, DRY);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.025, 0.3, 0.025, s * 1.55 + x * 0.11, 2.34, V + 0.5 + z * 0.11, C.eisen, DRY);
    }
    // Wimpel aus Makulatur
    for (const s of [-1, 1]) {
      const h = (k: number): V3 => [s * (2.75 + k * 0.23), 3.06 - Math.sin((k / 14) * Math.PI) * 0.22, V + 0.17];
      for (let i = 0; i < 14; i++) {
        const [a, b] = s > 0 ? [h(i), h(i + 1)] : [h(i + 1), h(i)];
        g.beam(a, b, 0.012, C.seiteTief, DRY);
        falten(g, [[[a[0] + 0.03, a[1], a[2]], [(a[0] + b[0]) / 2, a[1] - 0.24, a[2] + 0.02], [b[0] - 0.03, b[1], b[2]]]], [C.rotstift, 0xf8f1e0, C.lineal, C.heft, C.leseglas][i % 5]!);
      }
    }
    // Bücherklappe: voll, seit jemand das Wort "Rückgabe" gelesen hat
    g.at(4.75, 0, 5.75, -0.12, () => {
      g.box(1.0, 1.25, 0.7, 0, 0, 0, C.heft, { snow: 0.8 }).box(0.74, 0.2, 0.04, 0, 0.82, 0.34, C.dunkel, DRY).box(0.86, 0.07, 0.22, 0, 1.04, 0.38, C.heftTief, { rx: 0.4, snow: 0.3 });
      for (let i = 0; i < 4; i++) g.box(0.12, 0.17, 0.3, -0.24 + i * 0.15, 0.83, 0.4 + (i % 2) * 0.08, EINBAND[i * 2]!, { rx: 0.12 * (i % 3), snow: 0.2 });
      for (let i = 0; i < 6; i++) g.box(0.38, 0.09, 0.27, -0.75 - (i % 2) * 0.05, i * 0.092, 0.15, EINBAND[(i * 3 + 1) % 10]!, { ry: i * 0.5, snow: 0.4 });
    });
    // Lesebank mit Decke, daneben ein Baumstamm aus Folianten
    g.at(-4.1, 0, 6.1, 0.1, () => {
      buch(g, 2.2, 0.16, 0.62, 0, 0.36, 0, 0x3c6b52, { snow: 0.25 });
      for (const s of [-1, 1]) stapel(g, r, 5, s * 0.8, 0, 0, 0.5, 0.48);
      g.box(2.2, 0.5, 0.12, 0, 0.6, -0.3, 0x7a2f44, { rx: -0.14, snow: 0.3 }).box(0.62, 0.05, 0.66, 0.62, 0.52, 0, 0xc8302a, { snow: 0.1 }).box(0.62, 0.3, 0.03, 0.62, 0.24, 0.33, 0xc8302a, DRY);
      for (let i = 0; i < 3; i++) g.box(0.62, 0.035, 0.035, 0.62, 0.3 + i * 0.09, 0.335, 0xf3ecdc, DRY);
    });
    for (const [x, z, n, w] of [[-6.9, 5.2, 7, 0.9], [-6.1, 5.75, 4, 0.7], [7, 5.1, 9, 0.95], [6.2, 5.9, 3, 0.75]] as const) for (let i = 0, y = 0; i < n; i++) { const h = r.range(0.13, 0.24); buch(g, w * r.range(0.8, 1), h, w * 0.7, x + r.range(-0.05, 0.05), y, z, r.pick(EINBAND), { ry: r.range(-0.5, 0.5), snow: i === n - 1 ? 1 : 0.2 }); y += h; }
    // Schneewehen auf den unteren Rändern
    for (const s of [-1, 1]) schneekante(g, DACH, s, 1.15);
    // Falz' Flieger, die das falsche Dach gefunden haben
    for (const [x, u, ry, a] of [[5.2, 1.6, 2.3, 'pfeil'], [-3.3, 7.4, -0.7, 'gleiter'], [-6.9, 2.2, 0.4, 'brief']] as const) g.at(x, dachY(DACH, x) + 0.16, DACH.z1 - u, ry, () => flieger(g, a, 0.9, undefined, a === 'brief' ? C.rotstift : C.heft));
    // Kragen am Schlot
    bogen(g, [[SCHLOT.x - 0.85, dachY(DACH, 3.7) - 0.05], [SCHLOT.x + 0.85, dachY(DACH, 2) - 0.05]], [[SCHLOT.x - 0.85, dachY(DACH, 3.7) + 0.12], [SCHLOT.x + 0.85, dachY(DACH, 2) + 0.12]], -4.98, -4.3, 0x6f7780, { snow: 0.5 });
  },
  parts: [
    {
      name: 'baendchen', at: [0, DACH.first - 0.3, DACH.z1 + 0.08],
      draw: (g) => {
        for (let i = 0; i < 6; i++) g.box(0.36, 0.52, 0.02, 0, -(i + 1) * 0.5, Math.sin(i * 0.9) * 0.05, C.rotstift, { rx: Math.cos(i * 0.9) * 0.09, snow: 0 });
        for (const s of [-1, 1]) falten(g, [[[s * 0.18, -2.98, 0.0], [0, -2.98, 0.0], [s * 0.18, -3.4, 0.03]]], C.rotstift);
      },
    },
  ],
  pose: ({ wind = 0.15, zeit = 0 }) => ({
    baendchen: { rx: -wind * 0.5 - Math.sin(zeit * 1.9) * 0.1 * wind, rz: Math.sin(zeit * 1.3) * (0.02 + wind * 0.12) },
  }),
  lamps: [
    { x: 0, y: 2.6, z: 5.4, r: 6.5, color: C.warm, power: 0.9 },
    { x: -4.4, y: 2.2, z: 5.8, r: 4.5, color: C.warm, power: 0.4 }, { x: 4.4, y: 2.2, z: 5.6, r: 4.5, color: C.warm, power: 0.4 },
  ],
  windows: [
    ...[-0.9, 2.4].map((x, i) => windowAt(x, 5.4, SAAL.hinten - 0.18, Math.PI, 1, 1.2, i ? KIND.leser : KIND.regal)),
    windowAt(0.75, 7.3, SAAL.hinten - 0.18, Math.PI, 0.9, 1.1, KIND.bogen),
  ],
  signs: [
    { text: 'Bibliothek Stille Auflage *', w: 5.6, h: 0.56, o: { bg: '#6b222b', fg: '#f0cf84', font: '"Old Standard TT", serif', px: 110 }, at: [0, 3.5, V + 0.17], ry: 0 },
    { text: '* 2., leise verbesserte Auflage. Br. F.', w: 2.5, h: 0.2, o: { bg: '#f3e7cb', fg: '#2d3a4e', font: '"Old Standard TT", serif', border: '', px: 190 }, at: [2.75, F + 0.14, V + 0.24], ry: 0 },
    { text: 'Rückgabe\n(auch ungelesen)', w: 0.8, h: 0.34, o: { bg: '#f3e7cb', fg: '#2f5b8d', border: '', px: 190 }, at: [4.705, 0.58, 6.115], ry: -0.12 },
    { text: 'Bitte leise.*\n* Berichtigt: sehr leise.', w: 1.35, h: 0.42, o: { bg: '#f3e7cb', fg: '#8f2f38', px: 170 }, at: [-2.5, F + 0.27, V + 0.23], ry: 0 },
  ],
  smokes: [[SCHLOT.x, 12.4, SCHLOT.z]],
};

/** Der Lesesaal hinter der offenen Front: Bücher, Möbel, Rollleiter, Feuer und Uhr. Steht genau auf `bibliothek`. */
export const saal: Model<BibliothekState> = {
  name: 'Lesesaal',
  area: { x0: -SAAL.x, x1: SAAL.x, z0: SAAL.hinten, z1: SAAL.vorn, top: DACH.first },
  base: () => {},
  detail: (g) => { for (const n of saalNah) n(g); },
  parts: [
    { name: 'leiter', at: [0, SAAL.galerie + 0.14, -3.28], draw: (g) => { g.glow = -0.1; leiter(g, 3.5, 0.62); for (const s of [-0.19, 0.19]) g.cyl(0.05, 0.05, 0.04, s, 0.02, 0.62, C.messing, { rz: Math.PI / 2, snow: 0 }, 8); g.glow = 0; } },
    { name: 'flamme', at: FEUER, draw: FLAMME },
    { name: 'stunde', at: UHR, draw: (g) => void g.box(0.035, 0.17, 0.012, 0, -0.02, 0, C.tinte, DRY) },
    { name: 'minute', at: [UHR[0], UHR[1], UHR[2] + 0.014], draw: (g) => void g.box(0.022, 0.25, 0.012, 0, -0.02, 0, C.rotstift, DRY) },
  ],
  pose: ({ stunde, leiter: l = 0.7, zeit = 0 }) => ({
    leiter: { x: lerp(-1.9, 1.9, clamp(l)) },
    flamme: { sy: 1 + Math.sin(zeit * 7.3) * 0.12 + Math.sin(zeit * 11.9) * 0.08, sx: 1 + Math.sin(zeit * 5.1 + 1) * 0.07 },
    stunde: { rz: (-(stunde % 12) / 12) * TAU },
    minute: { rz: -(stunde % 1) * TAU },
  }),
  // Das Feuer steht vorn: Es brennt auch bei Stromausfall.
  lamps: [
    { x: KAMIN.x, y: 1, z: -2.2, r: 4.5, color: 0xff8a3c, power: 1 },
    { x: 0.5, y: 1.4, z: 0, r: 7.5, color: C.warm, power: 1.1 },
    { x: 3.5, y: 1.6, z: 1.9, r: 4, color: C.warm, power: 0.7 },
  ],
  windows: [], signs: [], smokes: [],
};
/** `saal.detail` in Häppchen */
export const saalNah: readonly ((g: Geo) => void)[] = SAALNAH.map((n) => (g: Geo) => n(g, DACH));

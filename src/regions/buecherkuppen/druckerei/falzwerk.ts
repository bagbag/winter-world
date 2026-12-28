import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { HOCH, blatt, blattTitel } from './blatt.ts';
import { C, DRY, HOLZ, METALL, SEITE, type P2, feld, platte, tisch, walze } from './kit.ts';
import { BAHN_BREITE, FALZ_TIEFE } from './presse.ts';

/*
 * Falzwerk mit Auslage. Hinten kommt die Bahn herein, das Messer schlägt je Seite einmal, rechts laufen fertige
 * Zeitungen heraus und legen sich auf den Stapelsenker. Er sinkt mit dem Stapel, die Oberkante bleibt auf Bandhöhe.
 */
const HALB = BAHN_BREITE / 2 + 0.2, BAND = 0.55, TAKT = 0.75, STUECK = 7, START = HALB - 0.42;
/** Mitte des Stapels, lokal */
export const STAPEL_X = START + TAKT * STUECK;
const ENDE = STAPEL_X - 0.42, HOEHE = 0.48, DICK = 0.04, MESSER = 1.3, HUB = 0.13;
const LANG = 0.62, BREIT = LANG / HOCH;

/** Gefaltete Zeitung, liegend, Unterkante bei y = 0 */
export const zeitung = (g: Geo, x: number, y: number, z: number, stufe: 0 | 1 | 2, ry = 0): void => g.at(x, y, z, ry, () => {
  // Kopf zeigt nach −x, gelesen wird von +x aus: So liegt sie quer auf dem Band.
  g.box(LANG, DICK, BREIT, 0, 0, 0, C.druckHell, DRY);
  blatt(g, tisch(-LANG / 2, DICK, BREIT / 2, SEITE), 0, 0, BREIT, { stufe, titelseite: true, aufmacher: 'auge' });
});
/** Titelschrift zu `zeitung` der Stufe 2 */
const zeitungTitel = (g: Geo, x: number): void => g.at(x, 0, 0, 0, () => blattTitel(g, tisch(-LANG / 2, DICK, BREIT / 2, SEITE), 0, 0, BREIT));

export type FalzwerkState = { readonly run: number; /** Füllung des Stapelsenkers 0…1; bei 1 ist ein Bündel fertig, dann auf 0 setzen. */ readonly stapel: number };

export const falzwerk: Model<FalzwerkState> = {
  name: 'Falzwerk mit Auslage',
  area: { x0: -HALB - 0.2, x1: STAPEL_X + 0.6, z0: -FALZ_TIEFE / 2, z1: 1, top: 2 },
  base: (g) => {
    const t = FALZ_TIEFE / 2;
    // Gehäuse mit Einlauf hinten; oben ein Schlitz für das Messer
    g.box(HALB * 2, 0.42, FALZ_TIEFE, 0, 0, 0, C.gruen, DRY);
    for (const s of [-1, 1]) g.box(0.14, 0.6, FALZ_TIEFE, s * (HALB - 0.07), 0.42, 0, C.gruen, DRY);
    g.box(HALB * 2, 0.6, 0.08, 0, 0.42, t - 0.04, C.gruen, DRY);
    for (const s of [-1, 1]) g.box(HALB * 2 + 0.06, 0.07, t - 0.05, 0, 1.02, s * (t + 0.05) / 2, C.gruenDunkel, DRY);
    for (const s of [-1, 1]) g.box(0.16, 0.95, 0.2, s * (HALB + 0.02), 0.95, 0, C.gruenDunkel, DRY);
    // Band
    g.box(ENDE - HALB, 0.05, 0.62, (ENDE + HALB) / 2, BAND - 0.06, 0, C.eisen, METALL);
    for (const s of [-1, 1]) g.box(ENDE - HALB, 0.14, 0.05, (ENDE + HALB) / 2, BAND - 0.14, s * 0.34, C.gruen, DRY);
    for (let x = HALB + 0.7; x < ENDE; x += 1.5) for (const s of [-1, 1]) g.box(0.08, BAND - 0.1, 0.08, x, 0, s * 0.3, C.gruenDunkel, DRY);
    // Führung des Senkers
    for (const s of [-1, 1]) g.box(0.07, 0.72, 0.07, STAPEL_X + LANG / 2 + 0.07, 0, s * 0.2, C.stahl, METALL);
  },
  detail: (g) => {
    const t = FALZ_TIEFE / 2;
    // Falztrichter: zwei blanke Bleche, die das Papier zur Mitte zwingen
    const kite: P2[] = [[-0.5, 0.42], [0.5, 0.42], [0.07, 0], [-0.07, 0]];
    for (const x of [-0.85, 0.85]) {
      platte(g, kite, 0.03, x, 1.09, 0.22, C.stahl, { ...METALL, rx: 0.28 });
      for (const s of [-1, 1]) walze(g, 0.04, 0.5, x + s * 0.36, 1.13, 0.33, C.messing, METALL, 7);
    }
    // Schild: Bogen, Falz, Zeitung – ohne Worte
    const f = (x: number, y: number, h: number) => [x - 0.95, 0.9 - y, t + 0.005 + h] as const;
    feld(g, f, 0, 0, 1.9, 0.62, C.messing, 0.5);
    feld(g, f, 0.03, 0.03, 1.84, 0.56, C.gruenDunkel, 1);
    feld(g, f, 0.16, 0.08, 0.33, 0.33 * HOCH, C.druckHell, 2);
    blatt(g, (x, y, h) => f(x, y, h + 0.016), 0.16, 0.08, 0.33, { stufe: 1, titelseite: true });
    for (const x of [0.62, 1.22]) feld(g, f, x, 0.29, 0.14, 0.04, C.messing, 2);
    feld(g, f, 0.86, 0.1, 0.25, 0.4, C.druckHell, 2);
    feld(g, f, 0.98, 0.1, 0.012, 0.4, C.satz, 3);
    feld(g, f, 1.48, 0.17, 0.27, 0.26, C.druckHell, 2);
    feld(g, f, 1.51, 0.2, 0.21, 0.05, C.tinte, 3);
    for (let i = 0; i < 9; i++) for (const y of [0.1, 0.98]) g.ball(0.03, -HALB + 0.12 + i * ((HALB * 2 - 0.24) / 8), y, t + 0.005, C.stahl, METALL, 5);
    // Rollen des Bands und Lederlappen am Auswurf
    for (let x = HALB + 0.12; x < ENDE; x += 0.24) g.cyl(0.035, 0.035, 0.66, x, BAND - 0.37, 0, C.stahl, { ...METALL, rx: Math.PI / 2 }, 6);
    for (let i = 0; i < 5; i++) g.box(0.02, 0.24, 0.11, HALB + 0.02, BAND + 0.08, -0.26 + i * 0.13, C.holzDunkel, { ...HOLZ, rz: 0.35 });
    // Ein Blatt ist danebengefallen
    g.box(0.44, 0.012, 0.6, 2.7, 0.012, 0.62, C.druckHell, { ry: 0.5, snow: 0 });
    g.ball(0.11, 3.5, 0.09, 0.55, C.druckHell, DRY, 5);
    g.ball(0.09, 3.75, 0.08, 0.72, C.druck, DRY, 5);
  },
  parts: [
    {
      name: 'messer', at: [0, MESSER, 0],
      draw: (g) => {
        g.box(HALB * 2 - 0.36, 0.12, 0.09, 0, 0, 0, 0xb5342f, DRY);
        const p: P2[] = [[-HALB + 0.3, 0], [HALB - 0.3, 0]];
        for (let i = 40; i >= 0; i--) p.push([-HALB + 0.3 + (i / 40) * (HALB * 2 - 0.6), i % 2 ? -0.3 : -0.24]);
        platte(g, p.reverse(), 0.025, 0, 0.02, -0.012, C.stahl);
        for (const s of [-1, 1]) g.box(0.09, 0.446, 0.06, s * (HALB - 0.17), -0.006, 0, C.stahl, METALL);
      },
    },
    {
      name: 'exzenter', at: [0, MESSER + 0.42, 0],
      draw: (g) => {
        for (const s of [-1, 1]) {
          walze(g, 0.26, 0.07, s * (HALB + 0.14), 0, 0, 0xb5342f, DRY, 18);
          walze(g, 0.05, 0.1, s * (HALB + 0.18), HUB, 0, C.messing, METALL, 8);
          g.box(0.075, 0.05, 0.4, s * (HALB + 0.15), -0.025, 0, C.messing, METALL);
        }
        walze(g, 0.035, HALB * 2 + 0.3, 0, 0, 0, C.stahl, METALL, 8);
      },
    },
    { name: 'zeitungen', at: [0, BAND - 0.008, 0], draw: (g) => { for (let i = 0; i < STUECK; i++) zeitung(g, START + i * TAKT, 0, 0, i > 0 ? 2 : 1); }, schrift: (g) => { for (let i = 1; i < STUECK; i++) zeitungTitel(g, START + i * TAKT); } },
    {
      // Hängt an seiner Oberkante; `sy` ist die Füllung.
      name: 'stapel', at: [STAPEL_X, BAND - 0.01, 0],
      draw: (g) => {
        g.box(LANG, HOEHE, BREIT, 0, -HOEHE, 0, C.druckHell, DRY);
        for (let i = 1; i < 12; i++) g.box(LANG + 0.012, 0.007, BREIT + 0.012, 0, -i * DICK, 0, C.satz, DRY);
      },
    },
    { name: 'senker', at: [STAPEL_X, BAND - 0.05, 0], draw: (g) => void g.box(LANG + 0.12, 0.04, BREIT + 0.12, 0, 0, 0, C.messing, METALL) },
  ],
  pose: ({ run, stapel }) => {
    const u = run - Math.floor(run), k = Math.min(Math.max(stapel, 0), 1), a = run * TAU;
    return {
      messer: { y: HUB * Math.cos(a) },
      exzenter: { rx: a },
      zeitungen: { x: u * TAKT },
      stapel: { sy: Math.max(k, 0.001), show: k > 0.01 },
      senker: { y: -k * HOEHE - 0.002 },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};

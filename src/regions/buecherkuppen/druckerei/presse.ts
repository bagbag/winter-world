import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { HOCH, blatt, blattTitel } from './blatt.ts';
import { C, DRY, HOLZ, METALL, SEITE, type Flaeche, type P2, feld, kreis, mantel, platte, strich, tisch, walze } from './kit.ts';

/*
 * Rotationspresse. Das Papier läuft von der Rolle hinten über die große Trommel nach vorn, zwischen Trommel und
 * Druckzylinder hindurch, unter dem Zylinder heraus und nach vorn ins Falzwerk. Alle Walzen liegen quer (x).
 * Die Seiten sind auf Trommel und Bahn gleich lang, deshalb passt alles zusammen: `run` zählt Seiten.
 */
const SEITEN_A = 8, SEITEN_B = 6, SPALTEN = 6;
const RA = 1, SEITE_H = (TAU * RA) / SEITEN_A, RB = (SEITE_H * SEITEN_B) / TAU, RR = 0.8, RF = 0.25;
const SEITE_W = SEITE_H / HOCH, WEB = SEITE_W * SPALTEN;
const BAHN_Y = 0.5, SPALT = 0.012;
const A = { y: 2.6, z: -0.7 }, B = { y: BAHN_Y + RB, z: 0 };
B.z = A.z + Math.sqrt((RA + RB + SPALT) ** 2 - (A.y - B.y) ** 2);
const F = { y: B.y + (RB + RF) * 0.8, z: B.z + (RB + RF) * 0.6 }, R = { y: 1.15, z: -2.1 };
const WANGE = WEB / 2 + 0.14;
/** Hier beginnt das Falzwerk; es muss eine Seite tief sein, damit die Bahn darin verschwindet. */
export const FALZ_Z = 1.75, FALZ_TIEFE = SEITE_H + 0.05, BAHN_BREITE = WEB;

/** Zahnkranz neben der Walze */
function zahnrad(g: Geo, r: number, n: number, x: number, turn: number, color: number): void {
  const p: P2[] = [];
  for (let i = 0; i < n; i++) for (const [k, q] of [[-0.25, -0.05], [-0.1, 0.04], [0.1, 0.04], [0.25, -0.05]] as const) {
    const a = turn + ((i + k) / n) * TAU;
    p.push([Math.cos(a) * (r + q), Math.sin(a) * (r + q)]);
  }
  const holes = Array.from({ length: 5 }, (_, i) => kreis(Math.cos((i / 5) * TAU) * r * 0.55, Math.sin((i / 5) * TAU) * r * 0.55, r * 0.19, 9));
  // Die Platte liegt in xy; gedreht zeigt ihr x nach −z.
  platte(g, p, 0.1, x, 0, 0, color, { ry: SEITE, snow: 0 }, holes);
  walze(g, r * 0.2, 0.2, x + 0.06, 0, 0, C.eisen, METALL, 10);
}
/** Gerade Papierbahn zwischen zwei Walzen, außen anliegend */
function bahn(g: Geo): void {
  const dz = A.z - R.z, dy = A.y - R.y, l = Math.hypot(dz, dy), d = [dz / l, dy / l] as const, k = (RR - RA) / l, q = Math.sqrt(1 - k * k);
  const n = [d[0] * k - d[1] * q, d[1] * k + d[0] * q] as const, a = [R.z + n[0] * RR, R.y + n[1] * RR] as const, b = [A.z + n[0] * RA, A.y + n[1] * RA] as const;
  const f: Flaeche = (x, y) => [x, a[1] + (b[1] - a[1]) * y, a[0] + (b[0] - a[0]) * y];
  feld(g, f, -WEB / 2, 0, WEB, 1, C.druck, 0, { snow: 0, back: true });
}

export type PresseState = { /** Gedruckte Seiten, stetig wachsend; 0,8 je Sekunde sieht ruhig aus. */ readonly run: number };

/** Eine Seite länger als sichtbar: Der Überstand liegt unter dem Zylinder oder im Falzwerk. */
const BAHN_LANG = FALZ_Z - B.z + SEITE_H;
const papierbahn: Flaeche = (x, y, h) => tisch(-WEB / 2, 0, 0)(x, Math.min(y, BAHN_LANG), h);
export const presse: Model<PresseState> = {
  name: 'Rotationspresse',
  area: { x0: -2.7, x1: 2.3, z0: -3, z1: 2.1, top: 3.75 },
  base: (g) => {
    const side: P2[] = [[2.95, 0], [-1.5, 0], [-1.5, 1.5], [-1.24, 2.3], [-0.5, 2.62], [-0.1, 3.05], [0.1, 3.28], [1.3, 3.28], [1.62, 2.7], [1.95, 1.75], [2.95, 1.6]];
    const eye = [kreis(1.55, 0.75, 0.38, 12), kreis(-0.95, 0.72, 0.24, 10)];
    for (const s of [-1, 1]) platte(g, side, 0.16, s * WANGE + (s < 0 ? -0.16 : 0), 0, 0, C.gruen, { ry: SEITE, snow: 0 }, eye);
    for (const [y, z] of [[0.16, -2.7], [0.16, 0.4], [3.1, -0.05], [0.25, -1]] as const) walze(g, 0.09, WANGE * 2 + 0.2, 0, y, z, C.stahl, METALL, 8);
    bahn(g);
    // Boden der Bahn: liegt unter dem Aufdruck und reicht ins Falzwerk
    feld(g, tisch(-WEB / 2, BAHN_Y - 0.012, B.z), 0, 0, WEB, FALZ_Z - B.z + 0.3, C.druck, 0, { snow: 0, back: true });
    // Farbkasten über der Farbwalze
    platte(g, [[-0.2, 0.34], [0.2, 0.34], [0.14, 0], [-0.08, 0]], WANGE * 2 - 0.1, -WANGE + 0.05, F.y + 0.24, F.z + 0.02, C.gruenDunkel, { ry: SEITE, snow: 0 });
    // Tritt und Schaltpult
    g.box(0.6, 0.3, 1.5, -WANGE - 0.5, 0, 0.2, C.holz, HOLZ);
    g.box(0.42, 1.1, 0.42, -WANGE - 0.46, 0, 1.4, C.gruenDunkel, DRY);
  },
  detail: (g) => {
    for (const s of [-1, 1]) {
      const x = s * (WANGE + 0.17);
      // Lager mit Ölkännchen, Schraubenreihe, Messingrand
      for (const [q, r] of [[A, 0.24], [B, 0.22], [R, 0.2], [F, 0.12]] as const) {
        walze(g, r, 0.1, x, q.y, q.z, C.messing, METALL, 14);
        if (s < 0) walze(g, r * 0.5, 0.16, x, q.y, q.z, C.eisen, METALL, 8);
        g.cyl(0.05, 0.05, 0.12, x, q.y + r, q.z, C.messing, METALL, 7);
      }
      for (let i = 0; i < 8; i++) g.ball(0.035, x - s * 0.005, 0.12, -2.75 + i * 0.58, C.stahl, METALL, 6);
    }
    // Gravurplatte auf der linken Wange, dort ist kein Zahnrad
    const f: Flaeche = (x, y, h) => [-WANGE - 0.17 - h, 1.95 - y, -1.4 + x];
    feld(g, f, 0, 0, 0.6, 0.34, C.messing, 1);
    for (let i = 0; i < 3; i++) feld(g, f, 0.07, 0.07 + i * 0.09, 0.46 - (i % 2) * 0.12, 0.035, C.eisen, 2);
    // Farbe im Kasten, Rakel, Stellschrauben
    g.box(WANGE * 2 - 0.3, 0.02, 0.26, 0, F.y + 0.54, F.z + 0.02, 0x15131a, DRY);
    for (let i = 0; i < 9; i++) {
      const x = -1.44 + i * 0.36;
      g.cyl(0.04, 0.04, 0.1, x, F.y + 0.36, F.z + 0.26, C.messing, { ...METALL, rx: Math.PI / 2 }, 7);
    }
    // Hebel, drei Lampen, Zähler
    const px = -WANGE - 0.46;
    g.box(0.5, 0.06, 0.5, px, 1.1, 1.4, C.messing, METALL);
    for (const [i, c] of [[0, 0xc8302a], [1, 0xf0b93a], [2, 0x3f9a62]] as const) g.ball(0.05, px - 0.14 + i * 0.14, 1.17, 1.52, c, { snow: 0, stuff: 'birne', glow: i === 2 ? 2.2 : 0.3 }, 8);
    g.beam([px, 1.15, 1.3], [px - 0.12, 1.55, 1.24], 0.03, C.stahl, METALL);
    g.ball(0.07, px - 0.12, 1.57, 1.24, 0xc8302a, DRY, 8);
    g.box(0.3, 0.16, 0.02, px, 0.8, 1.62, C.druckHell, DRY);
    for (let i = 0; i < 4; i++) g.box(0.05, 0.1, 0.02, px - 0.1 + i * 0.067, 0.83, 1.635, C.tinte, DRY);
    // Trittleisten, Ölkanne, Lappen
    for (let i = 0; i < 4; i++) g.box(0.6, 0.03, 0.05, -WANGE - 0.5, 0.3, -0.4 + i * 0.4, C.holzDunkel, HOLZ);
    g.cone(0.12, 0.26, -WANGE - 0.55, 0.32, 0.55, C.messing, METALL, 9);
    g.beam([-WANGE - 0.55, 0.52, 0.55], [-WANGE - 0.36, 0.7, 0.55], 0.014, C.messing, METALL);
    g.box(0.24, 0.04, 0.2, -WANGE - 0.5, 0.32, -0.2, 0xb8763c, { ry: 0.5, snow: 0 });
    for (const s of [-1, 1]) g.beam([s * 1.2, 3.1, -0.05], [s * 1.2, 3.7, -0.3], 0.03, C.eisen, METALL);
    walze(g, 0.03, 2.4, 0, 3.7, -0.3, C.eisen, METALL, 6);
  },
  parts: [
    {
      name: 'trommel', at: [0, A.y, A.z],
      draw: (g) => {
        walze(g, RA - 0.014, WEB, 0, 0, 0, C.druck, DRY, 48);
        for (const s of [-1, 1]) walze(g, RA - 0.03, 0.1, s * (WEB / 2 + 0.05), 0, 0, C.stahl, METALL, 32);
        const f = mantel(-WEB / 2, RA);
        for (let i = 0; i < SPALTEN; i++) for (let k = 0; k < SEITEN_A; k++) {
          const front = i % 3 === 1;
          blatt(g, f, i * SEITE_W, k * SEITE_H, SEITE_W, { stufe: front ? 2 : 0, titelseite: front, seed: i * 3 + k, aufmacher: k % 2 ? 'drache' : 'auge' });
        }
        for (let i = 1; i < SPALTEN; i++) for (let k = 0; k < 24; k++) feld(g, f, i * SEITE_W - 0.003, (k * TAU * RA) / 24, 0.006, (TAU * RA) / 24, C.satz, 1);
        zahnrad(g, RA, 32, WANGE + 0.2, 0, C.stahl);
      },
      schrift: (g) => { for (let i = 1; i < SPALTEN; i += 3) for (let k = 0; k < SEITEN_A; k++) blattTitel(g, mantel(-WEB / 2, RA), i * SEITE_W, k * SEITE_H, SEITE_W); },
    },
    {
      name: 'zylinder', at: [0, B.y, B.z],
      draw: (g) => {
        walze(g, RB - 0.008, WEB, 0, 0, 0, C.blei, METALL, 40);
        for (const s of [-1, 1]) walze(g, RB - 0.03, 0.1, s * (WEB / 2 + 0.05), 0, 0, C.stahl, METALL, 28);
        const f = mantel(-WEB / 2, RB);
        for (let i = 0; i < SPALTEN; i++) for (let k = 0; k < SEITEN_B; k++) {
          const x = i * SEITE_W, y = k * SEITE_H;
          feld(g, f, x + 0.03, y + 0.03, SEITE_W - 0.06, SEITE_H - 0.06, C.bleiDunkel, 0.8, { snow: 0, ny: 5 });
          feld(g, f, x + 0.07, y + 0.08, SEITE_W - 0.14, 0.09, 0x17161a, 2.6);
          for (let j = 0; j < 5; j++) for (const c of [0, 1]) if (c || j > 1) feld(g, f, x + 0.07 + c * (SEITE_W / 2 - 0.05), y + 0.24 + j * 0.095, SEITE_W / 2 - 0.09, 0.05, 0x17161a, 2.6);
        }
        zahnrad(g, RB, 24, WANGE + 0.2, 0, C.messing);
      },
    },
    {
      name: 'farbwalze', at: [0, F.y, F.z],
      draw: (g) => {
        walze(g, RF - 0.01, WEB, 0, 0, 0, 0x1a1820, DRY, 18);
        // Glanzlichter verraten die Drehung
        for (let k = 0; k < 6; k++) feld(g, mantel(-WEB / 2 + 0.04, RF), (k % 3) * 0.3, (k * TAU * RF) / 6, WEB - 0.7, 0.03, 0x4b4660, 0.5);
      },
    },
    {
      name: 'rolle', at: [0, R.y, R.z],
      draw: (g) => {
        walze(g, RR, WEB, 0, 0, 0, C.druck, DRY, 32);
        walze(g, 0.09, WANGE * 2, 0, 0, 0, C.eisen, METALL, 8);
        for (const s of [-1, 1]) {
          const f: Flaeche = (x, y, h) => [s * (WEB / 2 + h), y, s * x];
          // Wickelspur und Pappkern
          let p: P2 = [0.2, 0];
          for (let i = 1; i <= 40; i++) {
            const r = 0.2 + (i / 40) * 0.56, a = i * 0.47, q: P2 = [Math.cos(a) * r, Math.sin(a) * r];
            strich(g, f, p, q, 0.02, C.satz, 1);
            p = q;
          }
          walze(g, 0.19, 0.03, s * (WEB / 2 + 0.01), 0, 0, C.karton, DRY, 12);
        }
      },
    },
    {
      name: 'bahn', at: [0, BAHN_Y, B.z - SEITE_H],
      draw: (g) => {
        for (let i = 0; i < SPALTEN; i++) for (let k = 0; k * SEITE_H < BAHN_LANG; k++) blatt(g, papierbahn, i * SEITE_W, k * SEITE_H, SEITE_W, { stufe: i % 3 === 1 ? 2 : 0, titelseite: i % 3 === 1, seed: i * 3 + k });
      },
      schrift: (g) => { for (let i = 1; i < SPALTEN; i += 3) for (let k = 0; k * SEITE_H < BAHN_LANG; k++) blattTitel(g, papierbahn, i * SEITE_W, k * SEITE_H, SEITE_W); },
    },
  ],
  pose: ({ run }) => {
    const s = run * SEITE_H;
    return {
      trommel: { rx: s / RA },
      // Zahn auf Lücke entlang der Verbindung beider Achsen
      zylinder: { rx: GEAR - s / RB },
      farbwalze: { rx: s / RF },
      rolle: { rx: s / RR },
      bahn: { z: (run - Math.floor(run)) * SEITE_H },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};
/** Winkel, bei dem das Zylinderrad mit einer Lücke auf den Zahn der Trommel trifft */
const GEAR = ((): number => {
  // Zahnmitte bei rx = 0 liegt in Richtung −z; rx dreht +y nach +z, also −z nach +y.
  const angle = (dy: number, dz: number): number => Math.atan2(dy, -dz);
  const a = angle(B.y - A.y, B.z - A.z), b = angle(A.y - B.y, A.z - B.z);
  const phase = (a / TAU) * 32;
  // Gegenläufig: Phase des Partners spiegelt sich, plus eine halbe Teilung.
  const want = -(phase - Math.floor(phase)) + 0.5;
  return b - (want / 24) * TAU;
})();

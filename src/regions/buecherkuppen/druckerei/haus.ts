import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { type Motiv, blatt, flieger, motiv } from './blatt.ts';
import { hut, hutNah, SCHILD, schriftband, TRAUFE } from './dach.ts';
import { BODEN as F, C, DRY, SEITE, type Flaeche, type P2, ebene, feld, kreis, platte, rahmen, strich, tisch, vieleck, wand, windowAt } from './kit.ts';
import { buendel, papierrolle } from './kleinteile.ts';
import { letter } from './schrift.ts';

/*
 * Das Haus: ein liegendes Buch als Sockel, darauf links die Redaktion unter einem Briefumschlag, in der Mitte die
 * offene Halle unter dem Papierhut, rechts die Laderampe. Presse und Falzwerk sind eigene Modelle, siehe index.ts.
 */
const X = 4.6, Z = 3.4;
const wandOben = (z: number): number => TRAUFE + 0.3 + z * 0.12;
/** Redaktion */
const R = { x0: -8.5, x1: -4.72, z0: -2.7, z1: 2.5 } as const;
const RM = (R.x0 + R.x1) / 2;
/** Der Umschlag endet vor der Hallenwand. */
const BRIEF = { w: R.x1 - R.x0 + 0.35, l: R.z1 - R.z0 + 0.85, x: RM - 0.2 } as const;
const umschlagY = (z: number): number => 3.5 + z * 0.13;

/** Hängelampe der Redaktion */
const LX = RM - 0.9;

const sockel = (g: Geo): void => {
  g.box(18.3, 0.09, 9, 0, 0, 0.2, C.leinen, DRY);
  g.box(18, F - 0.18, 8.8, 0, 0.09, 0.1, C.druckHell, DRY);
  g.box(18.3, 0.09, 9, 0, F - 0.09, 0.2, C.leinen, { snow: 0.9 });
  // Der Rücken zeigt nach vorn
  g.cyl(F / 2, F / 2, 18.3, 0, F / 2 - 9.15, 4.68, C.leinen, { rz: SEITE, sz: 0.55, snow: 0.7 }, 16);
  // Stufen: zwei dünne Bände vor der Halle
  g.box(4.2, 0.22, 0.7, -0.4, 0, 5.1, C.gruenDunkel, { snow: 0.7 });
};
const halle = (g: Geo): void => {
  g.box(2 * X - 0.1, 0.03, 2 * Z - 0.05, 0, F, 0.02, C.holz, DRY);
  g.box(2 * X, wandOben(-Z) - F, 0.2, 0, F, -Z, C.leinen, DRY);
  // Seitenwände folgen dem gekippten Hut. Links Tür zur Redaktion, rechts der Auslass zur Rampe.
  const wall = (s: number, hole: P2[]) => platte(g, [[-Z, F], [Z, F], [Z, wandOben(-Z)], [-Z, wandOben(Z)]], 0.2, s * X - 0.1, 0, 0, C.leinen, { ry: SEITE, snow: 0 }, [hole]);
  wall(-1, [[0.3, F + 0.01], [1.5, F + 0.01], [1.5, F + 2.1], [0.3, F + 2.1]]);
  wall(1, [[-3, F + 0.01], [-0.9, F + 0.01], [-0.9, F + 2.5], [-3, F + 2.5]]);
  // Vorn tragen zwei Bleilettern das Dach
  for (const s of [-1, 1]) {
    g.box(0.66, wandOben(Z) - F, 0.66, s * X, F, Z - 0.1, C.blei, DRY);
    g.box(0.78, 0.18, 0.78, s * X, F, Z - 0.1, C.bleiDunkel, DRY);
  }
  g.box(2 * X - 0.6, 0.34, 0.3, 0, wandOben(Z) - 0.36, Z - 0.1, C.holzDunkel, DRY);
};
const redaktion = (g: Geo): void => {
  const w = R.x1 - R.x0, d = R.z1 - R.z0, zm = (R.z0 + R.z1) / 2, back = umschlagY(R.z0);
  g.box(w - 0.06, 0.03, d - 0.04, RM, F, zm, C.holzHell, DRY);
  g.box(w - 0.04, back - F, 0.16, RM, F, R.z0, C.karton, DRY);
  platte(g, [[-R.z1, F], [-R.z0, F], [-R.z0, back], [-R.z1, umschlagY(R.z1)]], 0.16, R.x0, 0, 0, C.karton, { ry: SEITE, snow: 0 }, [[[-1.4, F + 1], [0, F + 1], [0, F + 2.2], [-1.4, F + 2.2]]]);
  for (const x of [R.x0 + 0.09, R.x1 - 0.12]) g.box(0.24, umschlagY(R.z1) - F, 0.24, x, F, R.z1 - 0.1, C.holzDunkel, DRY);
  g.box(w, 0.26, 0.2, RM, umschlagY(R.z1) - 0.28, R.z1 - 0.1, C.holzDunkel, DRY);
  // Brüstung: Man darf hineinschauen, aber nicht hineinreden
  g.box(1.3, 0.75, 0.12, R.x0 + 0.8, F, R.z1 - 0.1, C.karton, { snow: 0.6 });
  // Das Dach ist ein Brief mit der Klappe nach oben
  const f = umschlag(), W = BRIEF.w, L = BRIEF.l, a = Math.atan(0.13);
  g.box(W, 0.14, L / Math.cos(a), BRIEF.x, umschlagY(zm), zm, C.druckHell, { rx: -a, snow: 0.5 });
  // Luftpostrand
  const n = 13;
  for (let i = 0; i < n; i++) for (const e of [0, 1]) {
    const c = i % 2 ? 0x35608f : C.siegel, x = (i * W) / n, y = (i * L) / n;
    feld(g, f, x + 0.04, e * (L - 0.24), W / n - 0.08, 0.24, c, 1, { snow: 0.45 });
    feld(g, f, e * (W - 0.24), y + 0.04, 0.24, L / n - 0.08, c, 1.4, { snow: 0.45 });
  }
  strich(g, f, [0.3, 0.3], [W / 2, L * 0.56], 0.07, C.satz, 1.8);
  strich(g, f, [W - 0.3, 0.3], [W / 2, L * 0.56], 0.07, C.satz, 1.8);
  g.at(BRIEF.x, umschlagY(R.z0 - 0.42 + L * 0.56) + 0.13, R.z0 - 0.42 + L * 0.56, 0, () => {
    g.cyl(0.4, 0.44, 0.09, 0, 0, 0, C.siegel, { rx: -a, snow: 0.35 }, 14);
    g.cyl(0.27, 0.27, 0.03, 0, 0.08, 0, 0xbb3a35, { rx: -a, snow: 0.2 }, 14);
  });
  // Ofenrohr
  g.cyl(0.13, 0.13, 1.9, R.x0 + 0.55, back - 0.4, R.z0 + 0.6, C.eisen, DRY, 10);
  g.cone(0.26, 0.2, R.x0 + 0.55, back + 1.58, R.z0 + 0.6, C.eisen, { snow: 0.8 }, 10);
};
const umschlag = (): Flaeche => {
  const a = Math.atan(0.13), { w, l, x } = BRIEF, zm = (R.z0 + R.z1) / 2, c = Math.cos(a), s = Math.sin(a), h = 0.075;
  return ebene([x - w / 2, umschlagY(zm) + 0.07 + h * c - (l / 2) * s, zm - h * s - (l / 2) * c], [1, 0, 0], [0, s, c]);
};
const rampe = (g: Geo): void => {
  // Vordach: eine Doppelseite auf Bleistiften
  const f = vordach();
  feld(g, f, 0, 0, 4.3, 4.2, C.druckHell, 0, { snow: 0.6, nx: 6, back: true });
  for (const [x, z] of [[8.55, -2.5], [8.55, 1.2]] as const) {
    g.cyl(0.11, 0.11, 2.62, x, F + 0.2, z, 0xd8a13a, DRY, 6);
    g.cone(0.11, 0.2, x, F, z, C.holzHell, { rx: Math.PI, snow: 0 }, 6);
    g.cyl(0.115, 0.115, 0.16, x, F + 2.55, z, C.stahl, DRY, 6);
  }
  // Bohlen hinunter zum Weg
  g.box(2, 0.07, 1.7, 10, 0.19, 2, C.holz, { rz: -0.235, snow: 0.6 });
  g.box(0.12, F, 8.7, 9.18, 0, 0.1, C.holzDunkel, { snow: 0.5 });
};
/** Durchhängendes Vordach, x ab Hallenwand, y nach vorn */
const vordach = (): Flaeche => (x, y, h) => [X + 0.1 + x, 3.72 - x * 0.12 - Math.sin((x / 4.3) * Math.PI) * 0.22 + h, -2.75 + y];

const setzkasten = (g: Geo, f: Flaeche, w: number, h: number, nx: number, ny: number, tief: number, seed: number): void => {
  // Gefüllte Fächer: Jede Letter ein Klötzchen, das E liegt am häufigsten
  const r = makeRng(seed), cw = w / nx, ch = h / ny;
  for (let i = 0; i <= nx; i++) feld(g, f, i * cw - 0.015, 0, 0.03, h, C.holzHell, tief);
  for (let j = 0; j <= ny; j++) feld(g, f, 0, j * ch - 0.015, w, 0.03, C.holzHell, tief + 0.6);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const n = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const s = Math.min(cw, ch) * (0.2 + r() * 0.14);
      feld(g, f, i * cw + 0.03 + r() * (cw - s - 0.06), j * ch + 0.03 + r() * (ch - s - 0.06), s, s * (0.8 + r() * 0.5), r() < 0.14 ? C.messing : r() < 0.6 ? C.stahl : C.blei, 1 + k);
    }
  }
};

const halleNah = (g: Geo): void => {
  for (let i = 0; i < 17; i++) g.box(2 * X, 0.005, 0.025, 0, F + 0.03, -3.2 + i * 0.4, C.holzDunkel, DRY);
  // Bleilettern: Kerben, Buchstabe
  for (const s of [-1, 1]) {
    for (const y of [1.2, 1.36, 1.52]) g.box(0.68, 0.05, 0.68, s * X, F + y, Z - 0.1, C.bleiDunkel, DRY);
    g.box(0.6, 1.1, 0.05, s * X, 3.55, Z + 0.22, C.bleiDunkel, DRY);
    letter(g, s < 0 ? 'T' : 'B', s * X - (s < 0 ? 0.24 : 0.27), 3.85, Z + 0.24, 0.8, 0.05, C.stahl);
  }
  // Rückwand innen: der große Setzkasten
  g.box(7.1, 3.3, 0.08, -0.7, F + 0.35, -Z + 0.14, C.holzDunkel, DRY);
  setzkasten(g, wand(-4.2, F + 3.6, -Z + 0.185), 7, 3.2, 16, 7, 7, 11);
  // Kleiner Setztisch, nach vorn gekippt, mit Winkelhaken und Hocker
  g.at(-3.98, F, 1.6, 0, () => {
    for (const x of [-0.42, 0.42]) for (const z of [-0.95, 0.95]) g.box(0.08, 0.95, 0.08, x, 0, z, C.holzDunkel, DRY);
    platte(g, [[-0.5, 0.86], [0.5, 1.12], [0.5, 1.02], [-0.5, 0.76]].map(([x, y]) => [-x!, y!] as const).reverse(), 2.2, 0, 0, -1.1, C.holz);
    // Der Setzer steht rechts davor
    const l = Math.hypot(1, 0.26), k = ebene([-0.47, 1.13, 1.05], [0, 0, -1], [1 / l, -0.26 / l, 0]);
    setzkasten(g, k, 2.1, 0.98, 11, 5, 4, 5);
    g.box(0.1, 0.03, 0.5, 0.2, 0.98, 0.3, C.messing, { rz: -0.25, snow: 0 });
    for (let i = 0; i < 7; i++) g.box(0.08, 0.06, 0.04, 0.2, 1, 0.12 + i * 0.05, C.bleiDunkel, { rz: -0.25, snow: 0 });
  });
  // Umbruchtisch: Hier liegt die Seite von morgen, seitenverkehrt und noch mit Lücke
  g.at(3.05, F, 0.35, 0, () => {
    g.box(1.7, 0.72, 1.2, 0, 0, 0, C.gruenDunkel, DRY);
    for (let i = 0; i < 4; i++) { g.box(1.62, 0.12, 0.02, 0, 0.08 + i * 0.16, 0.6, C.gruen, DRY); g.box(0.3, 0.03, 0.04, 0, 0.14 + i * 0.16, 0.62, C.messing, DRY); }
    g.box(1.86, 0.1, 1.36, 0, 0.72, 0, C.stahl, DRY);
    const f = tisch(-0.42, 0.825, -0.58);
    feld(g, f, 0, 0, 0.84, 1.16, C.bleiDunkel, 1);
    rahmen(g, f, -0.06, -0.06, 0.96, 1.28, 0.06, C.eisen, 4);
    blatt(g, (x, y, h) => f(0.84 - x, y, h), 0.02, 0, 0.8, { stufe: 1, seed: 4 });
    feld(g, f, 0.32, 0.72, 0.46, 0.3, C.holzHell, 2);
    g.cone(0.07, 0.2, 0.68, 0.82, -0.3, C.messing, DRY, 8);
    g.box(0.26, 0.09, 0.14, 0.68, 0.82, 0.25, C.holz, { ry: 0.4, snow: 0 });
    g.box(0.05, 0.06, 0.3, 0.72, 0.9, 0.27, C.holzDunkel, { ry: 0.4, snow: 0 });
    g.box(0.44, 0.012, 0.6, -0.66, 0.82, 0.1, C.druckHell, { ry: 0.12, snow: 0 });
  });
  // Bleiofen in der Ecke
  g.at(3.75, F, -2.6, 0, () => {
    g.cyl(0.45, 0.5, 0.8, 0, 0, 0, C.eisen, DRY, 12);
    g.box(0.36, 0.26, 0.06, 0, 0.18, 0.47, 0xff8a3a, { glow: 1.6, snow: 0 });
    for (const x of [-0.1, 0, 0.1]) g.box(0.03, 0.29, 0.08, x, 0.165, 0.47, C.eisen, DRY);
    g.cyl(0.4, 0.3, 0.2, 0, 0.8, 0, C.bleiDunkel, DRY, 12);
    g.cyl(0.35, 0.35, 0.02, 0, 0.97, 0, 0xc9d2d8, { glow: 0.3, snow: 0 }, 12);
    g.beam([0.1, 0.98, 0.1], [0.5, 1.35, 0.3], 0.03, C.eisen, DRY);
    g.cyl(0.1, 0.1, 3, 0, 0.9, -0.36, C.eisen, DRY, 8);
  });
  // Sterne aus alten Ausgaben unter dem Balken
  for (let i = 0; i < 6; i++) {
    const x = -3.5 + i * 1.4, y = 4.62 - (i % 2) * 0.22, r = 0.2;
    g.beam([x, 5.2, Z - 0.1], [x, y + r, Z - 0.1], 0.008, C.schnur, DRY);
    for (const [k, z] of [[0, 0], [0.5, 0.02]] as const) {
      const star: P2[] = Array.from({ length: 10 }, (_, j) => { const a = ((j + k) / 5) * Math.PI + Math.PI / 2, q = j % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
      platte(g, star, 0.016, x, y, Z - 0.1 + z, k ? C.druck : C.druckHell);
    }
    for (let j = 0; j < 3; j++) g.box(0.12 - j * 0.02, 0.014, 0.01, x, y - 0.05 + j * 0.035, Z - 0.056, C.satz, DRY);
  }
  // Vier Papiermützen an Haken, darunter ein Besen
  for (let i = 0; i < 4; i++) {
    const z = -0.7 + i * 0.36;
    g.ball(0.03, X - 0.14, F + 2.2, z, C.messing, DRY, 6);
    platte(g, [[-0.15, -0.24], [0.15, -0.24], [0.15, -0.14], [0, 0], [-0.15, -0.14]], 0.05, X - 0.18, F + 2.2, z, i % 2 ? C.druckHell : C.druck, { ry: SEITE, snow: 0 });
  }
  // Lampenschirme; das Licht selbst ist ein eigenes Teil
  for (const x of [-2.6, 2.6]) {
    g.beam([x, 5, 1.9], [x, 4.16, 1.9], 0.02, C.eisen, DRY);
    g.cone(0.46, 0.32, x, 3.94, 1.9, C.gruen, DRY, 14);
  }
  // Sicherungskasten am rechten Pfeiler: Setzer Blocksatz dreht hier die Sicherung ein (life.ts).
  g.box(0.5, 0.62, 0.14, X, F + 0.62, Z + 0.32, C.gruenDunkel, DRY).box(0.42, 0.05, 0.02, X, F + 1.1, Z + 0.4, C.messing, DRY);
  for (let i = 0; i < 3; i++) g.box(0.07, 0.16, 0.05, X - 0.14 + i * 0.14, F + 0.78, Z + 0.4, C.druckHell, DRY);
  // Außen: Buchecken aus Messing und alte Ausgaben an den Wänden
  for (const s of [-1, 1]) for (const y of [F, wandOben(-Z) - 0.75]) {
    g.box(0.7, 0.7, 0.05, s * (X - 0.3), y, -Z - 0.11, C.messing, DRY);
    g.box(0.05, 0.7, 0.7, s * (X + 0.11), y, -Z + 0.25, C.messing, DRY);
  }
  const hinten = wand(X, wandOben(-Z), -Z - 0.105, Math.PI);
  for (const [x, y, w, s] of [[0.55, 1.1, 1, 3], [3.1, 1.2, 1, 5], [7.8, 1.1, 1, 7]] as const) blatt(g, hinten, x, y, w, { stufe: 1, titelseite: s !== 5, papier: true, seed: s });
  g.box(1.9, 2.4, 0.06, -0.8, F, -Z - 0.12, C.holzDunkel, DRY);
  for (let i = 0; i < 8; i++) g.box(1.8, 0.24, 0.05, -0.8, F + 0.05 + i * 0.29, -Z - 0.15, C.holz, DRY);
  g.box(0.3, 0.07, 0.06, -0.8, F + 0.4, -Z - 0.19, C.messing, DRY);
};

const redaktionNah = (g: Geo): void => {
  // Zettelwand: aus Wurst und Pfote wird unterwegs ein Drache
  const f = wand(R.x0 + 1.15, F + 2.45, R.z0 + 0.09);
  g.box(2.5, 1.45, 0.05, R.x0 + 2.35, F + 1.05, R.z0 + 0.09, C.holzDunkel, DRY);
  const k: Flaeche = (x, y, h) => f(x, y, h + 0.03);
  feld(g, k, 0, 0, 2.4, 1.36, 0xc18f58, 0);
  const note = (x: number, y: number, s: number, m: Motiv | null, seed: number, pin = 0xc8302a) => {
    feld(g, k, x, y, s, s * 1.15, seed % 3 === 1 ? 0xf6e7a8 : C.druckHell, 1 + (seed % 2));
    if (m) motiv(g, k, m, x + s * 0.1, y + s * 0.12, s * 0.8, 3, 0x35506b);
    else for (let i = 0; i < 4; i++) feld(g, k, x + s * 0.12, y + s * (0.24 + i * 0.2), s * (i === 3 ? 0.4 : 0.72), s * 0.06, C.satz, 3);
    vieleck(g, k, kreis(x + s / 2, y + s * 0.07, 0.025, 7), pin, 5);
  };
  note(0.1, 0.12, 0.42, 'wurst', 1);
  note(0.68, 0.3, 0.42, 'pfote', 2);
  note(1.42, 0.12, 0.72, 'drache', 3, C.messing);
  note(0.14, 0.76, 0.4, 'auge', 4);
  note(0.72, 0.86, 0.34, null, 7);
  note(1.2, 0.98, 0.28, null, 8);
  note(1.62, 1, 0.26, 'schnee', 10);
  note(2, 0.98, 0.28, null, 11);
  // Verbindungen in Blau; ein roter Faden wäre hier irreführend
  strich(g, k, [0.31, 0.16], [0.89, 0.34], 0.014, 0x35608f, 6);
  strich(g, k, [0.89, 0.34], [1.78, 0.18], 0.014, 0x35608f, 6);
  // Schreibtisch, von vorn eingesehen
  g.at(RM + 0.35, F, 0.55, 0, () => {
    g.box(2.2, 0.08, 1, 0, 0.72, 0, C.holz, DRY);
    for (const s of [-1, 1]) g.box(0.55, 0.7, 0.85, s * 0.76, 0.02, 0, C.holzDunkel, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.box(0.47, 0.18, 0.02, s * 0.76, 0.08 + i * 0.21, 0.43, C.holz, DRY); g.ball(0.022, s * 0.76, 0.17 + i * 0.21, 0.45, C.messing, DRY, 5); }
    // Schreibmaschine, das Blatt zeigt zu Agathe
    g.box(0.5, 0.1, 0.42, 0, 0.8, 0, C.eisen, DRY);
    g.box(0.46, 0.14, 0.2, 0, 0.88, 0.1, C.gruenDunkel, DRY);
    g.cyl(0.045, 0.045, 0.56, 0, 0.78, 0.12, C.tinte, { rz: SEITE, snow: 0 }, 8);
    g.box(0.34, 0.3, 0.01, 0, 1.03, 0.13, C.druckHell, { rx: 0.25, snow: 0 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) g.cyl(0.02, 0.02, 0.03, -0.16 + i * 0.053 + r * 0.012, 0.9 - r * 0.012, -0.05 - r * 0.055, C.druckHell, DRY, 6);
    // Ablagen: was stimmt, und was gut klingt
    for (const s of [-1, 1]) {
      g.box(0.46, 0.03, 0.4, s * 0.72, 0.8, 0.22, C.messing, DRY);
      g.box(0.46, 0.13, 0.02, s * 0.72, 0.8, 0.42, C.messing, DRY);
      for (const e of [-1, 1]) g.box(0.02, 0.1, 0.4, s * 0.72 + e * 0.22, 0.8, 0.22, C.messing, DRY);
      for (let i = 0; i < (s < 0 ? 1 : 15); i++) g.box(0.34, 0.017, 0.3, s * 0.72 + ((i * 7) % 5) * 0.012 - 0.02, 0.835 + i * 0.019, 0.2, i % 4 === 2 ? 0xf6e7a8 : C.druckHell, { ry: ((i * 5) % 7) * 0.035 - 0.1, snow: 0 });
    }
    // Telefon mit Wählscheibe, Hörer ist ein Teil
    g.box(0.34, 0.13, 0.26, -0.74, 0.8, -0.24, C.tinte, DRY);
    g.box(0.2, 0.1, 0.14, -0.74, 0.92, -0.26, C.tinte, DRY);
    g.cyl(0.08, 0.08, 0.02, -0.74, 0.93, -0.13, C.druckHell, { rx: 0.9, snow: 0 }, 12);
    // Leselampe, Tasse, Bleistifte
    g.cyl(0.11, 0.13, 0.03, 0.52, 0.8, -0.3, C.messing, DRY, 12);
    g.beam([0.52, 0.8, -0.3], [0.52, 1.22, -0.3], 0.018, C.messing, DRY);
    g.box(0.36, 0.11, 0.17, 0.52, 1.2, -0.26, C.gruen, DRY);
    g.cyl(0.055, 0.045, 0.1, 0.3, 0.8, 0.3, C.siegel, DRY, 10);
    g.cyl(0.05, 0.05, 0.12, 0.9, 0.8, -0.3, C.stahl, DRY, 9);
    for (let i = 0; i < 4; i++) g.beam([0.9, 0.85, -0.3], [0.86 + i * 0.03, 1.05, -0.33 + (i % 2) * 0.05], 0.01, i % 2 ? 0xd8a13a : 0x35608f, DRY);
  });
  // Stuhl, Papierkorb
  g.at(RM + 0.35, F, -0.55, 0, () => {
    g.cyl(0.26, 0.26, 0.07, 0, 0.45, 0, C.leinen, DRY, 14);
    g.cyl(0.04, 0.04, 0.45, 0, 0, 0, C.eisen, DRY, 7);
    for (let i = 0; i < 4; i++) g.beam([0, 0.08, 0], [Math.cos(i * 1.57) * 0.27, 0.03, Math.sin(i * 1.57) * 0.27], 0.022, C.eisen, DRY);
    g.box(0.42, 0.4, 0.05, 0, 0.62, -0.26, C.leinen, DRY);
  });
  // Der Papierkorb steht hinten, vorn geht Agathe zu ihrem Stuhl.
  const [KX, KZ] = [R.x0 + 0.36, -1.25];
  g.cyl(0.2, 0.15, 0.36, KX, F + 0.03, KZ, C.stahl, DRY, 10);
  for (let i = 0; i < 9; i++) g.ball(0.085, KX + Math.abs(Math.cos(i * 2.4)) * (i < 5 ? 0.09 : 0.32), i < 5 ? F + 0.4 + (i % 2) * 0.07 : F + 0.1, KZ + Math.sin(i * 2.4) * (i < 5 ? 0.09 : 0.32), i % 2 ? C.druckHell : C.druck, DRY, 5);
  // Ofen und Liege für den Vormittagsschlaf: zugedeckt wird mit der Ausgabe von gestern
  g.at(R.x0 + 0.55, F, R.z0 + 0.6, 0, () => {
    g.cyl(0.27, 0.3, 0.85, 0, 0.1, 0, C.eisen, DRY, 12);
    g.box(0.22, 0.2, 0.04, 0, 0.35, 0.28, 0xff8a3a, { glow: 1.5, snow: 0 });
    g.cyl(0.13, 0.13, 2.2, 0, 0.9, 0, C.eisen, DRY, 10);
  });
  g.at(R.x1 - 0.62, F, -1.75, 0, () => {
    g.box(0.85, 0.3, 1.6, 0, 0.12, 0, C.holzDunkel, DRY);
    g.box(0.8, 0.14, 1.55, 0, 0.4, 0, C.gruen, DRY);
    g.ball(0.24, 0, 0.6, -0.55, C.druckHell, { sy: 0.45, sx: 1.3, snow: 0 }, 9);
    blatt(g, tisch(-0.4, 0.55, -0.32), 0, 0, 0.8, { stufe: 1, titelseite: true, papier: true });
  });
  // Kranz am Balken
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.ball(0.085, RM + Math.cos(a) * 0.26, umschlagY(R.z1) - 0.2 + Math.sin(a) * 0.26, R.z1 + 0.05, i % 2 ? 0x2c5a35 : 0x3a7044, { snow: 0.5 }, 5); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; g.ball(0.035, RM + Math.cos(a) * 0.26, umschlagY(R.z1) - 0.2 + Math.sin(a) * 0.26, R.z1 + 0.13, 0xc8302a, DRY, 6); }
  for (const s of [-1, 1]) g.box(0.2, 0.09, 0.05, RM + s * 0.1, umschlagY(R.z1) - 0.51, R.z1 + 0.12, 0xc8302a, { rz: s * 0.35, snow: 0.2 });
  // Schiebetür zur Halle, Fensterrahmen links, Kiste mit Lupes Fliegern
  for (const z of [-0.24, -1.56]) g.box(0.14, 2.15, 0.1, -X - 0.06, F, z, C.holzHell, DRY);
  g.box(0.14, 0.12, 1.44, -X - 0.06, F + 2.1, -0.9, C.holzHell, DRY);
  for (const y of [F + 1, F + 2.14]) g.box(0.25, 0.09, 1.56, R.x0 + 0.05, y, 0.7, C.holzHell, { snow: 0.6 });
  for (const z of [0, 0.7, 1.4]) g.box(0.12, 1.2, 0.07, R.x0 + 0.08, F + 1, z, C.holzHell, DRY);
  g.at(R.x1 - 0.55, F, 1.8, -0.15, () => {
    g.box(0.75, 0.42, 0.6, 0, 0, 0, C.holzHell, DRY);
    for (let i = 0; i < 7; i++) flieger(g, -0.22 + (i % 3) * 0.2, 0.42 + (i % 2) * 0.05, -0.15 + Math.floor(i / 3) * 0.15, i * 1.3, -0.5 - (i % 3) * 0.3, 0.32);
  });
  // Hängelampe
  g.beam([LX, 3.6, 1.6], [LX, 3.3, 1.6], 0.018, C.eisen, DRY);
  g.cone(0.36, 0.24, LX, 3.08, 1.6, C.leinen, DRY, 12);
  // Rückseite: zwei alte Titelseiten hinter Glas
  for (const x of [0.5, 2.1]) blatt(g, wand(R.x1, umschlagY(R.z0), R.z0 - 0.085, Math.PI), x, 0.6, 1.15, { stufe: 1, titelseite: true, papier: true, seed: 3 + x });
  // Briefmarke auf dem Umschlag, mit Zacken und Poststempel
  const u = umschlag();
  feld(g, u, 3.35, 4.7, 0.62, 0.76, C.druckHell, 2, { snow: 0.3 });
  feld(g, u, 3.4, 4.75, 0.52, 0.66, C.siegel, 3, { snow: 0.3 });
  motiv(g, u, 'berg', 3.44, 4.82, 0.44, 4, C.druckHell);
  for (let i = 0; i < 4; i++) feld(g, u, 0.7, 4.55 + i * 0.26, i === 3 ? 0.8 : 1.5, 0.08, C.schild, 2, { snow: 0.3 });
};

const rampeNah = (g: Geo): void => {
  // Paletten: Bündel fertig verschnürt, daneben Rollen aus der Mühle
  g.at(6.1, F, -1.6, 0.04, () => {
    for (const z of [-0.5, 0, 0.5]) g.box(1.7, 0.07, 0.16, 0, 0, z, C.holz, DRY);
    for (let i = 0; i < 5; i++) g.box(0.26, 0.05, 1.25, -0.7 + i * 0.35, 0.07, 0, C.holzHell, DRY);
    for (const [x, y, r] of [[-0.42, 0.12, 0.03], [0.34, 0.12, -0.05], [-0.4, 0.49, -0.06], [0.36, 0.49, 0.04], [-0.02, 0.86, 0.3]] as const) g.at(x, y, 0, r, () => buendel(g, y > 0.4 ? 2 : 1));
  });
  g.at(7.75, F, -1.9, 0.4, () => papierrolle(g, 2));
  g.at(7.5, F, -0.65, 1.1, () => papierrolle(g, 2));
  // Vordach bedruckt
  const f = vordach();
  blatt(g, (x, y, h) => f(0.35 + y * 0.86, 3.95 - x, h + 0.05), 0.1, 0.1, 1.75, { stufe: 1, seed: 1 });
  blatt(g, (x, y, h) => f(0.35 + y * 0.86, 3.95 - x, h + 0.05), 2.05, 0.1, 1.75, { stufe: 1, seed: 2 });
  // Interviewplatz: zwei Hocker, Kiste, Block, Tasse, die jemand vergessen hat
  for (const [x, z] of [[7.35, 2.35], [8.55, 2.35]] as const) {
    g.cyl(0.22, 0.22, 0.06, x, F + 0.42, z, C.holzHell, { snow: 0.5 }, 12);
    for (let i = 0; i < 3; i++) g.beam([x, F + 0.42, z], [x + Math.cos(i * 2.1) * 0.2, F, z + Math.sin(i * 2.1) * 0.2], 0.025, C.holzDunkel, DRY);
  }
  g.box(0.5, 0.5, 0.5, 7.95, F, 2.05, C.holz, { snow: 0.4 });
  g.box(0.24, 0.03, 0.32, 7.9, F + 0.5, 2.06, C.druckHell, { ry: 0.3, snow: 0 });
  g.cyl(0.05, 0.045, 0.1, 8.1, F + 0.5, 1.92, 0x35608f, DRY, 9);
  // Leisten auf den Bohlen, Prellhölzer, Kordel
  for (let i = 0; i < 6; i++) g.box(0.05, 0.04, 1.73, 9.22 + i * 0.31, 0.415 - i * 0.0725, 2, C.holzDunkel, { rz: -0.235, snow: 0.4 });
  for (const z of [-3, -1, 0.6, 3.6]) g.box(0.14, 0.3, 0.3, 9.28, 0.08, z, C.eisen, { snow: 0.4 });
  for (const z of [-1.4, -1, 0.0]) g.box(0.09, 0.3, 0.02, X + 0.2, F + 1.6, z, C.leinenDunkel, DRY);
  // Leuchte über dem Auslass
  g.beam([X + 0.1, F + 2.85, 1.95], [X + 0.5, F + 2.85, 1.95], 0.03, C.eisen, DRY);
  g.cone(0.24, 0.17, X + 0.5, F + 2.68, 1.95, C.gruen, DRY, 12);
  g.ball(0.08, X + 0.5, F + 2.68, 1.95, C.licht, { glow: 2.4, snow: 0 }, 8);
  for (const s of [-1, 1]) g.box(0.26, 2.55, 0.1, X, F, 1.95 + s * 1.09, C.holzHell, DRY);
  g.box(0.26, 0.12, 2.28, X, F + 2.5, 1.95, C.holzHell, DRY);
};

export type HausState = {
  /** Halle und Redaktion beleuchtet: ab 3 Uhr, solange gearbeitet wird */
  readonly licht: boolean;
  /** Läuten des Telefons, 0 bei Ruhe; steigt je Doppelton um 1 */
  readonly klingeln: number;
  /** Unter der Ausgabe von gestern schläft jemand; Atemzug 0…1 */
  readonly schlaf?: number | null;
};
/** `haus.detail` in Häppchen, die beim Heranfahren nicht ruckeln */
export const hausNah: readonly ((g: Geo) => void)[] = [halleNah, redaktionNah, (g) => {
  hutNah(g);
  rampeNah(g);
  // Schneewehen am Buchrand
  for (const [x, z, r] of [[-9.1, 3.2, 0.7], [-3.6, 5, 0.45], [2.4, 5.05, 0.5], [9, 4.4, 0.65], [-9, -4.1, 0.8], [3.4, -4.3, 0.7]] as const) g.ball(r, x, 0, z, C.schnee, { sy: 0.45, sx: 1.5 }, 9);
  // Rücken des Sockels: Goldlinien
  for (const x of [-8.6, -8.4, 8.4, 8.6]) g.cyl(F / 2 + 0.012, F / 2 + 0.012, 0.06, x, F / 2 - 0.03, 4.68, C.messing, { rz: SEITE, sz: 0.57, snow: 0.3 }, 16);
  for (const y of [0.13, 0.2, 0.27]) g.box(0.012, 0.012, 8.6, 9.004, y, 0.1, C.satz, DRY);
  for (const y of [0.13, 0.2, 0.27]) g.box(18.01, 0.012, 0.012, 0, y, -4.302, C.satz, DRY);
}];
export const haus: Model<HausState> = {
  name: 'Druckerei des Tischrand-Boten',
  area: { x0: -10.2, x1: 11, z0: -5, z1: 5.6, top: 9.8 },
  base: (g) => {
    sockel(g);
    halle(g);
    redaktion(g);
    rampe(g);
    hut(g);
    schriftband(g);
  },
  detail: (g) => { for (const n of hausNah) n(g); },
  parts: [
    {
      name: 'licht', at: [0, 0, 0],
      draw: (g) => {
        for (const x of [-2.6, 2.6]) g.ball(0.13, x, 3.87, 1.9, C.licht, { glow: 2.8, snow: 0 }, 10);
        g.ball(0.1, LX, 3.03, 1.6, C.licht, { glow: 2.6, snow: 0 }, 9);
        g.box(0.3, 0.02, 0.12, RM + 0.87, F + 1.19, 0.29, C.licht, { glow: 2.4, snow: 0 });
      },
    },
    {
      name: 'hoerer', at: [RM - 0.39, F + 1.05, 0.29],
      draw: (g) => {
        g.box(0.3, 0.045, 0.06, 0, 0.02, 0, C.tinte, DRY);
        for (const s of [-1, 1]) g.cyl(0.05, 0.06, 0.07, s * 0.15, -0.03, 0, C.tinte, DRY, 9);
      },
    },
    {
      // Agathe auf der Liege: ein Haarschopf auf dem Kissen, der Rest ist Zeitung.
      name: 'schlaf', at: [R.x1 - 0.62, F + 0.54, -1.75],
      draw: (g) => {
        g.ball(0.17, 0, 0.17, -0.5, 0x231a17, DRY, 10).ball(0.12, 0, 0.2, -0.38, 0xf0c8a8, DRY, 8);
        g.ball(0.3, 0, 0.02, 0.1, C.druckHell, { sx: 1.05, sy: 0.85, sz: 1.75, snow: 0 }, 12);
        for (let i = 0; i < 5; i++) g.box(0.34 - (i % 2) * 0.08, 0.012, 0.03, 0, 0.262 - Math.abs(i - 2) * 0.012, -0.08 + i * 0.09, C.satz, DRY);
      },
    },
  ],
  pose: ({ licht, klingeln, schlaf = null }) => {
    const u = klingeln - Math.floor(klingeln), k = klingeln > 0 && u < 0.6 ? Math.abs(Math.sin(u * Math.PI * 20)) : 0;
    return { licht: { show: licht }, hoerer: { y: k * 0.035, rz: k ? Math.sin(u * Math.PI * 40) * 0.08 : 0 }, schlaf: { show: schlaf !== null, sy: 1 + (schlaf ?? 0) * 0.1 } };
  },
  // Die ersten vier gehören zum Arbeitslicht (`ARBEITSLICHT`), der Rest brennt jede Nacht.
  lamps: [
    { x: -2.4, y: 3.9, z: 1.7, r: 5.5, color: C.warm, power: 0.9 }, { x: 2.4, y: 3.9, z: 1.7, r: 5.5, color: C.warm, power: 0.9 },
    { x: RM, y: 2.7, z: 0.6, r: 4, color: C.warm, power: 0.95 }, { x: -0.5, y: 3, z: 6, r: 6.5, color: C.warm, power: 0.55 },
    { x: -2.5, y: SCHILD.y, z: 5.2, r: 4.5, color: C.licht, power: 0.3 }, { x: 2.5, y: SCHILD.y, z: 5.2, r: 4.5, color: C.licht, power: 0.3 },
    { x: 5.9, y: 3.1, z: 2, r: 4, color: C.warm, power: 0.65 },
  ],
  windows: [
    windowAt(-2.45, F + 2.3, -Z - 0.11, Math.PI, 1, 1.2, KIND.regal), windowAt(2.2, F + 2.3, -Z - 0.11, Math.PI, 1, 1.2, KIND.regal),
  ],
  signs: [
    { text: 'Kurz gefasst, Band 1 bis 40', w: 3.1, h: 0.24, o: { bg: '#4a2936', fg: '#e8bd62', px: 110, font: '"Old Standard TT", serif' }, at: [-4.2, F / 2, 4.812], ry: 0 },
    { text: 'stimmt', w: 0.42, h: 0.11, o: { bg: '#eceade', fg: '#23201b', border: '', px: 380 }, at: [RM - 0.37, F + 0.865, 0.985], ry: 0 },
    { text: 'klingt gut', w: 0.42, h: 0.11, o: { bg: '#eceade', fg: '#23201b', border: '', px: 380 }, at: [RM + 1.07, F + 0.865, 0.985], ry: 0 },
  ],
  smokes: [[R.x0 + 0.55, umschlagY(R.z0) + 1.9, R.z0 + 0.6]],
};
/** So viele Lampen von `haus.lamps`, vom Anfang gezählt, hängen an `HausState.licht`. */
export const ARBEITSLICHT = 4;

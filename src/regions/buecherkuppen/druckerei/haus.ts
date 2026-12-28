import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { kranz, schleife } from '../../einrichtung.ts';
import type { Model } from '../../model.ts';
import { blatt, motiv } from './blatt.ts';
import { hut, hutNah, SCHILD, schriftband, schriftbandTitel, TRAUFE } from './dach.ts';
import { BODEN as F, C, DRY, SEITE, type Flaeche, type P2, ebene, feld, platte, strich, wand, windowAt } from './kit.ts';
import { buendel, buendelTitel, papierrolle } from './kleinteile.ts';
import { breite, initialen, letter } from './schrift.ts';
export type { HausState } from './innen.ts';

/*
 * Das Haus: ein liegendes Buch als Sockel, darauf links die Redaktion unter einem Briefumschlag, in der Mitte die
 * offene Halle unter dem Papierhut, rechts die Laderampe. Presse und Falzwerk sind eigene Modelle, siehe index.ts.
 */
/** Halbe Maße der Halle, Mitte der Wände */
export const X = 4.6, Z = 3.4;
export const wandOben = (z: number): number => TRAUFE + 0.3 + z * 0.12;
/** Redaktion */
export const R = { x0: -8.5, x1: -4.72, z0: -2.7, z1: 2.5 } as const;
export const RM = (R.x0 + R.x1) / 2;
/** Der Umschlag endet vor der Hallenwand. */
const BRIEF = { w: R.x1 - R.x0 + 0.35, l: R.z1 - R.z0 + 0.85, x: RM - 0.2 } as const;
export const umschlagY = (z: number): number => 3.5 + z * 0.13;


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
  const w = R.x1 - R.x0, zm = (R.z0 + R.z1) / 2, back = umschlagY(R.z0);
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
  g.box(0.12, F - 0.006, 8.7, 9.18, 0, 0.1, C.holzDunkel, { snow: 0.5 });
  // Zwei Hocker für Interviews
  for (const [x, z] of [[7.35, 2.35], [8.55, 2.35]] as const) {
    g.cyl(0.22, 0.22, 0.06, x, F + 0.42, z, C.holzHell, { snow: 0.5 }, 12);
    for (let i = 0; i < 3; i++) g.beam([x, F + 0.42, z], [x + Math.cos(i * 2.1) * 0.2, F, z + Math.sin(i * 2.1) * 0.2], 0.025, C.holzDunkel, DRY);
  }
};
/** Durchhängendes Vordach, x ab Hallenwand, y nach vorn */
const vordach = (): Flaeche => (x, y, h) => [X + 0.1 + x, 3.72 - x * 0.12 - Math.sin((x / 4.3) * Math.PI) * 0.22 + h, -2.75 + y];

const halleNah = (g: Geo): void => {
  // Bleilettern: Kerben. Die Buchstaben setzt `hausSchrift`.
  for (const s of [-1, 1]) {
    for (const y of [1.2, 1.36, 1.52]) g.box(0.68, 0.05, 0.68, s * X, F + y, Z - 0.1, C.bleiDunkel, DRY);
    g.box(0.6, 1.1, 0.05, s * X, 3.55, Z + 0.22, C.bleiDunkel, DRY);
  }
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
  // Kranz am Balken
  kranz(g, 0.28, RM, umschlagY(R.z1) - 0.2, R.z1 + 0.08, { seed: 16, dicke: 0.17 });
  schleife(g, 0.3, RM, umschlagY(R.z1) - 0.45, R.z1 + 0.14, 0xc8302a);
  // Fensterrahmen links
  for (const y of [F + 1, F + 2.14]) g.box(0.25, 0.09, 1.56, R.x0 + 0.05, y, 0.7, C.holzHell, { snow: 0.6 });
  for (const z of [0, 0.7, 1.4]) g.box(0.12, 1.2, 0.07, R.x0 + 0.08, F + 1, z, C.holzHell, DRY);
  // Rückseite: zwei alte Titelseiten hinter Glas
  for (const x of [0.5, 2.1]) blatt(g, wand(R.x1, umschlagY(R.z0), R.z0 - 0.085, Math.PI), x, 0.6, 1.15, { stufe: 1, titelseite: true, papier: true, seed: 3 + x });
  // Briefmarke auf dem Umschlag, mit Zacken und Poststempel
  const u = umschlag();
  feld(g, u, 3.35, 4.7, 0.62, 0.76, C.druckHell, 2, { snow: 0.3 });
  feld(g, u, 3.4, 4.75, 0.52, 0.66, C.siegel, 3, { snow: 0.3 });
  motiv(g, u, 'berg', 3.44, 4.82, 0.44, 4, C.druckHell);
  for (let i = 0; i < 4; i++) feld(g, u, 0.7, 4.55 + i * 0.26, i === 3 ? 0.8 : 1.5, 0.08, C.schild, 2, { snow: 0.3 });
};

const PALETTE = [[-0.42, 0.12, 0.03], [0.34, 0.12, -0.05], [-0.4, 0.49, -0.06], [0.36, 0.49, 0.04], [-0.02, 0.86, 0.3]] as const;
const rampeNah = (g: Geo): void => {
  // Paletten: Bündel fertig verschnürt, daneben Rollen aus der Mühle
  g.at(6.1, F, -1.6, 0.04, () => {
    for (const z of [-0.5, 0, 0.5]) g.box(1.7, 0.07, 0.16, 0, 0, z, C.holz, DRY);
    for (let i = 0; i < 5; i++) g.box(0.26, 0.05, 1.25, -0.7 + i * 0.35, 0.07, 0, C.holzHell, DRY);
    for (const [x, y, r] of PALETTE) g.at(x, y, 0, r, () => buendel(g, y > 0.4 ? 2 : 1));
  });
  g.at(7.75, F, -1.9, 0.4, () => papierrolle(g, 2));
  g.at(7.5, F, -0.65, 1.1, () => papierrolle(g, 2));
  // Vordach bedruckt
  const f = vordach();
  blatt(g, (x, y, h) => f(0.35 + y * 0.86, 3.95 - x, h + 0.05), 0.1, 0.1, 1.75, { stufe: 1, seed: 1 });
  blatt(g, (x, y, h) => f(0.35 + y * 0.86, 3.95 - x, h + 0.05), 2.05, 0.1, 1.75, { stufe: 1, seed: 2 });
  // Zwischen den Hockern: Kiste, Block, Tasse, die jemand vergessen hat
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
  for (const s of [-1, 1]) g.box(0.27, 2.55, 0.1, X, F, 1.95 + s * 1.09, C.holzHell, DRY);
  g.box(0.26, 0.12, 2.28, X, F + 2.494, 1.95, C.holzHell, DRY);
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
const hausSchrift = (g: Geo): void => {
  schriftbandTitel(g);
  initialen().forEach((c, i) => letter(g, c, (i ? X : -X) - breite(c, 0.8) / 2, 3.85, Z + 0.24, 0.8, 0.05, C.stahl));
  g.at(6.1, F, -1.6, 0.04, () => { for (const [x, y, r] of PALETTE) if (y > 0.4) g.at(x, y, 0, r, () => buendelTitel(g)); });
};
export const haus: Model<void> = {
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
  schrift: hausSchrift,
  detail: (g) => { for (const n of hausNah) n(g); },
  parts: [], pose: () => ({}),
  // Die ersten zwei sind der Schein vor den offenen Fronten und gehören zum Arbeitslicht (`ARBEITSLICHT`), der Rest brennt jede Nacht.
  lamps: [
    { x: -0.5, y: 3, z: 5.9, r: 6.2, color: C.warm, power: 0.75 }, { x: RM, y: 2.7, z: 4.3, r: 3.4, color: C.warm, power: 0.6 },
    { x: -2.5, y: SCHILD.y, z: 5.2, r: 4.5, color: C.licht, power: 0.3 }, { x: 2.5, y: SCHILD.y, z: 5.2, r: 4.5, color: C.licht, power: 0.3 },
    { x: 5.9, y: 3.1, z: 2, r: 4, color: C.warm, power: 0.65 },
  ],
  windows: [
    windowAt(-2.45, F + 2.3, -Z - 0.11, Math.PI, 1, 1.2, KIND.regal), windowAt(2.2, F + 2.3, -Z - 0.11, Math.PI, 1, 1.2, KIND.regal),
  ],
  signs: [
    { text: 'Kurz gefasst, Band 1 bis 40', w: 3.1, h: 0.24, o: { bg: '#4a2936', fg: '#e8bd62', px: 110, font: '"Old Standard TT", serif' }, at: [-4.2, F / 2, 4.812], ry: 0 },
  ],
  smokes: [[R.x0 + 0.55, umschlagY(R.z0) + 1.9, R.z0 + 0.6]],
};
/** So viele Lampen von `haus.lamps`, vom Anfang gezählt, hängen an `HausState.licht`. */
export const ARBEITSLICHT = 2;

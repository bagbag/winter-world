import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { girlande, kerze, polster, zweig } from '../../einrichtung.ts';
import type { Model } from '../../model.ts';
import type { Stand } from '../ort.ts';
import { type Motiv, blatt, flieger, motiv } from './blatt.ts';
import { hutInnen } from './dach.ts';
import { R, RM, X, Z, umschlagY, wandOben } from './haus.ts';
import { BODEN as F, C, DRY, HOLZ, METALL, SEITE, STOFF, type Flaeche, type P2, ebene, feld, kreis, platte, rahmen, strich, tisch, vieleck, wand } from './kit.ts';

/*
 * Was man durch die offenen Fronten sieht: die Halle unter dem Papierhut und Agathes Redaktion unter dem Briefumschlag.
 * Wände und Dächer von außen baut `haus.ts`, hier liegt ihre Innenhaut. Presse und Falzwerk sind eigene Modelle.
 */
/** Hängelampen der Halle (x, z), zwei vorn und zwei hinter der Presse, dazu die Hängelampe der Redaktion */
const LAMPEN = [[-2.6, 1.9], [2.6, 1.9], [-3.4, -1.9], [2.75, -2.2]] as const, LX = RM - 0.9;
const OFEN = { x: R.x0 + 0.55, z: R.z0 + 0.6 } as const, BLEI = { x: 3.75, z: -2.6 } as const;
/** Innenseiten der Wände */
const IX = X - 0.1, IZ = Z - 0.1, RX0 = R.x0 + 0.16, RX1 = -X - 0.1, RZ0 = R.z0 + 0.075;
/** Agathe auf der Liege: Hier liegen ihre Füße, der Kopf auf dem Kissen in Richtung −z. */
export const LIEGE = [R.x1 - 0.62, F + 0.54, -1.35] as const;
const PUTZ = 0xd9c49a, TAPETE = 0xc9a872;

/** Beide Räume im System des Hauses. `licht`: wie hell die Lampen brennen, solange gearbeitet wird; ums Netz kümmert sich der Kern. */
export const raumplan = ({ x, y, z, ry }: Stand, licht: Level): readonly InteriorPlan[] => {
  const at = [x, y, z] as const;
  return [
    {
      at, ry, box: { x0: -IX, x1: IX, y0: F, y1: 9.3, z0: -IZ, z1: IZ - 0.05 },
      lights: [
        { kind: 'fenster', at: [0, 2.7, IZ - 0.05], size: [8.2, 4.2], ry: Math.PI, power: 0.8 }, { kind: 'fenster', at: [IX, F + 1.3, 1.95], size: [2, 2.4], ry: -SEITE, power: 0.7 },
        ...LAMPEN.map(([u, w]) => ({ kind: 'lampe', at: [u, 3.72, w], power: 1.9, on: licht }) as const),
        // Unter dem Bleikessel hält sich die Glut, richtig geheizt wird nur zur Arbeit.
        { kind: 'ofen', at: [BLEI.x - 0.05, F + 0.35, BLEI.z + 0.75], power: 0.9, on: (w) => Math.max(0.35, licht(w)) },
      ],
    },
    {
      at, ry, box: { x0: RX0, x1: RX1, y0: F, y1: 3.8, z0: RZ0, z1: R.z1 - 0.1 },
      lights: [
        { kind: 'fenster', at: [RM, 2, R.z1 - 0.1], size: [3.2, 2.3], ry: Math.PI, power: 0.8 }, { kind: 'fenster', at: [RX0, F + 1.6, 0.7], size: [1.3, 1.1], ry: SEITE },
        { kind: 'lampe', at: [LX, 2.86, 1.6], power: 1.5, on: licht }, { kind: 'lampe', at: [RM + 0.87, F + 1.1, 0.36], power: 0.24, on: licht },
        { kind: 'ofen', at: [OFEN.x + 0.05, F + 0.5, OFEN.z + 0.55], power: 0.9 },
        // Agathes Kerze: Sie schreibt auch bei Stromausfall, dann erst recht.
        { kind: 'kerze', at: [RM + 0.02, F + 1.13, 0.92], power: 0.2, on: licht },
      ],
    },
  ];
};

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


/** Innenhaut und alles, worauf jemand sitzt oder liegt */
const fest = (g: Geo): void => {
  // Halle: Dielen, unten Bretter, darüber Putz, oben das Papier des Huts
  g.box(2 * IX, 0.03, 2 * IZ, 0, F, 0, C.holz, { stuff: 'bretter' });
  const loch = (a: number, b: number, h: number): P2[] => [[a, F], [b, F], [b, F + h], [a, F + h]], SOCKEL = 1.15;
  for (const [s, hole] of [[-1, loch(0.3, 1.5, 2.1)], [1, loch(-3, -0.9, 2.5)]] as const) {
    const [[a], [b], [, h]] = hole as [P2, P2, P2, P2], x = s < 0 ? -IX : IX - 0.012;
    platte(g, [[-IZ, F], [a, F], [a, h], [b, h], [b, F], [IZ, F], [IZ, wandOben(-Z)], [-IZ, wandOben(Z)]], 0.012, x, 0, 0, PUTZ, { ry: SEITE, stuff: 'putz' });
    for (const [u, v] of [[-IZ, a], [b, IZ]] as const) if (v - u > 0.1) { g.box(0.03, SOCKEL, v - u + 0.01, s * (IX - 0.015), F, -(u + v) / 2, C.gruenDunkel, { stuff: 'latten' }); g.box(0.06, 0.06, v - u + 0.012, s * (IX - 0.03), F + SOCKEL, -(u + v) / 2, C.gruen, HOLZ); }
  }
  g.box(2 * IX, wandOben(-Z) - F, 0.012, 0, F, -IZ + 0.006, PUTZ, { stuff: 'putz' });
  hutInnen(g, IX);
  // Redaktion: Tapete, Fußleiste, die Unterseite des Umschlags als Decke
  const zm = (RZ0 + R.z1) / 2, d = R.z1 - RZ0, seite: P2[] = [[-RZ0, umschlagY(RZ0)], [-R.z1, umschlagY(R.z1)]];
  g.box(RX1 - RX0, 0.03, d - 0.01, (RX0 + RX1) / 2, F, zm, C.holzHell, { stuff: 'bretter' });
  g.box(RX1 - RX0, umschlagY(RZ0) - F, 0.012, (RX0 + RX1) / 2, F, RZ0 + 0.006, TAPETE, { stuff: 'putz' });
  platte(g, [[-R.z1, F], [-RZ0, F], ...seite], 0.012, RX0, 0, 0, TAPETE, { ry: SEITE, stuff: 'putz' }, [[[-1.4, F + 1], [0, F + 1], [0, F + 2.2], [-1.4, F + 2.2]]]);
  platte(g, [[-R.z1, F], [0.3, F], [0.3, F + 2.1], [1.5, F + 2.1], [1.5, F], [-RZ0, F], ...seite], 0.012, RX1 - 0.012, 0, 0, TAPETE, { ry: SEITE, stuff: 'putz' });
  feld(g, (x, y) => [RX0 + x, umschlagY(RZ0 + y) - 0.09, RZ0 + y], 0, 0, RX1 - RX0, d, C.druckHell, 0, { back: true, stuff: 'putz' });
  for (const [w, q, x, z] of [[RX1 - RX0, 0.03, (RX0 + RX1) / 2, RZ0 + 0.02], [0.03, d, RX0 + 0.02, zm]] as const) g.box(w, 0.12, q, x, F + 0.03, z, C.holzDunkel, HOLZ);
  // Agathes Stuhl
  g.at(RM + 0.35, F, -0.55, 0, () => {
    g.cyl(0.26, 0.26, 0.07, 0, 0.45, 0, C.leinen, STOFF, 14);
    g.cyl(0.04, 0.04, 0.45, 0, 0, 0, C.eisen, METALL, 7);
    for (let i = 0; i < 4; i++) g.beam([0, 0.08, 0], [Math.cos(i * 1.57) * 0.27, 0.03, Math.sin(i * 1.57) * 0.27], 0.022, C.eisen, METALL);
    g.box(0.42, 0.4, 0.05, 0, 0.62, -0.26, C.leinen, STOFF);
  });
  // Liege für den Vormittagsschlaf: zugedeckt wird mit der Ausgabe von gestern
  g.at(R.x1 - 0.62, F, -1.75, 0, () => {
    g.box(0.85, 0.3, 1.6, 0, 0.12, 0, C.holzDunkel, HOLZ);
    polster(g, 0.82, 0.16, 1.57, 0, 0.39, 0, C.gruen);
    polster(g, 0.62, 0.2, 0.4, 0, 0.5, -0.56, C.druckHell);
    blatt(g, tisch(-0.4, 0.565, -0.32), 0, 0, 0.8, { stufe: 1, titelseite: true, papier: true });
  });
};

const halleNah = (g: Geo): void => {
  // Rückwand innen: der große Setzkasten
  g.box(7.1, 3.3, 0.08, -0.7, F + 0.35, -Z + 0.14, C.holzDunkel, HOLZ);
  setzkasten(g, wand(-4.2, F + 3.6, -Z + 0.185), 7, 3.2, 16, 7, 7, 11);
  // Kleiner Setztisch, nach vorn gekippt, mit Winkelhaken und Hocker
  g.at(-3.98, F, 1.6, 0, () => {
    for (const x of [-0.42, 0.42]) for (const z of [-0.95, 0.95]) g.box(0.08, 0.95, 0.08, x, 0, z, C.holzDunkel, HOLZ);
    platte(g, [[-0.5, 0.86], [0.5, 1.12], [0.5, 1.02], [-0.5, 0.76]].map(([x, y]) => [-x!, y!] as const).reverse(), 2.2, 0, 0, -1.1, C.holz);
    // Der Setzer steht rechts davor
    const l = Math.hypot(1, 0.26), k = ebene([-0.47, 1.13, 1.05], [0, 0, -1], [1 / l, -0.26 / l, 0]);
    setzkasten(g, k, 2.1, 0.98, 11, 5, 4, 5);
    g.box(0.1, 0.03, 0.5, 0.2, 0.98, 0.3, C.messing, { ...METALL, rz: -0.25 });
    for (let i = 0; i < 7; i++) g.box(0.08, 0.06, 0.04, 0.2, 1, 0.12 + i * 0.05, C.bleiDunkel, { ...METALL, rz: -0.25 });
  });
  // Umbruchtisch: Hier liegt die Seite von morgen, seitenverkehrt und noch mit Lücke
  g.at(3.05, F, 0.35, 0, () => {
    g.box(1.7, 0.72, 1.2, 0, 0, 0, C.gruenDunkel, DRY);
    for (let i = 0; i < 4; i++) { g.box(1.62, 0.12, 0.02, 0, 0.08 + i * 0.16, 0.6, C.gruen, DRY); g.box(0.3, 0.03, 0.04, 0, 0.14 + i * 0.16, 0.62, C.messing, METALL); }
    g.box(1.86, 0.1, 1.36, 0, 0.72, 0, C.stahl, METALL);
    const f = tisch(-0.42, 0.825, -0.58);
    feld(g, f, 0, 0, 0.84, 1.16, C.bleiDunkel, 1);
    rahmen(g, f, -0.06, -0.06, 0.96, 1.28, 0.06, C.eisen, 4);
    blatt(g, (x, y, h) => f(0.84 - x, y, h), 0.02, 0, 0.8, { stufe: 1, seed: 4 });
    feld(g, f, 0.32, 0.72, 0.46, 0.3, C.holzHell, 2);
    g.cone(0.07, 0.2, 0.68, 0.82, -0.3, C.messing, METALL, 8);
    g.box(0.26, 0.09, 0.14, 0.68, 0.82, 0.25, C.holz, { ...HOLZ, ry: 0.4 });
    g.box(0.05, 0.06, 0.3, 0.72, 0.9, 0.27, C.holzDunkel, { ...HOLZ, ry: 0.4 });
    g.box(0.44, 0.012, 0.6, -0.66, 0.82, 0.1, C.druckHell, { ry: 0.12, snow: 0 });
  });
  // Bleiofen in der Ecke
  g.at(3.75, F, -2.6, 0, () => {
    g.cyl(0.45, 0.5, 0.8, 0, 0, 0, C.eisen, METALL, 12);
    g.box(0.36, 0.26, 0.06, 0, 0.18, 0.47, 0xff8a3a, { glow: 1.8 });
    for (const x of [-0.1, 0, 0.1]) g.box(0.03, 0.29, 0.08, x, 0.165, 0.47, C.eisen, METALL);
    g.cyl(0.4, 0.3, 0.2, 0, 0.8, 0, C.bleiDunkel, METALL, 12);
    g.cyl(0.35, 0.35, 0.02, 0, 0.97, 0, 0xc9d2d8, METALL, 12);
    g.beam([0.1, 0.98, 0.1], [0.5, 1.35, 0.3], 0.03, C.eisen, METALL);
    g.cyl(0.1, 0.1, 3, 0, 0.9, -0.36, C.eisen, METALL, 8);
  });
  // Vier Papiermützen an Haken
  for (let i = 0; i < 4; i++) {
    const z = -0.7 + i * 0.36;
    g.ball(0.03, X - 0.14, F + 2.2, z, C.messing, METALL, 6);
    platte(g, [[-0.15, -0.24], [0.15, -0.24], [0.15, -0.14], [0, 0], [-0.15, -0.14]], 0.05, X - 0.18, F + 2.2, z, i % 2 ? C.druckHell : C.druck, { ry: SEITE, snow: 0 });
  }
  // Lampenschirme; das Licht selbst ist ein eigenes Teil
  for (const [x, z] of LAMPEN) {
    g.beam([x, 5.1, z], [x, 4.16, z], 0.02, C.eisen, METALL);
    g.cone(0.46, 0.32, x, 3.94, z, C.gruen, METALL, 14);
  }
  // Farbe: Fässer in der Ecke, ein Tropfen Spur bis zur Presse, ein Handabdruck, den niemand gewesen sein will
  for (const [x, z, c] of [[-3.95, -2.75, C.tinte], [-3.2, -2.85, C.siegel]] as const) {
    g.cyl(0.32, 0.3, 0.72, x, F + 0.03, z, c, METALL, 12);
    for (const y of [0.2, 0.52]) g.cyl(0.335, 0.335, 0.04, x, F + 0.03 + y, z, C.stahl, METALL, 12);
    g.box(0.3, 0.2, 0.01, x, F + 0.32, z + 0.325, C.druckHell, DRY);
  }
  const r = makeRng(77);
  for (let i = 0; i < 14; i++) { const t = i / 13, s = r.range(0.03, 0.09); g.cyl(s, s, 0.003, -3.3 + t * 0.55 + r.range(-0.2, 0.2), F + 0.031, -2.2 + t * 4.3 + r.range(-0.15, 0.15), C.tinte, { sz: r.range(0.7, 1.5) }, 7); }
  const hand = wand(-IX + 0.035, F + 1.0, -0.55, SEITE);
  for (let i = 0; i < 4; i++) feld(g, hand, i * 0.035, (i % 3 ? 0 : 0.02), 0.024, 0.09, C.tinte, 1);
  feld(g, hand, 0, 0.1, 0.13, 0.1, C.tinte, 1); feld(g, hand, 0.15, 0.13, 0.05, 0.03, C.tinte, 1);
  // Andrucke trocknen an der Leine; der zweite ist der mit dem Fehler
  const leine = (t: number): number => F + 3.55 - Math.sin(t * Math.PI) * 0.16;
  for (let i = 0; i < 8; i++) g.beam([-IX + 0.35, leine(i / 8), -2.9 + i * 0.36], [-IX + 0.35, leine((i + 1) / 8), -2.9 + (i + 1) * 0.36], 0.01, C.schnur, DRY);
  for (let i = 0; i < 3; i++) {
    const z = -2.5 + i * 0.85;
    blatt(g, ebene([-IX + 0.37, leine((z + 2.9) / 2.9) - 0.01, z + 0.29], [0, 0, -1], [0.06, -0.998, 0]), 0, 0, 0.58, { stufe: 1, titelseite: i !== 1, papier: true, seed: 20 + i });
    if (i === 1) vieleck(g, ebene([-IX + 0.39, leine(0.45) - 0.1, z + 0.29], [0, 0, -1], [0.06, -0.998, 0]), kreis(0.3, 0.3, 0.17, 14).concat(kreis(0.3, 0.3, 0.14, 14).reverse()), 0xc8302a, 3);
  }
  // Der Besen, ein Becher auf dem Umbruchtisch
  g.beam([IX - 0.12, F + 0.35, 0.55], [IX - 0.08, F + 1.75, 0.5], 0.022, C.holzHell, HOLZ); g.box(0.12, 0.3, 0.34, IX - 0.13, F + 0.06, 0.55, 0xc99a4a, { stuff: 'latten' });
  g.cyl(0.05, 0.042, 0.1, 2.3, F + 0.82, -0.12, C.siegel, DRY, 9); g.cyl(0.055, 0.055, 0.002, 2.4, F + 0.821, 0.02, C.holzDunkel, DRY, 12);
  // Schürzen an den Haken neben den Papiermützen
  for (const [z, c] of [[-1.25, 0x3f5f7a], [-1.6, C.leinen]] as const) { g.ball(0.03, IX - 0.03, F + 2.2, z, C.messing, METALL, 5); g.box(0.05, 0.85, 0.3, IX - 0.05, F + 1.3, z, c, STOFF).box(0.06, 0.2, 0.2, IX - 0.05, F + 1.38, z, C.druck, STOFF); }
  // Festschmuck über dem Setzkasten: Tannengrün mit Lämpchen
  girlande(g, Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-4.2 + t * 7.4, F + 3.78 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.2, -IZ + 0.2] as const; }), 0.17, { seed: 12, kugel: 0.7, licht: 0.34 });
};

const redaktionNah = (g: Geo): void => {
  // Zettelwand: aus Wurst und Pfote wird unterwegs ein Drache
  const f = wand(R.x0 + 1.15, F + 2.45, R.z0 + 0.09);
  g.box(2.5, 1.45, 0.05, R.x0 + 2.35, F + 1.05, R.z0 + 0.09, C.holzDunkel, HOLZ);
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
    g.box(2.2, 0.08, 1, 0, 0.72, 0, C.holz, HOLZ);
    for (const s of [-1, 1]) g.box(0.55, 0.7, 0.85, s * 0.76, 0.02, 0, C.holzDunkel, HOLZ);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.box(0.47, 0.18, 0.02, s * 0.76, 0.08 + i * 0.21, 0.43, C.holz, HOLZ); g.ball(0.022, s * 0.76, 0.17 + i * 0.21, 0.45, C.messing, METALL, 5); }
    // Schreibmaschine, das Blatt zeigt zu Agathe
    g.box(0.5, 0.1, 0.42, 0, 0.8, 0, C.eisen, METALL);
    g.box(0.46, 0.14, 0.2, 0, 0.88, 0.1, C.gruenDunkel, DRY);
    g.cyl(0.045, 0.045, 0.56, 0, 0.78, 0.12, C.tinte, { rz: SEITE, snow: 0 }, 8);
    g.box(0.34, 0.3, 0.01, 0, 1.03, 0.13, C.druckHell, { rx: 0.25, snow: 0 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) g.cyl(0.02, 0.02, 0.03, -0.16 + i * 0.053 + r * 0.012, 0.9 - r * 0.012, -0.05 - r * 0.055, C.druckHell, DRY, 6);
    // Ablagen: was stimmt, und was gut klingt
    for (const s of [-1, 1]) {
      g.box(0.46, 0.03, 0.4, s * 0.72, 0.8, 0.22, C.messing, METALL);
      g.box(0.46, 0.13, 0.02, s * 0.72, 0.8, 0.42, C.messing, METALL);
      for (const e of [-1, 1]) g.box(0.02, 0.1, 0.4, s * 0.72 + e * 0.22, 0.8, 0.22, C.messing, METALL);
      for (let i = 0; i < (s < 0 ? 1 : 15); i++) g.box(0.34, 0.017, 0.3, s * 0.72 + ((i * 7) % 5) * 0.012 - 0.02, 0.835 + i * 0.019, 0.2, i % 4 === 2 ? 0xf6e7a8 : C.druckHell, { ry: ((i * 5) % 7) * 0.035 - 0.1, snow: 0 });
    }
    // Telefon mit Wählscheibe, Hörer ist ein Teil
    g.box(0.34, 0.13, 0.26, -0.74, 0.8, -0.24, C.tinte, DRY);
    g.box(0.2, 0.1, 0.14, -0.74, 0.92, -0.26, C.tinte, DRY);
    g.cyl(0.08, 0.08, 0.02, -0.74, 0.93, -0.13, C.druckHell, { rx: 0.9, snow: 0 }, 12);
    // Leselampe, Tasse, Bleistifte
    g.cyl(0.11, 0.13, 0.03, 0.52, 0.8, -0.3, C.messing, METALL, 12);
    g.beam([0.52, 0.8, -0.3], [0.52, 1.22, -0.3], 0.018, C.messing, METALL);
    g.box(0.36, 0.11, 0.17, 0.52, 1.2, -0.26, C.gruen, DRY);
    g.cyl(0.055, 0.045, 0.1, 0.3, 0.8, 0.3, C.siegel, DRY, 10);
    g.cyl(0.05, 0.05, 0.12, 0.9, 0.8, -0.3, C.stahl, METALL, 9);
    for (let i = 0; i < 4; i++) g.beam([0.9, 0.85, -0.3], [0.86 + i * 0.03, 1.05, -0.33 + (i % 2) * 0.05], 0.01, i % 2 ? 0xd8a13a : 0x35608f, DRY);
  });
  // Der Papierkorb steht hinten, vorn geht Agathe zu ihrem Stuhl.
  const [KX, KZ] = [R.x0 + 0.36, -1.25];
  g.cyl(0.2, 0.15, 0.36, KX, F + 0.03, KZ, C.stahl, METALL, 10);
  for (let i = 0; i < 9; i++) g.ball(0.085, KX + Math.abs(Math.cos(i * 2.4)) * (i < 5 ? 0.09 : 0.32), i < 5 ? F + 0.4 + (i % 2) * 0.07 : F + 0.1, KZ + Math.sin(i * 2.4) * (i < 5 ? 0.09 : 0.32), i % 2 ? C.druckHell : C.druck, DRY, 5);
  // Ofen
  g.at(R.x0 + 0.55, F, R.z0 + 0.6, 0, () => {
    g.cyl(0.27, 0.3, 0.85, 0, 0.1, 0, C.eisen, METALL, 12);
    g.box(0.22, 0.2, 0.04, 0, 0.35, 0.28, 0xff8a3a, { glow: 1.7 });
    g.cyl(0.124, 0.124, 2.2, 0, 0.9, 0, C.eisen, METALL, 10);
  });
  // Rahmen der Tür zur Halle, daneben die Kiste mit Lupes Fliegern
  for (const z of [-0.24, -1.56]) g.box(0.14, 2.15, 0.1, -X - 0.06, F, z, C.holzHell, HOLZ);
  g.box(0.15, 0.12, 1.44, -X - 0.06, F + 2.094, -0.9, C.holzHell, HOLZ);
  g.at(R.x1 - 0.55, F, 1.8, -0.15, () => {
    g.box(0.75, 0.42, 0.6, 0, 0, 0, C.holzHell, HOLZ);
    for (let i = 0; i < 7; i++) flieger(g, -0.22 + (i % 3) * 0.2, 0.42 + (i % 2) * 0.05, -0.15 + Math.floor(i / 3) * 0.15, i * 1.3, -0.5 - (i % 3) * 0.3, 0.32);
  });
  // Hängelampe
  g.beam([LX, 3.6, 1.6], [LX, 3.3, 1.6], 0.018, C.eisen, METALL);
  g.cone(0.36, 0.24, LX, 3.08, 1.6, C.leinen, DRY, 12);
  // Agathes Kerze im Tannengrün, abgebrannt bis zum Redaktionsschluss
  const r = makeRng(5);
  g.cyl(0.075, 0.06, 0.02, RM + 0.02, F + 0.8, 0.92, C.messing, METALL, 9);
  kerze(g, RM + 0.02, F + 0.815, 0.92, 0.17, { r: 0.036 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4; zweig(g, [RM + 0.02 + Math.cos(a) * 0.05, F + 0.82, 0.92 + Math.sin(a) * 0.04], [Math.cos(a), 0.15, Math.sin(a) * 0.5], 0.13, r); }
  // Mantel und Schal am Haken neben der Tür, darunter Schuhe in einer Pfütze
  g.ball(0.03, RX1 - 0.04, F + 2.05, 0.25, C.messing, METALL, 5);
  g.box(0.12, 0.95, 0.42, RX1 - 0.09, F + 1.05, 0.25, 0x7a2f3a, STOFF).box(0.13, 0.12, 0.3, RX1 - 0.09, F + 1.96, 0.25, 0x7a2f3a, STOFF).box(0.05, 0.75, 0.11, RX1 - 0.17, F + 1.25, 0.32, 0xd9b45a, STOFF);
  g.cyl(0.24, 0.24, 0.003, RX1 - 0.25, F + 0.031, 0.25, 0x6b4a2c, { sz: 1.3 }, 12);
  for (const z of [0.15, 0.36]) g.box(0.24, 0.09, 0.1, RX1 - 0.24, F + 0.03, z, C.tinte, DRY).box(0.1, 0.17, 0.1, RX1 - 0.17, F + 0.03, z, C.tinte, DRY);
  // Kaffeeränder auf dem Boden der Wahrheit
  for (const [x, z] of [[RM + 0.5, 0.88], [RM + 0.42, 0.92]] as const) g.torus(0.05, 0.004, x, F + 0.803, z, 0x6b4a2c, { rx: Math.PI / 2, sz: 0.4 });
};

export type HausState = {
  /** Halle und Redaktion beleuchtet: ab 3 Uhr, solange gearbeitet wird */
  readonly licht: boolean;
  /** Läuten des Telefons, 0 bei Ruhe; steigt je Doppelton um 1 */
  readonly klingeln: number;
  /** Unter der Ausgabe von gestern schläft jemand; Atemzug 0…1 */
  readonly schlaf?: number | null;
};
/** Halle und Redaktion von innen, steht genau auf `haus`. */
export const stuben: Model<HausState> = {
  name: 'Halle und Redaktion',
  area: { x0: R.x0, x1: X, z0: -Z, z1: Z, top: 9.7 },
  base: fest,
  detail: (g) => { for (const n of stubenNah) n(g); },
  parts: [
    {
      name: 'licht', at: [0, 0, 0],
      draw: (g) => {
        for (const [x, z] of LAMPEN) g.ball(0.12, x, 3.88, z, C.licht, { glow: 2.8, stuff: 'birne' }, 9);
        g.ball(0.1, LX, 3.03, 1.6, C.licht, { glow: 2.6, stuff: 'birne' }, 9);
        g.box(0.3, 0.02, 0.12, RM + 0.87, F + 1.19, 0.29, C.licht, { glow: 2.4, stuff: 'birne' });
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
      // Agathes Decke ist die Zeitung von gestern.
      name: 'schlaf', at: [LIEGE[0], LIEGE[1], -1.75],
      draw: (g) => {
        // Drei Bahnen: oben über den Mantel, an den Seiten hinunter. Die Stiefel schauen heraus.
        g.box(0.36, 0.012, 0.52, 0, 0.435, 0.08, C.druckHell, DRY);
        for (const q of [-1, 1]) g.box(0.36, 0.012, 0.52, q * 0.285, 0.289, 0.08, C.druckHell, { ...DRY, rz: -q * 0.95 });
        g.box(0.3, 0.004, 0.05, 0, 0.443, -0.12, C.satz, DRY);
        for (let k = 0; k < 6; k++) for (const q of [-1, 1]) g.box(0.13 - (k % 3) * 0.02, 0.004, 0.014, q * 0.08, 0.443, -0.05 + k * 0.05, C.satz, DRY);
      },
    },
  ],
  pose: ({ licht, klingeln, schlaf = null }) => {
    const u = klingeln - Math.floor(klingeln), k = klingeln > 0 && u < 0.6 ? Math.abs(Math.sin(u * Math.PI * 20)) : 0;
    return { licht: { show: licht }, hoerer: { y: k * 0.035, rz: k ? Math.sin(u * Math.PI * 40) * 0.08 : 0 }, schlaf: { show: schlaf !== null, sy: 1 + (schlaf ?? 0) * 0.1 } };
  },
  lamps: [], windows: [], smokes: [],
  signs: [
    { text: 'stimmt', w: 0.42, h: 0.11, o: { bg: '#8f8a78', fg: '#0c0a08', border: '', px: 380, lamp: 0.35 }, at: [RM - 0.37, F + 0.865, 0.985], ry: 0 },
    { text: 'klingt gut', w: 0.42, h: 0.11, o: { bg: '#8f8a78', fg: '#0c0a08', border: '', px: 380, lamp: 0.35 }, at: [RM + 1.07, F + 0.865, 0.985], ry: 0 },
  ],
};
/** `stuben.detail` in Häppchen */
export const stubenNah: readonly ((g: Geo) => void)[] = [halleNah, redaktionNah];

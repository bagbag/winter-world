import type { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { EINBAND, GOLD, SEITEN, TITEL, bleistift, buchForm, fadenende, fadenwort, feld, gelaender, lauf, leselampe, leselicht, stapel, terrasse, zeichne, type Lage } from '../buecher.ts';
import { druck } from '../schrift.ts';
import { BAND_B, band, type YZ } from './band.ts';
import { C, DRY, TAU } from './kit.ts';
import { BANKTREPPE as T1, RAD } from './masse.ts';

/** Der Lesebändchen-Fall: Das Band quillt aus dem obersten Buch, fällt über drei Stufen und läuft gefaltet auf das Mühlrad. */
const T = TITEL.papiermuehle, MATT = [EINBAND.weinrot, EINBAND.tanne, EINBAND.ocker, EINBAND.leder, EINBAND.pflaume, EINBAND.rost, EINBAND.sand, EINBAND.grau];
/** Hinauf zur Aussichtsbank, vor der rechten Flanke */
const AUFGANG = lauf(3, T1.x, T1.z, 0, Math.PI / 2, T1);
/** Neben dem Band, abwechselnd rechts und links */
const DANEBEN = [{ x: 2.95, breite: 3.1 }, { x: -2.95, breite: 3.1 }];
const H1 = 7.2, H2 = 14, H3 = 19.4, ENDE = 9.5;
const quelle: Lage = { w: 9.6, h: 2.6, d: 6.4, farbe: EINBAND.weinrot, x: 0, y: H3, z: -11.4, ry: Math.PI, alt: 0.5, ecken: EINBAND.ocker, schnitt: SEITEN };
/** Alle Bücher; auch Grundlage für Gelände und Wege */
export const fallBuecher: readonly Lage[] = [
  ...stapel({ seed: 7, x: 0, z: -7.2, w: 12, d: 14.4, h: H1, dick: 2.4, farben: MATT, titel: [T[0], T[1], T[2]], platz: [{ x: 3.45, breite: 3.9 }, { x: -3.45, breite: 3.9 }] }),
  ...stapel({ seed: 21, x: 0, z: -9.4, y: H1, w: 10.8, d: 10, h: H2 - H1, dick: 2.3, farben: MATT, titel: [T[6], T[3], T[5]], platz: DANEBEN }),
  ...stapel({ seed: 5, x: 0, z: -11.4, y: H2, w: 10.2, d: 6.4, h: H3 - H2, dick: 2.6, farben: MATT, titel: [T[4], T[7]], platz: [{ x: -2.9, breite: 3 }, { x: 2.9, breite: 3 }] }),
  quelle,
  // Flanken, niedriger und versetzt: eine Treppe für die Augen
  ...stapel({ seed: 33, x: -10.6, z: -5.6, w: 8.4, d: 9, h: 4.4, dick: 2.2, farben: MATT, titel: [T[11], T[12]] }),
  // Die hinteren Flanken greifen in die vorderen: 6 mm tiefer, damit sich ihre Deckel keine Ebene teilen.
  ...stapel({ seed: 38, x: -10.2, z: -10.6, y: -0.006, w: 8.6, d: 7.6, h: 11.206, dick: 2.3, farben: MATT, titel: [undefined, undefined, T[8], T[9], T[10]] }),
  ...stapel({ seed: 44, x: 10.9, z: -6.4, w: 8.8, d: 10, h: 9.4, dick: 2.4, farben: MATT, titel: [T[15], T[16], T[13], T[14]] }),
  ...stapel({ seed: 47, x: 10.3, z: -11.6, y: -0.006, w: 8.8, d: 6, h: 16.806, dick: 2.4, farben: MATT, titel: [undefined, undefined, undefined, undefined, T[17], T[18], T[19]] }),
];

const MATTE = 0.17;
const weg: readonly YZ[] = [
  [H3 + 1.3, -9.6], [H3 + 1.28, -8.5], [H3 + 1.1, -7.8], [H3 + 0.2, -7.25], [H3 - 2, -6.95], [H2 + 1.4, -6.8], [H2 + 0.5, -6.6], [H2 + MATTE, -6], [H2 + MATTE, -4.9],
  [H2 + 0.12, -4.05], [H2 - 0.7, -3.5], [H2 - 3, -3.2], [H1 + 1.5, -3.05], [H1 + 0.5, -2.8], [H1 + MATTE, -2.1], [H1 + MATTE, -0.6], [H1 + 0.13, 0.4], [H1 - 0.02, 2], [6.86, 6], [6.72, 8], [6.68, ENDE],
];
/** Zulauf im eigenen System: z zeigt nach Osten. Über das Rad, daran hinab und in den Kopfschnitt des Fundaments. */
const RX = 3.4, R = RAD.r + 0.2;
const zulauf: readonly YZ[] = [
  [7, 0], [6.98, 1.1], [6.72, 2.1],
  ...Array.from({ length: 7 }, (_, i) => { const a = (0.07 + (i / 6) * 0.86) * (Math.PI / 2); return [RAD.y + Math.cos(a) * R, RX + Math.sin(a) * R] as const; }),
  [2.4, RX + R + 0.02], [1.3, RX + R + 0.05], [0.72, RX + R + 0.22], [0.56, RX + R + 0.6], [0.55, RX + R + 1.3],
];

/** Häkelspitze als Gischt: dort, wo das Band aufschlägt */
function gischt(g: Geo, y: number, z: number, seed: number): void {
  for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; g.cyl(0.36, 0.36, 0.035, t * (BAND_B + 1.4), y + 0.012 + (i % 2) * 0.03, z + 0.35 - Math.abs(t) * 0.5, i % 2 ? 0xf7f3ea : 0xffffff, DRY, 12); }
  for (let i = 0; i < 13; i++) {
    const t = i / 12 - 0.5, x = t * (BAND_B + 1.5), r = 0.17 + 0.09 * Math.abs(Math.sin(i * 2.7 + seed)), vor = Math.abs(t) * 0.55;
    g.torus(r, r * 0.22, x, y + r * 0.8, z - vor, 0xf7f3ea, { rx: -0.5 - 0.3 * Math.sin(i * 1.9), ry: t * 0.9, snow: 0 });
    if (i % 2) g.torus(r * 0.6, r * 0.14, x + 0.1, y + r * 2.1, z - vor - 0.1, 0xffffff, { rx: -0.2, ry: t, snow: 0 });
  }
}
const LAMPEN: readonly V3[] = [[4.3, H1, -0.6], [-4, H2, -5], [11.6, 9.4, -5.6]];

/**
 * Fundstelle 9: ein aufrecht stehendes Buch, „Anleitung“, die Seiten sind leer. Es steht auf dem niedrigen linken Absatz;
 * den Titel sieht man von links vorn, die Seiten mit dem roten Faden erst von rechts.
 */
export const ANLEITUNG: V3 = [-13, 4.4, -3.4];
const anleitung = (g: Geo): void => g.at(...ANLEITUNG, -0.55, () => {
  const w = 1.7, h = 2.3;
  const haelfte = () => {
    g.box(w, h, 0.09, w / 2, 0, 0.05, EINBAND.petrol, { snow: 0.6 });
    for (let i = 0; i < 4; i++) g.box(w - 0.12 - i * 0.03, h - 0.16, 0.05, w / 2 - 0.05, 0.08, -0.025 - i * 0.052, i % 2 ? 0xf6efdc : 0xe6d9b8, DRY);
  };
  haelfte();
  g.cyl(0.13, 0.13, h, -0.02, 0, 0.02, EINBAND.petrol, { snow: 0.6 }, 10);
  for (const s of [-1, 1]) feld(g, w * 0.8, 0.03, w / 2, h * 0.68 + s * 0.3, 0.107, GOLD);
  // Zweite Hälfte klappt nach hinten auf; ihre leere Seite zeigt nach rechts vorn.
  g.at(0, 0, -0.02, Math.PI / 2 + 0.25, () => g.at(w, 0, 0, Math.PI, () => { g.at(0, 0, 0, 0, () => {
    g.box(w, h, 0.09, w / 2, 0, 0.05, EINBAND.petrol, { snow: 0.6 });
    for (let i = 0; i < 4; i++) g.box(w - 0.12 - i * 0.03, h - 0.17, 0.05, w / 2 + 0.05, 0.085, -0.025 - i * 0.052, i % 2 ? 0xf6efdc : 0xe6d9b8, DRY);
  }); }));
  g.at(0, 0, -0.02, Math.PI / 2 + 0.25, () => fadenende(g, 0.75, 2.12, 0.23));
});
const anleitungSchrift = (g: Geo): void => g.at(...ANLEITUNG, -0.55, () => {
  druck(g, 'Anleitung', 0.85, 1.564, 0.107, GOLD, { groesse: 0.3, breite: 1.36 });
  g.at(0, 0, -0.02, Math.PI / 2 + 0.25, () => fadenwort(g, 0.75, 2.12, 0.23, 9));
});

export const fall = terrasse('Lesebändchen-Fall', fallBuecher, {
  area: { x0: -16.5, x1: 17, z0: -15.2, z1: ENDE + 1.6, top: H3 + 2.6 },
  base: (g) => {
    zeichne(g, [...AUFGANG.block, ...AUFGANG.stufen], buchForm);
    const seite = T1.z + T1.b / 2 - 0.05;
    gelaender(g, [[T1.x + T1.lang - 0.3, 0.33, seite], [T1.x + T1.podest, T1.h, seite], [T1.x - 0.05, T1.h, seite]], EINBAND.tanne, 2.4);
    // Rinne: eine Schiene aus Pappe auf Bleistiftböcken
    const y = (z: number) => H1 - 0.02 - (z * 0.46) / 8, tilt = Math.atan(0.46 / 8);
    g.box(BAND_B + 0.7, 0.14, ENDE + 0.9, 0, y(5.3) - 0.36, 5.35, C.brett, { rx: tilt, snow: 0 });
    for (const s of [-1, 1]) g.box(0.13, 0.5, ENDE - 1.6, s * (BAND_B / 2 + 0.29), y(4.3) - 0.36, 4.3, C.balken, { rx: tilt, snow: 0.7 });
    for (const z of [3.2, 6.6, 10]) {
      for (const s of [-1, 1]) bleistift(g, [s * 1.15, y(z) - 0.3, z], [s * 1.75, -0.1, z], 0.13, s > 0 ? EINBAND.rost : C.stift, { spitze: false });
      g.box(3, 0.2, 0.24, 0, y(z) - 0.54, z, C.balken, DRY);
      g.beam([-1.5, 1.6, z], [1.28, 5.2, z], 0.07, C.balken, DRY);
    }
  },
  schrift: anleitungSchrift,
  detail: (g) => {
    anleitung(g);
    gischt(g, H2, -6.15, 0);
    gischt(g, H1, -2.3, 2);
    // Klemmbrettklammer: hält die Falte, ist aber kein tragendes Teil. Vermutlich.
    g.at(-0.1, 7.2, ENDE - 0.1, Math.PI * 0.75, () => {
      const p = [[-0.02, 0.62], [-0.02, -0.12], [0.2, -0.12], [0.2, 0.95], [-0.2, 0.95], [-0.2, -0.24], [0.1, -0.24]] as const;
      for (let i = 1; i < p.length; i++) g.beam([p[i - 1]![0], 0, p[i - 1]![1]], [p[i]![0], 0, p[i]![1]], 0.035, C.messing, DRY);
    });
    // Seitenspalt, aus dem das Band kommt: die Seiten klaffen
    g.box(BAND_B + 1.2, 0.42, 0.06, 0, H3 + 1.08, -8.36, C.dunkel, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(1.5, 0.045, 0.5, s * (BAND_B / 2 + 0.75), H3 + 1.02 + i * 0.13, -8.35, i % 2 ? 0xfaf1da : 0xdccba4, { snow: 0, rz: s * (0.05 - i * 0.035) });
    for (const p of LAMPEN) leselampe(g, ...p);
    // Aussicht am mittleren Absatz, Lesestoff liegt aus
    gelaender(g, [[2, H1, 0.05], [5.7, H1, 0.05]]);
    gelaender(g, [[5.7, H1, -1.1], [5.7, H1, -4]]);
    g.box(1.7, 0.1, 0.5, 4.2, H1 + 0.42, -2.9, C.brett);
    for (const s of [-1, 1]) g.box(0.12, 0.42, 0.44, 4.2 + s * 0.68, H1, -2.9, C.balken);
    g.box(1.7, 0.42, 0.08, 4.2, H1 + 0.6, -3.18, C.brett, { rx: -0.15 });
    g.box(0.34, 0.05, 0.26, 4.6, H1 + 0.52, -2.85, C.rot, { ry: 0.4, snow: 0 });
    // Bücherstützen halten den Berg zusammen
    for (const [x, z, h, ry] of [[-14.9, -5.4, 2.4, Math.PI / 2], [15.35, -5, 2.8, -Math.PI / 2]] as const) g.at(x, 0, z, ry, () => {
      g.box(2.2, h, 0.12, 0, 0, 0.02, C.eisen, { snow: 0.4 });
      g.box(2.2, 0.1, 1.5, 0, 0, -0.75, C.eisen, { snow: 0.6 });
      g.torus(0.55, 0.1, 0, h * 0.55, -0.05, C.messing, DRY);
    });
    // Zettel mit Pfeil: Anfang des Bands
    g.box(1.3, 0.75, 0.03, 3.1, H3 + 0.9, -8.02, 0xf2d95c, { snow: 0, rz: -0.06 });
    feld(g, 0.6, 0.09, 3.1, H3 + 1.28, -8, C.dunkel, { rz: -0.06 });
    for (const s of [-1, 1]) feld(g, 0.3, 0.08, 2.88, H3 + 1.29 + s * 0.09, -7.99, C.dunkel, { rz: s * 0.75 });
  },
  parts: [
    { name: 'band', at: [0, 0, 0], draw: (g) => band(g, weg, { ende: 1 }) },
    // Um 90° gedreht: örtlich z ist hier Osten, örtlich x Norden
    { name: 'zulauf', at: [0, 0, ENDE], draw: (g) => band(g, zulauf, { anfang: -1 }) },
  ],
  pose: () => ({ band: {}, zulauf: { ry: TAU / 4 } }),
  lamps: LAMPEN.map((p) => leselicht(...p)),
});

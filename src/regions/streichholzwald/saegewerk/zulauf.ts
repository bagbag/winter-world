import { TAU, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Part, Pose } from '../../model.ts';
import { C, DRY, WARE, pen, type P2 } from '../kit.ts';
import { DICKE, RINDE, RINDE_TIEF, stirn } from '../kleinteile.ts';

/*
 * Der Anfang der Kette, von Süden ganz zu sehen: Ein Zweig rutscht aus dem Stammlager in den niedrigen Zweigkasten, eine Kette zieht ihn schräg hinauf,
 * im Häuschen biegt er in die Halle ab, und dort dreht ihm der Schäler die Rinde ab. Links von der Trommel ist er braun, rechts davon hell.
 * Alles hängt wie die Säge nur an `u`, dem Bruchteil eines Durchgangs.
 */
/** Maße, die Zulauf und Säge teilen: Höhe der Holzachse, halbe Länge der Halle, Länge eines Zweigs. Sein vorderes Ende steht zu Beginn bei `START`. */
export const ACHSE = 2, HALLE = 4.6, LANG = 3, START = -HALLE - 0.09;
/** Abstand der Zweige auf der Kette und wie steil sie steigt. Vorn ist sie niedrig, so verdeckt keiner den nächsten. */
const ABSTAND = 1.1, STEIL = 0.2, AUF = [1, 2, 3, 4, 5, 6] as const;
/** Mitte aller Zweige auf der Kette */
const MITTE = START - LANG / 2;
/** Der Zweigkasten: Von hinten bis vorn. Der letzte Zweig der Kette liegt noch darin, sein Nachfolger kommt von rechts herein. */
const KASTEN = { von: 6.1, bis: 8.2, breit: 3.7, hoch: 1.35 } as const, LAGER = { y: 0.46, z: 7.6 } as const;
/** Der Schäler: Mitte in x, Länge und Halbmesser der Trommel */
const SCHÄLER = { x: -1.9, l: 0.58, r: 0.76 } as const;
/** Die Rinde sitzt in Stücken auf dem Zweig. Eines ist so lang, dass es in der Trommel ganz verschwindet. */
const STÜCKE = [0, 1, 2, 3, 4, 5] as const, STÜCK = LANG / STÜCKE.length;
/** Rindenlocken: So viele sind zugleich in der Luft, in diesem Abstand fliegen sie los, so weit rückt der Zweig während eines Flugs. Sie landen im Korb. */
const LOCKEN = [0, 1, 2, 3, 4, 5] as const, LOCKT = 0.25, FLUG = 1.3, KORB = [-3.75, 1.45] as const;
const HELL = 0xecca92;

/** Geschälter Zweig, `l` lang, das vordere Ende bei x 0 */
export function kern(g: Geo, l: number): void {
  g.cyl(DICKE - 0.03, DICKE - 0.03, l, -l / 2, -l / 2, 0, HELL, { rz: Math.PI / 2, snow: 0, stuff: 'holz' }, 14);
  for (const w of [0.5, 1.35, 2.3, -0.4]) g.box(l * 0.96, 0.02, 0.05, -l / 2, Math.cos(w) * 0.385 - 0.01, Math.sin(w) * 0.385, 0xd3a765, { rx: w, snow: 0 });
  stirn(g, DICKE, 0, 0, 0, Math.PI / 2);
  stirn(g, DICKE, -l, 0, 0, -Math.PI / 2);
}
/** Ein Stück Rinde. An den Enden des Zweigs schaut das helle Holz einen Hauch heraus. `glatt`: ohne Astknoten */
function rinde(g: Geo, k: number, glatt = false): void {
  const a = -LANG + k * STÜCK + (k ? 0 : 0.015), b = -LANG + (k + 1) * STÜCK - (k < STÜCKE.length - 1 ? 0 : 0.015), x = (a + b) / 2, l = b - a;
  g.cyl(DICKE, DICKE, l, x, -l / 2, 0, RINDE, { rz: Math.PI / 2, snow: 0 }, 12);
  for (let i = 0; i < 3; i++) {
    const w = k * 1.7 + i * 2.1;
    g.box(l * (0.55 + (i % 2) * 0.3), 0.03, DICKE * 0.16, x, Math.cos(w) * DICKE * 0.965 - 0.015, Math.sin(w) * DICKE * 0.965, RINDE_TIEF, { rx: w, snow: 0 });
  }
  if (!glatt && k % 3 === 1) g.ball(DICKE * 0.27, x, Math.cos(k) * DICKE * 0.93, Math.sin(k) * DICKE * 0.93, RINDE_TIEF, { sx: 1.3, snow: 0 }, 6);
}
const zweig = (g: Geo, glatt = false): void => { kern(g, LANG); for (const k of STÜCKE) rinde(g, k, glatt); };
/** Ein Zweig auf der Kette, samt dem Stück Kette, das ihn trägt, und den Haken, die ihn schieben */
function aufKette(g: Geo): void {
  zweig(g);
  for (const x of [-0.8, -2.2]) {
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * (ABSTAND / 4); g.box(i % 2 ? 0.16 : 0.1, 0.07, 0.24, x, -DICKE - 0.085 - z * STEIL, z, C.stahl, { rx: Math.atan(STEIL), snow: 0 }); }
    g.box(0.12, 0.42, 0.09, x, -DICKE - 0.13, 0.42, C.messing, { rx: Math.atan(STEIL), snow: 0 });
  }
}
/** Rindenlocke: gerollt, außen dunkel, innen hell und hohl */
function locke(g: Geo, r: number, x: number, y: number, z: number, o: { ry: number; rz: number }): void {
  g.cyl(r, r, r * 3.6, x, y - r * 1.8, z, RINDE, { ...o, snow: 0 }, 7).cyl(r * 0.7, r * 0.7, r * 3.76, x, y - r * 1.88, z, HELL, { ...o, snow: 0 }, 6).cyl(r * 0.42, r * 0.42, r * 3.9, x, y - r * 1.95, z, RINDE_TIEF, { ...o, snow: 0 }, 5);
}

/** Kasten, Kettenbahn und Häuschen, im Freien */
export function zulaufFest(g: Geo): void {
  // Häuschen: Hier biegt der Zweig in die Halle ab.
  const X = -HALLE - 1.8;
  g.box(3.6, 3.1, 1.5, X, 0, -0.05, C.brettDunkel, DRY);
  g.roof(4.1, 0.9, 2.1, X, 3.1, -0.05, WARE.band, DRY);
  g.roof(3.95, 0.9, 1.95, X, 3.24, -0.05, C.schnee);
  // Kettenbahn: ein Brett mit Wangen auf vier Beinen
  const unter = (z: number): number => ACHSE - z * STEIL - DICKE - 0.12, z0 = 0.72, z1 = KASTEN.von + 0.1, mitte = (z0 + z1) / 2;
  g.box(2.5, 0.08, Math.hypot(z1 - z0, (z1 - z0) * STEIL), MITTE, unter(mitte) - 0.08, mitte, C.brett, { rx: Math.atan(STEIL), snow: 0.1 });
  for (const s of [-1, 1]) {
    g.beam([MITTE + s * 1.28, unter(z0) + 0.02, z0], [MITTE + s * 1.28, unter(z1) + 0.02, z1], 0.1, C.balken, DRY);
    for (const z of [2.2, 4.3]) g.box(0.2, unter(z), 0.2, MITTE + s * 1.28, 0, z, C.balken);
  }
  // Zweigkasten
  g.box(KASTEN.breit, KASTEN.hoch, KASTEN.bis - KASTEN.von, MITTE, 0, (KASTEN.von + KASTEN.bis) / 2, C.brett, { snow: 0.3 });
}
export function zulaufNah(g: Geo): void {
  const X = -HALLE - 1.8, rechts = MITTE + KASTEN.breit / 2, vorn = KASTEN.bis;
  // Häuschen: Schlitz, durch den die Kette den Zweig hineinzieht, und Lederstreifen zur Halle hin
  g.box(3.59, 1.25, 0.05, X, 1.35, 0.71, C.dunkel, DRY);
  g.box(0.05, 1.044, 1.1, -HALLE + 0.02, 1.5, 0, C.dunkel, DRY);
  for (let i = 0; i < 5; i++) g.box(0.03, 0.26, 0.17, -HALLE + 0.07, 2.34, -0.42 + i * 0.21, C.balken, DRY);
  for (let i = 0; i < 12; i++) g.box(0.24, 0.24, 0.03, X - 1.6 + i * 0.29, 2.5, 0.75, C.balken, DRY);
  for (let y = 0.4; y < 3; y += 0.42) g.box(3.64, 0.05, 1.54, X, y, -0.05, C.balken, DRY);
  // Kasten: Rahmen, hinten der Schlitz für die Kette, rechts das Loch für den nächsten Zweig, davor zwei Schienen vom Stammlager her
  g.box(KASTEN.breit + 0.1, 0.12, vorn - KASTEN.von + 0.1, MITTE, KASTEN.hoch, (KASTEN.von + vorn) / 2, C.brettDunkel, { snow: 0.5 });
  g.box(3.3, 1.12, 0.05, MITTE, 0.18, KASTEN.von - 0.005, C.dunkel, DRY);
  g.cyl(0.56, 0.56, 0.05, rechts, LAGER.y - 0.025, LAGER.z, C.brettDunkel, { rz: Math.PI / 2, snow: 0 }, 16);
  g.cyl(0.5, 0.5, 0.07, rechts, LAGER.y - 0.035, LAGER.z, C.dunkel, { rz: Math.PI / 2, snow: 0 }, 16);
  for (const s of [-1, 1]) g.box(1.6, 0.12, 0.1, rechts + 0.8, -0.09, LAGER.z + s * 0.2, C.balken, DRY);
  // Bildtafel, von links nach rechts: Zweig, Säge, Hölzchen, Topf
  g.at(MITTE, 0.69, vorn + 0.01, 0, () => {
    const p = pen(g, DRY);
    p.poly([[-1.75, -0.58], [1.75, -0.58], [1.75, 0.58], [-1.75, 0.58]], C.papier, 0);
    const pfeil = (x: number): void => p.poly([[x, -0.12], [x + 0.13, 0], [x, 0.12]], C.dunkel, 1);
    p.bar([-1.62, 0], [-1.06, 0], 0.36, RINDE, 1);
    p.bar([-1.4, 0.1], [-1.22, 0.42], 0.1, RINDE, 1);
    p.disc(0.18, -1.06, 0, 0xf3dba0, 2, 14);
    p.ring(0.12, 0.09, -1.06, 0, 0xb87c3c, 3);
    p.disc(0.04, -1.06, 0, 0xb87c3c, 3, 7);
    pfeil(-0.8);
    const saw: P2[] = [];
    for (let i = 0; i < 20; i++) saw.push([-0.3 + Math.cos((i / 20) * TAU) * (i % 2 ? 0.34 : 0.25), Math.sin((i / 20) * TAU) * (i % 2 ? 0.34 : 0.25)]);
    p.poly(saw, 0x7d8890, 1);
    p.disc(0.07, -0.3, 0, C.papier, 2, 10);
    pfeil(0.12);
    for (let i = 0; i < 4; i++) p.bar([0.34 + i * 0.13, -0.32], [0.34 + i * 0.13, 0.32], 0.08, C.spanDunkel, 1);
    pfeil(0.86);
    p.poly([[1.08, -0.36], [1.52, -0.36], [1.52, 0], [1.08, 0]], 0x9aa4aa, 1);
    p.poly([[1.08, -0.08], [1.52, -0.08], [1.52, 0.02], [1.08, 0.02]], C.kopf, 2);
    p.poly([[1.12, -0.08], [1.18, -0.08], [1.18, -0.22], [1.12, -0.22]], C.kopf, 2);
    p.bar([1.3, 0.14], [1.3, 0.5], 0.08, C.spanDunkel, 1);
    p.disc(0.08, 1.3, 0.14, C.kopf, 2, 10);
  });
}
/** Bock des Schälers und der Korb für die Rinde, in der Halle. `boden`: Höhe der Dielen */
export function schälerFest(g: Geo, boden: number): void {
  const { x, l, r } = SCHÄLER;
  g.box(l + 0.16, ACHSE - 0.5 - boden, 2 * r + 0.16, x, boden, 0, C.eisen, { stuff: 'metall' });
  for (const s of [-1, 1]) g.box(l + 0.24, 0.62, 0.14, x, ACHSE - 0.55, s * (r + 0.13), C.eisen, { stuff: 'metall' });
  g.cyl(0.1, 0.1, 2 * r + 0.5, x, ACHSE - 0.62 - r - 0.25, 0, C.stahl, { rx: Math.PI / 2, stuff: 'metall' }, 8);
  const [kx, kz] = KORB;
  for (const s of [-1, 1]) { g.box(1.1, 0.5, 0.06, kx, boden, kz + s * 0.42, C.brettDunkel, { stuff: 'holz' }); g.box(0.06, 0.5, 0.78, kx + s * 0.52, boden, kz, C.brettDunkel, { stuff: 'holz' }); }
  for (let i = 0; i < 12; i++) locke(g, 0.12, kx - 0.33 + (i % 4) * 0.22, boden + 0.3 + (i % 3) * 0.12, kz - 0.24 + ((i * 5) % 12) * 0.045, { ry: i * 1.9, rz: 1.35 + (i % 3) * 0.2 });
}
/** Trommel mit Streifen und Klingen, dreht sich um den Zweig */
function trommel(g: Geo): void {
  const { l, r } = SCHÄLER, quer = { rz: Math.PI / 2, snow: 0 } as const;
  g.cyl(r, r, l, 0, -l / 2, 0, WARE.glas, quer, 18);
  g.cyl(0.5, 0.5, l + 0.02, 0, -l / 2 - 0.01, 0, C.dunkel, quer, 14);
  for (let i = 0; i < 6; i++) {
    const w = (i / 6) * TAU;
    // Klingen wie am Sparschäler, dazwischen helle Streifen
    if (i % 2) g.box(l * 0.92, 0.1, 0.34, 0, Math.cos(w) * (r - 0.01) - 0.05, Math.sin(w) * (r - 0.01), C.papier, { rx: w, snow: 0 });
    else g.box(l * 0.7, 0.2, 0.09, 0, Math.cos(w) * (r + 0.05) - 0.1, Math.sin(w) * (r + 0.05), 0xdfe6ea, { rx: w + 0.5, snow: 0 });
  }
}

export const zulaufTeile = (): Part[] => [
  // Sechs gleiche Zweige auf der Kette: Rückt die Reihe um einen Platz vor, sieht sie wieder aus wie zuvor.
  ...AUF.map((k): Part => ({ name: `zweig${k}`, at: [START, ACHSE - k * ABSTAND * STEIL, k * ABSTAND], draw: aufKette })),
  { name: 'nachschub', at: [0, LAGER.y, LAGER.z], draw: (g) => zweig(g, true) },
  ...STÜCKE.map((k): Part => ({ name: `rinde${k}`, at: [0, ACHSE, 0], draw: (g) => rinde(g, k) })),
  { name: 'trommel', at: [SCHÄLER.x, ACHSE, 0], draw: trommel },
  ...LOCKEN.map((k): Part => ({ name: `locke${k}`, at: [0, 0, 0], draw: (g) => locke(g, 0.15, 0, 0, 0, { ry: 0, rz: Math.PI / 2 }) })),
];
/** Welche davon in der Halle sind und deren Licht bekommen */
export const drinnen = (name: string): boolean => /^(rinde|locke)\d$|^trommel$/.test(name);

/** `weit`: So weit ist das vordere Ende des Zweigs seit dem Häuschen gekommen. `flug` 0…1: Wie groß die Locken sind; steht der Schäler, liegt keine in der Luft. */
export function zulaufPose(run: number, weit: number, flug: number, boden: number): Record<string, Pose> {
  const u = run - Math.floor(run), go = smooth(0.62, 0.94, u) * ABSTAND, ende = START + weit;
  // Tief im Stapel fängt der nächste an, dort sieht ihn niemand. Zum Feierabend liegt er bündig mit den anderen.
  const nach = 1.1 - smooth(0.02, 0.2, u) + (-4.6 - 0.1) * smooth(0.5, 0.88, u);
  const [kx, kz] = KORB, { x, l, r } = SCHÄLER, los = x - l / 2 + LANG - START - 0.2;
  return {
    ...Object.fromEntries(AUF.map((k) => [`zweig${k}`, { z: -go, y: go * STEIL }])),
    nachschub: { x: nach },
    ...Object.fromEntries(STÜCKE.map((k) => [`rinde${k}`, { x: ende, show: ende - LANG + k * STÜCK < x - l / 2 }])),
    trommel: { rx: run * TAU * 9 },
    ...Object.fromEntries(LOCKEN.map((k) => {
      // Die letzte fliegt mit dem letzten Stück Rinde, die erste `LANG` vorher.
      const seit = weit - (los - LANG) - k * LOCKT, t = (((seit % (LOCKEN.length * LOCKT)) + LOCKEN.length * LOCKT) % (LOCKEN.length * LOCKT)) / FLUG, start = weit - t * FLUG, w = k * 2.4;
      const show = flug > 0.02 && t < 1 && start > los - LANG && start < los, s = Math.max(0.01, flug * smooth(0, 0.15, t));
      return [`locke${k}`, { show, x: x + (kx + Math.cos(w) * 0.25 - x) * t, y: ACHSE + r * 0.8 + (boden + 0.55 - ACHSE - r * 0.8) * t + 4 * t * (1 - t) * (0.9 + (k % 3) * 0.25), z: 0.35 + (kz + Math.sin(w) * 0.2 - 0.35) * t, sx: s, sy: s, sz: s, rx: t * 5 + k, ry: w + t * 2, rz: t * 7 }];
    })),
  };
}

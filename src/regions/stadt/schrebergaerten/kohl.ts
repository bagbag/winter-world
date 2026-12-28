import type { Geo } from '../../../view/geo.ts';
import { AREA, C, D, DRY, GATE, stab, reif, WARE, around, frame, gatePose, gieskanne, dot, glas, haengelampe, hocker, icicles, kompost, kompostNah, lathe, lights, line, nummer, patch, perle, posts, rect, regal, rohbau, roofPlate, seeded, sheet, topf, tonne, tonneNah, tritte, times, type Model, type Raum, type Rohbau, type V3, type Zeit } from './kit.ts';
import { buch, kerze } from '../../einrichtung.ts';

/*
 * Garten 1, Tante Hedwigs Riesenkohl. Der Zaun ist ein Zollstock, damit überall gemessen werden kann.
 * Kohl (0,75 | 1,35), Messlatte daneben, Leiter lehnt an. Laube links hinten.
 */
const KOHL: V3 = [0.72, 0.16, 1.3], R = 1.02, LATTE: V3 = [2.22, 0, 0.95], HX = -1.6, HZ = -1.95, HW = 2.3, HD = 2;
const GRUEN = 0x6fa04f;
const LAUBE: Rohbau = { w: HW, d: HD, color: 0xc9963c, inner: 0xe2c07a, seed: 11, side: (z) => 1.72 + (1 - Math.abs(z)) * 0.72, back: [rect(-0.75, -0.05, 0.85, 1.4)], backCuts: [-0.75, -0.05], left: [rect(-0.4, 0.35, 0.8, 1.4)], sideCuts: [-0.4, 0, 0.35] };

/** Ein Blatt schmiegt sich an die Kugel und rollt oben und seitlich nach außen. */
function blatt(g: Geo, a: number, from: number, to: number, wide: number, r: number, curl: number, color: number, nu: number, nv: number, both = true): void {
  sheet(g, nu, nv, (u, v) => {
    const s = u * 2 - 1, half = wide * Math.sin(Math.PI * (0.16 + v * 0.7)), t = a + s * half, e = from + (to - from) * (v - 0.12 * s * s * v);
    const q = r * (1 + curl * v ** 3 + 0.1 * curl * Math.abs(s) ** 3 + 0.035 * Math.sin(u * 19 + a * 7) * Math.abs(s) * (0.4 + v));
    return [Math.sin(t) * Math.cos(e) * q, r * 0.82 + Math.sin(e) * q * 0.86, Math.cos(t) * Math.cos(e) * q];
  }, color, { snow: 0.25 }, (u, v) => { const s = Math.abs(u * 2 - 1); return 0.78 + 0.35 * v + (s < 0.08 ? 0.45 : 0) + s ** 4 * 0.3; }, both);
}
function kopf(g: Geo): void {
  g.ball(R * 0.8, 0, R * 0.86, 0, 0xa9c97e, { snow: 0.4 }, 12);
  g.cyl(0.24, 0.32, 0.3, 0, -0.1, 0, 0xcfd8a6, DRY, 8);
  // Innere Blätter legen sich übereinander und schließen den Kopf
  times(3, (i) => blatt(g, i * 2.094 + 0.5, -0.1, 1.95, 1.5, R * (0.83 + i * 0.012), 0.015, [0xa9c97e, 0x9cc070, 0xb4d08a][i]!, 7, 5, false));
  times(5, (i) => blatt(g, i * 1.257 + 0.2, -0.3, 1.3, 0.95, R * 0.9, 0.09, 0x86b25e, 7, 5, false));
  times(6, (i) => blatt(g, i * 1.047 + 0.65, -0.8, 0.8, 0.78, R * 0.98, 0.24, GRUEN, 7, 5));
  times(7, (i) => blatt(g, i * 0.898, -1.05, 0.12, 0.68, R * 1.02, 0.44, 0x55873f, 7, 4));
  // Rippen auf den äußeren Blättern
  for (const [n, d, o, r] of [[6, 1.047, 0.65, 1.0]] as const) times(n, (i) => {
    const a = i * d + o, p = (e: number, k: number, s = 0): V3 => [Math.sin(a + s) * Math.cos(e) * R * k, R * 0.82 + Math.sin(e) * R * k * 0.86, Math.cos(a + s) * Math.cos(e) * R * k];
    line(g, [p(-0.55, r + 0.01), p(-0.2, r + 0.02), p(0.15, r + 0.05)], 0.016, 0x94bb6e, DRY);
  });
}
/** Ein ganz gewöhnlicher Kohl, zum Vergleich */
function klein(g: Geo, x: number, y: number, z: number, k: number, fein: boolean): void {
  g.ball(0.17 * k, x, y + 0.13 * k, z, 0x8fb566, { snow: 0.7 }, fein ? 9 : 7);
  if (fein) times(5, (i) => { const a = i * 1.257 + x; g.ball(0.13 * k, x + Math.cos(a) * 0.15 * k, y + 0.08 * k, z + Math.sin(a) * 0.15 * k, GRUEN, { sy: 0.75, sx: 0.5, ry: -a, rz: 0.5, snow: 0.5 }, 5); });
}
const zoll = (g: Geo, x: number, z: number, ry: number, l: number, i: number, fein: boolean): void => g.at(x, 0, z, ry, () => {
  for (const y of [0.24, 0.52]) {
    if (!fein) g.box(l + 0.05, 0.13, 0.03, 0, y, (i % 2) * 0.018, 0xe8c65a, { snow: 0.5 });
    else times(Math.round(l / 0.2), (k) => patch(g, 0.013, k % 5 ? 0.045 : 0.09, -l / 2 + 0.1 + k * 0.2, y + (k % 5 ? 0.03 : 0.05), (i % 2) * 0.018 + 0.019, k % 5 ? C.tinte : C.rot));
  }
});

/* ---------------------------------------------------------------- Innen */
const HOLZ = { snow: 0, stuff: 'holz' } as const, STOFF = { snow: 0, stuff: 'stoff' } as const, METALL = { snow: 0, stuff: 'metall' } as const, PAPIER = { snow: 0, stuff: 'putz' } as const;
const THEKE = 0.94, KERZE: V3 = [0.83, THEKE + 0.02, -0.6], LAMPE: V3 = [0.1, 1.78, -0.1];

function innenhaut(g: Geo): void {
  rohbau(g, LAUBE, 'innen');
  // Bretter unter dem Dach
  for (const s of [-1, 1]) sheet(g, 1, 1, (u, v) => { const z = s * 1.02 * v; return [s * (u - 0.5) * (HW - 0.05), 2.4 - Math.abs(z) * 0.744, z]; }, 0xa9743f, { snow: 0, stuff: 'bretter' }, undefined, false);
  // Fensterrahmen von innen; der äußere bekommt nur das Licht der Straße.
  const rahmen = (w: number, h: number, x: number, y: number): void => void g.box(w, h, 0.02, -0.4 + x, y, -HD / 2 + 0.055, C.creme, { snow: 0, stuff: 'lack' });
  for (const s of [-1, 1]) { rahmen(0.062, 0.68, s * 0.35, 0.785); rahmen(0.76, 0.062, 0, s > 0 ? 1.391 : 0.797); }
  rahmen(0.037, 0.55, 0, 0.85); rahmen(0.7, 0.037, 0, 1.1515);
  g.box(HW - 0.2, 0.08, 0.5, 0, THEKE - 0.08, -0.7, C.hell, HOLZ);
}

function einrichtung(g: Geo): void {
  const b = -HD / 2 + 0.03, r = seeded(17);
  haengelampe(g, 0.1, 2.3, -0.1, 0.42, C.grün);
  // Wachstumskurve, sie verlässt das Blatt
  g.box(0.8, 0.62, 0.012, 0.6, 1.08, b + 0.01, C.papier, PAPIER);
  line(g, [[0.28, 1.16, b + 0.026], [0.42, 1.19, b + 0.026], [0.56, 1.27, b + 0.026], [0.7, 1.42, b + 0.026], [0.84, 1.62, b + 0.026], [0.94, 1.86, b + 0.026]], 0.014, C.rot, DRY);
  line(g, [[0.26, 1.66, b + 0.022], [0.26, 1.13, b + 0.022], [0.95, 1.13, b + 0.022]], 0.008, C.tinte, DRY);
  // Sauerkraut vom Vorjahr
  times(8, (i) => glas(g, -0.98 + i * 0.13, THEKE, -0.84, i % 3 ? 0xc7cf96 : WARE.glas, 0.95, DRY));
  times(6, (i) => glas(g, -0.93 + i * 0.13, THEKE, -0.68, 0xd4d9a8, 0.8, DRY));
  // Unterbau: Kisten mit kleinen Köpfen, die es nicht auf die Waage geschafft haben
  g.box(HW - 0.2, 0.05, 0.42, 0, 0.42, -0.72, C.holz, HOLZ);
  times(3, (i) => {
    const x = -0.75 + i * 0.5;
    g.box(0.36, 0.2, 0.3, x, 0.47, -0.72, [C.latte, C.hell, C.latte][i]!, { snow: 0, stuff: 'bretter' });
    times(2, (k) => perle(g, 0.075, x - 0.08 + k * 0.16, 0.695, -0.69 - (k % 2) * 0.04, [0x8fb566, GRUEN, 0x86b25e][(i + k) % 3]!, { snow: 0, ry: i + k }));
  });
  for (const s of [-1, 1]) g.box(0.08, 0.7, 0.39, s * 0.95, 0.16, -0.72, C.dunkel, HOLZ);
  // Waage und Pokale
  g.box(0.26, 0.1, 0.2, 0.32, THEKE, -0.68, C.rot, DRY); dot(g, 0.04, 0.32, THEKE + 0.05, -0.578, C.creme, DRY, 8); g.cyl(0.1, 0.1, 0.02, 0.32, 1.13, -0.68, C.stahl, METALL, 10); g.cyl(0.02, 0.02, 0.1, 0.32, 1.03, -0.68, C.stahl, METALL, 5); klein(g, 0.32, 1.14, -0.68, 0.45, false);
  regal(g, -0.42, 1.62, b + 0.12, 1.2, 0.2, HOLZ);
  times(4, (i) => { const k = 1 + (i % 2) * 0.35; lathe(g, [[0.05 * k, 0], [0.015 * k, 0.04 * k], [0.015 * k, 0.08 * k], [0.06 * k, 0.16 * k], [0.065 * k, 0.2 * k]], -0.85 + i * 0.28, 1.655, b + 0.12, C.messing, METALL, 9); });
  // Messbuch und eine Kerze im Einmachglas, falls der Strom ausfällt
  buch(g, 0.6, THEKE, -0.6, WARE.papier, 0.3);
  g.cyl(0.06, 0.06, 0.022, KERZE[0], THEKE, KERZE[2], C.rot, DRY, 7); kerze(g, ...KERZE, 0.11, { r: 0.034 });
  // Steckbrief: gesucht wird eine Schnecke
  g.at(HW / 2 - 0.035, 1.1, 0.25, -Math.PI / 2, () => {
    g.box(0.44, 0.52, 0.012, 0, 0, 0, C.papier, PAPIER);
    reif(g, 0.09, 0.03, 0.03, 0.29, 0.012, 0xa5673a, DRY); g.ball(0.05, 0.03, 0.29, 0.012, 0xc98a4e, DRY, 7);
    line(g, [[-0.15, 0.17, 0.016], [0.15, 0.17, 0.016]], 0.024, 0xd9b48c, DRY); stab(g, [-0.14, 0.18, 0.016], [-0.19, 0.29, 0.016], 0.012, 0xd9b48c, DRY);
    g.box(0.32, 0.04, 0.006, 0, 0.42, 0.008, C.rot, DRY); g.box(0.24, 0.03, 0.006, 0, 0.07, 0.008, C.tinte, DRY);
  });
  hocker(g, -0.35, 0.05, 0.17, C.rot);
  g.box(0.5, 0.014, 0.75, 0.55, 0.172, 0.25, C.blau, STOFF); for (const z of [0.05, 0.45]) patch(g, 0.5, 0.1, 0.55, 0.188, z, C.creme, { ...STOFF, rx: -Math.PI / 2 });
  for (const s of [-1, 1]) g.ball(0.075, 0.95 + s * 0.09, 0.22, 0.82, C.grün, { ...STOFF, sz: 1.7, sy: 0.8 }, 7);
  // Der Kohl wächst schneller, als Hedwig strickt: die nächste Mütze, zwei Nummern größer
  lathe(g, [[0.15, 0], [0.165, 0.03], [0.155, 0.1], [0.13, 0.12]], -0.35, 0.53, 0.05, WARE.band, STOFF, 9);
  stab(g, [-0.52, 0.63, 0.1], [-0.2, 0.7, 0.02], 0.009, C.stahl, DRY); stab(g, [-0.47, 0.7, -0.03], [-0.17, 0.62, 0.14], 0.009, C.stahl, DRY);
  g.ball(0.085, 0.02, 0.255, 0.5, WARE.band, STOFF, 7);
  line(g, [[-0.2, 0.56, 0.1], [-0.16, 0.18, 0.2], [-0.05, 0.178, 0.36], [0.0, 0.19, 0.45]], 0.007, WARE.band, DRY);
  // Nasse Tritte von draußen bis zur Theke
  times(6, (i) => dot(g, 0.05, -0.62 + i * 0.07 + (i % 2) * 0.12, 0.174, 0.86 - i * 0.2, 0x5b3d26, { snow: 0, rx: -Math.PI / 2, sy: 1.8, ry: r() * 0.4 }, 6));
}
const inLaube = (f: (g: Geo) => void) => (g: Geo): void => g.at(HX, 0, HZ, 0, () => f(g));
const dort = (x: number, y: number, z: number): V3 => [HX + x, y, HZ + z];
export const hedwigsLaube: Raum = {
  plan: {
    box: { x0: HX - HW / 2 + 0.02, x1: HX + HW / 2 - 0.02, y0: 0.16, y1: 2.42, z0: HZ - HD / 2 + 0.02, z1: HZ + HD / 2 },
    lights: [
      { kind: 'fenster', at: dort(0, 0.95, HD / 2), size: [2.1, 1.45], ry: Math.PI },
      { kind: 'fenster', at: dort(-0.4, 1.12, -HD / 2 + 0.03), size: [0.7, 0.55] }, { kind: 'fenster', at: dort(-HW / 2 + 0.03, 1.1, 0), size: [0.75, 0.6], ry: Math.PI / 2 },
      { kind: 'lampe', at: dort(...LAMPE) }, { kind: 'kerze', at: dort(KERZE[0], KERZE[1] + 0.17, KERZE[2]) },
    ],
  },
  fest: inLaube(innenhaut), nah: inLaube(einrichtung),
};

export const kohlgarten: Model<Zeit> = {
  name: 'kohlgarten',
  area: { ...AREA, top: 3.3 },
  base: (g) => {
    around(1.1, (x, z, ry, l, i) => zoll(g, x, z, ry, l, i, false));
    for (const [x, z] of posts) { g.box(0.12, 0.86, 0.12, x, 0, z, C.dunkel); g.box(0.17, 0.05, 0.17, x, 0.86, z, C.schnee); }
    // Beet mit Brettern
    g.box(3.2, 0.2, 3, 0.95, 0, 1.55, C.erde, { snow: 0.45 });
    for (const [w, d, x, z] of [[3.3, 0.08, 0.95, 3.05], [3.3, 0.08, 0.95, 0.05], [0.08, 3, -0.68, 1.55], [0.08, 3, 2.58, 1.55]] as const) g.box(w, 0.28, d, x, 0, z, C.holz);
    // Messlatte, höher als jedes Haus im Garten
    g.at(LATTE[0], 0, LATTE[2], 0, () => {
      times(12, (i) => g.box(0.26, 0.25, 0.07, 0, 0.1 + i * 0.25, 0, i % 2 ? C.rot : C.creme, DRY));
      g.box(0.34, 0.06, 0.14, 0, 3.1, 0, C.messing);
      stab(g, [0, 0.1, -0.45], [0, 1.5, -0.03], 0.03, C.dunkel);
    });
    // Laube in Senfgelb, Satteldach mit First entlang x
    g.at(HX, 0, HZ, 0, () => {
      rohbau(g, LAUBE, 'außen');
      const x = HW / 2 + 0.2;
      roofPlate(g, [[-x, 1.56, 1.26], [x, 1.56, 1.26], [x, 2.5, 0], [-x, 2.5, 0]], 0x8f4632);
      roofPlate(g, [[x, 1.56, -1.26], [-x, 1.56, -1.26], [-x, 2.5, 0], [x, 2.5, 0]], 0x8f4632);
      g.cyl(0.11, 0.11, 2 * x - 0.06, 0, 2.5 - x + 0.1, 0, C.schnee, { rz: Math.PI / 2 }, 8);
      frame(g, -0.4, 0.85, -HD / 2, 0.7, 0.55, C.creme);
    });
    tonne(g, -0.18, -1.35, 0x4d7186, false);
    kompost(g, -2.3, 2.85, 0, C.latte);
  },
  detail: (g) => {
    around(1.1, (x, z, ry, l, i) => zoll(g, x, z, ry, l, i, true));
    nummer(g, 1, 0.78, 0.68, -D / 2 - 0.03, Math.PI);
    tritte(g, [[0.1, -3.1], [0.4, -2.5], [0.75, -1.9], [0.7, -1.2], [0.2, -0.6], [-0.7, -0.5]], 3);
    tonneNah(g, -0.18, -1.35, 5);
    kompostNah(g, -2.3, 2.85, 0, 6);
    // Teilstriche, jeder halbe mit Punkt
    times(30, (i) => patch(g, i % 5 ? 0.09 : 0.17, 0.014, LATTE[0] + (i % 5 ? 0.085 : 0.045), 0.14 + i * 0.1, LATTE[2] + 0.04, C.tinte));
    // Stelltafeln früherer Tage: eine Fahne je Rekord
    times(5, (i) => { const y = 0.95 + i * 0.13; stab(g, [LATTE[0] + 0.13, y, LATTE[2]], [LATTE[0] + 0.42, y, LATTE[2]], 0.01, C.stahl, DRY); g.box(0.15, 0.09, 0.01, LATTE[0] + 0.35, y - 0.09, LATTE[2], [C.rot, C.senf, C.blau][i % 3]!, DRY); });
    // Leiter am Kohl, Strohmatten gegen kalte Füße
    for (const s of [-1, 1]) stab(g, [-0.62 + s * 0.02, 0.2, 1.9 + s * 0.19], [0.02 + s * 0.02, 1.75, 1.62 + s * 0.19], 0.028, C.hell);
    times(6, (i) => { const t = 0.12 + i * 0.155; stab(g, [-0.62 + 0.64 * t, 0.2 + 1.55 * t, 1.71 - 0.28 * t], [-0.62 + 0.64 * t, 0.2 + 1.55 * t, 2.09 - 0.28 * t], 0.02, C.hell); });
    const r = seeded(9);
    times(34, () => { const a = r() * 6.28, q = 0.78 + r() * 0.42; stab(g, [KOHL[0] + Math.cos(a) * q, 0.22, KOHL[2] + Math.sin(a) * q], [KOHL[0] + Math.cos(a + 0.34) * q, 0.23 + r() * 0.05, KOHL[2] + Math.sin(a + 0.34) * q], 0.013, C.stroh, { snow: 0.1 }); });
    // Die Vergleichsgruppe mit eigenen, sehr kurzen Latten
    for (const [x, z, k] of [[-0.35, 2.75, 1], [0.35, 2.8, 0.85], [2.2, 2.7, 0.7], [-0.4, 0.4, 0.95]] as const) {
      klein(g, x, 0.18, z, k, true);
      times(4, (i) => g.box(0.05, 0.08, 0.02, x + 0.27, 0.2 + i * 0.08, z, i % 2 ? C.creme : C.rot, DRY));
    }
    gieskanne(g, 0.45, 0, -0.55, 2.4, C.blau);
    lights(g, [-0.5, 1.72, -0.75], [LATTE[0], 3.0, LATTE[2] - 0.06], 0.35, 13);
    g.at(HX, 0, HZ, 0, () => {
      icicles(g, [-1.25, 1.5, 1.27], [1.25, 1.5, 1.27], 13, 4);
      // Wetterfahne: Kohl mit Pfeil
      stab(g, [0.8, 2.5, 0], [0.8, 3.12, 0], 0.018, C.eisen, DRY); stab(g, [0.45, 3, 0], [1.15, 3, 0], 0.014, C.eisen, DRY); g.cone(0.05, 0.12, 1.15, 2.94, 0, C.eisen, { snow: 0, rz: -Math.PI / 2 }, 5); g.ball(0.12, 0.8, 3.16, 0, C.grün, { sz: 0.3 }, 8);
      topf(g, -0.98, 0, 1.18, 0.12); topf(g, 0.98, 0, 1.2, 0.1);
      for (const x of [-0.98, 0.98]) times(4, (i) => stab(g, [x, 0.18, 1.19], [x + Math.cos(i * 1.6) * 0.12, 0.42, 1.19 + Math.sin(i * 1.6) * 0.12], 0.014, 0x7d5f3a));
    });
  },
  parts: [
    // Der Kohl wächst wirklich, ein halbes Prozent am Tag
    { name: 'kohl', at: KOHL, draw: (g) => {
      kopf(g);
      // Handgestrickte Mütze gegen Nachtfrost, etwas knapp geraten
      lathe(g, [[0.46, 0], [0.5, 0.05], [0.5, 0.15], [0.45, 0.19], [0.42, 0.3], [0.3, 0.45], [0.12, 0.54], [0, 0.55]], 0.1, R * 1.5, 0.06, WARE.band, { snow: 0.1, rz: -0.12, rx: 0.06 }, 16);
      times(16, (i) => { const a = i * 0.3927; stab(g, [0.11 + Math.cos(a) * 0.51, R * 1.5 + 0.02, 0.06 + Math.sin(a) * 0.51], [0.13 + Math.cos(a) * 0.51, R * 1.5 + 0.17, 0.07 + Math.sin(a) * 0.51], 0.022, 0xd8534a, DRY); });
      g.ball(0.14, 0.17, R * 1.5 + 0.63, 0.1, C.creme, { snow: 0.5 }, 9);
    } },
    { name: 'marke', at: [LATTE[0], 0, LATTE[2]], draw: (g) => {
      g.box(0.4, 0.07, 0.15, 0, -0.035, 0, C.messing, DRY);
      g.box(0.85, 0.035, 0.035, -0.6, -0.018, 0.05, C.messing, DRY);
      g.ball(0.05, 0, 0, 0.09, C.rot, DRY, 7);
    } },
    { name: 'pforte', at: [-GATE + 0.06, 0, -D / 2], draw: (g) => {
      for (const y of [0.24, 0.52]) g.box(1.08, 0.13, 0.03, 0.54, y, 0, 0xe8c65a);
      stab(g, [0.03, 0.28, 0.02], [1.05, 0.6, 0.02], 0.025, C.dunkel);
      g.ball(0.04, 1.02, 0.45, -0.04, C.messing, DRY, 6);
    } },
  ],
  pose: (t) => {
    const k = 0.93 + ((t.day - 1) % 28) * 0.005;
    // Gemessen wird morgens; bis dahin steht der Zeiger auf gestern
    const known = 0.93 + ((t.hour < 9.5 ? Math.max(0, t.day - 2) : t.day - 1) % 28) * 0.005;
    return { kohl: { sx: k, sy: k, sz: k }, marke: { y: KOHL[1] + R * 1.98 * known + 0.07 }, pforte: gatePose(t, 1.2) };
  },
  lamps: [{ x: HX, y: 1.8, z: HZ + 2, r: 2.4, color: 0xffb765, power: 0.5 }, { x: 0.9, y: 2.2, z: 1.5, r: 3, color: 0xffc27a, power: 0.6 }],
  windows: [],
  signs: [{ text: 'HEDWIGS KOHL\nBitte nicht anlehnen', w: 1.5, h: 0.46, at: [0.9, 0.52, D / 2 + 0.07], ry: 0, o: { bg: '#3f5a34', fg: '#f3e6c4', px: 170 } }],
  smokes: [],
};

import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, INNEN, WARE, dreh, eckig, kreis, lagen, laterne, loft, nase, nasen, platte, put, rohr, rolle, schicht, stumpf, windowAt, type Model, type V3 } from './kit.ts';
import { BODEN } from './wagen.ts';

/*
 * Beide Stationen liegen an der Achse x = 0, bergauf zeigt nach −z, der Bahnsteig liegt rechts bei +x.
 * y = 0 ist die Trassenkurve. Der Bahnsteig ist genau so hoch wie der Wagenboden, die Kante liegt 0,2 neben dem Wagen.
 */
const KANTE = 1.4, B1 = 5.9;

/** Bahnsteig von z0 bis z1 auf Gipsfüßen, Treppe am Ende `zt`, das zugleich z0 oder z1 ist */
function steig(g: Geo, z0: number, z1: number): void {
  schicht(g, B1 - KANTE, 0.22, z1 - z0, (KANTE + B1) / 2, BODEN - 0.22, (z0 + z1) / 2, C.gips, { snow: 0.5, quell: 0.03, r: 0.1 });
  lagen(g, B1 - 3.3, BODEN, z1 - z0 - 0.3, (3.2 + B1) / 2, -0.3, (z0 + z1) / 2, 3, { quell: 0.07 });
  g.box(0.16, 0.03, z1 - z0 - 0.1, KANTE + 0.2, BODEN, (z0 + z1) / 2, WARE.holz, { snow: 0.1 });
}
const STUFEN = 5;
/** Treppe vom Boden auf den Bahnsteig, läuft von (x, z) aus in Richtung `dir` hinunter */
function treppe(g: Geo, x: number, z: number, w: number, dir: 1 | -1 = 1): void {
  for (let i = 0; i < STUFEN; i++) schicht(g, w, (BODEN / STUFEN) * (STUFEN - i) + 0.3, 0.42, x, -0.3, z + dir * (0.2 + i * 0.4), i % 2 ? C.gips : C.gipsWarm, { snow: 0.5, quell: 0.03, r: 0.06, n: 2 });
}
function gelaender(g: Geo, p: readonly V3[]): void {
  p.forEach((a, i) => {
    g.cyl(0.05, 0.05, 0.85, ...a, C.holzDunkel, { snow: 0.3 }, 6);
    g.ball(0.08, a[0], a[1] + 0.88, a[2], C.messing, { snow: 0.2 }, 6);
    const b = p[i + 1];
    if (b) for (const h of [0.45, 0.8]) g.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.035, C.holzHell, { snow: 0.4 });
  });
}
/** Bank aus einem Reibebrett: Griff unten, sitzen oben */
export function reibebank(g: Geo, x: number, y: number, z: number, ry: number, o = DRY): void {
  g.at(x, y, z, ry, () => {
    g.box(1.7, 0.09, 0.46, 0, 0.38, 0, C.holzHell, o);
    g.box(1.7, 0.05, 0.46, 0, 0.33, 0, 0xd9a05e, o);
    for (const s of [-1, 1]) g.box(0.12, 0.34, 0.36, s * 0.62, 0, 0, C.holzDunkel, o);
    rohr(g, [[-0.4, 0.33, 0], [-0.34, 0.18, 0], [0.34, 0.18, 0], [0.4, 0.33, 0]], 0.045, C.holzDunkel, { ...o, n: 8, seg: 6 });
  });
}
/** Gipssack, halb voll und müde */
export function sack(g: Geo, x: number, y: number, z: number, k: number, ry: number, o = { snow: 0.5 }): void {
  g.at(x, y, z, ry, () => {
    const r = (w: number, d: number, h: number, t = 0): V3[] => eckig(w, d, 0.1).map(([a, b]) => [a + t, h, b]);
    put(g, loft([r(0.56, 0.36, 0), r(0.66, 0.44, 0.12), r(0.62, 0.4, 0.5), r(0.6, 0.16, 0.76, 0.02), r(0.58, 0.05, 0.86, 0.03)], true), 0xd8c49a, o);
    g.box(0.34, 0.2, 0.02, 0, 0.26, 0.215, WARE.papier, DRY);
  }, k);
}
/** Säule aus ungleichen Gipsscheiben */
function saeule(g: Geo, x: number, z: number, h: number, r: number): void {
  const n = 4;
  // Fuß im Boden: Neben der Trasse liegt das Gelände etwas tiefer als die Station
  g.cyl(r * 0.9, r, 0.9, x, -0.9, z, C.gipsWarm, { snow: 0.2 }, 9);
  for (let i = 0; i < n; i++) {
    const q = r * (i % 2 ? 1.08 : 0.94), t = h / n;
    dreh(g, [[0, 0], [q * 0.92, 0], [q, t * 0.3], [q, t * 0.7], [q * 0.92, t], [0, t]], x, i * t, z, i % 2 ? C.gipsWarm : C.gips, { snow: 0.2, seg: 9 });
  }
}

/* --------------------------------------------------------- Talstation */
/** Mitte des Dachs, Halbmesser am Rand */
const DX = 1.35, DZ = -5.2, DR = 5.9, DY = 5.4;
export const talstation: Model = {
  name: 'Talstation',
  area: { x0: -5.2, x1: 7.8, z0: -11.8, z1: 3, top: 11.6 },
  base: (g) => {
    steig(g, -10.4, -0.2);
    treppe(g, 4.4, -0.2, 2.4);
    for (const [x, z] of [[-3.45, -6.1], [-3.45, -1.7], [5.4, -9.2], [5.4, -1.1]] as const) saeule(g, x, z, DY + 0.35, 0.5);
    // Dach: ein umgestülpter Gipsbecher aus Gummi, ungespült
    dreh(g, [[DR - 0.35, DY + 0.15], [DR, DY], [DR + 0.22, DY + 0.18], [DR + 0.12, DY + 0.42], [DR - 0.12, DY + 0.5], [DR - 0.75, DY + 2.1], [DR - 1.9, DY + 3.7], [DR - 3.1, DY + 4.55], [2.25, DY + 4.85], [2.3, DY + 5.25], [2.1, DY + 5.35], [0, DY + 5.1]], DX, 0, DZ, C.gummi, { snow: 0.45, seg: 36 });
    dreh(g, [[0, DY + 4.4], [DR - 3.2, DY + 4.3], [DR - 1, DY + 2.1], [DR - 0.34, DY + 0.2]].reverse() as [number, number][], DX, 0, DZ, 0xd9764f, { snow: 0, glow: 0.35, seg: 24 });
    // Gipsreste laufen außen herunter
    for (let i = 0; i < 13; i++) {
      const a = i * 0.483 + 0.2 + ((i * 3) % 4) * 0.06, l = 0.8 + ((i * 5) % 7) * 0.3, p: V3[] = [];
      for (let j = 0; j < 5; j++) {
        const h = DY + 5 - (j / 4) * l * 1.35, r = h > DY + 4.55 ? 2.4 + (DY + 4.85 - h) * 1.6 : h > DY + 3.7 ? DR - 1.9 - (h - DY - 3.7) * 1.4 : DR - 0.75 - (h - DY - 2.1) * 0.72;
        p.push([DX + Math.sin(a) * (r + 0.02), h, DZ + Math.cos(a) * (r + 0.02)]);
      }
      rohr(g, p, 0.2 + (i % 3) * 0.06, C.gips, { n: 6, seg: 6, snow: 0.6 });
      g.ball(0.3 + (i % 3) * 0.05, ...p[4]!, C.gips, { snow: 0.6 }, 8);
    }
    // Prellbock: Kasten und Stift, das untere Ende jedes Reißverschlusses
    g.box(1.7, 1, 0.7, 0, -0.1, 0.55, C.messing, { snow: 0.3, glow: 0.05 });
    g.box(0.45, 1.5, 0.5, -0.45, -0.1, 0.55, C.messingDunkel, { snow: 0.3, glow: 0.05 });
    schicht(g, 5.8, 0.5, 1.6, 0, -0.42, 0.75, C.gips, { r: 0.4 });
  },
  detail: (g) => {
    const top = BODEN;
    // Kassenhäuschen: eine Garnrolle mit Fensterchen
    rolle(g, 4.9, top, -8.3, 0.95, 2.35, C.garn);
    g.box(0.86, 0.7, 0.3, 4.42, top + 0.95, -7.5, C.dunkel, { ry: -0.55, snow: 0 });
    g.box(0.7, 0.54, 0.32, 4.4, top + 1.03, -7.46, C.warm, { ry: -0.55, snow: 0, glow: -1.1 });
    g.box(1.05, 0.08, 0.42, 4.36, top + 0.9, -7.4, C.holz, { ry: -0.55, snow: 0 });
    dreh(g, [[0, 0.12], [0.03, 0.12], [0.11, 0.03], [0.11, 0], [0, 0]], 4.6, top + 0.98, -7.22, C.messing, { snow: 0, seg: 8 });
    // Bänke, Koffer, Säcke, Wanderstöcke
    reibebank(g, 5.05, top, -5.6, -Math.PI / 2);
    reibebank(g, 5.05, top, -3.3, -Math.PI / 2);
    for (const [x, y, z, w, h, c] of [[3.9, 0, -9.8, 0.8, 0.5, 0x7b4a2c], [3.95, 0.5, -9.8, 0.62, 0.36, 0x2f6d76], [3, 0, -9.85, 0.5, 0.62, 0xb9874e]] as const) {
      g.box(w, h, 0.34, x, top + y, z, c, DRY);
      for (const s of [-1, 1]) g.box(0.05, h + 0.02, 0.36, x + s * w * 0.3, top + y, z, C.messing, DRY);
      g.torus(0.09, 0.02, x, top + y + h, z, C.dunkel, DRY);
    }
    sack(g, -4.1, -0.1, -0.2, 1.3, 0.5);
    sack(g, -4.5, -0.1, 0.7, 1.15, -0.3);
    // Uhr und Laterne unter dem Dach
    g.beam([DX, DY + 4.3, DZ], [DX, DY + 0.75, DZ], 0.04, C.eisen, DRY);
    g.cyl(0.62, 0.3, 0.3, DX, DY + 0.55, DZ, C.eisen, DRY, 12);
    g.ball(0.33, DX, DY + 0.45, DZ, C.warm, { snow: 0, glow: 2.4 }, 10);
    laterne(g, 5.4, DY - 1.3, -0.45, 1.3);
    g.beam([5.4, DY - 0.75, -0.9], [5.4, DY - 0.85, -0.45], 0.03, C.eisen, DRY);
    gelaender(g, [[5.75, top, -0.5], [5.75, top, -2.2]]);
    gelaender(g, [[5.75, top, -6.8], [5.75, top, -8]]);
    gelaender(g, [[2.7, top, -10.25], [4.2, top, -10.25], [5.75, top, -10.25]]);
    // Schildträger am Rand des Bechers
    for (const s of [-1, 1]) g.beam([DX + s * 1.6, DY + 0.9, DZ + DR - 0.6], [DX + s * 1.6, DY + 0.72, DZ + DR + 0.42], 0.05, C.eisen, DRY);
    nasen(g, [KANTE + 1.6, BODEN - 0.18, -0.24], [B1 - 0.1, BODEN - 0.18, -0.24], 5, 0.5, 0.1, C.gips);
    for (let i = 0; i < 9; i++) { const a = -1.1 + i * 0.28; nase(g, DX + Math.sin(a) * (DR + 0.12), DY + 0.1, DZ + Math.cos(a) * (DR + 0.12), 0.25 + ((i * 7) % 5) * 0.09, 0.09, C.gips); }
    // Wachsstift am Haken: gegen klemmende Zähne
    g.beam([0.7, 0.8, 0.95], [1.1, 0.3, 1.1], 0.1, WARE.mehl, DRY);
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 1.5, y: 3, z: -5, r: 7.5, color: C.warm, power: 0.95 }, { x: 4.4, y: 2, z: 1, r: 4.5, color: C.warm, power: 0.6 }],
  windows: [],
  signs: [{ text: 'Reißverschlussbahn', w: 4.4, h: 0.72, o: { bg: '#1f4f58', px: 90 }, at: [DX, DY + 0.7, DZ + DR + 0.5], ry: 0 }, { text: 'hin: hier\nzurück: anders', w: 1.5, h: 0.62, o: { bg: '#f3e9d4', fg: '#57382a', px: 130 }, at: [4.4, BODEN + 2.55, -7.3], ry: -0.4 }],
  smokes: [],
};

/* -------------------------------------------------------- Bergstation */
export const bergstation: Model = {
  name: 'Bergstation',
  area: { x0: -4.8, x1: 6.6, z0: -3.8, z1: 11.4, top: 8.8 },
  base: (g) => {
    steig(g, -1.2, 11);
    treppe(g, 4.6, -1.2, 2.2, -1); // bergseitig, dort beginnt der Weg zum Wetteramt
    for (const [x, z] of [[-3.5, 1], [-3.5, 9.2], [2.6, -0.7], [5.3, 10.2]] as const) saeule(g, x, z, 4.6, 0.46);
    // Dach: eine Glättkelle, liegen gelassen, wo sie gebraucht wurde
    put(g, platte(eckig(10.4, 12.4, 0.5), 0.16), C.stahl, { rx: Math.PI / 2, snow: 0.12 }, [0.9, 4.66, 4.7]);
    put(g, platte(eckig(9.4, 11.2, 1.6, 4), 0.34, [], 0.12), C.schnee, { rx: Math.PI / 2 }, [0.9, 4.88, 4.5]);
    g.box(1.1, 0.24, 7.4, 0.9, 5, 4.6, C.stahl, { snow: 0.3 });
    for (const z of [1.6, 7.6]) rohr(g, [[0.9, 5, z], [0.9, 6.1, z], [0.9, 7.1, z + (z < 4 ? 0.5 : -0.5)]], 0.2, C.stahl, { snow: 0.2, n: 6, seg: 8 });
    put(g, loft([[1.3, 0.3], [0.9, 0.52], [2.6, 0.62], [4.6, 0.68], [6.6, 0.62], [8.3, 0.5], [7.9, 0.3]].map(([z, r], i): V3[] => kreis(r!, 0.9, 7.3, 14).map(([x, y]) => [x, y, i === 0 ? 0.9 : i === 6 ? 8.3 : z!])), true), C.holzHell, { snow: 0.7 });
    // Zwei Endstücke und Filz: Weiter auf geht er nicht
    for (const s of [-1, 1]) g.box(0.7, 0.8, 0.6, s * 0.6, 0, -0.6, C.messing, { snow: 0.3, glow: 0.05 });
    schicht(g, 5.4, 1.5, 1, 0, -0.5, -1.4, C.gips, { r: 0.4 });
    g.box(2, 0.55, 0.3, 0, 0.35, -0.85, WARE.band, DRY);
  },
  detail: (g) => {
    const top = BODEN;
    reibebank(g, 5.2, top, 5, -Math.PI / 2);
    reibebank(g, 5.2, top, 7.6, -Math.PI / 2);
    gelaender(g, [[5.75, top, -0.9], [5.75, top, 0.8], [5.75, top, 2.6], [5.75, top, 4.4], [5.75, top, 6.3], [5.75, top, 8.4], [5.75, top, 10.8], [3.8, top, 10.8], [2, top, 10.8]]);
    // Suppenbord für das Wetteramt: warm halten, Klingel, daneben die Ablage für schlechte Vorhersagen
    g.at(5.15, top, 2.4, -Math.PI / 2, () => {
      g.box(1.5, 0.9, 0.6, 0, 0, 0, C.holz, DRY);
      g.box(1.65, 0.08, 0.75, 0, 0.9, 0, C.holzHell, DRY);
      dreh(g, [[0, 0], [0.24, 0], [0.29, 0.06], [0.29, 0.34], [0.2, 0.44], [0, 0.47]], -0.35, 0.98, 0, 0x4fa382, { snow: 0, seg: 12 });
      for (let i = 0; i < 3; i++) g.cyl(0.13, 0.09, 0.09, 0.2 + i * 0.02, 0.98 + i * 0.07, 0, C.papier, DRY, 10);
      g.box(0.46, 0.6, 0.46, 1.3, 0, 0, C.band, DRY);
      for (let i = 0; i < 7; i++) g.cyl(0.05, 0.05, 0.62, 1.16 + (i % 3) * 0.13, 0.4, -0.12 + Math.floor(i / 3) * 0.12, C.papier, { rz: (((i * 5) % 3) - 1) * 0.12, snow: 0 }, 6);
    });
    // Windrad aus Papier: zeigt, ob oben jemand am Wetter dreht
    g.at(5.3, 4.8, 10.6, 0, () => {
      g.cyl(0.04, 0.04, 1.7, 0, 0, 0, C.stahl, DRY, 6);
      for (let i = 0; i < 4; i++) put(g, platte([[0, 0], [0.62, 0.12], [0.5, 0.5]], 0.03), i % 2 ? WARE.band : WARE.mehl, { rz: (i * Math.PI) / 2, snow: 0 }, [0, 1.65, 0.1]);
      g.ball(0.08, 0, 1.65, 0.15, C.messing, DRY, 6);
    });
    for (const [x, z] of [[3.2, 2], [3.2, 7.6]] as const) { g.beam([x, 4.6, z], [x, 4.1, z], 0.025, C.eisen, DRY); laterne(g, x, 3.8, z, 1.3); }
    nasen(g, [-4.1, 4.62, 10.92], [6, 4.62, 10.92], 13, 0.8, 0.12, C.gips);
    sack(g, -4, -0.1, 1.8, 1.2, 1);
    for (const s of [-1, 1]) g.beam([0.9 + s * 1.3, 4.6, 10.75], [0.9 + s * 1.3, 4.3, 10.85], 0.03, C.eisen, DRY);
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 2.6, y: 3, z: 4.6, r: 7, color: C.warm, power: 0.9 }],
  windows: [],
  signs: [{ text: 'Bergstation', w: 3.4, h: 0.62, o: { bg: '#1f4f58', px: 100 }, at: [0.9, 4.1, 10.95], ry: 0 }, { text: 'Bitte nicht zuziehen', w: 1.9, h: 0.36, o: { bg: '#f3e9d4', fg: '#57382a', px: 130 }, at: [0, 0.62, -0.68], ry: 0 }],
  smokes: [],
};

/* ---------------------------------------------------------- Werkstatt */
const WW = 6.4, WD = 4.8, WH = 2.7;
export const werkstatt: Model<{ /** Pendeln des Schiebers am Kran, rad */ readonly pendel?: number }> = {
  name: 'Hakens Werkstatt',
  area: { x0: -4, x1: 5.6, z0: -3.2, z1: 5, top: 8.2 },
  base: (g) => {
    schicht(g, WW + 0.9, 0.42, WD + 1.5, 0, -0.28, 0.4, C.gipsGrau, { r: 0.4, snow: 0.6 });
    lagen(g, WW, WH, 0.4, 0, 0.12, -WD / 2, 5);
    lagen(g, 0.4, WH, WD, -WW / 2, 0.12, 0, 5, { from: 1 });
    lagen(g, 0.4, WH, WD, WW / 2, 0.12, 0, 5, { from: 3 });
    g.box(WW + 0.5, 0.35, 0.4, 0, WH - 0.2, WD / 2 - 0.1, C.holzDunkel, { snow: 0.3 });
    // Stube unterm Dach, dahinter schläft Haken
    lagen(g, WW - 0.4, 1.72, WD * 0.55, 0, WH + 0.1, -WD * 0.22, 3, { from: 2 });
    // Dach: ein breiter Flächenspachtel, der Stiel ist der Schornstein
    const R = 0.3;
    put(g, platte(eckig(WW + 1.5, WD + 2, 0.25), 0.12), C.stahl, { rx: Math.PI / 2 + R, snow: 0.1 }, [0, WH + 1.92, 0.25]);
    put(g, platte(eckig(WW + 1, WD + 0.9, 0.9), 0.3, [], 0.1), C.schnee, { rx: Math.PI / 2 + R }, [0, WH + 2.19, 0]);
    put(g, loft([[0, 0.42], [0.3, 0.5], [1.4, 0.4], [2.3, 0.52], [2.75, 0.34]].map(([y, r]): V3[] => kreis(r!, 0, 0, 12).map(([x, z]) => [1.8 + x, WH + 2.5 + y!, -1.7 + z]))), C.holzHell, { snow: 0.6 });
    g.cyl(0.58, 0.58, 0.3, 1.8, WH + 2.45, -1.7, C.messing, { snow: 0.2 }, 12);
    // Kranbaum mit einem richtigen Haken
    g.box(0.34, 4, 0.34, 4.3, -0.2, 1.4, C.holzDunkel, { snow: 0.2 });
    g.box(0.28, 0.28, 3.3, 4.3, 3.7, 2.4, C.holz, { snow: 0.7 });
    g.beam([4.3, 2.6, 1.5], [4.3, 3.7, 2.8], 0.1, C.holz, DRY);
  },
  detail: (g) => {
    const I = INNEN;
    g.box(WW - 0.4, 0.05, WD - 0.2, 0, 0.12, 0, C.holz, I);
    g.box(WW - 0.4, WH, 0.05, 0, 0.14, -WD / 2 + 0.24, 0xd9b98a, I);
    for (let i = 0; i < 7; i++) g.box(0.03, 0.02, WD - 0.3, -2.7 + i * 0.9, 0.165, 0, C.holzDunkel, I);
    // Zahnwand: Ersatzzähne nach Größe, einer fehlt immer
    g.box(2.8, 1.35, 0.06, -1.3, 1.25, -WD / 2 + 0.3, C.holzDunkel, I);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) {
      if (y === 1 && x === 5) continue;
      const k = 0.55 + x * 0.05;
      g.box(0.2 * k, 0.24 * k, 0.09, -2.45 + x * 0.29, 1.36 + y * 0.31, -WD / 2 + 0.37, C.messing, { snow: 0, glow: 0.3 });
      stumpf(g, 0.07 * k, 0.07 * k, 0.1, -2.45 + x * 0.29, 1.36 + y * 0.31 + 0.22 * k, -WD / 2 + 0.37, C.messingDunkel, { ...I, rx: Math.PI / 2 }, 6);
    }
    // Werkbank mit Schraubstock, darin ein krummer Zahn
    g.box(3, 0.12, 0.85, -1.35, 0.86, -1.65, C.holzHell, I);
    for (const x of [-2.7, 0]) for (const z of [-1.95, -1.35]) g.box(0.12, 0.74, 0.12, x, 0.14, z, C.holzDunkel, I);
    g.box(0.4, 0.2, 0.3, -2.2, 0.98, -1.5, C.eisen, I);
    g.box(0.12, 0.34, 0.1, -2.2, 1.1, -1.5, C.messing, { ...I, rz: 0.4 });
    g.cyl(0.14, 0.12, 0.2, -1.2, 0.98, -1.75, WARE.papier, I, 9);
    for (let i = 0; i < 3; i++) g.beam([-1.2 + i * 0.05 - 0.05, 1.1, -1.75], [-1.3 + i * 0.12, 1.5, -1.8], 0.022, [C.stahl, WARE.holz, C.stahl][i]!, I);
    g.box(0.5, 0.05, 0.3, -0.5, 0.98, -1.5, C.papier, { ...I, ry: 0.3 });
    // Der Kerzenstumpf: Wachs hilft gegen klemmende Reißverschlüsse, seit es welche gibt
    dreh(g, [[0, 0], [0.62, 0], [0.66, 0.08], [0.52, 0.16], [0.5, 1.2], [0.42, 1.27], [0, 1.16]], 1.05, 0.15, 0.95, C.creme, { snow: 0, glow: 0.38, seg: 14 });
    for (let i = 0; i < 6; i++) nase(g, 1.05 + Math.cos(i * 1.05) * 0.5, 1.34, 0.95 + Math.sin(i * 1.05) * 0.5, 0.25 + ((i * 3) % 4) * 0.14, 0.09, C.creme, { snow: 0, glow: 0.38 });
    g.cyl(0.025, 0.025, 0.16, 1.05, 1.3, 0.95, C.dunkel, DRY, 5);
    g.ball(0.09, 1.05, 1.58, 0.95, 0xffd27a, { snow: 0, glow: -2.4, sy: 1.8 }, 8);
    // Ofen mit Siebecks Suppe
    g.cyl(0.46, 0.5, 0.9, 2.35, 0.15, -1.45, C.eisen, { ...I, glow: 0.12 }, 12);
    g.box(0.4, 0.3, 0.06, 2.35, 0.4, -0.97, 0xff8a3a, { snow: 0, glow: -1.5 });
    rohr(g, [[2.35, 1, -1.6], [2.35, 2.1, -1.7], [2, 2.75, -1.75]], 0.12, C.eisen, { ...I, glow: 0.1, n: 7 });
    dreh(g, [[0, 0], [0.24, 0], [0.31, 0.06], [0.31, 0.38], [0.33, 0.4], [0.26, 0.4], [0.26, 0.34], [0, 0.34]], 2.35, 1.05, -1.35, 0x4fa382, { ...I, seg: 12 });
    g.cyl(0.25, 0.25, 0.02, 2.35, 1.39, -1.35, 0xe08a3a, I, 12);
    g.beam([2.3, 1.4, -1.3], [2.65, 1.85, -1.2], 0.03, C.holzHell, I);
    // Garnrollen, Leiter in die Stube, Jacke am Nagel mit offenem Reißverschluss
    [C.garn, C.bandHell, C.rost].forEach((c, i) => rolle(g, -2.7, 0.15, -0.5 + i * 0.75, 0.3, 0.52, c, I));
    rolle(g, -2.7, 0.67, -0.1, 0.27, 0.46, C.papier, I);
    for (const s of [-1, 1]) g.beam([2.95, 0.15, 0.7 + s * 0.24], [2.85, 2.8, 0.1 + s * 0.24], 0.04, C.holzHell, I);
    for (let i = 0; i < 7; i++) g.box(0.05, 0.05, 0.5, 2.94 - i * 0.012, 0.45 + i * 0.33, 0.63 - i * 0.075, C.holzHell, I);
    for (const s of [-1, 1]) g.box(0.26, 0.74, 0.12, 0.95 + s * 0.16, 1.25, -WD / 2 + 0.36, C.bandHell, { ...I, rz: s * 0.12 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(0.03, 0.05, 0.03, 0.95 + s * (0.02 + i * 0.012), 1.95 - i * 0.11, -WD / 2 + 0.44, C.messing, I);
    // Lampe, Dachtropfen, Vorplatz
    g.beam([0, WH + 0.1, 0.4], [0, 2.2, 0.4], 0.02, C.eisen, DRY);
    g.cone(0.4, 0.26, 0, 2, 0.4, C.rost, DRY, 12);
    g.ball(0.13, 0, 1.98, 0.4, C.warm, { snow: 0, glow: 2.4 }, 8);
    nasen(g, [-3.6, WH + 0.9, 3.4], [3.6, WH + 0.9, 3.4], 12, 0.3, 0.09, C.gips);
    for (let i = 0; i < 4; i++) g.box(0.34, 0.24, 0.86, -3 + (i % 2) * 0.45, 0.13 + Math.floor(i / 2) * 0.25, 2.55, i % 2 ? C.messing : C.messingDunkel, { snow: 0.4, ry: i * 0.2 });
    sack(g, 3.75, -0.05, -1.4, 1.2, 1.4);
    g.beam([4.3, 3.72, 3.75], [4.3, 3.5, 3.75], 0.12, C.eisen, DRY);
    for (const s of [-1, 1]) { g.box(0.12, 0.92, 0.1, s * 0.55 - 0.9, WH + 0.62, 0.32, C.holzDunkel, DRY); g.box(1.2, 0.1, 0.1, -0.9, WH + 1.02 + s * 0.46, 0.32, C.holzDunkel, DRY); }
  },
  parts: [{
    name: 'schieber', at: [4.3, 3.5, 3.75],
    draw: (g) => {
      const b = { snow: 0, glow: 0.06 };
      g.cyl(0.03, 0.03, 1, 0, -1, 0, C.eisen, DRY, 6);
      rohr(g, [[0, -0.95, 0], [0, -1.2, 0], [0.24, -1.42, 0], [0.1, -1.68, 0], [-0.16, -1.6, 0]], 0.065, C.eisen, { snow: 0, n: 12 });
      // Der alte Schieber, in Rente
      g.torus(0.2, 0.05, 0.04, -1.8, 0, C.stahl, { ...b, ry: Math.PI / 2 });
      put(g, platte([[-0.22, -0.55], [0.22, -0.55], [0.5, 0.2], [0.46, 0.5], [0.15, 0.6], [0, 0.48], [-0.15, 0.6], [-0.46, 0.5], [-0.5, 0.2]], 0.2, [], 0.04), C.stahl, b, [0.04, -2.5, 0]);
    },
  }],
  pose: ({ pendel = 0 }) => ({ schieber: { rz: pendel } }),
  lamps: [{ x: 0, y: 2, z: 1.4, r: 6, color: C.warm, power: 0.95 }],
  windows: [windowAt(-0.9, WH + 1.02, 0.31, 0, 1.05, 0.9, KIND.pflanze), windowAt(-WW / 2 - 0.27, 1.5, 0, -Math.PI / 2, 1, 0.95, KIND.regal)],
  signs: [{ text: 'Haken · Zähne aller Art', w: 3.6, h: 0.42, o: { bg: '#57382a', px: 110 }, at: [0, WH - 0.02, WD / 2 + 0.13], ry: 0 }],
  smokes: [[1.8, WH + 5.3, -1.7]],
};

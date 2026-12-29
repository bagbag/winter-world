import type { Geo, Opt } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { sheet } from '../../wollweiden/muehlen/kit.ts';
import { BODEN, D, DICK, H, HAELFTE, KOFFER, LEINE, NAEHKISTE, NAEH_H, STANGE, TAFEL, THEKE, W, inH, type Seite, TRITT } from './masse.ts';

const LEDER = 0x9a4f2c, KANTE = 0x4c2b1c, MESSING = 0xd6a344, FUTTER = 0x2f6e72, FUTTER_HELL = 0x3d868a, HOLZ = 0xb9854c, HOLZ_DUNKEL = 0x6e4527, CREME = 0xf0e4cb, ROT = 0xb3322c, EISEN = 0x343b42;
const DRY: Opt = { snow: 0 };
const an = (g: Geo, s: Seite, draw: () => void): void => { const h = HAELFTE[s]; g.at(h.u, 0, h.v, h.ry, draw); };

/** Schale einer Hälfte von außen, offen nach +z */
function schale(g: Geo): void {
  g.box(W, H - 0.006, DICK, 0, 0, -D / 2 + DICK / 2, LEDER, { snow: 0.1 });
  for (const s of [-1, 1]) g.box(DICK, H - 0.006, D, s * (W / 2 - DICK / 2), 0, 0, LEDER, { snow: 0.1 });
  g.box(W, DICK, D, 0, H - DICK, 0, LEDER, { snow: 0.9 }).box(W + 0.01, 0.12, D + 0.01, 0, 0, 0, KANTE, DRY);
  // Lederkanten mit Nieten, Bänder und Messingecken
  for (const s of [-1, 1]) {
    g.box(0.24, H + 0.04, 0.2, s * (W / 2 - 0.1), 0, D / 2 - 0.06, KANTE, { snow: 0.1 }).box(0.24, H + 0.04, 0.24, s * (W / 2 - 0.09), 0, -D / 2 + 0.09, KANTE, { snow: 0.1 });
    for (const y of [1.6, 5]) g.box(0.06, 0.34, D - 0.2, s * (W / 2 + 0.02), y, 0, KANTE, { snow: 0.1 });
    for (const y of [-0.02, H - 0.36]) for (const z of [-1, 1]) g.box(0.44, 0.42, 0.44, s * (W / 2 - 0.17), y, z * (D / 2 - 0.17), MESSING, { snow: 0.2, stuff: 'metall' });
  }
  for (const y of [0, H - 0.2]) g.box(W, 0.22, 0.2, 0, y, D / 2 - 0.06, KANTE, { snow: 0.4 });
}
const MÄNTEL_FARBEN = [0xc8352b, 0x2f5f8f, 0xe0a22e, 0x5d8a4a, 0x8a4a78, 0xd9c3a0, 0x39404c, 0xd66f8a] as const;
/** Länge und Breite der Mäntel. Einer passt einem Riesen, einer einer Maus. */
export const MAENTEL: readonly (readonly [farbe: number, lang: number, breit: number])[] = [
  [MÄNTEL_FARBEN[0], 2.3, 1], [MÄNTEL_FARBEN[1], 4.7, 1.75], [MÄNTEL_FARBEN[2], 1.9, 0.9], [MÄNTEL_FARBEN[3], 2.7, 1.1], [MÄNTEL_FARBEN[7], 0.62, 0.42], [MÄNTEL_FARBEN[4], 2.2, 1], [MÄNTEL_FARBEN[5], 3, 1.15], [MÄNTEL_FARBEN[6], 2, 0.95],
];
/** Mantel am Bügel, Aufhängung im Ursprung, Schauseite +z */
export function mantel(g: Geo, farbe: number, lang: number, breit: number): void {
  const b = breit / 2, tief = 0.2 + breit * 0.12, o: Opt = { snow: 0, stuff: 'stoff' }, y = -0.34;
  g.beam([0, 0.06, 0], [0, -0.2, 0], 0.022, EISEN, DRY).beam([0, -0.2, 0], [-b * 0.8, y, 0], 0.03, HOLZ, DRY).beam([0, -0.2, 0], [b * 0.8, y, 0], 0.03, HOLZ, DRY);
  g.cyl(b * 0.74, b * 1.02, lang, 0, y - lang, 0, farbe, { ...o, sz: tief / b }, 12);
  g.ball(1, 0, y, 0, farbe, { ...o, sx: b * 0.86, sy: 0.13, sz: tief * 0.72 }, 10);
  for (const s of [-1, 1]) {
    const l = Math.min(lang * 0.62, 2.1);
    g.beam([s * b * 0.76, y - 0.04, 0], [s * b * 1.12, y - l, 0.04], b * 0.2, farbe, o).beam([s * b * 1.1, y - l + 0.06, 0.04], [s * b * 1.13, y - l - 0.06, 0.04], b * 0.23, CREME, o);
    g.box(b * 0.34, 0.05 + lang * 0.02, 0.03, s * b * 0.45, y - lang * 0.62, tief * 0.95, 0x2a2320, { snow: 0, rx: -0.05 });
  }
  g.box(b * 0.9, 0.12, tief * 1.2, 0, y + 0.02, 0.02, CREME, o);
  for (let i = 0; i < 4; i++) g.ball(0.035 + breit * 0.016, 0, y - lang * (0.14 + i * 0.19), tief * (0.84 + i * 0.05), MESSING, { snow: 0, stuff: 'metall' }, 7);
  // Garderobennummer
  g.box(0.16, 0.2, 0.015, b * 0.5, y - 0.36, tief * 0.86, 0xfbf7ee, { snow: 0, rz: 0.12 });
}
function handschuh(g: Geo, x: number, y: number, z: number, c: number, dreh: number): void {
  g.at(x, y, z, dreh, () => { g.cyl(0.09, 0.1, 0.14, 0, -0.16, 0, CREME, { snow: 0, stuff: 'stoff', sz: 0.6 }, 9).ball(1, 0, -0.3, 0, c, { snow: 0, stuff: 'stoff', sx: 0.13, sy: 0.19, sz: 0.07 }, 9).ball(1, 0.13, -0.26, 0, c, { snow: 0, stuff: 'stoff', sx: 0.05, sy: 0.1, sz: 0.05, rz: -0.6 }, 7).box(0.03, 0.12, 0.05, 0, -0.06, 0, HOLZ, DRY); });
}
/** Der Schirm über der Theke. Ihn hat nie jemand abgeholt. */
function schirm(g: Geo): void {
  g.at(0, 0, 1.2, 0, () => {
    g.cyl(0.05, 0.05, 4.2, 0.72, 0, 0, HOLZ_DUNKEL, DRY, 8);
    // Acht Bahnen, zwischen den Stäben am Saum etwas hochgezogen
    const punkt = (a: number, q: number): [number, number, number] => [0.72 + Math.sin(a) * q * 1.75, 4.18 - q * q * 0.82, Math.cos(a) * q * 1.75], bahn = Math.PI / 4;
    for (let i = 0; i < 8; i++) {
      sheet(g, 4, 5, (u, v) => { const [x, y, z] = punkt((i + u) * bahn, v * (1 - 0.09 * Math.sin(Math.PI * u) * v)); return [x, y, z]; }, i % 2 ? CREME : ROT, { snow: 0.12, stuff: 'stoff', back: i % 2 ? 0xd9cdb4 : 0x8c2622 });
      for (let k = 0; k < 4; k++) { const [a, b] = [punkt(i * bahn, k / 4), punkt(i * bahn, (k + 1) / 4)]; g.beam([a[0], a[1] - 0.03, a[2]], [b[0], b[1] - 0.03, b[2]], 0.016, EISEN, DRY); }
    }
    g.cyl(0.02, 0.05, 0.3, 0.72, 4.12, 0, MESSING, { snow: 0.2 }, 8);
  });
}
export const koffer: Model = {
  name: 'mantelkoffer', area: [{ x0: -5.9, x1: 5.3, z0: -2.4, z1: 2.4, top: H }, { x0: 5.3, x1: 6.5, z0: 1.2, z1: 1.8, top: 3 }],
  base: (g) => {
    for (const s of ['links', 'rechts'] as const) an(g, s, () => schale(g));
    // Scharniere vorn in der Mitte
    for (const y of [1.1, 3.2, 5.3]) g.cyl(0.13, 0.13, 0.7, 0, y, 0.42, MESSING, { snow: 0.1, stuff: 'metall' }, 10);
    // Tragegriff und Schlösser
    an(g, 'links', () => { for (const s of [-0.75, 0.75]) g.box(0.24, 0.16, 0.3, s, H, 0, MESSING, { snow: 0.3, stuff: 'metall' }); g.beam([-0.75, H + 0.1, 0], [-0.5, H + 0.55, 0], 0.11, KANTE, { snow: 0.3 }).beam([-0.5, H + 0.55, 0], [0.5, H + 0.55, 0], 0.13, KANTE, { snow: 0.6 }).beam([0.5, H + 0.55, 0], [0.75, H + 0.1, 0], 0.11, KANTE, { snow: 0.3 }); });
    schirm(g);
    g.at(THEKE[0], 0, THEKE[1], 0, () => g.box(1.7, 0.68, 0.46, 0, 0, 0, FUTTER, { snow: 0.05, stuff: 'holz' }).box(1.9, 0.08, 0.62, 0, 0.68, 0, HOLZ, { snow: 0.05, stuff: 'holz' }));
    g.box(1, TRITT, 0.44, -0.1, 0, 1.12, HOLZ_DUNKEL, { snow: 0.05, stuff: 'holz' });
    // Handkoffer, die auch auf jemanden warten
    g.at(KOFFER[0], 0, KOFFER[1], 0.25, () => {
      for (const [w, h, d, y, c, r] of [[1.4, 0.5, 0.95, 0, 0x3f5f7a, 0], [1.15, 0.42, 0.8, 0.5, 0xc98a3f, 0.2], [0.8, 0.34, 0.6, 0.92, 0x7a3a34, -0.25]] as const) g.at(0, y, 0, r, () => { g.box(w, h, d, 0, 0, 0, c, { snow: 0.7 }); for (const s of [-0.3, 0.3]) g.box(0.09, h + 0.015, d + 0.03, s * w, 0, 0, KANTE, { snow: 0.6 }); g.beam([-0.14, h * 0.6, d / 2 + 0.06], [0.14, h * 0.6, d / 2 + 0.06], 0.03, KANTE, DRY); });
    });
  },
  detail: (g) => {
    g.at(TAFEL[0], 0, TAFEL[1], 0.2, () => { g.box(1.3, 1.36, 0.06, 0, 0.12, 0, HOLZ, { rx: -0.16, snow: 0.4, stuff: 'holz' }); for (const s of [-0.5, 0.5]) g.beam([s, 1.35, -0.24], [s, -0.05, -0.6], 0.035, HOLZ_DUNKEL, DRY); });
    for (let i = 0; i < 3; i++) {
      const x = THEKE[0] - 0.52 + i * 0.52, z = THEKE[1] + 0.235;
      g.cyl(0.19, 0.19, 0.05, x, 0.33, z, [ROT, MESSING, CREME][i]!, { snow: 0, rx: Math.PI / 2 }, 18);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.ball(0.026, x + a * 0.055, 0.355 + b * 0.055, z + 0.026, EISEN, DRY, 6);
    }
    // Auf der Theke: Glocke, Nummernrolle, Knopfglas
    g.at(THEKE[0], 0.76, THEKE[1], 0, () => {
      g.cyl(0.2, 0.22, 0.05, 0.55, 0, 0.12, EISEN, DRY, 14);
      g.cyl(0.14, 0.14, 0.26, -0.6, 0, 0.05, 0xc4dade, { snow: 0, stuff: 'metall' }, 10); for (let i = 0; i < 9; i++) g.ball(0.04, -0.6 + Math.sin(i * 2.4) * 0.09, 0.26 + (i % 3) * 0.02, 0.05 + Math.cos(i * 2.4) * 0.09, [ROT, MESSING, FUTTER_HELL, CREME][i % 4]!, DRY, 6);
      g.cyl(0.13, 0.13, 0.14, -0.1, 0.13, 0.05, 0xfbf7ee, { snow: 0, rz: Math.PI / 2 }, 12).box(0.13, 0.01, 0.34, -0.17, 0, 0.18, 0xfbf7ee, DRY);
    });
    // Hutschachtel als Nähplatz
    g.at(NAEHKISTE[0], 0, NAEHKISTE[1], 0, () => { g.cyl(0.42, 0.42, NAEH_H - 0.1, 0, 0, 0, 0xd66f8a, DRY, 18).cyl(0.45, 0.45, 0.1, 0, NAEH_H - 0.1, 0, CREME, DRY, 18).box(0.1, NAEH_H + 0.005, 0.86, 0, 0, 0, MESSING, { snow: 0, stuff: 'stoff' }); });
    // Leine der einzelnen Handschuhe
    const a: [number, number, number] = [4.05, 3.3, 1.55], b: [number, number, number] = [LEINE[0], 2.9, LEINE[1]];
    g.cyl(0.07, 0.09, 3.1, b[0], -0.2, b[2], HOLZ_DUNKEL, { snow: 0.3 }, 8);
    for (let i = 0; i < 8; i++) { const p = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.3 * Math.sin(Math.PI * t), a[2] + (b[2] - a[2]) * t]; g.beam(p(i / 8), p((i + 1) / 8), 0.014, CREME, DRY); if (i) handschuh(g, ...p(i / 8), [ROT, 0x2f5f8f, 0xe0a22e, 0x5d8a4a, 0xd66f8a, FUTTER_HELL, 0x8a4a78][i - 1]!, i * 0.5 - 1.6); }
    // Aufkleber auf dem Leder
    an(g, 'links', () => { for (const [y, z, c, r] of [[4.1, 0.3, 0xe0a22e, 0.2], [3, -0.4, 0xc8352b, -0.3], [2.4, 0.5, 0x3d868a, 0.1]] as const) g.cyl(0.36, 0.36, 0.02, -W / 2 - 0.02, y, z, c, { rz: Math.PI / 2, snow: 0, sz: 1 + r }, 16); });
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 2.9, z: 3, r: 12, power: 0.9, color: 0xffbe78 }, { x: -4, y: 2.6, z: 3, r: 9, power: 0.55, color: 0xffbe78 }],
  windows: [], smokes: [],
  signs: [
    { text: 'Garderobe', w: 3, h: 0.74, o: { bg: '#f0e4cb', fg: '#7a2f22', px: 110 }, at: [0, 6.2, 0.62], ry: 0 },
    { text: 'Keine Haftung\nfür Mäntel,\ndie besser passen', w: 1.14, h: 1.16, o: { bg: '#2c3331', fg: '#f7efdc', px: 170, border: '' }, at: [TAFEL[0] + 0.008, 0.84, TAFEL[1] + 0.036], ry: 0.2, rx: -0.16 },
  ],
};

/** Futter beider Hälften: gestreiftes Papier, Dielen */
export function futter(g: Geo): void {
  for (const s of ['links', 'rechts'] as const) an(g, s, () => {
    const w = W - DICK * 2, n = 9;
    for (let i = 0; i < n; i++) g.box(w / n, H - DICK - 0.126, 0.03, -w / 2 + ((i + 0.5) * w) / n, 0.12, -D / 2 + DICK + 0.015, i % 2 ? FUTTER : FUTTER_HELL, DRY);
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.03, H - DICK - 0.126, 0.5, k * (w / 2 - 0.015), 0.12, -0.78 + i * 0.5, i % 2 ? FUTTER : FUTTER_HELL, DRY);
    g.box(w - 0.01, 0.03, D - DICK - 0.1, 0, H - DICK - 0.03, 0.04, FUTTER, DRY).box(w - 0.01, BODEN - 0.12, D - DICK - 0.1, 0, 0.12, 0.04, HOLZ, { snow: 0, stuff: 'bretter' });
  });
}
export function einrichtung(g: Geo): void {
  an(g, 'links', () => {
    const { x, z, a, b, y } = STANGE, p = (k: number): [number, number, number] => [x + a * Math.cos((k / 20) * Math.PI * 2), y + 0.08, z + b * Math.sin((k / 20) * Math.PI * 2)];
    for (let k = 0; k < 20; k++) g.beam(p(k), p(k + 1), 0.04, MESSING, { snow: 0, stuff: 'metall' });
    for (const s of [-0.8, 0.8]) g.beam([s, y + 0.1, z], [s, H - DICK, z], 0.04, EISEN, DRY).beam([s, y + 0.1, z - b * 0.84], [s, y + 0.1, z + b * 0.84], 0.03, EISEN, DRY);
    // Stiefel und Galoschen darunter
    for (let i = 0; i < 5; i++) { const u = -1.5 + i * 0.7 + (i % 2) * 0.1, c = [0x5a3a26, ROT, 0x39404c, 0xe0a22e, 0x5d8a4a][i]!; for (const s of [-0.11, 0.11]) g.cyl(0.08, 0.09, 0.3, u + s, BODEN, -0.72, c, DRY, 8).box(0.15, 0.1, 0.27, u + s, BODEN, -0.65, c, DRY); }
  });
  an(g, 'rechts', () => {
    // Kommode mit einer offenen Lade voller Schals
    for (let i = 0; i < 4; i++) {
      const y = BODEN + i * 0.74, auf = i === 2 ? 0.34 : 0;
      g.box(1.7, 0.7, 0.5, -0.98, y, -0.72 + auf, i % 2 ? HOLZ : 0xc79358, { snow: 0, stuff: 'holz' });
      for (const s of [-0.45, 0.45]) g.ball(0.055, -0.98 + s, y + 0.36, -0.44 + auf, MESSING, { snow: 0, stuff: 'metall' }, 8);
    }
    for (let i = 0; i < 5; i++) g.box(0.24, 0.5 + (i % 3) * 0.26, 0.05, -1.6 + i * 0.3, BODEN + 2.2 - 0.52 - (i % 3) * 0.26, -0.1, [ROT, CREME, 0x5d8a4a, 0xe0a22e, 0x8a4a78][i]!, { snow: 0, stuff: 'stoff', rz: (i % 2 ? 1 : -1) * 0.05 });
    // Hutbord
    for (const y of [3.7, 4.9]) g.box(3.7, 0.07, 0.62, 0, y, -0.68, HOLZ_DUNKEL, { snow: 0, stuff: 'holz' });
    for (const [x, y, c, r] of [[-1.5, 3.77, 0x39404c, 0.26], [-0.7, 3.77, 0xc8352b, 0.22], [0.1, 3.77, 0x8a5a38, 0.25]] as const) { g.cyl(r * 1.5, r * 1.5, 0.04, x, y, -0.62, c, DRY, 14).cyl(r * 0.85, r, 0.3, x, y, -0.62, c, DRY, 12).cyl(r * 1.02, r * 1.02, 0.07, x, y + 0.05, -0.62, CREME, DRY, 12); }
    for (const [x, y, c, r] of [[1.2, 3.77, 0xd66f8a, 0.4], [-1.3, 4.97, 0xe0a22e, 0.42], [-0.35, 4.97, FUTTER_HELL, 0.34], [0.75, 4.97, 0xc8352b, 0.38]] as const) g.cyl(r, r, 0.5, x, y, -0.66, c, DRY, 16).cyl(r * 1.07, r * 1.07, 0.12, x, y + 0.44, -0.66, CREME, DRY, 16);
    // Spiegel, in dem jeder Mantel passt
    g.box(1.36, 2.9, 0.1, 1.02, BODEN + 0.15, -0.86, MESSING, { snow: 0, stuff: 'metall' });
    // Angedeutetes Spiegelbild: unten Weg, oben Himmel, dazwischen die Tannen von gegenüber, darüber zwei Lichtstreifen
    g.box(1.1, 2.62, 0.04, 1.02, BODEN + 0.29, -0.8, 0x6f8b9b, DRY).box(1.1, 0.7, 0.01, 1.02, BODEN + 0.29, -0.775, 0x57595f, DRY).box(1.09, 0.24, 0.01, 1.02, BODEN + 0.93, -0.771, 0x93a5b0, DRY);
    for (const [x, h, b] of [[0.68, 0.95, 0.34], [1.0, 0.7, 0.28], [1.36, 1.1, 0.36]] as const) for (let k = 0; k < 3; k++) g.box(b * (1 - k * 0.3), h / 3, 0.01, x, BODEN + 1.1 + (k * h) / 3, -0.767, 0x4a6a68, DRY);
    for (const [x, b] of [[0.88, 0.09], [1.06, 0.035]] as const) g.box(b, 1.5, 0.01, x, BODEN + 1.05, -0.763, 0xa9bec9, { snow: 0, rz: -0.32 });
  });
  for (const s of ['links', 'rechts'] as const) an(g, s, () => g.beam([0, H - DICK, 0.5], [0, H - 0.5, 0.5], 0.02, EISEN, DRY).cyl(0.1, 0.3, 0.2, 0, H - 0.7, 0.5, CREME, DRY, 14).ball(0.11, 0, H - 0.7, 0.5, 0xffe2a8, { snow: 0, glow: 3, stuff: 'birne' }, 8));
}
/** Tischglocke, Drehpunkt an ihrem Fuß */
export const glocke = (g: Geo): void => void g.ball(1, 0, 0.02, 0, MESSING, { snow: 0, stuff: 'metall', sx: 0.17, sy: 0.17, sz: 0.17 }, 14).cyl(0.03, 0.03, 0.08, 0, 0.17, 0, MESSING, { snow: 0, stuff: 'metall' }, 8);
export const GLOCKE_AT = [THEKE[0] + 0.55, 0.81, THEKE[1] + 0.12] as const;
/** Ort eines Mantels auf der umlaufenden Stange, im System des Bauwerks. `a` ist der Winkel, vorn π/2. */
export const haken = (a: number): readonly [u: number, y: number, v: number, ry: number] => { const [u, v] = inH('links', STANGE.x + STANGE.a * Math.cos(a), STANGE.z + STANGE.b * Math.sin(a)); return [u, STANGE.y, v, HAELFTE.links.ry + Math.PI / 2 - a]; };
/** Roter Läufer von der Theke bis an den Weg. Wer ansteht, tut es vornehm. */
export function laeufer(g: Geo, boden: (u: number, v: number) => V3): void {
  const auf = (u: number, v: number, h: number): V3 => { const p = boden(u, v); return [p[0], p[1] + h, p[2]]; }, bahn = (u0: number, u1: number, v0: number, v1: number, h: number, n: number, c: number): void => sheet(g, 4, n, (s, t) => auf(u0 + (u1 - u0) * s, v1 + (v0 - v1) * t, h), c, { snow: 0.1, stuff: 'stoff' });
  bahn(-0.85, 0.85, 2.3, 4.85, 0.05, 10, ROT);
  for (const s of [-0.74, 0.74]) bahn(s - 0.04, s + 0.04, 2.3, 4.85, 0.06, 10, MESSING);
  for (let i = 0; i < 12; i++) bahn(-0.8 + i * 0.142, -0.75 + i * 0.142, 4.85, 5, 0.045, 1, CREME);
}

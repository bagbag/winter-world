import type { Geo, Opt } from '../../../view/geo.ts';
import { C, DRY, WARE, cut, line, nummer, plate, reif, roofPlate, stab, times, zwerg, type Model, type Zeit } from './kit.ts';

/*
 * Das Vereinsheim, erster Bauabschnitt: Es reichte bisher für den Schaukasten, die Fußmatte und den Garderobenhaken.
 * Der Rest ist mit Schnur abgesteckt. Beide Seiten tragen die Gartenordnung, die südliche dazu die Postkarten des Zwergs.
 */
const ORDNUNG = 'GARTENORDNUNG\n1. Höchstens zwölf Zwerge.\n2. Kohl grüßt man zuerst.\n3. Züge halten immer.\n4. Igel nie wecken.\n5. Mittagsruhe, auch für Schnee.\n6. Den Siebten nicht suchen.';
/** Der Schaukasten ist kein Raum: Seine Leiste beleuchtet nur, was flach dahinter hängt. */
const KASTEN: Opt = { snow: 0, glow: 0.42 };
const W = 2.3, Y = 0.72, H = 1.12;

/** Postkarte aus einer Region: ein Bild aus drei Flächen, auch ohne Lesen erkennbar */
function karte(g: Geo, i: number, x: number, y: number): void {
  const sky = [0x8fc4de, 0xf0c98a, 0xbcd0e6, 0x5a6f9a, 0xd9e3ea][i]!, land = [0x2f7fa6, 0x7fae58, 0x6b5a48, 0xf4efe4, 0xef9fb0][i]!;
  g.at(x, y, 0.066, 0, () => {
    g.box(0.23, 0.17, 0.006, 0, 0, 0, C.papier, { ...KASTEN, rz: ((i * 7) % 5 - 2) * 0.05 });
    g.box(0.2, 0.09, 0.006, 0, 0.066, 0.004, sky, KASTEN); g.box(0.2, 0.055, 0.006, 0, 0.014, 0.004, land, KASTEN);
    if (i === 0) { g.box(0.025, 0.09, 0.014, 0.04, 0.055, 0.008, C.creme, KASTEN); g.box(0.025, 0.02, 0.02, 0.04, 0.1, 0.008, C.rot, KASTEN); }
    else if (i === 1) times(3, (k) => g.ball(0.016, -0.05 + k * 0.05, 0.075, 0.008, C.creme, { ...KASTEN, sz: 0.3 }, 5));
    else if (i === 2) times(3, (k) => { g.box(0.014, 0.07, 0.014, -0.05 + k * 0.045, 0.06, 0.008, 0xe0b976, KASTEN); g.box(0.013, 0.015, 0.02, -0.05 + k * 0.045, 0.125, 0.008, C.rot, KASTEN); });
    else if (i === 3) cut(g, [[-0.07, 0], [0.07, 0], [0.01, 0.08]], 0.014, 0, 0.06, 0.01, 0xffffff, KASTEN);
    else times(2, (k) => g.box(0.05, 0.05, 0.014, -0.04 + k * 0.08, 0.05, 0.008, [C.senf, C.blau][k]!, KASTEN));
    // Unten links steht immer der Absender
    g.cone(0.018, 0.045, -0.07, 0.03, 0.012, C.rot, { ...KASTEN, sz: 0.3 }, 4);
    g.ball(0.011, 0, 0.158, 0.012, C.messing, DRY, 5);
  });
}

export const aushang: Model<Zeit> = {
  name: 'vereinsheim',
  area: { x0: -1.6, x1: 1.6, z0: -1.4, z1: 3.1, top: 2.85 },
  base: (g) => {
    for (const s of [-1, 1]) { g.box(0.13, 2.05, 0.13, s * (W / 2 + 0.06), 0, 0, 0x4f6b52, DRY); g.box(0.24, 0.12, 0.24, s * (W / 2 + 0.06), 0, 0, 0x7f7a74); }
    g.box(W, H, 0.07, 0, Y, 0, 0xc9a36c, KASTEN);
    for (const q of [-1, 1]) { for (const s of [-1, 1]) g.box(W + 0.02, 0.07, 0.1, 0, s > 0 ? Y + H : Y - 0.07, q * 0.07, 0x4f6b52, DRY); g.box(0.05, H - 0.012, 0.1, q * (W / 2 - 0.02), Y + 0.006, 0, 0x4f6b52, DRY); }
    // Vollwertiges Satteldach mit Schornstein, nur eben für einen Schaukasten
    roofPlate(g, [[-1.5, 1.98, 0.5], [1.5, 1.98, 0.5], [1.5, 2.42, 0], [-1.5, 2.42, 0]], C.rot, 0.1); roofPlate(g, [[1.5, 1.98, -0.5], [-1.5, 1.98, -0.5], [-1.5, 2.42, 0], [1.5, 2.42, 0]], C.rot, 0.1);
    g.box(0.2, 0.42, 0.2, 0.95, 2.3, 0, 0x9b4f3b); g.box(0.26, 0.06, 0.26, 0.95, 2.72, 0, C.schnee);
  },
  detail: (g) => {
    for (const q of [-1, 1]) g.box(W - 0.1, 0.03, 0.05, 0, Y + H - 0.04, q * 0.07, C.warm, { snow: 0, glow: 2 });
    times(5, (i) => karte(g, i, 0.34 + (i % 3) * 0.29, Y + 0.72 - Math.floor(i / 3) * 0.27));
    // Fundsache: ein Handschuh. Lageplan mit sieben Feldern
    g.at(0.45, Y + 0.08, 0.06, 0, () => { g.box(0.1, 0.13, 0.02, 0, 0, 0, C.blau, KASTEN); g.box(0.035, 0.07, 0.02, 0.065, 0.045, 0, C.blau, { ...KASTEN, rz: -0.5 }); g.box(0.112, 0.035, 0.034, 0, -0.02, 0, C.creme, KASTEN); g.ball(0.011, 0, 0.14, 0.015, C.rot, DRY, 5); });
    g.box(0.5, 0.2, 0.006, 0.82, Y + 0.08, 0.042, C.papier, KASTEN); times(7, (i) => g.box(0.054, 0.09, 0.006, 0.61 + i * 0.062 + (i > 2 ? 0.045 : 0), Y + 0.13, 0.046, [0x6fa04f, C.rot, 0x5a8ba3, 0xa9dcf0, C.senf, 0x4b3526, 0x8a5a34][i]!, KASTEN));
    // Nordseite: Spendenbarometer für Bauabschnitt zwei, steht seit Jahren auf dem untersten Strich
    g.at(-0.82, Y + 0.12, -0.05, Math.PI, () => { g.box(0.3, 0.85, 0.01, 0, 0, 0, C.papier, KASTEN); g.box(0.07, 0.62, 0.01, 0, 0.13, 0.006, 0xd9d2c0, KASTEN); g.box(0.075, 0.05, 0.016, 0, 0.128, 0.008, C.rot, KASTEN); g.ball(0.055, 0, 0.1, 0.008, C.rot, { ...KASTEN, sz: 0.2 }, 8); times(6, (i) => g.box(0.05, 0.008, 0.01, 0.07, 0.2 + i * 0.1, 0.008, C.tinte, DRY)); });
    // Fußmatte, Garderobenhaken mit Schirm, Briefkasten
    g.box(0.8, 0.025, 0.45, 0, 0, 0.62, 0x8a5a34, { snow: 0 }); times(5, (i) => g.box(0.76, 0.006, 0.03, 0, 0.025, 0.46 + i * 0.08, 0xb08050, DRY));
    stab(g, [1.28, 1.45, 0], [1.44, 1.45, 0], 0.016, C.messing, DRY); g.cone(0.07, 0.62, 1.42, 0.76, 0, C.blau, { snow: 0.1, rx: Math.PI }, 8); reif(g, 0.04, 0.011, 1.42, 1.43, 0, C.dunkel, DRY);
    g.at(-1.36, 0.85, 0.02, 0, () => { g.box(0.25, 0.3, 0.16, 0, 0, 0, C.senf); plate(g, [[-0.14, 0.31, 0.11], [0.14, 0.31, 0.11], [0.14, 0.36, -0.09], [-0.14, 0.36, -0.09]], 0.03, C.senf); g.box(0.15, 0.018, 0.01, 0, 0.21, 0.082, C.tinte, DRY); nummer(g, 1, 0, 0.1, 0.09, 0); });
    // Abgesteckter Grundriss mit Schnur, zwei Pflöcke haben Schneehauben
    const P = [[-1.45, 0.95], [1.45, 0.95], [1.45, 2.95], [-1.45, 2.95]] as const;
    P.forEach(([x, z], i) => { const [a, b] = P[(i + 1) % 4]!; stab(g, [x, 0, z], [x, 0.42, z], 0.03, C.hell, { snow: 0.6 }); if (i !== 0) line(g, [[x, 0.36, z], [(x + a) / 2, 0.31, (z + b) / 2], [a, 0.36, b]], 0.009, WARE.band, DRY); });
    // Baumaterial des zweiten Abschnitts: vier Ziegel und eine Kelle
    times(4, (i) => g.box(0.24, 0.1, 0.12, 0.95 + (i === 3 ? 0.02 : (i % 3) * 0.14 - 0.14), i === 3 ? 0.1 : 0, 2.5 + (i === 3 ? 0 : (i % 2) * 0.04), 0xa65a44, { ry: Math.PI / 2 + (i - 1) * 0.06 })); g.box(0.16, 0.012, 0.1, 0.55, 0.01, 2.45, C.stahl, { snow: 0, ry: 0.6 });
  },
  parts: [],
  pose: () => ({}),
  lamps: [{ x: 0, y: 1.6, z: 0.75, r: 1.9, color: 0xffc27a, power: 0.75 }, { x: 0, y: 1.6, z: -0.75, r: 1.8, color: 0xffc27a, power: 0.65 }],
  windows: [],
  signs: [
    { text: ORDNUNG, w: 1.3, h: 0.98, at: [-0.44, Y + 0.54, 0.05], ry: 0, o: { bg: '#f7efdc', fg: '#2a211d', border: '', px: 260, lamp: 1.6 } },
    { text: ORDNUNG, w: 1.3, h: 0.98, at: [0.2, Y + 0.54, -0.05], ry: Math.PI, o: { bg: '#f7efdc', fg: '#2a211d', border: '', px: 260, lamp: 1.6 } },
    { text: 'VEREINSHEIM\n1. Bauabschnitt', w: 1.05, h: 0.28, at: [0, 0.3, 2.98], ry: 0, o: { bg: '#4f6b52', fg: '#f3e6c4', px: 170 } },
  ],
  smokes: [],
};

/** Der reisende Zwerg, immer mit Koffer und blauem Schal. Fuß bei y = 0, Blick nach +z. */
export function reisender(g: Geo): void {
  zwerg(g, { hut: C.rot, rock: C.blau, arm: 'ab', koffer: true }, true);
  reif(g, 0.1, 0.026, 0, 0.275, 0.0, WARE.papier, { snow: 0, rx: Math.PI / 2 });
  g.box(0.05, 0.14, 0.02, -0.06, 0.13, 0.115, WARE.papier, DRY);
}

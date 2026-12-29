import { TAU, makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { girlande, polster } from '../../einrichtung.ts';
import { C, DRY, WARE, circle, pen, slab, windowAt, type Model, type P2 } from '../kit.ts';
import { DICKE, astgabel, rundholz, stirn } from '../kleinteile.ts';

/** Sägewerk Span. Zweige rollen vorn links herein, im Häuschen verlieren sie die Rinde, im Gatter werden vier helle Hölzchen daraus. Rot wird hier nichts: Das macht erst der Topf rechts. */
const AXIS = 2, S = 0.8, LOG = 3, HALL = 4.6;
const PERIOD = 8.4, STROKES = 7;
/** Bruchteil eines Durchgangs, bei dem die Säge leer ist: Der nächste Stamm liegt davor bereit, die letzten Hölzchen sind in der Schachtel. */
export const LEER = (HALL - 0.65) / PERIOD;
const PITCH = 1.1, TILT = 0.16;
const WHEEL = 8.05, CRANK = 0.5, FRAME = 1.12, ROD = WHEEL - AXIS - FRAME;

const roofY = (z: number): number => 5.3 + z * 0.256;
const steel = C.eisen;

/* ---------------------------------------------------------------- Innen */
const HOLZ = { stuff: 'holz' } as const, METALL = { stuff: 'metall' } as const, STOFF = { stuff: 'stoff' } as const;
const IN = HALL - 0.1, HINTEN = -3.48, VORN = 3.3, DIELE = 0.32;
/** Höhe und Tiefe der beiden Hängelampen, sie sitzen bei x = ±2,6 */
const LAMPE = [4.1, 1.4] as const;
/** Vorn und an den Seiten offen. Offenes Feuer gibt es hier aus gutem Grund nicht: Ohne Strom ist es dunkel. `an`: Ist jemand da, der Licht braucht? */
export const halleLicht = (an: Level): InteriorPlan => ({
  box: { x0: -IN, x1: IN, y0: DIELE, y1: 6, z0: HINTEN, z1: VORN },
  lights: [
    { kind: 'fenster', at: [0, 2.9, VORN], size: [2 * IN, 5], ry: Math.PI, power: 0.5 },
    ...[-1, 1].map((s) => ({ kind: 'fenster', at: [s * IN, 2.3, 2], size: [2.6, 3.2], ry: (-s * Math.PI) / 2, power: 0.35 }) as const),
    ...[-2.6, 2.6].map((x) => ({ kind: 'lampe', at: [x, LAMPE[0] - 0.05, LAMPE[1]], power: 3.4, on: an }) as const),
  ],
});
/** Haut der Halle, Gatter, Rollentisch und Ernas Podest */
export function halleFest(g: Geo): void {
  const tief = VORN - HINTEN, mitte = (VORN + HINTEN) / 2;
  g.box(2 * IN, 0.014, tief, 0, DIELE, mitte, 0x9a6638, { stuff: 'bretter' });
  g.box(2 * IN, roofY(HINTEN) - 0.4, 0.02, 0, DIELE, HINTEN, C.brett, { stuff: 'latten' });
  const seite: P2[] = ([[HINTEN, DIELE], [-1, DIELE], [-1, 3.9], [VORN, 3.9], [VORN, roofY(VORN) - 0.12], [HINTEN, roofY(HINTEN) - 0.12]] as const).map(([z, y]) => [-z, y]);
  for (const s of [-1, 1]) g.add(slab(seite, 0.014), s * (IN - 0.02) - 0.007, 0, 0, 1, 1, 1, C.brett, { ry: Math.PI / 2, stuff: 'latten' });
  // Dachschalung und Sparren
  const rx = -Math.atan(0.256);
  g.box(2 * IN, 0.02, tief * 1.03, 0, roofY(mitte) - 0.05, mitte, 0x8a5c34, { rx, stuff: 'latten' });
  for (const x of [-3.7, -1.85, 1.85, 3.7]) g.box(0.17, 0.24, tief * 1.02, x, roofY(mitte) - 0.28, mitte, C.balken, { rx, ...HOLZ });
  // Gatterständer und Rollentisch
  // Der Ständer steht hinten und greift oben herüber: Von vorn soll man die Blätter sehen.
  g.box(0.5, 4.2, 0.3, 0, 0.3, -1.05, 0x2f5a4a, METALL);
  g.box(0.44, 0.3, 1.75, 0, 4.2, -0.4, 0x2f5a4a, METALL);
  g.beam([0, 3.5, -0.95], [0, 4.25, -0.2], 0.09, 0x2f5a4a, METALL);
  for (const s of [-1, 1]) {
    for (const z of [-0.5, 0.5]) g.box(HALL - 0.45, 0.16, 0.12, s * (HALL / 2 + 0.2), AXIS - S / 2 - 0.2, z, steel, METALL);
    for (const x of [0.8, 2.4, 4]) g.box(0.16, 1.2, 1.1, s * x, 0.3, 0, steel, METALL);
  }

  // Ernas Podest mit Hebel und Hocker
  g.box(1.5, 0.3, 1.1, -2.1, 0.32, 2, C.span, HOLZ);
}
/** Werkbank, Regal, Späne und was sonst liegen bleibt */
export function halleNah(g: Geo): void {
  g.box(3.4, 0.14, 0.7, 2.5, 1.1, -3.05, C.span, HOLZ);
  for (const x of [1, 4]) g.box(0.12, 0.85, 0.6, x, 0.3, -3.05, C.brettDunkel, HOLZ);
  g.box(3, 1.2, 0.05, 2.5, 1.8, -3.44, 0x2f5a4a, DRY);
  for (let i = 0; i < 6; i++) {
    const x = 1.3 + i * 0.47;
    g.box(0.07, 0.36, 0.05, x, 2.38, -3.38, WARE.holz, DRY);
    if (i % 3 === 0) g.box(0.3, 0.14, 0.09, x, 2.3, -3.38, C.stahl, METALL);
    else if (i % 3 === 1) g.box(0.14, 0.5, 0.04, x, 1.88, -3.38, C.stahl, METALL);
    else g.cyl(0.13, 0.13, 0.04, x, 2.24, -3.38, C.stahl, { rx: Math.PI / 2, ...METALL }, 10);
  }
  // Schraubstock, Leimtopf, Ernas Eistee, das Holzlineal, das stets zu kurz ist
  g.box(0.3, 0.26, 0.3, 1.4, 1.24, -2.95, 0x3f78b8, METALL);
  g.cyl(0.13, 0.13, 0.26, 2.2, 1.24, -2.95, WARE.mehl, DRY, 8);
  g.cyl(0.08, 0.06, 0.24, 2.7, 1.24, -2.9, C.eis, DRY, 7);
  g.box(0.9, 0.025, 0.09, 3.4, 1.24, -2.9, WARE.holz, { snow: 0, ry: 0.2 });
  for (let i = 0; i < 8; i++) g.box(0.015, 0.03, 0.05, 3.03 + i * 0.105, 1.242, -2.84 - i * 0.021, C.dunkel, { snow: 0, ry: 0.2 });
  // Leistenregal links: jede Sorte ein Fach
  for (let k = 0; k < 4; k++) {
    g.box(2.2, 0.08, 0.7, -3.1, 0.5 + k * 0.75, -3.1, C.balken, HOLZ);
    for (let i = 0; i < 9; i++) g.box(2.3, 0.1, 0.12, -3.095 + ((i * 7) % 5) * 0.03, 0.58 + k * 0.75 + (i % 2) * 0.11, -3.36 + Math.floor(i / 2) * 0.14, [WARE.holz, C.span, C.spanDunkel, C.brett][(k + (i % 2)) % 4]!, HOLZ);
  }
  for (const x of [-4.2, -2]) g.box(0.1, 3.1, 0.71, x, 0.3, -3.1, C.balken, HOLZ);

  // Rollen, Führungen, Anzeiger am Gatter
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) g.cyl(0.07, 0.07, 0.9, s * (0.62 + i * 0.52), AXIS - S / 2 - 0.52, 0, C.stahl, { rx: Math.PI / 2, ...METALL }, 7);
  for (const s of [-1, 1]) for (const z of [-0.46, 0.46]) g.cyl(0.08, 0.08, 0.7, s * 0.42, AXIS - 0.35, z * 1.12, C.stahl, METALL, 7);
  g.cyl(0.24, 0.24, 0.06, 0, 4.32, 0.5, C.papier, { rx: Math.PI / 2, snow: 0 }, 14);
  g.box(0.03, 0.18, 0.03, 0.04, 4.35, 0.55, C.kopf, { rz: -0.5, snow: 0 });
  // Treppchen, auf denen die vier Hölzchen auseinanderrutschen
  for (const x of [1.1, 2.5, 3.9]) for (let i = 1; i < 4; i++) g.box(0.09, i * STUFE, 0.2, x, AXIS + HÖLZCHEN[0][0] - KANTE / 2, HÖLZCHEN[i]![1], steel, METALL);
  // Späne: goldener Berg, Schaufel, Besen
  g.cone(0.95, 0.75, 0, 0.3, 0.1, WARE.holz, DRY, 11);
  g.cone(0.6, 0.45, 0.8, 0.3, 0.7, 0xe0a830, DRY, 9);
  for (let i = 0; i < 34; i++) g.box(0.12, 0.025, 0.06, Math.cos(i * 2.4) * (0.9 + (i % 7) * 0.19), 0.33, 0.35 + Math.sin(i * 2.4) * (0.8 + (i % 5) * 0.2), i % 3 ? WARE.holz : C.span, { ry: i, snow: 0 });
  g.beam([1.75, 0.35, 1.7], [2.1, 1.55, 1.2], 0.03, C.spanDunkel, DRY);
  g.box(0.42, 0.06, 0.42, 1.68, 0.34, 1.78, C.stahl, { ry: 0.3, ...METALL });
  // Hängelampen (elektrisch, selbstverständlich)
  for (const x of [-2.6, 2.6]) {
    g.beam([x, roofY(1.4), 1.4], [x, 4.3, 1.4], 0.02, C.dunkel, DRY);
    g.cone(0.42, 0.3, x, 4.1, 1.4, 0x2f5a4a, METALL, 12);
    g.ball(0.12, x, LAMPE[0], LAMPE[1], C.papier, DRY, 8);
  }

  // Hebel am Podest
  g.box(0.5, 0.95, 0.35, -2.7, 0.6, 1.4, 0x2f5a4a, DRY);
  g.beam([-2.7, 1.5, 1.4], [-2.5, 1.95, 1.5], 0.03, C.stahl, METALL);
  g.ball(0.08, -2.5, 1.97, 1.5, C.kopf, DRY, 7);
  g.cyl(0.05, 0.05, 0.03, -2.85, 1.55, 1.5, WARE.glas, DRY, 8);

  const r = makeRng(47);
  // Sägemehl weht in die Ecken und liegt auf allem, was waagrecht ist.
  for (const [x, z, a, b, h] of [[-4.1, -3.1, 0.8, 0.6, 0.16], [4.05, -3.15, 0.8, 0.55, 0.2], [0.2, -3.25, 1.5, 0.4, 0.13], [4.2, -1.5, 0.4, 1.1, 0.1], [-1, 0.3, 0.9, 0.7, 0.12], [1.7, 0.2, 1.1, 0.7, 0.1]] as const) g.ball(1, x, DIELE - 0.02, z, 0xd9b36a, { ...STOFF, sx: a, sy: h, sz: b }, 9);
  for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) for (let i = 0; i < 4; i++) g.box(r.range(0.3, 0.7), 0.012, 0.11, s * (0.9 + i * 0.95), AXIS - S / 2 - 0.042, z, 0xe0bd78, STOFF);
  // Ausgetretener Weg vom Hof zum Pult und zu den Leisten
  for (let i = 0; i < 7; i++) g.cyl(0.36, 0.36, 0.004, -1.6 + i * 0.55 - (i % 2) * 0.12, DIELE + 0.017, 2.55 - (i % 3) * 0.13, 0xb98550, { ...STOFF, sx: 1.3, sz: 0.62 }, 9);
  // Hobelspäne, noch gelockt
  for (let i = 0; i < 9; i++) g.cyl(0.055, 0.055, 0.07, 1.75 + r.range(-0.3, 0.9), i < 5 ? 1.24 : DIELE, i < 5 ? -2.78 + r.range(-0.1, 0.05) : -2.4 + r.range(-0.2, 0.3), i % 2 ? C.span : 0xf0d6a0, { ...STOFF, rz: 1.3, ry: r() * 6 }, 6);
  // Hobel, Thermoskanne, Brotzeit auf Papier
  g.box(0.34, 0.1, 0.12, 1.85, 1.24, -2.86, 0xa8713c, { ...HOLZ, ry: 0.25 });
  g.box(0.05, 0.13, 0.05, 1.78, 1.33, -2.86, C.kopf, { rz: 0.3 });
  g.cyl(0.075, 0.075, 0.32, 3.95, 1.24, -3.1, WARE.papier, METALL, 9);
  g.cyl(0.05, 0.065, 0.09, 3.95, 1.56, -3.1, C.stahl, METALL, 8);
  g.box(0.34, 0.006, 0.26, 3.2, 1.24, -3.15, C.papier, { ry: 0.3 });
  polster(g, 0.2, 0.07, 0.12, 3.18, 1.245, -3.15, 0xc68a4a, { ry: 0.3 });
  // Zwei Ersatzblätter über dem Regal, eines hat Zähne gelassen
  for (const [x, q, n] of [[-3.65, 0.34, 18], [-2.75, 0.27, 14]] as const) {
    const zahn: P2[] = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = i % 2 && !(n === 14 && i < 5) ? 1 : 0.86; return [Math.cos(a) * q * k, Math.sin(a) * q * k]; });
    g.add(slab(zahn, 0.02), x, 3.62, HINTEN + 0.03, 1, 1, 1, C.stahl, METALL);
    g.cyl(0.05, 0.05, 0.04, x, 3.6, HINTEN + 0.07, C.eisen, { rx: Math.PI / 2 }, 7);
  }
  // Rechts an der Wand: Jacke, Schal, darunter Stiefel. Am Feierabend bleibt immer einer hier.
  for (const z of [-2.5, -2.0, -1.5]) g.beam([IN - 0.02, 2.62, z], [IN - 0.16, 2.67, z], 0.025, C.balken, HOLZ);
  g.box(0.05, 0.12, 1.5, IN - 0.03, 2.56, -2, C.balken, HOLZ);
  polster(g, 0.2, 0.95, 0.5, IN - 0.13, 1.72, -2.5, 0x3f6a8a, { rx: 0.03 });
  for (const s of [-1, 1]) g.box(0.12, 0.62, 0.13, IN - 0.14, 1.9, -2.5 + s * 0.27, 0x3a607e, { ...STOFF, rx: s * -0.12 });
  g.box(0.05, 0.85, 0.15, IN - 0.13, 1.8, -1.98, C.kopf, { ...STOFF, rx: 0.04 });
  for (let i = 0; i < 3; i++) g.box(0.054, 0.06, 0.154, IN - 0.13, 1.88 + i * 0.13, -1.98 + (i * 0.13 - 0.315) * 0.04, WARE.mehl, { ...STOFF, rx: 0.04 });
  for (const z of [-2.62, -2.4]) { g.box(0.16, 0.34, 0.15, IN - 0.2, DIELE, z, C.dunkel); g.box(0.26, 0.12, 0.15, IN - 0.27, DIELE, z, C.dunkel); }
  // Die Kiste mit allem, was zu kurz geriet. Sie ist voll, und zwar zuerst.
  g.at(3.35, DIELE, -2.35, -0.12, () => {
    for (const s of [-1, 1]) { g.box(1.2, 0.5, 0.05, 0, 0, s * 0.33, C.brettDunkel, HOLZ); g.box(0.05, 0.5, 0.66, s * 0.6, 0, 0, C.brettDunkel, HOLZ); }
    for (let i = 0; i < 16; i++) g.box(0.12, r.range(0.5, 0.95), 0.12, -0.45 + (i % 6) * 0.18, 0.04, -0.2 + Math.floor(i / 6) * 0.2, i % 3 ? WARE.holz : C.span, { ...HOLZ, rz: r.range(-0.16, 0.16), rx: r.range(-0.12, 0.12) });
  });
  // Lange Leisten lehnen in der Ecke; Erna hat ihre Maße an die Wand geschrieben und alle wieder gestrichen.
  for (let i = 0; i < 5; i++) g.beam([-1.75 + i * 0.13, DIELE, -2.85 + (i % 2) * 0.1], [-1.6 + i * 0.1, 3.3 + (i % 3) * 0.22, HINTEN + 0.08], 0.05, i % 2 ? WARE.holz : C.span, HOLZ);
  for (let i = 0; i < 6; i++) { g.box(0.24 + (i % 3) * 0.05, 0.022, 0.01, 0.42, 2.1 + i * 0.14, HINTEN + 0.016, C.papier); g.box(0.36, 0.014, 0.01, 0.42, 2.105 + i * 0.14, HINTEN + 0.021, C.kopf, { rz: 0.12 }); }
  // Etwas Festliches, elektrisch beleuchtet
  girlande(g, [[1, 3.25, HINTEN + 0.1], [1.75, 3.05, HINTEN + 0.12], [2.5, 2.98, HINTEN + 0.12], [3.25, 3.05, HINTEN + 0.12], [4, 3.25, HINTEN + 0.1]], 0.13, { seed: 12, kugel: 0.5, licht: 0.4 });
}

/** So dick sind die Hölzchen, und so liegen sie hinter der Säge: als Treppe, damit man von vorn alle vier sieht. Höhe über der Achse und z. */
const KANTE = 0.24, STUFE = 0.2, HÖLZCHEN = [0, 1, 2, 3].map((i) => [(i - 1.5) * STUFE, (1.5 - i) * 0.25] as const);
/** Vier helle Hölzchen im Bündel, `l` lang entlang x, Unterkante bei y 0 */
export function bund(g: Geo, l: number, d: number): void {
  for (let i = 0; i < 4; i++) g.box(l, d, d, ((i * 3) % 4) * 0.03 * l - 0.05 * l, (i >> 1) * d * 1.06, ((i % 2) - 0.5) * d * 1.08, i % 3 ? C.span : 0xe8c588, DRY);
  for (const s of [-0.3, 0.3]) g.box(0.05 * l, d * 2.2, d * 2.24, s * l, -0.01, 0, WARE.papier, DRY);
}

export type SaegewerkState = { /** Zahl der gesägten Stämme, stetig wachsend */ readonly run: number; /** Brennt drinnen Licht? */ readonly hell: boolean };

const ZWEIGE = [1, 2, 3, 4, 5, 6] as const;
const zweig = (g: Geo): void => rundholz(g, [-1.6, 0, 0], [1.7, 0, 0], DICKE);

/** `vorn`: wie hell es aus der Halle herausscheint */
export const saegewerk = (vorn: () => number): Model<SaegewerkState> => ({
  name: 'Sägewerk Span',
  area: { x0: -10.4, x1: 10.6, z0: -4.5, z1: 7.5, top: 10 },
  base: (g) => {
    // Halle: hinten niedrig, vorn hoch und offen
    g.box(2 * HALL + 0.7, 0.4, 8, 0, -0.18, 0, C.stein);
    g.box(2 * HALL + 0.3, 0.12, 7.6, 0, 0.2, 0, C.brett, DRY);
    g.box(2 * HALL, roofY(-3.6) - 0.1, 0.22, 0, 0.1, -3.6, C.brett, DRY);
    for (const s of [-1, 1]) {
      g.box(0.2, 3.9, 2.6, s * HALL, 0.1, -2.3, C.brett, DRY);
      g.box(0.2, 1.1, 6.9, s * HALL, 3.9, -0.1, C.brett, DRY);
      g.add(slab([[-3.5, 4.9], [3.4, 4.9], [3.4, roofY(3.4)], [-3.5, roofY(-3.5)]].map(([z, y]) => [-z!, y!] as const), 0.2), s * HALL - 0.1, 0, 0, 1, 1, 1, C.brett, { ry: Math.PI / 2, snow: 0 });
      g.box(0.34, roofY(3.3), 0.34, s * HALL, 0.1, 3.3, C.balken, DRY);
      g.box(0.34, roofY(-3.5) - 0.25, 0.34, s * HALL, 0.1, -3.5, C.balken, DRY);
    }
    g.box(2 * HALL + 0.5, 0.3, 0.3, 0, roofY(3.3) - 0.36, 3.3, C.balken, DRY);
    const ang = -Math.atan(0.256), len = 8.6;
    g.box(2 * HALL + 1.3, 0.2, len, 0, roofY(0), 0, 0x3d5f63, { rx: ang, snow: 0 });
    g.box(2 * HALL + 1.05, 0.2, len - 0.35, 0, roofY(0) + 0.19, -0.05, C.schnee, { rx: ang });

    // Die Firmentafel ist eine Handsäge
    const blade: P2[] = [[5.2, 0.62], [-5.1, 0.12]];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, x = -5.1 + u * 10.3, y = -0.3 - u * 0.52;
      blade.push([x, y]);
      if (i < 26) blade.push([x + 0.36, y - 0.24]);
    }
    g.add(slab(blade, 0.1), 0, roofY(4.3) - 0.1, 4.36, 1, 1, 1, C.stahl, { snow: 0, glow: 0.05 });
    const grip: P2[] = [[4.8, 0.72], [5.6, 0.98], [6.5, 0.95], [7.05, 0.62], [6.92, 0.18], [7.2, -0.35], [7.05, -0.85], [6.6, -1.15], [6.1, -1.02], [5.6, -0.82], [4.8, -0.78]];
    g.add(slab(grip, 0.22, [[[5.75, 0.5], [6.4, 0.45], [6.45, 0.05], [6.62, -0.45], [6.3, -0.65], [5.75, -0.4]]]), 0, roofY(4.3) - 0.1, 4.3, 1, 1, 1, WARE.band, { snow: 0.3, glow: 0.05 });

    // Bock für das Sägerad
    for (const z of [-0.42, 0.62]) for (const s of [-1, 1]) g.beam([s * 1.1, roofY(z) - 0.1, z], [s * 0.1, WHEEL + 0.1, z], 0.1, C.balken, DRY);
    g.box(0.9, 0.7, 0.9, 0, roofY(0.1) + 0.05, 0.1, C.brettDunkel, { snow: 0.6 });

    // Rindenhäuschen links, Schachtel rechts
    g.box(3.6, 3.1, 1.5, -HALL - 1.8, 0, -0.05, C.brettDunkel, DRY);
    g.roof(4.1, 0.9, 2.1, -HALL - 1.8, 3.1, -0.05, WARE.band, DRY);
    g.roof(3.95, 0.9, 1.95, -HALL - 1.8, 3.24, -0.05, C.schnee);
    g.box(3.6, 0.95, 1.5, HALL + 1.9, 0, 0, C.stein);
    g.box(3.6, 1.7, 1.7, HALL + 1.9, 1.1, 0, WARE.papier, { snow: 0.2 });
    g.box(3.61, 1.34, 1.34, HALL + 1.91, 1.28, 0, C.papier, DRY);

    // Rutsche mit Annahmekasten
    const X = -HALL - 1.8, y0 = AXIS - S / 2 - 0.12;
    for (const s of [-1, 1]) {
      g.beam([X + s * 1.1, y0 - 0.08, 0.5], [X + s * 1.1, y0 - 0.08 + TILT * 6.1, 6.6], 0.1, C.balken, DRY);
      for (const z of [2.4, 4.6]) g.box(0.2, y0 + TILT * (z - 0.5) - 0.1, 0.2, X + s * 1.1, 0, z, C.balken);
    }
    g.box(3.9, 1.75, 1.35, X, 2.05, 6.6, C.brett, { snow: 0.3 });
    for (const s of [-1, 1]) for (const z of [6.1, 7.1]) g.box(0.24, 2.1, 0.24, X + s * 1.7, 0, z, C.balken);
    for (const z of [6.1, 7.1]) g.box(3.4, 0.16, 0.14, X, 0.7, z, C.balken);
  },
  detail: (g) => {
    const X = -HALL - 1.8;
    // Bretterfugen, Fenstersprossen
    for (let i = 0; i < 15; i++) g.box(0.05, 4, 0.04, -4.3 + i * 0.614, 0.2, -3.73, C.brettDunkel, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.box(0.04, 3.7, 0.05, s * (HALL + 0.11), 0.2, -3.3 + i * 0.52, C.brettDunkel, DRY);
    // Häuschen: Schlitz, Lederstreifen und die Kiste, in die die Rinde fällt
    g.box(3.59, 1.15, 0.05, X, 1.45, 0.71, C.dunkel, DRY);
    g.box(0.05, 1.044, 1.1, -HALL + 0.02, 1.5, 0, C.dunkel, DRY);
    for (let i = 0; i < 5; i++) g.box(0.03, 0.26, 0.17, -HALL + 0.07, 2.34, -0.42 + i * 0.21, C.balken, DRY);
    for (let i = 0; i < 12; i++) g.box(0.24, 0.24, 0.03, X - 1.6 + i * 0.29, 2.5, 0.75, C.balken, DRY);
    for (let y = 0.4; y < 3; y += 0.42) g.box(3.64, 0.05, 1.54, X, y, -0.05, C.balken, DRY);
    g.box(1, 0.08, 0.7, X - 2.1, 1.2, -0.05, C.stahl, { rz: 0.55, snow: 0 });
    g.box(1.1, 0.75, 1.5, X - 2.9, 0, -0.05, C.brett, { snow: 0.2 });
    g.box(0.96, 0.08, 1.36, X - 2.9, 0.7, -0.05, C.dunkel, DRY);
    // Rindenlocken: außen dunkel, innen hell
    for (let i = 0; i < 13; i++) {
      const o = { ry: i * 1.9, rz: 1.35 + (i % 3) * 0.2, snow: 0 }, x = X - 3.25 + (i % 4) * 0.23, y = 0.62 + (i % 3) * 0.13, z = -0.6 + ((i * 5) % 12) * 0.1;
      g.cyl(0.13, 0.13, 0.5, x, y, z, 0x6e4a2f, o, 7).cyl(0.09, 0.09, 0.52, x, y - 0.01, z, 0xe8c588, o, 6);
    }
    // Bildtafel an der Annahme, von links nach rechts: Zweig, Säge, Hölzchen, Topf, Streichholz
    g.box(3.92, 0.12, 1.37, X, 2.1, 6.6, C.brettDunkel, DRY);
    g.box(3.92, 0.12, 1.37, X, 3.6, 6.6, C.brettDunkel, { snow: 0.3 });
    g.at(X, 2.92, 7.29, 0, () => {
      const p = pen(g, DRY);
      p.poly([[-1.75, -0.58], [1.75, -0.58], [1.75, 0.58], [-1.75, 0.58]], C.papier, 0);
      const pfeil = (x: number): void => p.poly([[x, -0.12], [x + 0.13, 0], [x, 0.12]], C.dunkel, 1);
      p.bar([-1.62, 0], [-1.06, 0], 0.36, 0x6e4a2f, 1);
      p.bar([-1.4, 0.1], [-1.22, 0.42], 0.1, 0x6e4a2f, 1);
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
    // Schachtel rechts: Banderole, Schlitz
    g.box(0.06, 1.1, 1.12, HALL + 0.09, 1.42, 0, C.dunkel, DRY);
    g.box(3.66, 0.3, 1.74, HALL + 1.9, 1.75, 0, WARE.band, DRY);
    for (let i = 0; i < 4; i++) g.box(0.05, KANTE, KANTE, HALL + 3.73, 1.55 + (i >> 1) * 0.3, ((i % 2) - 0.5) * 0.3, C.span, DRY);
    // Vierlinge, wie sie aus der Säge kommen, gebündelt
    for (const [x, y, z, r] of [[6.2, 0, 2, 0.04], [6.25, 0.52, 2.05, -0.05], [6.3, 0, -3, 0.03], [6.35, 0.52, -3, -0.02], [6.2, 0, -2.3, -0.02], [6.4, 0, -4.1, 0.12]] as const) g.at(x, y, z, r, () => bund(g, 2.6, KANTE));
    // Wartende Zweige hinter dem Häuschen
    for (const [y, z] of [[DICKE, -1.9], [DICKE, -2.78], [DICKE, -3.66], [1.14, -2.34], [1.14, -3.22]] as const) rundholz(g, [-4.95, y, z], [-8.5 - ((z * 7) % 1) * 0.3, y, z], DICKE, { snow: 0.4 });
    astgabel(g, -7.6, 1.5, -2.45, Math.PI - 0.3);
    g.ball(0.55, -5.2, 0, -4.2, C.schnee, { sy: 0.5 }, 8);
  },
  parts: [
    // Sechs gleiche Zweige auf der Rutsche: Rückt die Reihe um einen Platz vor, sieht sie wieder aus wie zuvor.
    ...ZWEIGE.map((k) => ({ name: `zweig${k}`, at: [-HALL - 1.8, AXIS + k * PITCH * TILT, k * PITCH] as const, draw: zweig })),
    {
      name: 'stamm', at: [0, AXIS, 0],
      draw: (g) => {
        g.cyl(DICKE - 0.03, DICKE - 0.03, 1, -0.5, -0.5, 0, 0xecca92, { rz: Math.PI / 2, snow: 0, stuff: 'holz' }, 14);
        for (const w of [0.5, 1.35, 2.3, -0.4]) g.box(0.99, 0.02, 0.05, -0.5, Math.cos(w) * 0.385 - 0.01, Math.sin(w) * 0.385, 0xd3a765, { rx: w, snow: 0 });
        stirn(g, DICKE, 0, 0, 0, Math.PI / 2);
        stirn(g, DICKE, -1, 0, 0, -Math.PI / 2);
      },
    },
    {
      name: 'leisten', at: [0, AXIS, 0],
      draw: (g) => HÖLZCHEN.forEach(([y, z], i) => g.box(1, KANTE, KANTE, 0.5, y - KANTE / 2, z, i % 2 ? 0xe8c588 : C.span, { snow: 0, stuff: 'holz' })),
    },
    {
      name: 'gatter', at: [0, AXIS, 0],
      draw: (g) => {
        for (const s of [-1, 1]) g.box(0.24, 0.18, 1.5, 0, s * (FRAME - 0.09) - 0.09, -0.12, C.kopf, DRY);
        g.box(0.14, 2 * FRAME - 0.3, 0.12, 0, -FRAME + 0.15, -0.78, C.kopf, DRY);
        // Breite Blätter mit Zähnen zum Stamm hin, das vorderste vor dem Holz: Daran erkennt man die Säge.
        const h = FRAME - 0.13, zähne: P2[] = [[0.17, h], [0.17, -h]];
        for (let i = 0; i < 13; i++) zähne.push([-0.13, -h + (i / 13) * 2 * h], [-0.29, -h + ((i + 0.75) / 13) * 2 * h]);
        for (const z of [-0.28, 0, 0.28, 0.46]) g.add(slab(zähne, 0.03), 0, 0, z, 1, 1, 1, 0xdfe6ea, DRY);
        g.box(0.12, 0.34, 0.12, 0, FRAME - 0.06, 0.2, C.kopf, DRY);
      },
    },
    {
      name: 'stange', at: [0, AXIS + FRAME, 0.2],
      draw: (g) => {
        g.box(0.12, ROD, 0.09, 0, 0, 0, C.messing, DRY);
        for (const y of [0, ROD]) g.cyl(0.14, 0.14, 0.13, 0, y - 0.065, 0, C.eisen, { rx: Math.PI / 2, snow: 0 }, 9);
      },
    },
    {
      name: 'saegerad', at: [0, WHEEL, 0],
      draw: (g) => {
        const teeth: P2[] = [];
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * TAU, b = ((i + 0.75) / 22) * TAU;
          teeth.push([Math.cos(a) * 1.5, Math.sin(a) * 1.5], [Math.cos(b) * 1.85, Math.sin(b) * 1.85]);
        }
        const holes = [0, 1, 2, 3, 4].map((i) => circle(0.27, Math.cos((i / 5) * TAU + 0.6) * 0.95, Math.sin((i / 5) * TAU + 0.6) * 0.95, 10));
        g.add(slab(teeth, 0.1, holes), 0, 0, -0.05, 1, 1, 1, C.stahl, { snow: 0, glow: -0.05 });
        g.cyl(0.52, 0.52, 0.16, 0, -0.08, 0, C.kopf, { rx: Math.PI / 2, snow: 0 }, 14);
        g.cyl(0.12, 0.12, 1.24, 0, -0.62, 0.08, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
        g.cyl(0.09, 0.09, 0.3, CRANK, -0.15, 0.13, C.messing, { rx: Math.PI / 2, snow: 0 }, 8);
      },
    },
    { name: 'licht', at: [0, LAMPE[0], LAMPE[1]], draw: (g) => { for (const x of [-2.6, 2.6]) g.ball(0.14, x, 0, 0, C.warm, { glow: 3, snow: 0 }, 8); } },
  ],
  pose: ({ run, hell }) => {
    const u = run - Math.floor(run), s = u * PERIOD, front = s - HALL, a = -run * STROKES * TAU;
    const px = CRANK * Math.cos(a), top = WHEEL + CRANK * Math.sin(a) - Math.sqrt(ROD * ROD - px * px), dy = top - AXIS - FRAME;
    const cut = Math.max(front, 0), log = LOG - cut;
    // Die Hölzchen des vorigen Stamms laufen noch aus, während der nächste schon kommt.
    const f = front > 0 ? front : front + PERIOD, back = Math.max(f - LOG, 0), slats = f - back;
    const go = smooth(0.62, 0.94, u) * PITCH;
    return {
      ...Object.fromEntries(ZWEIGE.map((k) => [`zweig${k}`, { z: -go, y: -go * TILT, rx: (k * PITCH - go) / DICKE }])),
      stamm: { x: Math.min(front, 0) - 0.09, sx: Math.max(log, 0.001), show: log > 0.02 },
      leisten: { x: back + 0.09, sx: Math.max(slats, 0.001), show: slats > 0.02 && back < HALL },
      gatter: { y: dy },
      stange: { y: dy, rz: -Math.asin(px / ROD) },
      saegerad: { rz: a },
      licht: { show: hell },
    };
  },
  lamps: [
    // Schein vor der Halle. Drinnen gilt `halleLicht`.
    { x: -2.6, y: 4.1, z: 3.6, r: 5, color: C.warm, power: 0.75, on: vorn }, { x: 2.6, y: 4.1, z: 3.6, r: 5, color: C.warm, power: 0.75, on: vorn },
    { x: 0, y: 5.6, z: 5.5, r: 6, color: C.warm, power: 0.45 }, { x: -6.4, y: 2.9, z: 8.6, r: 4, color: C.warm, power: 0.45 },
  ],
  windows: [
    windowAt(-2.4, 2.4, -3.76, Math.PI, 1.3, 1.1, KIND.regal), windowAt(2.4, 2.4, -3.76, Math.PI, 1.3, 1.1, KIND.pflanze),
    windowAt(HALL + 0.15, 2.3, -2.3, Math.PI / 2, 1.1, 1.1, KIND.regal),
  ],
  signs: [{ text: 'zu kurz', w: 0.8, h: 0.24, o: { bg: '#f5ecd8', fg: '#1c1512', px: 130 }, at: [3.31, 0.58, -1.98], ry: -0.12 }, { text: 'Sägewerk Span', w: 4.2, h: 0.5, o: { bg: '#7a1a14', px: 100 }, at: [1.2, 6.36, 4.475], ry: 0 }],
  smokes: [],
});

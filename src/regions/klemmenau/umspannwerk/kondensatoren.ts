import { clamp } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { C, DRY, TAU, bare, disc, lit, patch, paw, polar, solder, still, turn, windowAt, wire, type P2 } from './kit.ts';

/** Kondensatoren als Türme: Elkos mit gekerbtem Aludeckel und Minusstreifen, dazu Tantalperle und Keramikscheibe. */
type Elko = { readonly h: number; readonly r: number; readonly sleeve: number; readonly dark: number; readonly text: string; readonly kerben: 2 | 3; /** Höhe, in der hinten das Pluszeichen sitzt, und seine Größe */ readonly plus: readonly [y: number, k: number]; readonly fenster: readonly (readonly [a: number, y: number, kind: number])[] };
const FOOT = 0.55, SEG = 32;
/** Mitte und halbe Breite des Minusstreifens, Winkel um den Turm */
const STRIPE = { at: -0.62, half: 0.23 } as const;

const PLUS = Math.PI + 0.5, SCHILD = Math.PI - 0.62;

const body = (e: Elko): P2[] => {
  const { r, h } = e, top = h - 0.1;
  return [[r * 0.94, FOOT], [r, FOOT + 0.16], [r, FOOT + 1.15], [r - 0.2, FOOT + 1.4], [r - 0.2, FOOT + 1.55], [r, FOOT + 1.8], [r, top - 0.3], [r - 0.1, top - 0.08], [r - 0.3, top], [r - 0.5, top - 0.06]];
};
const base = (e: Elko) => (g: Geo): void => {
  const { r, h } = e;
  turn(g, [[r + 0.55, -0.3], [r + 0.55, 0.12], [r + 0.4, 0.2], [0, 0.2]], SEG, 0, 0, 0, 0x8c9196, { snow: 0.8 });
  turn(g, [[r * 0.86, 0.2], [r * 0.86, FOOT + 0.05]], SEG, 0, 0, 0, C.eisen, DRY);
  turn(g, body(e), SEG, 0, 0, 0, e.sleeve, { snow: 0.35 });
  // Deckel mit Sollbruchkerben: von oben das Erkennungszeichen
  turn(g, [[r - 0.45, h - 0.2], [r - 0.62, h - 0.24], [0, h - 0.24]], SEG, 0, 0, 0, C.alu, { snow: 0.3 });
  for (let i = 0; i < e.kerben; i++) g.box(0.26, 0.04, 2 * (r - 0.8), 0, h - 0.23, 0, C.zinnDunkel, { ry: (i / e.kerben) * Math.PI + 0.4, snow: 0 });
  // Streifen: matte Skala, davor die Minuszeichen
  const s = { from: STRIPE.at - STRIPE.half, arc: STRIPE.half * 2 };
  turn(g, [[r + 0.02, FOOT + 1.95], [r + 0.02, h - 0.62]], 6, 0, 0, 0, C.creme, { ...DRY, ...s });
  // Vorn ist Minus, hinten ist Plus. Nachts leuchtet es nach Norden.
  const [py, k] = e.plus, breit = k / r;
  for (const [a, y] of [[breit, k * 0.34], [breit * 0.34, k]] as const) turn(g, [[r + 0.07, py - y], [r + 0.07, py + y]], 5, 0, 0, 0, 0xf4c44e, { snow: 0, glow: 1.1, from: PLUS - a, arc: a * 2 });
  // Eingang
  g.at(0, 0, 0, 0.35, () => {
    g.box(1.5, 2.1, 0.7, 0, 0.2, r - 0.12, C.alu, { snow: 0.6 });
    g.box(1, 1.65, 0.05, 0, 0.2, r + 0.24, e.dark, DRY);
    g.box(1.8, 0.16, 1.1, 0, 2.3, r + 0.1, C.zinnDunkel);
    for (let i = 0; i < 2; i++) g.box(1.5, 0.1 * (2 - i) + 0.006, 0.32, 0, 0, r + 0.42 + i * 0.3, 0x8c9196);
  });
  for (const [a, y] of e.fenster) {
    const [x, z] = polar(r - 0.02, a);
    g.box(0.98, 1.18, 0.34, x, y - 0.59, z, C.alu, { ry: a, snow: 0.7 });
  }
};
const marks = (e: Elko): number[] => {
  const n = Math.floor((e.h - FOOT - 3) / 1.55);
  return Array.from({ length: n }, (_, i) => FOOT + 2.75 + i * 1.55);
};
const detail = (e: Elko) => (g: Geo): void => {
  const { r, h } = e;
  // Minuszeichen und Skalenstriche
  for (const y of marks(e)) turn(g, [[r + 0.055, y - 0.13], [r + 0.055, y + 0.13]], 4, 0, 0, 0, e.dark, { ...DRY, from: STRIPE.at - 0.13, arc: 0.26 });
  // Zwischen den Minuszeichen trennen Stege die Felder der Ladeanzeige
  for (const y of marks(e)) turn(g, [[r + 0.05, y + 0.73], [r + 0.05, y + 0.82]], 5, 0, 0, 0, e.dark, { ...DRY, from: STRIPE.at - STRIPE.half, arc: STRIPE.half * 2 });
  for (const s of [-1, 1]) turn(g, [[r + 0.045, FOOT + 1.95], [r + 0.045, h - 0.62]], 1, 0, 0, 0, e.dark, { ...DRY, from: STRIPE.at + s * STRIPE.half - 0.012, arc: 0.024 });
  // Schrumpfschlauch: Falten am Rand, dunkle Fuge in der Sicke
  turn(g, [[r - 0.19, FOOT + 1.41], [r - 0.19, FOOT + 1.54]], SEG, 0, 0, 0, e.dark, DRY);
  for (let i = 0; i < 28; i++) {
    const [x, z] = polar(r - 0.16, (i / 28) * TAU);
    g.box(0.044, 0.05, 0.36, x, h - 0.17 + (i % 3) * 0.015, z, e.dark, { ry: (i / 28) * TAU, snow: 0 });
  }
  // Prägung und Pfütze auf dem Deckel
  for (let i = 0; i < e.kerben * 2; i++) {
    const [x, z] = polar(r * 0.55, ((i + 0.5) / e.kerben) * Math.PI + 0.4);
    disc(g, 0.16, x, h - 0.225, z, C.zinn, { rx: -Math.PI / 2 }, 10);
  }
  // Steigleiter an der Rückseite, Klettereisen bis zum Rand
  for (const s of [-1, 1]) {
    const [x, z] = polar(r + 0.2, Math.PI + (s * 0.24) / r);
    g.beam([x, 0.4, z], [x, h + 0.5, z], 0.04, C.zinnDunkel, DRY);
  }
  for (let y = 0.8; y < h + 0.4; y += 0.42) g.box(0.48, 0.05, 0.05, 0, y, -r - 0.2, C.zinn, DRY);
  // Geländer
  for (let i = 0; i < 16; i++) {
    const [x, z] = polar(r - 0.3, (i / 16) * TAU);
    g.box(0.05, 0.62, 0.05, x, h - 0.12, z, C.zinn, DRY);
  }
  for (const y of [h + 0.2, h + 0.5]) turn(g, [[r - 0.33, y], [r - 0.27, y], [r - 0.27, y + 0.05], [r - 0.33, y + 0.05]], SEG, 0, 0, 0, C.zinn, DRY);
  for (const [a, y] of e.fenster) g.at(...((p) => [p[0], y, p[1]] as const)(polar(r + 0.14, a)), a, () => {
    g.box(1.12, 0.09, 0.3, 0, -0.68, 0.06, C.zinnDunkel);
    g.box(1.12, 0.07, 0.34, 0, 0.58, 0.06, C.zinnDunkel);
  });
  g.at(0, 0, 0, 0.35, () => {
    for (const s of [-1, 1]) g.box(0.12, 1.75, 0.1, s * 0.56, 0.2, r + 0.28, C.zinn, DRY);
    disc(g, 0.2, 0, 1.42, r + 0.275, C.warm, lit(1.5));
    g.ball(0.055, 0.34, 1, r + 0.29, C.zinn, DRY, 7);
    g.ball(0.12, 0, 2.18, r + 0.52, C.warm, lit(3), 8);
    g.box(0.7, 0.04, 0.42, 0, 0.2, r + 0.46, 0x5e3b22, DRY);
  });
  // Nachts sichtbar bleiben: kleine Positionslichter am Rand
  for (let i = 0; i < 4; i++) {
    const [x, z] = polar(r - 0.3, (i / 4) * TAU + 0.2);
    g.ball(0.13, x, h + 0.62, z, i % 2 ? C.rot : C.warm, lit(3), 7);
  }
};
const elko = (name: string, e: Elko): Model => ({
  ...bare, name,
  area: { x0: -e.r - 0.6, x1: e.r + 0.6, z0: -e.r - 0.6, z1: e.r + 1.1, top: e.h + 1.2 },
  base: base(e), detail: detail(e),
  lamps: [{ x: Math.sin(0.35) * (e.r + 1), y: 2, z: Math.cos(0.35) * (e.r + 1), r: 6.2, color: C.warm, power: 0.95 }],
  windows: e.fenster.map(([a, y, kind]) => windowAt(Math.sin(a) * (e.r + 0.16), y, Math.cos(a) * (e.r + 0.16), a, 0.76, 0.96, kind)),
  signs: [{ text: e.text, w: 2, h: 1.5, o: { bg: '#' + e.sleeve.toString(16).padStart(6, '0'), fg: '#f0e6cc', px: 75, lamp: 1 }, at: [Math.sin(0.35) * (e.r + 0.22), e.h * 0.56, Math.cos(0.35) * (e.r + 0.22)] as const, ry: 0.35 }].flatMap((q) => [q, { ...q, w: 2.6, h: 1.95, at: [Math.sin(SCHILD) * (e.r + 0.3), e.plus[0], Math.cos(SCHILD) * (e.r + 0.3)] as const, ry: SCHILD }]),
});

const BIG: Elko = { h: 24, r: 4.1, sleeve: 0x1d4650, dark: 0x0f2a31, text: '2400 µF\n24 V', kerben: 2, plus: [18, 1.9], fenster: [[2.55, 5, KIND.familie], [3.65, 8.2, KIND.zufall], [2.5, 11, KIND.zufall], [3.75, 13.4, KIND.leser], [0.9, 5.2, KIND.pflanze], [0.12, 8.6, KIND.leser], [1.05, 11.2, KIND.zufall], [0.95, 17, KIND.regal], [0.1, 20.2, KIND.katze], [2.2, 14.5, KIND.zufall], [-1.6, 10.5, KIND.zufall]] };
/** Ladestand 0…1: mittlerer Strom aller Viertel */
export type LadungState = { readonly ladung: number };
const FROM = FOOT + 1.95, FULL = BIG.h - 0.62 - FROM;
export const hauptturm: Model<LadungState> = {
  ...elko('Großer Elko', BIG),
  base: (g) => {
    base(BIG)(g);
    // Anschlüsse der Freileitung am Rand, siehe HAUPTTURM_HAKEN
    for (const [x, y, z] of HAUPTTURM_HAKEN) g.cyl(0.09, 0.12, 1.3, x, y - 1.35, z, C.zinn, DRY, 8);
  },
  detail: (g) => {
    detail(BIG)(g);
    for (const [x, y, z] of HAUPTTURM_HAKEN) for (let i = 0; i < 3; i++) turn(g, [[0.1, 0], [0.26, 0.06], [0.1, 0.2]], 9, x, y - 0.85 + i * 0.26, z, 0x57b57c, DRY);
    // Eine Delle in Pfotenform. Man spricht nicht darüber.
    paw(g, 1.3, BIG.h - 0.215, 0.9, 1.7, C.zinnDunkel, { rx: -Math.PI / 2, snow: 0 });
    // Kaffeeplatz auf dem Dach
    g.cyl(0.42, 0.36, 0.5, -1.7, BIG.h - 0.24, 0.6, C.chip, {}, 10);
    g.cyl(0.09, 0.07, 0.16, -1.65, BIG.h + 0.26, 0.6, C.rot, DRY, 8);
  },
  parts: [{ name: 'ladung', at: [0, FROM, 0], draw: (g) => turn(g, [[BIG.r + 0.035, 0], [BIG.r + 0.035, FULL]], 6, 0, 0, 0, 0xe88a2c, { ...still(0.62), from: STRIPE.at - STRIPE.half + 0.03, arc: STRIPE.half * 2 - 0.06 }) }],
  pose: ({ ladung }) => ({ ladung: { sy: Math.max(clamp(ladung), 0.001), show: ladung > 0.01 } }),
};
/** Drei Anschlüsse auf dem Dachrand für die Freileitung nach Westen */
export const HAUPTTURM_HAKEN = [[-3.55, 25.2, -1.4], [-3.8, 25.2, 0], [-3.55, 25.2, 1.4]] as const;
export const turmMittel = elko('Mittlerer Elko', { h: 16.5, r: 3.1, sleeve: 0x4b2a44, dark: 0x2a1527, text: '470 µF\n63 V', kerben: 3, plus: [12.4, 1.4], fenster: [[3.8, 5, KIND.zufall], [3.6, 8.6, KIND.regal], [0.95, 5, KIND.zufall], [0.1, 5.6, KIND.familie], [0.9, 12.6, KIND.zufall], [2.4, 8, KIND.zufall]] });
export const turmKlein = elko('Kleiner Elko', { h: 11, r: 2.5, sleeve: 0x31383f, dark: 0x171b1f, text: '100 µF\n16 V', kerben: 3, plus: [7.6, 1.1], fenster: [[3.8, 4, KIND.zufall], [0.95, 7.8, KIND.zufall], [1.3, 4.4, KIND.baum]] });

/** Tantalperle auf zwei Beinen: der Wasserturm. */
export const tantal: Model = {
  ...bare, name: 'Tantalperle',
  area: { x0: -2.6, x1: 2.6, z0: -2, z1: 2.1, top: 11 },
  base: (g) => {
    for (const s of [-1, 1]) {
      solder(g, s * 1.5, 0, 0.42);
      wire(g, [[s * 1.5, 0.1, 0], [s * 1.5, 2.2, 0], [s * 1.35, 3.4, 0], [s * 0.9, 4.6, 0], [s * 0.85, 5.6, 0]], 0.17, C.zinn, 12, 8);
    }
    turn(g, [[0.7, 4.75], [1.25, 5.1], [2, 6], [2.35, 7.2], [2.2, 8.4], [1.6, 9.5], [0.8, 10.1], [0, 10.3]], 26, 0, 0, 0, 0xd8772c, { sz: 0.82, snow: 0.5 });
  },
  detail: (g) => {
    // Plusseite: Strich über dem längeren Bein
    g.at(0, 7.4, 0, 0.35, () => {
      g.box(0.8, 0.2, 0.08, 0, -0.1, 1.98, C.tinte, DRY);
      g.box(0.2, 0.8, 0.08, 0, -0.4, 1.98, C.tinte, DRY);
    });
    // Leiter und Wasserhahn
    for (const s of [-1, 1]) g.beam([s * 0.22, 0.05, 0.75], [s * 0.22, 5.3, 0.95], 0.035, C.zinnDunkel, DRY);
    for (let i = 0; i < 12; i++) g.box(0.44, 0.045, 0.045, 0, 0.4 + i * 0.41, 0.765 + i * 0.0155, C.zinn, DRY);
    wire(g, [[0.4, 4.9, 0], [0.45, 3, 0.1], [0.4, 1.4, 0.1], [0.55, 1.1, 0.3], [0.6, 0.95, 0.5]], 0.07, C.zinn, 10);
    g.box(0.34, 0.06, 0.08, 0.5, 1.28, 0.24, C.rot, DRY);
    g.cyl(0.32, 0.26, 0.4, 0.62, 0, 0.55, C.zinnDunkel, { snow: 0.6 }, 10);
    g.cyl(0.08, 0.08, 0.3, 0, 10.2, 0, C.zinn, DRY, 7);
    g.ball(0.15, 0, 10.58, 0, C.rot, lit(3), 8);
    // Eiszapfen
    for (let i = 0; i < 7; i++) g.cone(0.07, 0.35 + (i % 3) * 0.2, Math.cos(i * 0.9) * 0.9, 4.75 - (i % 3) * 0.2 - 0.25, Math.sin(i * 0.9) * 0.7, 0xbfdcec, { rx: Math.PI, snow: 0 }, 5);
  },
};

/** Keramikscheibe: flache Linse auf zwei gekröpften Beinen */
export const keramikscheibe: Model = {
  ...bare, name: 'Keramikscheibe',
  area: { x0: -2, x1: 2, z0: -0.9, z1: 0.9, top: 6.4 },
  base: (g) => {
    for (const s of [-1, 1]) {
      solder(g, s * 0.95, 0, 0.32, 12);
      wire(g, [[s * 0.95, 0.1, 0], [s * 0.95, 1.4, 0], [s * 1.15, 1.8, 0], [s * 0.9, 2.3, 0], [s * 0.8, 3.2, 0]], 0.12, C.zinn, 11, 6);
    }
    turn(g, [[0, -0.42], [1.5, -0.36], [1.9, -0.14], [1.9, 0.14], [1.5, 0.36], [0, 0.42]], 26, 0, 4.4, 0, 0xc98f4e, { rx: Math.PI / 2, snow: 0.6 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) turn(g, [[0.2, 0], [0.26, 0.5], [0.12, 0.75]], 10, s * 0.85, 2.2, 0, 0xc98f4e, DRY);
    // Aufdruck 104: Striche statt Schriftzug
    const n: P2[][] = [[[-0.62, 0.36], [-0.62, -0.36]], [[-0.2, 0.36], [0.2, 0.36], [0.2, -0.36], [-0.2, -0.36], [-0.2, 0.36]], [[0.75, -0.36], [0.75, 0.36], [0.42, -0.1], [0.92, -0.1]]];
    for (const l of n) for (let i = 1; i < l.length; i++) {
      const [ax, ay] = l[i - 1]!, [bx, by] = l[i]!;
      for (const f of [0, Math.PI]) patch(g, Math.hypot(bx - ax, by - ay) + 0.1, 0.1, (f ? -1 : 1) * (ax + bx) / 2, 4.5 + (ay + by) / 2, f ? -0.44 : 0.44, C.tinte, { ry: f, rz: Math.atan2(by - ay, bx - ax) });
    }
  },
};

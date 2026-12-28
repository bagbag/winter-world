import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose } from '../../model.ts';
import { C, DRY, bare, disc, lit, patch, slab, still, turn, type P2 } from '../umspannwerk/kit.ts';
import { BEINE, KANTE, RAMPE, type Steig } from './lage.ts';

const ROT = 0xc0392e, BLAU = 0x2f5f9e, BRETT = 0xe9e4d6;
/** Bahnsteig aus einem Steckbrett. Die rote und die blaue Linie sind zugleich Sicherheitsstreifen. */
export const bahnsteig = ({ w, d, rampe }: Steig): Model => {
  const lang = w - RAMPE, x = (-rampe * RAMPE) / 2;
  return {
    ...bare, name: 'Bahnsteig', area: { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, top: KANTE },
    base: (g) => {
      const p: P2[] = [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, KANTE * 0.2], [w / 2 - RAMPE, KANTE], [-w / 2, KANTE]];
      slab(g, `steig${w}/${rampe}`, rampe > 0 ? p : p.map(([a, b]): P2 => [-a, b]).reverse(), d, 0, 0, -d / 2, BRETT, { snow: 0.35 });
      for (const s of [-1, 1]) for (const [z, c] of [[d / 2 - 0.12, ROT], [d / 2 - 0.62, BLAU]] as const) g.box(lang - 0.3, 0.02, 0.07, x, KANTE - 0.005, s * z, c, { snow: 0.1 });
      g.box(lang - 0.3, 0.02, 0.2, x, KANTE - 0.008, 0, 0xc9c3b2, { snow: 0.1 });
    },
    detail: (g) => {
      const n = Math.floor((lang - 0.6) / 0.3), flach = { ...DRY, rx: -Math.PI / 2 };
      for (let i = 0; i <= n; i++) for (const z of [-1.36, -1.22, -0.72, -0.5, -0.28, 0.28, 0.5, 0.72, 1.22, 1.36]) patch(g, 0.08, 0.08, x - (n * 0.3) / 2 + i * 0.3, KANTE + 0.006, z, 0x4b4740, flach);
    },
  };
};

/** Wartehalle: ein Chip auf seinen acht Beinchen, darunter ist Platz für eine Bank. Schauseite zum Gleis. */
export const unterstand: Model = {
  ...bare, name: 'Wartehalle', area: { x0: -1.9, x1: 1.9, z0: -0.8, z1: 0.8, top: 3.6 },
  base: (g) => {
    for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const s of [-1, 1]) {
      g.box(0.16, 2.6, 0.08, x, 0, s * BEINE, C.zinn, DRY).box(0.34, 0.5, 0.08, x, 2.45, s * BEINE, C.zinn, DRY);
    }
    g.box(3.7, 0.34, 1.3, 0, 2.6, 0, C.chip, DRY).box(3.8, 0.36, 1.4, 0, 2.94, 0, 0x202328, { snow: 0.9 });
    g.box(3.1, 1.5, 0.06, 0, 0.55, -0.66, C.creme, DRY);
  },
  detail: (g) => {
    // Fahrplan: ein Strich je Zug, dazu ein roter für den, der gerade weg ist
    g.box(0.8, 1, 0.03, 0.85, 0.85, -0.62, C.papier, DRY);
    for (let i = 0; i < 6; i++) patch(g, 0.62 - (i % 3) * 0.1, 0.045, 0.82, 1.66 - i * 0.13, -0.595, i === 3 ? C.rot : C.tinte);
    // Linienplan des Großen Rings mit seinen neun Halten
    turn(g, [[0.4, 0], [0.4, 0.02], [0.36, 0.02]], 24, -0.75, 1.36, -0.63, C.kupfer, { ...DRY, rx: Math.PI / 2 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; disc(g, 0.05, -0.75 + Math.sin(a) * 0.38, 1.36 + Math.cos(a) * 0.38, -0.595, i === 2 ? C.rot : C.tinte, {}, 8); }
    g.ball(0.13, 0, 2.55, 0.1, C.warm, lit(2.4), 8);
    // Vergessener Schirm
    g.beam([1.72, 0, -0.4], [1.5, 1.05, -0.58], 0.05, 0x35506b, DRY);
  },
  lamps: [{ x: 0, y: 2.4, z: 0.3, r: 4.2, color: C.warm, power: 0.6 }],
};
/** Stationsschild auf zwei Stiften */
export const haltschild: Model = {
  ...bare, name: 'Stationsschild', area: { x0: -1.5, x1: 1.5, z0: -0.15, z1: 0.15, top: 2.9 },
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.13, 2.8, 0.13, s * 1.25, 0, 0, C.zinn, { snow: 0.5 });
    g.box(2.9, 0.8, 0.12, 0, 1.9, 0, 0x1b6a4a, { snow: 0.7 });
  },
  detail: (g) => { for (const s of [-1, 1]) for (const k of [-1, 1]) g.ball(0.05, s * 1.36, 2.3 + k * 0.32, 0.07, C.kupferHell, DRY, 6); },
  signs: [0, Math.PI].map((ry) => ({ text: 'Klemmenau', w: 2.6, h: 0.62, o: { bg: '#1b6a4a', fg: '#f0e6cc', px: 110 }, at: [0, 2.3, ry ? -0.07 : 0.07] as const, ry })),
};

/* -------------------------------------------------------------- Uhr */
const BREIT = 15, HOCH = 5.6, FUSS = 0.7, ZW = 2.5, ZH = 3.9, DICK = 0.46, YM = FUSS + 3.3, VORN = 0.5;
/** Mitte der vier Ziffern */
const STELLE = [-5.4, -2, 2, 5.4] as const;
/** Striche a bis g: Lage zur Ziffernmitte, liegend oder stehend */
const STRICHE = [[0, ZH / 2, 1], [ZW / 2, ZH / 4, 0], [ZW / 2, -ZH / 4, 0], [0, -ZH / 2, 1], [-ZW / 2, -ZH / 4, 0], [-ZW / 2, ZH / 4, 0], [0, 0, 1]] as const;
const MUSTER = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'] as const;
const strich = (g: Geo, liegt: boolean, x: number, y: number, z: number, color: number, o = DRY): void => {
  const l = (liegt ? ZW : ZH / 2) / 2 - 0.08, h = DICK / 2, p: P2[] = [[-l, 0], [-l + h, -h], [l - h, -h], [l, 0], [l - h, h], [-l + h, h]];
  slab(g, `strich${liegt}`, liegt ? p : p.map(([a, b]): P2 => [-b, a]), 0.05, x, y, z, color, o);
};
/** Leuchtende Teile in zwei Helligkeiten: Am Tag reicht wenig, sonst überstrahlt die Uhr den ganzen Halt. */
const AN = 0xff4a2a, HELL = { tag: still(0.45), nacht: still(1.5) } as const, ZEITEN = ['tag', 'nacht'] as const;
const leuchtend = (z: (typeof ZEITEN)[number]) => ({
  liegend: (g: Geo): void => strich(g, true, 0, 0, 0, AN, HELL[z]), stehend: (g: Geo): void => strich(g, false, 0, 0, 0, AN, HELL[z]),
  punkte: (g: Geo): void => { for (const s of [-1, 1]) g.box(0.5, 0.5, 0.05, 0, s * 0.95 - 0.25, 0.025, AN, HELL[z]); },
});
export type Uhrstand = { readonly stunde: number; readonly strom: number; readonly tag: boolean };
/** Siebensegmentanzeige auf dem Dach des Chips, der sie steuert. Sie springt nur jede Viertelstunde weiter, damit nachts nichts zappelt. */
export const uhr: Model<Uhrstand> = {
  ...bare, name: 'Bahnhofsuhr', area: { x0: -BREIT / 2 - 0.2, x1: BREIT / 2 + 0.2, z0: -0.55, z1: 0.6, top: FUSS + HOCH + 0.3 },
  base: (g) => {
    for (let i = 0; i < 10; i++) g.box(0.24, FUSS + 0.1, 0.2, -6.3 + i * 1.4, 0, 0, C.zinn, DRY);
    g.box(BREIT, HOCH, 0.9, 0, FUSS, 0, 0x202328, { snow: 0.9 }).box(BREIT - 0.5, HOCH - 0.5, 0.04, 0, FUSS + 0.25, 0.45, 0x1d0c0c, DRY);
    for (const x of STELLE) for (const [u, v, l] of STRICHE) strich(g, !!l, x + u, YM + v, VORN - 0.03, 0x3a1614);
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (const y of [0.13, HOCH - 0.13]) disc(g, 0.09, s * (BREIT / 2 - 0.13), FUSS + y, 0.46, C.zinn, {}, 8);
    // Kabel hinten hinab in den Chip
    for (const x of [-2, 0, 2]) g.beam([x, FUSS + 1.4, -0.45], [x, 0, -0.75], 0.08, C.kupfer, DRY);
  },
  parts: ZEITEN.flatMap((z) => {
    const { liegend, stehend, punkte } = leuchtend(z);
    return [
      ...STELLE.flatMap((x, i) => STRICHE.map(([u, v, l], k) => ({ name: `${z}${i}${'abcdefg'[k]}`, at: [x + u, YM + v, VORN] as const, draw: l ? liegend : stehend }))),
      { name: `${z}punkte`, at: [0, YM, VORN] as const, draw: punkte },
    ];
  }),
  pose: ({ stunde, strom, tag }) => {
    const viertel = Math.floor(stunde * 4) % 96, h = Math.floor(viertel / 4), m = (viertel % 4) * 15, p: Record<string, Pose> = {};
    for (const z of ZEITEN) {
      const da = strom > 0.5 && tag === (z === 'tag');
      p[`${z}punkte`] = { show: da };
      [h < 10 ? -1 : Math.floor(h / 10), h % 10, Math.floor(m / 10), m % 10].forEach((n, i) => { for (const k of 'abcdefg') p[`${z}${i}${k}`] = { show: da && n >= 0 && MUSTER[n]!.includes(k) }; });
    }
    return p;
  },
  lamps: [{ x: 0, y: 3, z: 6, r: 11, color: 0xff5a3a, power: 0.45 }],
  signs: [{ text: 'Geht auf die Viertelstunde genau', w: 6.4, h: 0.5, o: { bg: '#1d0c0c', fg: '#e0a08c', px: 80 }, at: [0, FUSS + 0.62, 0.48], ry: 0 }],
};

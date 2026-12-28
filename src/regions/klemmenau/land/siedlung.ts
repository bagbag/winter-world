import { makeRng } from '../../../core/math.ts';
import { fichte, jungfichte } from '../../../view/flora/conifers.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bare, lit, slab, solder, turn, wire, type P2 } from '../umspannwerk/kit.ts';
import { FARBCODE } from '../umspannwerk/ringelhaus.ts';
import { BEET, FESTBAUM_MASS, GÄRTEN, LINKS, PLATZ, RECHTS, TORWEITE, type Bauteil, type Fundstück, type Garten } from './lage.ts';

const ringe = (nr: number): readonly number[] => [FARBCODE[Math.floor(nr / 10)]!, FARBCODE[nr % 10]!, FARBCODE[0]];
/** Tor der Ringelsiedlung: Ein kleiner Widerstand liegt quer über dem Weg. */
export const tor: Model = {
  ...bare, name: 'Tor der Ringelsiedlung', area: [-1, 1].map((s) => ({ x0: s * TORWEITE - 0.3, x1: s * TORWEITE + 0.3, z0: -0.3, z1: 0.3, top: 3.4 })),
  base: (g) => {
    const y = 2.95, l = 1.05, quer = { rz: -Math.PI / 2, snow: 0.6 };
    for (const s of [-1, 1]) { solder(g, s * TORWEITE, 0, 0.18, 8); wire(g, [[s * TORWEITE, 0.1, 0], [s * TORWEITE, 2.5, 0], [s * (TORWEITE - 0.25), y, 0], [s * (l - 0.1), y, 0]], 0.09, C.zinn, 8, 6); }
    turn(g, [[0, -l], [0.3, -l + 0.06], [0.42, -l + 0.25], [0.32, -l + 0.5], [0.32, l - 0.5], [0.42, l - 0.25], [0.3, l - 0.06], [0, l]], 14, 0, y, 0, 0xdcb98a, quer);
    [C.rot, 0xf0c437, 0x3f8f4e].forEach((c, i) => turn(g, [[0.33, -0.42 + i * 0.32], [0.345, -0.42 + i * 0.32], [0.345, -0.26 + i * 0.32], [0.33, -0.26 + i * 0.32]], 14, 0, y, 0, c, quer));
    g.box(2.5, 0.5, 0.08, 0, 1.96, 0, C.creme, { snow: 0.5 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) g.beam([s * 0.9, 2.45, 0], [s * 0.9, 2.65, 0], 0.03, C.eisen, DRY);
    for (let i = 0; i < 7; i++) g.ball(0.06, -1.2 + i * 0.4, 1.93, 0.06, i % 2 ? C.rot : C.warm, lit(2.4), 6);
  },
  lamps: [{ x: 0, y: 2, z: 0.3, r: 5, color: C.warm, power: 0.65 }],
  signs: [0, Math.PI].map((ry) => ({ text: 'Ringelsiedlung', w: 2.36, h: 0.42, o: { bg: '#f0e6cc', fg: '#2a2320', px: 110 }, at: [0, 2.21, ry ? -0.045 : 0.045] as const, ry })),
};
/** Acht Briefkästen. Statt Namen tragen sie die Ringe des Hauses. */
export const briefkästen: Model = {
  ...bare, name: 'Briefkästen', area: { x0: -0.85, x1: 0.85, z0: -0.2, z1: 0.2, top: 1.6 },
  base: (g) => {
    for (const s of [-1, 1]) g.box(0.1, 1.4, 0.1, s * 0.7, 0, 0, C.zinn, DRY);
    g.box(1.7, 0.86, 0.34, 0, 0.55, 0, 0x47605a, { snow: 0.9 });
  },
  detail: (g) => GÄRTEN.forEach(({ nr }, i) => {
    const x = -0.6 + (i % 4) * 0.4, y = i < 4 ? 1.0 : 0.6;
    g.box(0.36, 0.36, 0.03, x, y, 0.17, C.creme, DRY).box(0.26, 0.03, 0.02, x, y + 0.27, 0.185, C.tinte, DRY);
    ringe(nr).forEach((c, k) => g.box(0.05, 0.18, 0.02, x - 0.09 + k * 0.09, y + 0.04, 0.185, c, DRY));
    // Bei Nummer 24 passt die Post nicht mehr ganz hinein.
    if (nr === 24) g.box(0.2, 0.14, 0.1, x, y + 0.23, 0.23, C.papier, { ...DRY, rx: 0.5 });
  }),
};

/** Baum am Platz, mit Leuchtdioden geschmückt */
export const festbaum: Model = {
  ...bare, name: 'Festbaum', area: { x0: -1.6, x1: 1.6, z0: -1.6, z1: 1.6, top: 6 },
  base: (g) => {
    g.at(0, 0, 0, 0, () => fichte(g, 0), FESTBAUM_MASS);
    for (let i = 0; i < 26; i++) { const t = (i + 0.5) / 26, a = i * 2.4, r = 1.24 * FESTBAUM_MASS * (1 - t) + 0.12; g.ball(0.1, Math.sin(a) * r, 1 + t * 4.4, Math.cos(a) * r, [C.warm, C.rot, 0x57b57c][i % 3]!, lit(2.6), 6); }
    g.ball(0.2, 0, 4.5 * FESTBAUM_MASS, 0, C.bernstein, lit(2.6), 8);
  },
  detail: (g) => { turn(g, [[0.7, 0], [0.7, 0.36], [0.5, 0.36]], 14, 0, 0, 0, C.chip, { snow: 0.8 }); },
  lamps: [{ x: 0, y: 3, z: 0, r: 7, color: C.warm, power: 0.7 }],
};

/** Steckbrücken als Beeteinfassung, alle 0,5 ein bunter Bogen */
const BOGEN = [0xc8302a, 0xf0b93a, 0x3f78b8, 0x3f9a62] as const;
export function beet(g: Geo, { bögen, nr }: Garten): void {
  let k = nr;
  for (const [x0, x1] of bögen) for (let i = 0, n = Math.round((x1 - x0) / 0.54); i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n + 0.04, b = x0 + ((x1 - x0) * (i + 1)) / n - 0.04;
    wire(g, [[a, -0.05, BEET], [a + 0.03, 0.34, BEET], [(a + b) / 2, 0.46, BEET], [b - 0.03, 0.34, BEET], [b, -0.05, BEET]], 0.035, BOGEN[k++ % 4]!, 5, 4, { snow: 0.3 });
  }
}
const stücke: Readonly<Record<Exclude<Fundstück, ''>, (g: Geo, seed: number) => void>> = {
  schneemann: (g, seed) => {
    const weiß = 0xf1f5fb;
    g.ball(0.36, 0, 0.3, 0, weiß, DRY, 10).ball(0.26, 0, 0.78, 0, weiß, DRY, 10).ball(0.19, 0, 1.13, 0, weiß, DRY, 10);
    // Nase und Arme aus dem Bauteilkasten
    g.cone(0.045, 0.22, 0, 1.02, 0.27, 0xe5762a, { ...DRY, rx: Math.PI / 2 }, 6);
    for (const s of [-1, 1]) { g.ball(0.024, s * 0.07, 1.18, 0.175, C.eisen, DRY, 5); g.beam([s * 0.22, 0.84, 0], [s * 0.56, 1.02, 0.05], 0.018, C.kupfer, DRY); }
    for (const y of [0.68, 0.82]) g.ball(0.028, 0, y, 0.255, C.eisen, DRY, 5);
    turn(g, [[0.2, 0.96], [0.24, 1], [0.2, 1.04]], 12, 0, 0, 0, BOGEN[seed % 4]!, DRY);
    g.cyl(0.15, 0.15, 0.2, 0, 1.29, 0, C.eisen, { snow: 0.5 }, 10).cyl(0.23, 0.23, 0.03, 0, 1.27, 0, C.eisen, DRY, 12);
  },
  bäumchen: (g, seed) => {
    g.at(0, 0, 0, seed, () => jungfichte(g, 1), 0.3);
    for (let i = 0; i < 7; i++) { const t = i / 7, a = i * 2.4, r = 0.43 * (1 - t) + 0.05; g.ball(0.045, Math.sin(a) * r, 0.28 + t * 0.9, Math.cos(a) * r, [C.warm, C.rot, 0x57b57c][i % 3]!, lit(2.4), 5); }
  },
  // Becherkondensator als Blumentopf mit Buchsbaum
  kübel: (g) => {
    turn(g, [[0.27, 0], [0.27, 0.46], [0.22, 0.5], [0, 0.46]], 12, 0, 0, 0, 0x35506b, { snow: 0.3 });
    g.box(0.12, 0.44, 0.02, 0.1, 0.02, 0.255, C.creme, { ...DRY, ry: 0.38 }).ball(0.34, 0, 0.76, 0, 0x2f5d3a, { snow: 0.7 }, 8);
  },
  vogelhaus: (g) => {
    g.box(0.08, 1.15, 0.08, 0, 0, 0, C.zinn, DRY).box(0.6, 0.05, 0.5, 0, 1.13, 0, 0x9c6b3c, DRY).roof(0.72, 0.26, 0.6, 0, 1.46, 0, C.rot, { snow: 0.9 });
    for (const s of [-1, 1]) for (const k of [-1, 1]) g.box(0.04, 0.3, 0.04, s * 0.26, 1.16, k * 0.2, 0x9c6b3c, DRY);
    g.ball(0.07, 0.08, 1.23, 0.06, C.rot, DRY, 6).ball(0.05, 0.08, 1.32, 0.1, 0x4a3a30, DRY, 6);
    for (let i = 0; i < 5; i++) g.ball(0.022, -0.15 + i * 0.06, 1.19, 0.14 - (i % 2) * 0.08, 0xd9b04e, DRY, 4);
  },
};
export function fundstücke(g: Geo, { links, rechts, nr }: Garten): void {
  for (const [was, x] of [[links, LINKS], [rechts, RECHTS]] as const) if (was) g.at(x, 0, PLATZ[was][0], 0, () => stücke[was](g, nr));
}

/** Eckige Ziffern für den Aufdruck, aus Strichen: x, z, Breite, Tiefe */
const S = { o: [0, -0.42, 0.42, 0.09], m: [0, 0, 0.42, 0.09], u: [0, 0.42, 0.42, 0.09], lo: [-0.19, -0.21, 0.09, 0.42], lu: [-0.19, 0.21, 0.09, 0.42], ro: [0.19, -0.21, 0.09, 0.42], ru: [0.19, 0.21, 0.09, 0.42] } as const;
const ZIFFER = [[S.o, S.u, S.lo, S.lu, S.ro, S.ru], [S.ro, S.ru], [S.o, S.ro, S.m, S.lu, S.u], [S.o, S.ro, S.m, S.ru, S.u], [S.lo, S.m, S.ro, S.ru], [S.o, S.lo, S.m, S.ru, S.u], [S.o, S.lo, S.m, S.lu, S.ru, S.u], [S.o, S.ro, S.ru], [S.o, S.m, S.u, S.lo, S.lu, S.ro, S.ru], [S.o, S.m, S.u, S.lo, S.ro, S.ru]] as const;
/** Flaches Bauteil mit verzinnten Enden auf zwei Lötflächen, quer über den Leiterbahnen */
export function bauteil(g: Geo, { art, wert }: Bauteil): void {
  const r = art === 'widerstand', w = r ? 3.9 : 3.2, d = r ? 1.9 : 1.7, h = r ? 0.75 : 1.35;
  for (const s of [-1, 1]) g.box(1.3, 0.12, d + 0.4, s * (w / 2), -0.06, 0, 0xd2b45e, { snow: 0.2 }).box(0.62, h + 0.02, d + 0.03, s * (w / 2 - 0.3), 0.04, 0, C.zinn, { snow: 0.5 });
  g.box(w - 1.1, h, d, 0, 0.04, 0, r ? 0x1f2226 : 0xc9a06a, { snow: r ? 0.15 : 0.4 });
  if (r) [...String(wert)].forEach((n, i) => { for (const [x, z, a, b] of ZIFFER[Number(n)]!) g.box(a, 0.02, b, (i - 1) * 0.72 + x, h + 0.04, z, C.creme, DRY); });
}
/** Liegender Schwingquarz: ein silberner Becher mit rundem Rand */
export function quarz(g: Geo): void {
  const oval = (w: number, r: number): P2[] => Array.from({ length: 18 }, (_, i): P2 => { const a = (i / 18) * Math.PI * 2; return [Math.cos(a) * r + (Math.cos(a) > 0 ? 1 : -1) * (w / 2 - r), Math.sin(a) * r]; });
  slab(g, 'quarzfuß', oval(6.4, 1.2), 0.22, 0, 0, 0, C.zinnDunkel, { rx: -Math.PI / 2, snow: 0.6 });
  slab(g, 'quarz', oval(5.8, 0.95), 1.7, 0, 0.2, 0, C.alu, { rx: -Math.PI / 2, snow: 0.45 });
  const rng = makeRng(77);
  for (let i = 0; i < 9; i++) g.box(0.2 + rng() * 0.12, 0.02, 0.5, -1.6 + i * 0.4, 1.9, 0.1, 0x6f777e, DRY);
}

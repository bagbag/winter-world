import { clamp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import { EINBAND, GOLD, bleistift, buchDetail, buchForm, buchTitel, feld, treppe, zeichne, type Lage } from '../buecher.ts';
import { druck } from '../schrift.ts';
import { C, DRY, bogen, ries } from './kit.ts';

/** Papierlager in einem liegenden Buchschuber, davor die Rampe mit einem Kran aus einer aufgebogenen Büroklammer. */
const W = 8.2, H = 4.3, D = 5.4, T = 0.2, RAMPE = 0.95;
export const RAMPE_BUCH: Lage = { w: 9.4, h: RAMPE, d: 3.9, farbe: EINBAND.leder, x: 0.4, y: 0, z: D / 2 + 1.75, ry: 0, titel: 'Abgänge und andere Auftritte', platz: { x: 1, breite: 5.8 }, alt: 0.9, buende: 1 };
export const lagerBuecher: readonly Lage[] = [RAMPE_BUCH, ...treppe(9, -3.3, RAMPE_BUCH.z + RAMPE_BUCH.d / 2 + 0.1, 1.8, RAMPE)];
const HAKEN = [6.6, 5.35, D / 2 + 2.6] as const;
const BLAU = [WARE.papier, 0x4a83c2, 0x3a6da8];

export type LagerState = {
  /** Papiervorrat 0…1 */ readonly vorrat: number;
  /** Ladespiel 0…1: anheben von der Rampe, hinab auf den Wagen. Fehlt es, hängt der Haken leer. */ readonly last?: number;
};
const fach = (g: Geo, k: number): void => {
  const r = makeRng(60 + k), y = [T + 0.02, 1.55, 2.9][k]!;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) for (let h = 0; h < 2; h++) ries(g, -W / 2 + 0.95 + i * 1.24 + r.range(-0.04, 0.04), y + h * 0.5, D / 2 - 0.75 - j * 1.15, r.range(-0.05, 0.05), BLAU[r.int(3)]!, 1.1, 0.48, 0.95);
};

export const papierlager: Model<LagerState> = {
  name: 'Papierlager',
  area: { x0: -4.5, x1: 9, z0: -2.9, z1: 8.2, top: 6.2 },
  base: (g) => {
    zeichne(g, lagerBuecher, buchForm);
    // Schuber
    g.box(W, T, D, 0, 0, 0, EINBAND.pflaume, DRY);
    g.box(W, T, D, 0, H - T, 0, EINBAND.pflaume);
    for (const s of [-1, 1]) g.box(T, H - 0.006, D, s * (W / 2 - T / 2), 0, 0, EINBAND.pflaume, DRY);
    g.box(W, H - 0.006, T, 0, 0, -D / 2 + T / 2, EINBAND.pflaume, DRY);
    for (const y of [1.45, 2.8]) g.box(W - 2 * T, 0.1, D - 0.5, 0, y, 0.1, C.brett, DRY);
    // Kran: Büroklammer
    const p: V3[] = [[5.1, 0.3, HAKEN[2] - 0.8], [5.1, 5.7, HAKEN[2] - 0.8], [5.35, 6, HAKEN[2] - 0.68], [HAKEN[0] + 0.25, 5.75, HAKEN[2]], [HAKEN[0] + 0.3, 5.45, HAKEN[2]], [5.7, 4.9, HAKEN[2] - 0.45], [5.42, 4.5, HAKEN[2] - 0.62], [5.42, 1.2, HAKEN[2] - 0.62]];
    for (let i = 1; i < p.length; i++) { g.beam(p[i - 1]!, p[i]!, 0.085, C.stahl, DRY); g.ball(0.085, ...p[i]!, C.stahl, DRY, 6); }
    g.box(1.3, 0.5, 1.3, 5.2, 0, HAKEN[2] - 0.75, C.balken);
  },
  schrift: (g) => {
    zeichne(g, lagerBuecher, buchTitel);
    druck(g, 'Hier wird blau gemacht', 0, H + 0.29, D / 2 + 0.083, 0x2b4a78, { groesse: 0.42, breite: 5.9, glow: 0.35 });
    for (const [i, s] of ['fein', 'feiner', 'Flieger'].entries()) druck(g, s, -W / 2 + 0.95, [1.05, 2.45, 3.85][i]! - 0.02, D / 2 + 0.002, i === 2 ? C.rot : C.dunkel, { groesse: 0.15, breite: 0.8 });
    druck(g, 'Bitte einzeln verabschieden', -0.2, RAMPE + 0.012, 3.35, 0xe9c37a, { groesse: 0.24, breite: 5.5, lage: 'liegt' });
  },
  detail: (g) => {
    const r = makeRng(23);
    zeichne(g, lagerBuecher, buchDetail);
    // Schuber: Marmorpapier auf den Seiten, Goldrand, Innenfutter
    for (const s of [-1, 1]) for (let i = 0; i < 22; i++) feld(g, 0.3 + r() * 0.7, 0.05 + r() * 0.07, s * (W / 2 + 0.012 + (i % 3) * 0.004), 0.4 + r() * (H - 0.8), r.range(-D / 2 + 0.6, D / 2 - 0.6), [0xa8788e, 0xd9b98a, 0x8a4f63][i % 3]!, { ry: (s * Math.PI) / 2, rz: r.range(-0.7, 0.7) });
    g.box(W - 2 * T - 0.02, H - 2 * T, 0.04, 0, T, -D / 2 + T + 0.03, 0xe6d3a6, { snow: 0, glow: 0.22 });
    for (const s of [-1, 1]) feld(g, 0.05, H - 0.12, s * (W / 2 - T / 2), H / 2, D / 2 + 0.012, GOLD);
    feld(g, W - 0.1, 0.05, 0, T / 2, D / 2 + 0.012, GOLD);
    // Schild auf der Kante
    g.box(6.4, 0.86, 0.1, 0, H - 0.14, D / 2 + 0.02, C.papier, { snow: 0.3 });
    for (const x of [-1.3, 1.5]) for (const y of [1.55, 2.9]) g.box(0.08, 1.15, 0.08, x, y, D / 2 - 0.15, C.balken, DRY);
    // Fachzettel: weich, weicher, noch ein Bogen
    for (let i = 0; i < 3; i++) { g.box(0.95, 0.26, 0.03, -W / 2 + 0.95, [0.92, 2.32, 3.72][i]! - 0.02, D / 2 - 0.02, C.papier, DRY); }
    // Ein Ries bleibt immer. Es ist reserviert.
    ries(g, 3.1, T + 0.02, 0.2, 0.2, WARE.papier);
    // Hängelampe im Schuber und Laterne am Kran
    for (const [x, y, z] of [[-1.6, 3.55, 1.9], [2, 3.55, 1.9]] as const) { g.cone(0.32, 0.22, x, y + 0.1, z, C.stift, DRY, 10); g.ball(0.1, x, y + 0.1, z, 0xffdfa0, { glow: 2.6, snow: 0 }, 7); }
    // Seilrolle und Kurbel
    g.cyl(0.2, 0.2, 0.1, HAKEN[0], HAKEN[1] - 0.05, HAKEN[2], C.messing, { rx: Math.PI / 2, snow: 0 }, 12);
    g.beam([HAKEN[0], HAKEN[1], HAKEN[2]], [HAKEN[0], HAKEN[1] + 0.36, HAKEN[2]], 0.03, C.eisen, DRY);
    g.cyl(0.2, 0.2, 0.5, 5.1, 1.2, HAKEN[2] - 0.5, C.brett, { rx: Math.PI / 2, snow: 0 }, 10);
    g.beam([5.1, 1.45, HAKEN[2] - 0.2], [5.1, 1.85, HAKEN[2] - 0.2], 0.035, C.eisen, DRY);
    g.beam([5.1, 1.85, HAKEN[2] - 0.2], [5.1, 1.85, HAKEN[2] + 0.05], 0.045, C.rot, DRY);
    g.beam([5.2, 1.5, HAKEN[2] - 0.5], [HAKEN[0] - 0.18, HAKEN[1] + 0.05, HAKEN[2] - 0.05], 0.014, C.hell, DRY);
    // Rampe: Stapel zum Abholen, Sackkarre, Waage mit einer Feder
    for (const [x, z, n] of [[2.4, 5.1, 3], [3.7, 5.2, 2], [3, 4.05, 1]] as const) for (let i = 0; i < n; i++) ries(g, x + r.range(-0.03, 0.03), RAMPE + 0.01 + i * 0.43, z, r.range(-0.1, 0.1), BLAU[(i + n) % 3]!);
    g.at(0.5, RAMPE, 5.1, 0.5, () => {
      for (const s of [-1, 1]) { g.beam([s * 0.26, 0.12, 0], [s * 0.26, 1.35, -0.42], 0.035, C.rot, DRY); g.cyl(0.17, 0.17, 0.09, s * 0.36, 0.125, -0.1, C.dunkel, { rz: Math.PI / 2, snow: 0 }, 10); }
      for (const t of [0.3, 0.6, 0.95]) g.beam([-0.26, 0.12 + 1.23 * t, -0.42 * t], [0.26, 0.12 + 1.23 * t, -0.42 * t], 0.025, C.rot, DRY);
      g.box(0.6, 0.04, 0.42, 0, 0.08, 0.2, C.stahl, DRY);
      ries(g, 0, 0.13, 0.22, 0, WARE.papier, 0.8, 0.34, 0.5);
    });
    g.at(-1.1, RAMPE, 5, -0.2, () => {
      g.box(0.9, 0.3, 0.5, 0, 0, 0, EINBAND.tanne, DRY);
      g.cyl(0.05, 0.05, 0.5, 0, 0.3, 0, C.messing, DRY, 8);
      g.beam([-0.45, 0.83, 0], [0.45, 0.75, 0], 0.03, C.messing, DRY);
      for (const s of [-1, 1]) g.cyl(0.24, 0.17, 0.05, s * 0.45, s < 0 ? 0.6 : 0.52, 0, C.messing, DRY, 12);
      bogen(g, 0.34, 0.3, -0.45, 0.72, -0.15, 0xffffff, 2, { rx: -Math.PI / 2 });
    });
    // Poller: Radiergummis, falls jemand anstößt
    for (const x of [6.9, 8.4]) { g.box(0.7, 0.42, 0.42, x, 0, 7.4, 0xe8e2d6, { snow: 0.6 }); g.box(0.36, 0.44, 0.44, x - 0.1, -0.005, 7.4, C.stift, { snow: 0.6 }); }
    bleistift(g, [-4.2, 0, 7], [-4.2, 2.9, 7], 0.1, C.stift);
    g.box(0.36, 0.5, 0.36, -4.2, 1.9, 7.28, C.eisen, DRY);
    g.box(0.27, 0.36, 0.38, -4.2, 1.97, 7.28, 0xffd894, { glow: 2.2, snow: 0 });
    g.box(0.38, 0.36, 0.27, -4.2, 1.97, 7.28, 0xffd894, { glow: 2.2, snow: 0 });
  },
  parts: [
    ...[0, 1, 2].map((k) => ({ name: `vorrat${k + 1}`, at: [0, 0, 0] as const, draw: (g: Geo) => fach(g, k) })),
    { name: 'seil', at: HAKEN, draw: (g) => g.beam([0, 0, 0], [0, -1, 0], 0.02, C.hell, DRY) },
    {
      name: 'last', at: HAKEN,
      draw: (g) => {
        g.beam([0, 0, 0], [0, -0.16, 0], 0.035, C.eisen, DRY);
        for (const s of [-1, 1]) for (const k of [-1, 1]) g.beam([0, -0.16, 0], [s * 0.5, -0.68, k * 0.36], 0.014, C.hell, DRY);
        for (let i = 0; i < 2; i++) ries(g, 0, -1.54 + i * 0.43, 0, 0.03 * i, BLAU[i]!);
      },
    },
    { name: 'haken', at: HAKEN, draw: (g) => { g.beam([0, 0, 0], [0, -0.2, 0], 0.035, C.eisen, DRY); g.torus(0.1, 0.03, 0, -0.3, 0, C.eisen, DRY); } },
  ],
  pose: ({ vorrat, last }) => {
    // Von der Hakenhöhe auf Rampenhöhe, hoch, dann hinab auf den Wagen
    const y = last === undefined ? -1.4 : -2.75 + 1.9 * smooth(0, 0.4, clamp(last)) - 2 * smooth(0.55, 1, clamp(last));
    return {
      vorrat1: { show: vorrat > 0.05 }, vorrat2: { show: vorrat > 0.4 }, vorrat3: { show: vorrat > 0.75 },
      seil: { sy: -y }, last: { y, show: last !== undefined }, haken: { y, show: last === undefined },
    };
  },
  lamps: [{ x: 0, y: 3.5, z: 2.6, r: 6.5, color: C.warm, power: 0.85 }, { x: -4.2, y: 2.2, z: 7.4, r: 5.5, color: C.warm, power: 0.7 }, { x: 6, y: 3, z: 6, r: 5, color: C.warm, power: 0.4 }],
  windows: [], signs: [], smokes: [],
};

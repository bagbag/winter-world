import { TAU, clamp, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { PaintOpts, SignOpts } from '../../../view/material.ts';
import { fadenschild } from '../../faden.ts';
import { write, type Sheet } from '../bauplaetze/kit.ts';
import { C, DRY, WARE, board, circle, flat, lamp, lath, leaning, line, pin, plate, sag, sheet, slab, thread, turn, type Model, type V3 } from './kit.ts';

/** Leimsee, darin der Stiefel, daneben die Flasche, aus der alles kam. */
export type LeimState = { readonly time: number };
/** Der Leim ist ein eigenes Teil, damit er glänzen darf. Mit `paint(LEIM)` wirkt er nass, mit `matMoving` matt. */
export const LEIM: PaintOpts = { snow: false, roughness: 0.16 };

/* ------------------------------------------------------------- Umriss */
const RX = 12.4, RZ = 7.6;
/** Uferlinie; a = 0 zeigt nach +x, wächst nach +z */
export const ufer = (a: number, k = 1): readonly [x: number, z: number] => {
  const r = (1 + 0.09 * Math.sin(2 * a + 0.6) + 0.07 * Math.sin(3 * a - 1.1) + 0.035 * Math.sin(5 * a + 2)) * k;
  return [Math.cos(a) * RX * r, Math.sin(a) * RZ * r];
};
/** Stelle des Stiefels im See */
export const STIEFEL = { x: 2.6, z: -1.2, ry: 0.75 } as const;
/** Oberfläche: zäh gewölbt, am Stiefel ein Stück hochgezogen */
const level = (x: number, z: number, k: number): number => {
  const dx = x - STIEFEL.x, dz = z - STIEFEL.z, s = Math.sin(STIEFEL.ry), c = Math.cos(STIEFEL.ry), d = Math.hypot((dx * s + dz * c - 1.6) / 3.7, (dx * c - dz * s) / 1.65);
  return 0.02 + 0.3 * Math.sqrt(Math.max(0, 1 - k ** 7)) + 0.4 * Math.exp(-((Math.max(0, d - 1) / 0.22) ** 2));
};
const skin = (u: number, v: number): V3 => {
  const k = 1 - (1 - v) ** 1.6, [x, z] = ufer(u * TAU, k);
  return [x, level(x, z, k), z];
};
const ripple = (g: Geo, a0: number, a1: number, k: number, w: number, color: number): void => sheet(g, 14, 1, (u, v) => {
  const a = a0 + (a1 - a0) * u, q = k + (v - 0.5) * w * Math.sin(u * Math.PI), [x, z] = ufer(a, q);
  return [x, level(x, z, q) + 0.012, z];
}, color, DRY);

/** Pfosten der Absperrung; an der Düse steht keiner. */
const POSTS = 26, NOZZLE = 13;
const post = (i: number): readonly [number, number] => ufer((i / POSTS) * TAU, 1.13);

/* ------------------------------------------------------------- Schilder */
const POST = (g: Geo, x: number, z: number, h: number, lean = 0): void => lath(g, [x + lean, 0, z], [x, h, z], 0.15, 0.1, C.leisteDunkel, { snow: 0.3 });
/** Rundes Verbotsschild ohne Worte */
const forbidden = (g: Geo, x: number, y: number, z: number, ry: number, icon: 'schuh' | 'angel'): void => g.at(x, y, z, ry, () => {
  g.cyl(0.66, 0.66, 0.06, 0, -0.03, -0.03, C.pappeHell, { rx: Math.PI / 2, snow: 0 }, 24);
  flat(g, circle(0.6, 0, 0, 28), 0, 0, 0.006, C.stuck, { glow: 0.12 });
  if (icon === 'schuh') { flat(g, [[-0.2, 0.36], [0.06, 0.36], [0.08, 0.02], [0.32, -0.1], [0.36, -0.28], [-0.2, -0.28]], -0.05, 0, 0.012, C.dunkel); flat(g, [[-0.22, -0.36], [0.36, -0.36], [0.36, -0.31], [-0.22, -0.31]], -0.05, 0, 0.012, C.dunkel); }
  else { flat(g, [[-0.36, -0.3], [-0.31, -0.33], [0.2, 0.36], [0.16, 0.38]], 0, 0, 0.012, C.dunkel); flat(g, [[0.165, 0.36], [0.19, 0.36], [0.19, -0.05], [0.165, -0.05]], 0, 0, 0.012, C.dunkel); flat(g, [[0, -0.16], [0.14, -0.07], [0.3, -0.13], [0.4, -0.06], [0.4, -0.26], [0.3, -0.19], [0.14, -0.25]], 0, 0, 0.012, C.dunkel); }
  flat(g, circle(0.62, 0, 0, 28), 0, 0, 0.018, WARE.band, { glow: 0.12 }, [circle(0.49, 0, 0, 28)]);
  flat(g, [[-0.42, 0.34], [-0.34, 0.42], [0.42, -0.34], [0.34, -0.42]], 0, 0, 0.022, WARE.band, { glow: 0.12 });
});
const WARN: SignOpts = { bg: '#f0b93a', fg: '#2a2320', border: '#2a2320', lamp: 2 };
const TABLES = [
  plate('Leimsee\nBetreten verboten.\nVerlassen auch.', -4.4, 1.75, 9.15, 0.06, 2.3, 1.05, WARN),
  plate('Angeln zwecklos', 8.2, 1.35, 7.4, -0.3, 1.7, 0.4), plate('Bitte nicht füttern', -11.4, 1.3, 6.1, 0.55, 1.6, 0.4),
] as const;

/** Vorderseite des Holzschilds */
const SCHILD: Sheet = { lying: false, level: 0.116 };
export const leimsee: Model<LeimState> = {
  name: 'Leimsee',
  area: { x0: -15.3, x1: 15.2, z0: -9.4, z1: 9.8, top: 3 },
  base: (g) => {
    // Getrockneter Saum
    sheet(g, 72, 2, (u, v) => { const [x, z] = ufer(u * TAU, 0.97 + v * 0.085 + 0.012 * Math.sin(u * TAU * 9) * v); return [x, 0.07 * (1 - v) ** 0.5 + 0.02, z]; }, 0xc9a253, { snow: 0.25, one: true });
    for (const s of TABLES) { g.at(s.at[0], 0, s.at[2], s.ry, () => POST(g, 0, -0.09, s.at[1] + s.h / 2 - 0.05, 0.06)); board(g, s, C.leiste); }
    // Pinnnadeln tragen das Absperrband
    for (let i = 0; i < POSTS; i++) if (i !== NOZZLE) { const [x, z] = post(i); pin(g, x, 0, z, 1.05, i % 2 ? WARE.band : C.stuck, 0.045); }
  },
  detail: (g) => {
    const r = makeRng(41);
    // Rot-weißes Absperrband; hinten fehlt ein Stück, links hängt die Düse herein
    for (let i = 0; i < POSTS; i++) if (i !== 19 && i !== NOZZLE && i !== NOZZLE - 1) {
      const [ax, az] = post(i), [bx, bz] = post(i + 1);
      for (let k = 0; k < 6; k++) { const y = (t: number): number => 0.86 - 0.5 * t * (1 - t), p = (t: number, d: number): V3 => [ax + (bx - ax) * t, y(t) + d, az + (bz - az) * t]; sheet(g, 1, 1, (u, v) => p((k + u) / 6, (v - 0.5) * 0.15), k % 2 ? WARE.band : C.stuck, { snow: 0, glow: 0.05 }); }
    }
    // Blasen, die seit Monaten zerplatzen wollen
    for (let i = 0; i < 26; i++) { const k = Math.sqrt(r()) * 0.86, [x, z] = ufer(r() * TAU, k), q = r.range(0.07, 0.3); if (Math.hypot(x - STIEFEL.x, z - STIEFEL.z) < 4) continue; g.ball(q, x, level(x, z, k) - q * 0.25, z, i % 4 ? 0xfdf6e2 : 0xffffff, DRY, 9); }
    // Schlieren und Glanzlichter
    for (const [a, b, k, w, c] of [[2.2, 3.7, 0.82, 0.05, 0xffffff], [2.5, 3.3, 0.7, 0.03, 0xffffff], [-1.2, -0.2, 0.86, 0.04, 0xffffff], [0.5, 1.7, 0.6, 0.05, 0xd8b45e], [3.4, 4.6, 0.5, 0.05, 0xd8b45e], [1.8, 2.9, 0.4, 0.05, 0xd8b45e], [4.8, 5.9, 0.68, 0.04, 0xd8b45e]] as const) ripple(g, a, b, k, w, c);
    // Verlorenes am Ufer: Stiefelchen, Fäustling, Papierboot, das Schild des Schildermalers samt Eimer
    const [bx, bz] = ufer(1.2, 0.84);
    g.at(bx, 0.27, bz, 0.7, () => { g.cyl(0.13, 0.12, 0.34, 0, 0, 0, WARE.band, { rx: 0.2, snow: 0 }, 10); g.torus(0.13, 0.025, 0, 0.35, 0.035, C.stuck, { rx: Math.PI / 2 + 0.2, snow: 0 }); g.ball(0.13, 0, 0.05, 0.16, WARE.band, { sz: 1.5, sy: 0.8, snow: 0 }, 9); });
    const [mx, mz] = ufer(1.75, 0.86);
    g.ball(0.17, mx, 0.36, mz, WARE.glas, { sz: 1.4, sy: 0.5, snow: 0 }, 9); g.ball(0.07, mx + 0.17, 0.36, mz + 0.05, WARE.glas, { sz: 1.5, snow: 0 }, 7); g.cyl(0.13, 0.13, 0.12, mx, 0.3, mz - 0.26, C.stuck, { rx: Math.PI / 2, snow: 0 }, 10);
    const [px, pz] = ufer(2.5, 0.6);
    g.at(px, 0.36, pz, 0.8, () => { for (const s of [-1, 1]) { sheet(g, 1, 1, (u, v) => [s * (0.02 + v * 0.26), v * 0.32, (u - 0.5) * (0.7 + v * 0.8)], C.papier, { snow: 0, glow: 0.05 }); sheet(g, 1, 1, (u, v) => [s * 0.14 * (1 - v), 0.16 + v * 0.66, (u - 0.5) * 0.85 * (1 - v)], WARE.papier, { snow: 0, glow: 0.05 }); } });
    // Bretter bis zur Hälfte: der Rettungsweg
    const [lx, lz] = ufer(1.0, 1.02);
    for (let i = 0; i < 3; i++) g.box(0.62, 0.1, 2.2, lx - 1.05 - i * 0.62, 0.38 + (i % 2) * 0.1, lz - 1.3 - i * 1.62, [C.leiste, 0xcfa56c, C.leisteDunkel][i]!, { ry: 0.35, snow: 0.4 });
    // Laternen
    for (const a of [0.35, 2.75, 4.7]) { const [x, z] = ufer(a, 1.2); g.cyl(0.14, 0.18, 0.12, x, 0, z, C.eisen, DRY, 10); g.beam([x, 0.1, z], [x, 1.5, z], 0.04, C.eisen, DRY); g.ball(0.17, x, 1.62, z, WARE.holz, { snow: 0, glow: 2.4 }, 9); g.cone(0.22, 0.16, x, 1.75, z, C.eisen, { snow: 0.6 }, 10); }
    forbidden(g, -8.2, 1.65, 7.6, 0.25, 'schuh'); forbidden(g, 5.2, 1.65, 8.75, -0.1, 'angel');
    POST(g, -8.2, 7.5, 1.6); POST(g, 5.2, 8.63, 1.6);
  },
  parts: [
    { name: 'leim', at: [0, 0, 0], draw: (g) => sheet(g, 80, 12, skin, C.leim, { snow: 0, glow: 0.09, one: true, tint: (_u, v) => 0.72 + 0.28 * clamp(v * 1.3) }) },
    {
      // Das Schild wurde aufgestellt. Von wem, weiß man nicht mehr.
      name: 'schild', at: [-1.6, 0.25, 4.2],
      draw: (g) => { lath(g, [0, -0.2, 0], [0, 1.2, 0], 0.12, 0.09, C.leiste, DRY); g.box(1.4, 0.62, 0.06, 0, 0.8, 0.08, C.papier, DRY); g.torus(0.36, 0.07, 0, 0.1, 0, C.leim, { rx: Math.PI / 2, snow: 0 }); },
      schrift: (g) => { write(g, 'BETRETEN', 0, 1.16, 0.16, { sheet: SCHILD, w: 0.03 }); write(g, 'VERBOTEN', 0, 0.9, 0.16, { sheet: SCHILD, w: 0.03 }); },
    },
    { name: 'blase', at: [-5.2, 0.27, 1.4], draw: (g) => void g.ball(0.55, 0, 0, 0, 0xfffaea, DRY, 14) },
  ],
  pose: ({ time }) => {
    // Eine große Blase wächst in 40 Sekunden und überlegt es sich dann anders
    const t = (time / 40) % 1, k = t < 0.8 ? 0.25 + 0.75 * (t / 0.8) : 0.25 + 0.75 * (1 - (t - 0.8) / 0.2);
    return { leim: {}, schild: { rz: 0.24, rx: -0.12 + 0.01 * Math.sin(time * 0.3) }, blase: { sx: k, sz: k, sy: k * 0.8 } };
  },
  lamps: [0.35, 2.75, 4.7].map((a) => { const [x, z] = ufer(a, 1.2); return lamp(x, 1.6, z, 6, 0.65, 0xffc870); }),
  windows: [], smokes: [], signs: [...TABLES],
};

/* ------------------------------------------------------------- Stiefel */
const GUMMI = 0x2a6f7c, SOHLE = 0xf0dfb8;
/** Waagrechte Schnitte: Höhe, Mitte in z, halbe Breite, halbe Länge; der Fuß zeigt nach +z */
const slices: readonly (readonly [y: number, z: number, w: number, l: number])[] = [
  [0, 1.7, 1.42, 3.5], [0.5, 1.72, 1.55, 3.62], [1, 1.66, 1.55, 3.56], [1.5, 1.45, 1.48, 3.3], [1.95, 1.05, 1.38, 2.86], [2.35, 0.62, 1.3, 2.36], [2.8, 0.26, 1.26, 1.96], [3.4, 0.02, 1.25, 1.68], [4.2, -0.08, 1.3, 1.6], [5.4, -0.1, 1.4, 1.66], [6.8, -0.1, 1.5, 1.76], [8.1, -0.1, 1.57, 1.84],
];
const loft = (g: Geo, from: number, to: number, k: number, color: number, o: { inner?: boolean } = {}): void => sheet(g, 32, to - from, (u, v) => {
  const [y, z, w, l] = slices[Math.round(from + v * (to - from))]!, a = (o.inner ? u : -u) * TAU, c = Math.cos(a), s = Math.sin(a), e = y < 2 ? 0.86 : 1;
  return [Math.sign(c) * Math.abs(c) ** e * w * k, y, z + Math.sign(s) * Math.abs(s) ** e * l * (1 + (k - 1) * 0.6) * (s < 0 && y < 2.6 ? 0.98 : 1)];
}, color, { snow: 0.4, one: true });
const collar = (g: Geo, y: number, h: number, i: number, k: number, color: number): void => {
  const [, z, w, l] = slices[i]!, p = Array.from({ length: 21 }, (_, j): V3 => { const a = (j / 20) * TAU; return [Math.cos(a) * w * k, y, z + Math.sin(a) * l * k]; });
  line(g, p, h, color, { snow: 0.6 });
};
/** Der Absatz sank zuerst. */
const SUNK = -0.55, TILT = { rx: -0.17, snow: 0.4, glow: 0.12 }, TAG: V3 = [1.95, 2.7, 0.5];
/** Größe der Pinzette: 9,4 von der Sohle bis zum Rand, davon 8 zu sehen. */
export const stiefel: Model = {
  name: 'Der Stiefel',
  area: { x0: -4.9, x1: 2.3, z0: -3.7, z1: 5.8, top: 9 },
  base: (h) => leaning(h, SUNK, TILT, (g) => {
    loft(g, 0, slices.length - 1, 1, GUMMI);
    loft(g, 8, slices.length - 1, 0.9, 0xc9b48a, { inner: true });
    // Sohle mit Absatz, Kappe, Zierstreifen
    sheet(g, 32, 3, (u, v) => { const a = -u * TAU, k = [1.05, 1.1, 1.1, 1.02][Math.round(v * 3)]!, y = [-0.42, -0.36, 0.3, 0.38][Math.round(v * 3)]!; return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.86 * 1.5 * k, y, 1.7 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.86 * 3.52 * k]; }, SOHLE, { snow: 0.6, one: true });
    collar(g, 8.12, 0.17, 11, 1, SOHLE); collar(g, 7.3, 0.1, 10, 1.03, SOHLE); collar(g, 6.95, 0.1, 10, 1.01, SOHLE);
    // Leere: im Schaft liegt Schnee
    turn(g, [[1, 6.6], [0.6, 6.85], [0, 6.95]], 0, 0, -0.1, C.stuck, { seg: 20, soft: true, sz: 1.2, sx: 1.4 });
  }),
  detail: (h) => {
    leaning(h, SUNK, { ...TILT, snow: 0.15 }, (g) => {
      // Profil an der Sohle, Zehenkappe, Lasche mit Faden
      for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** 0.86 * 1.66, z = 1.7 + Math.sign(s) * Math.abs(s) ** 0.86 * 3.88; g.box(0.16, 0.5, 0.1, x, -0.26, z, 0xd2bf94, { ry: Math.atan2(c * 3.5, s * 1.5), snow: 0 }); }
      for (const [k, i] of [[1.02, 2], [1.02, 3]] as const) { const [y, z, w, l] = slices[i]!; line(g, Array.from({ length: 15 }, (_, j): V3 => { const a = 0.5 + (j / 14) * (Math.PI - 1); return [Math.cos(a) * w * k * 1.05, y - 0.1, z + Math.sin(a) * l * k]; }), 0.06, 0x1f5763, DRY); }
      for (const s of [-1, 1]) line(g, [[s * 0.4, 7.6, -1.98], [s * 0.42, 8.5, -2.15], [s * 0.36, 9, -1.98], [s * 0.4, 7.7, -1.66]], 0.09, WARE.band);
      g.beam([-0.38, 9, -1.98], [0.38, 9, -1.98], 0.09, WARE.band, DRY);
      // Herzflicken an der Seite: Jemand hat an diesem Stiefel gehangen
      slab(g, [[0, -0.5], [0.52, 0.05], [0.5, 0.36], [0.26, 0.5], [0, 0.3], [-0.26, 0.5], [-0.5, 0.36], [-0.52, 0.05]], 0.1, 0, 5.3, 1.46, WARE.salz);
      for (const [x, y] of [[0, -0.36], [0.33, 0], [-0.33, 0], [0.27, 0.33], [-0.27, 0.33]] as const) g.box(0.05, 0.16, 0.03, x, 5.22 + y, 1.57, C.stuck, DRY);
    });
    // Zugseil vom letzten Rettungsversuch, der rote Faden mit seinem Wort
    line(h, sag([-1.38, 4.6, -0.7], [-4.8, 0.36, 4.6], 0.9, 8), 0.035, 0xcdb084);
    line(h, [[1.5, 7.3, -1.3], [1.66, 5.2, -0.6], [1.5, 3.32, 0.44]], 0.03, WARE.band);
    h.at(TAG[0], TAG[1], TAG[2], 0.35, () => thread(h, 0, 0, 0));
  },
  parts: [], pose: () => ({}), lamps: [], windows: [], smokes: [],
  signs: [plate(fadenschild(14), TAG[0] + 0.002, TAG[1], TAG[2] + 0.006, 0.35, 0.48, 0.23, { bg: '#f0e3c6', fg: '#7a2520', border: '', px: 300, lamp: 4, font: '"Old Standard TT", serif' })],
};

/* ------------------------------------------------------------- Flasche */
const PFLAUME = 0x7d3f63, DUESE = 0xf08a2c;
/** Umgekippte Leimflasche, Düse nach +x bei (6,3 | 1,75); ihr Faden reicht 1,5 tief bis auf den Leim. */
export const leimflasche: Model<LeimState> = {
  name: 'Leimflasche',
  area: { x0: -4.3, x1: 6.6, z0: -2.1, z1: 2.8, top: 3.9 },
  base: (g) => {
    const lie = { rz: -Math.PI / 2, seg: 28, soft: true };
    turn(g, [[0, -4], [1.62, -4], [1.84, -3.84], [1.9, -3.5], [1.9, 2], [1.78, 2.5], [1.4, 2.95], [0.9, 3.2]], 0, 1.86, 0, PFLAUME, { ...lie, snow: 0.6 });
    turn(g, [[0.9, 3.15], [1.05, 3.2], [1.05, 3.95], [0.95, 4.02]], 0, 1.86, 0, DUESE, { ...lie, soft: false, snow: 0.4 });
    turn(g, [[0.8, 4], [0.62, 4.4], [0.3, 5.7], [0.24, 6.2], [0.14, 6.25]], 0, 1.86, 0, DUESE, { ...lie, snow: 0.3 });
    // Etikett rundum
    turn(g, [[1.9, -2.7], [1.925, -2.68], [1.925, 1.5], [1.9, 1.52]], 0, 1.86, 0, C.papier, { ...lie, snow: 0.35 });
    for (const z of [-1, 1]) slab(g, [[-0.7, 0], [0.7, 0], [0.2, 0.55], [-0.2, 0.55]], 0.4, -1.4, 0, z * 1.35 - 0.2, C.leiste, { snow: 0.3 });
  },
  detail: (g) => {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.box(0.7, 0.09, 0.09, 3.58, 1.815 + Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0xc96d1c, { rx: a, snow: 0 }); }
    for (const y of [-2.5, 1.32]) turn(g, [[1.93, y - 0.05], [1.935, y - 0.05], [1.935, y + 0.05], [1.93, y + 0.05]], 0, 1.86, 0, WARE.band, { rz: -Math.PI / 2, seg: 28, snow: 0.2 });
    g.box(3.3, 1.5, 0.12, -0.6, 1.11, 1.87, C.papier, { snow: 0.2 });
    // Bild für alle, die nicht lesen: zwei Hälften, ein Tropfen
    for (const s of [-1, 1]) g.box(0.36, 0.5, 0.02, 0.62 + s * 0.24, 1.3, 1.94, C.leiste, { rz: s * -0.08, snow: 0 });
    g.ball(0.11, 0.62, 2.02, 1.94, C.leim, { sz: 0.3, sy: 1.3, snow: 0 }, 9);
    // Angelehnte Leiter: Der Pegel wird täglich abgelesen
    for (const s of [-1, 1]) lath(g, [-2.6 + s * 0.26, 0, 2.7], [-2.6 + s * 0.22, 3.5, 1.35], 0.08, 0.08, C.leisteDunkel, { snow: 0.3 });
    for (let i = 1; i < 9; i++) { const t = i / 9.3; g.beam([-2.86, t * 3.5, 2.7 - t * 1.35], [-2.34, t * 3.5, 2.7 - t * 1.35], 0.03, C.leiste, { snow: 0.3 }); }
  },
  parts: [
    { name: 'tropfen', at: [6.28, 1.76, 0], draw: (g) => { turn(g, [[0.2, 0.06], [0.15, -0.15], [0.055, -0.6], [0.05, -1.1], [0.14, -1.36], [0.5, -1.47]].reverse() as [number, number][], 0, 0, 0, C.leim, { seg: 12, soft: true, snow: 0 }); } },
    { name: 'perle', at: [6.28, 1.6, 0], draw: (g) => void g.ball(0.12, 0, 0, 0, C.leim, { sy: 1.4, snow: 0 }, 8) },
  ],
  // Alle zwölf Sekunden wandert ein Tropfen den Faden hinab
  pose: ({ time }) => { const t = (time / 12) % 1; return { tropfen: {}, perle: { y: -1.3 * t ** 1.6, show: t < 0.97 } }; },
  lamps: [], windows: [], smokes: [],
  signs: [plate('LEIM', -1.05, 1.86, 1.935, 0, 2.1, 1.1, { bg: '#f4ecd9', fg: '#7d3f63', border: '', px: 200 })],
};

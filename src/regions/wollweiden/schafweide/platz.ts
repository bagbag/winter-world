import { C, DRY, TAU, tile, button, circle, cast, dot, fell, model, pin, skein, slab, surface, threadEnd, turn, ring, yarn, type P2, type Surface } from './kit.ts';
import { HERDE } from './schaf.ts';
import { peg } from './zaun.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';

/* ------------------------------------------------------------- Tränke */
/** Teelöffel als Trog, ein Fingerhut als Fass. Länge entlang x, Schafe trinken von beiden Seiten. */
const bowl: Surface = (u, v) => { const a = u * TAU, r = v; return [-1.5 + Math.cos(a) * r * 1.65, 0.62 - 0.42 * (1 - r * r), Math.sin(a) * r * 0.92 * (1 - 0.12 * Math.cos(a))]; };
export type TränkeState = { /** Sekunden, für den Tropfen am Hahn */ readonly t: number };
export const tränke: Model<TränkeState> = model<TränkeState>({
  name: 'tränke', area: { x0: -3.3, x1: 3.2, z0: -1.1, z1: 1.1, top: 2.9 },
  base: (g) => {
    surface(g, 24, 5, bowl, 0xd3dade, { both: 0xa5b0b8, flip: true, snow: 0 });
    // Stiel steigt zum Fass
    surface(g, 1, 8, (u, v) => { const w = 0.16 + 0.24 * v * v, x = 0.1 + v * 2.0; return [x, 0.6 + 0.5 * Math.sin(v * 1.4) + (Math.abs(u - 0.5) < 0.4 ? 0 : 0.05), (u - 0.5) * 2 * w]; }, 0xc6ced4, { both: 0x9aa5ad, flip: true, snow: 0.2 });
    for (const x of [-2.4, -0.7]) { g.cyl(0.24, 0.3, 0.36, x, 0, 0, 0xc08d58, { snow: 0.4 }, 10); }
    // Fingerhut kopfüber auf einem Garnrollenfuß
    turn(g, [[0.6, 0], [0.6, 0.12], [0.3, 0.18], [0.3, 0.92], [0.6, 0.98], [0.6, 1.1], [0, 1.1]], 2.35, 0, 0, C.holz, { seg: 16, snow: 0.4 });
    turn(g, [[0.38, 1.1], [0.5, 1.2], [0.62, 2.05], [0.7, 2.1], [0.7, 2.2], [0.6, 2.2], [0.56, 2.02], [0, 2.02]], 2.35, 0, 0, C.stahl, { seg: 20, snow: 0.2 });
  },
  detail: (g) => {
    slab(g, circle(1, 26, 1.24, 0.67), 0.012, -1.5, 0.43, 0, C.wasser, { lying: true, snow: 0, glow: 0.12 });
    slab(g, circle(0.54, 18), 0.01, 2.35, 2.1, 0, C.wasser, { lying: true, snow: 0 });
    // Eisschollen, die Rosine jeden Morgen zerbricht
    for (const [x, z, r, a] of [[-2.2, 0.15, 0.2, 0.3], [-1.75, -0.3, 0.16, 1.2], [-1.1, 0.25, 0.22, 2], [-0.85, -0.12, 0.13, 0.7], [-1.55, 0.2, 0.1, 1.7]] as const) slab(g, circle(r, 5, 1.3, 0.9), 0.045, x, 0.44, z, 0xe9f4fa, { snow: 0, lying: true, rz: a });
    for (const [x, h] of [[-2.9, 0.22], [-2.5, 0.32], [-2.0, 0.2], [-1.2, 0.28], [-0.8, 0.18]] as const) for (const s of [-1, 1]) { const c = (x + 1.5) / 1.65, z = s * 0.92 * Math.sqrt(1 - c * c) * (1 - 0.12 * c); g.cone(0.035, h, x, 0.6 - h, z, 0xd7ecf6, { snow: 0, rx: Math.PI }, 5); }
    for (let k = 0; k < 36; k++) { const j = k % 3, a = (Math.floor(k / 3) / 12) * TAU + (j % 2) * 0.26, y = 1.38 + j * 0.2, r = 0.515 + (y - 1.2) * 0.141 + 0.006; dot(g, 0.036, 2.35 + Math.sin(a) * r, y, Math.cos(a) * r, 0x7e8a92, { ry: a, n: 6 }); }
    for (const y of [0.3, 0.42, 0.54, 0.66, 0.78]) ring(g, 0.31, 0.06, 2.35, y, 0, C.himmel, { rx: Math.PI / 2, snow: 0 });
    // Hahn über dem Stiel
    g.beam([1.86, 1.42, 0], [1.6, 1.42, 0], 0.05, C.messing, DRY);
    g.beam([1.6, 1.45, 0], [1.6, 1.28, 0], 0.05, C.messing, DRY);
    g.beam([1.7, 1.45, 0], [1.7, 1.58, 0], 0.025, C.messing, DRY);
    g.box(0.05, 0.04, 0.24, 1.7, 1.57, 0, C.beere, DRY);
    g.beam([-3.0, 0.02, 0.9], [-3.0, 0.75, 0.75], 0.03, C.holz, DRY);
    g.box(0.12, 0.1, 0.24, -3.0, 0.72, 0.74, C.eisen, DRY);
  },
  parts: [{ name: 'tropfen', at: [1.6, 1.22, 0], draw: (g) => { g.ball(0.035, 0, 0, 0, 0xcfeaf5, { snow: 0, sy: 1.5 }, 6); } }],
  pose: ({ t }) => { const p = (t / 2.6) % 1, k = Math.min(1, p / 0.6), fall = Math.max(0, p - 0.6) * 2.6; return { tropfen: { y: -Math.min(0.2, 4.9 * fall * fall), sx: k, sy: k, sz: k, show: fall < 0.2 } }; },
});

/* ------------------------------------------------- Schur- und Kämmplatz */
/** Stickrahmen als Bühne, Kamm als Durchgang, Stickschere als Wahrzeichen. Schafe kommen von −z und gehen nach +z. */
const RAD = 2.7, DECK = 0.34;
export type KämmState = { /** 0 oben, 1 kämmt */ readonly kamm: number; /** Sekunden, der Spiegel wippt */ readonly t: number };
const scissor = (g: Geo): void => {
  // Klingen zeigen nach unten, geschlossen; Drehpunkt bei y = 2,2
  for (const s of [-1, 1]) {
    slab(g, [[0, -0.5], [s * 0.16, 1.9], [s * 0.2, 2.25], [s * -0.1, 2.25], [s * -0.06, 0.6]].map(([x, y]): P2 => [x!, y!]), 0.07, 0, 0, s * 0.045 - 0.035, C.stahl, DRY);
    yarn(g, [[s * 0.08, 2.15, 0], [s * 0.2, 2.6, 0], [s * 0.16, 3.0, 0]], 0.09, C.gold, { n: 6, sides: 6, snow: 0.2 });
    ring(g, 0.44, 0.095, s * 0.5, 3.4, 0, C.gold, { snow: 0.3, sy: 1.15 });
    g.ball(0.12, s * 0.2, 2.72, 0, C.gold, DRY, 8);
  }
  g.cyl(0.11, 0.11, 0.24, 0, 2.08, 0, C.messing, { rx: Math.PI / 2, snow: 0 }, 12);
};
const basket = (g: Geo, x: number, z: number, color: number): void => {
  turn(g, [[0.3, 0], [0.4, 0.42], [0.36, 0.42], [0.28, 0.06], [0, 0.06]], x, 0, z, 0xb98a56, { seg: 12, snow: 0 });
  fell(g, 0.34, 11, (_x, _y, _z, i) => (i % 5 ? color : C.wolle), Math.round(x * 7) + 90, { x, y: 0.42, z, flat: 0.75 });
};
export const kämmplatz: Model<KämmState> = model<KämmState>({
  name: 'kämmplatz', area: { x0: -3.9, x1: 4.2, z0: -3.4, z1: 3.3, top: 4.1 },
  base: (g) => {
    turn(g, [[RAD, 0], [RAD, DECK + 0.06], [RAD - 0.12, DECK + 0.06], [RAD - 0.12, 0]], 0, 0, 0, C.holzHell, { seg: 40, snow: 0.3 });
    turn(g, [[RAD - 0.15, 0], [RAD - 0.15, DECK + 0.02], [RAD - 0.25, DECK + 0.02], [RAD - 0.25, 0]], 0, 0, 0, C.holz, { seg: 40, snow: 0.3 });
    slab(g, circle(RAD - 0.2, 40), 0.05, 0, DECK - 0.05, 0, C.leinen, { lying: true, snow: 0.15 });
    // Spannschraube
    for (const s of [-1, 1]) g.box(0.12, 0.42, 0.34, RAD + 0.08, 0, s * 0.18, C.holz, { snow: 0.3 });
    g.beam([RAD + 0.1, 0.22, -0.55], [RAD + 0.1, 0.22, 0.6], 0.05, C.messing, DRY);
    ring(g, 0.13, 0.045, RAD + 0.1, 0.22, 0.72, C.messing, { ry: Math.PI / 2, snow: 0 });
    // Pfosten des Kamms
    for (const s of [-1, 1]) peg(g, s * 1.75, DECK, -0.2, 2.5, 0);
    g.beam([-1.75, 2.7, -0.2], [1.75, 2.7, -0.2], 0.05, C.stahl, DRY);
    g.at(-2.9, 0, -2.3, 0.45, () => scissor(g));
    // Rampen vorn und hinten: Maßbandstücke
    for (const s of [-1, 1]) surface(g, 1, 4, (u, v) => [(u - 0.5) * 1.2, 0.02 + (DECK + 0.07) * Math.sin(v * 1.57), s * (RAD + 0.75 - v * 0.95)], 0xf1cf52, { both: true, snow: 0.2, flip: s < 0 });
  },
  detail: (g) => {
    // Kreuzstich: Schaf, Rand und zwei Herzen
    const PIC = ['....www.www.....', '..wwwwwwwwwww...', '.wwwwwwwwwwwwdd.', '.wwwwwwwwwwwddod', '.wwwwwwwwwwwdddd', '.wwwwwwwwwwwwdd.', '..wwwwwwwwwww...', '...d.d...d.d....', '...d.d...d.d....'];
    const X = (x: number, z: number, c: number) => { for (const s of [-1, 1]) tile(g, 0.05, 0.18, x, DECK + (s > 0 ? 0.014 : 0.009), z, c, { rx: -Math.PI / 2, rz: s * 0.785 }); };
    PIC.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.') X((i - 7.5) * 0.142, 0.95 + (j - 4.5) * 0.142, q === 'w' ? C.himmel : q === 'd' ? 0x5a3b52 : C.senf); }));
    for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; X(Math.sin(a) * 2.2, Math.cos(a) * 2.2, i % 4 === 0 ? C.senf : C.beere); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.box(i % 5 ? 0.35 : 0.7, 0.012, 0.02, -0.4 + (i % 5 ? 0 : 0.17), 0.06 + (DECK + 0.07) * Math.sin(((i + 0.5) / 6) * 1.57), s * (RAD + 0.75 - ((i + 0.5) / 6) * 0.95), C.dunkel, DRY);
    // Körbe, nach Farben sortiert, und ein Hocker aus einem Knopf
    ([[2.9, 1.6, C.beere], [3.5, 1.1, C.senf], [3.55, 2.0, C.petrol], [2.8, 2.5, C.flieder]] as const).forEach(([x, z, c]) => basket(g, x, z, c));
    g.at(-2.95, 0, 1.4, 0, () => { turn(g, [[0.12, 0], [0.12, 0.5], [0, 0.5]], 0, 0, 0, C.holzDunkel, { seg: 8 }); button(g, 0.36, C.petrol, 0, 0.55, 0, { fine: 16, snow: 0.3 }); });
    // Bommelscheibe aus Pappe, halb gewickelt: So fängt jeder einmal an
    cast(g, 'pappring', (q) => {
      const o = circle(0.55, 20), i = circle(0.2, 14);
      for (const z of [-0.05, 0.02]) slab(q, o, 0.03, 0, 0.55, z, 0xb98a56, { holes: [i], snow: 0 });
      for (let k = 0; k < 15; k++) { const a = (k / 24) * TAU; q.box(0.12, 0.4, 0.15, Math.sin(a) * 0.38, 0.55 + Math.cos(a) * 0.38 - 0.2, 0, k % 5 ? C.senf : 0xe8b650, { rz: -a, snow: 0 }); }
    }, -3.3, 0, 0.35, { ry: 0.9, rx: -0.2 });
    // Fusseln auf dem Leinen, Bürste am Pfosten
    for (const [x, z, c] of [[0.6, -0.9, 0xe8588c], [-0.5, -0.7, 0x35b0a8], [1.3, 0.1, C.senf], [-1.2, 0.3, 0xf4efe4]] as const) g.ball(0.07, x, DECK + 0.03, z, c, { snow: 0, sy: 0.5 }, 6);
    g.box(0.16, 0.5, 0.07, 1.75, 1.35, 0.06, C.holz, DRY);
    for (let k = 0; k < 8; k++) g.box(0.12, 0.02, 0.09, 1.75, 1.4 + k * 0.05, 0.13, C.dunkel, DRY);
    skein(g, 0.24, -2.4, 0.22, 2.35, C.senf, 3);
  },
  parts: [
    { name: 'kamm', at: [0, 2.05, -0.2], draw: (g) => {
      g.box(3.1, 0.34, 0.13, 0, 0.1, 0, C.petrol, DRY);
      g.cyl(0.07, 0.07, 3.1, 0, -1.11, 0, C.petrol, { rz: Math.PI / 2, snow: 0 }, 8);
      for (let i = 0; i < 27; i++) g.box(i < 13 ? 0.075 : 0.05, 0.78, 0.07, -1.5 + i * 0.1154, -0.66, 0, 0x3a8086, DRY);
    } },
    { name: 'seile', at: [0, 2.7, -0.2], draw: (g) => { for (const s of [-1, 1]) for (const z of [-0.06, 0.06]) g.beam([s * 1.2, 0, z], [s * 1.2, -1, z], 0.02, C.wolle, DRY); } },
    { name: 'spiegel', at: [2.05, DECK + 0.95, -1.1], draw: (g) => {
      ring(g, 0.42, 0.06, 0, 0, 0, C.gold, DRY);
      dot(g, 0.42, 0, 0, 0.01, 0xcfe3ee, { n: 24, glow: 0.25 });
      dot(g, 0.42, 0, 0, -0.02, C.holzDunkel, { n: 24, ry: Math.PI });
      for (const k of [-0.1, 0.08]) g.box(0.03, 0.34, 0.004, k, -0.17, 0.016, 0xffffff, { rz: -0.6, snow: 0 });
      g.beam([0, -0.44, 0], [0, -0.95, 0], 0.05, C.gold, DRY);
      g.cyl(0.2, 0.26, 0.08, 0, -0.95, 0, C.gold, DRY, 12);
    } },
  ],
  pose: ({ kamm, t }) => ({ kamm: { y: -0.52 * kamm }, seile: { sy: 0.24 + 0.52 * kamm }, spiegel: { rz: 0, ry: -0.5 + 0.05 * Math.sin(t * 0.7) } }),
  lamps: [{ x: 0, y: 1.6, z: 0.6, r: 5, color: C.warm, power: 0.35 }],
  signs: [{ text: 'Nur die Spitzen, bitte', w: 1.9, h: 0.3, o: { bg: '#f0e3c6', fg: '#2f5a60', px: 170 }, at: [0, 2.93, -0.13], ry: 0 }],
});

/* -------------------------------------------------------- Hirtenhund */
/** Filzpantoffel als Hundehütte: hinten niedergetreten, vorn die Höhle. Eingang nach +z, liegt der Hund, schaut er heraus. */
const sole: P2[] = circle(1, 28).map(([x, y]) => [x * (0.82 + 0.1 * y), y * 1.75]);
const upper = (k: number): Surface => (u, v) => {
  const a = (u - 0.5) * Math.PI, z = 0.35 - v * 2.02, open = 1 - v, w = (0.86 + 0.1 * (1 - open)) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.2))) + 0.02, h = (1.28 - 0.42 * v) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 5))) + 0.02;
  return [Math.sin(a) * (w + k), 0.18 + Math.pow(Math.cos(a), 0.8) * (h + k), z - (v > 0.99 ? k : 0) + 0.35 * Math.cos(a) * (1 - v) * -0.4];
};
/** `wackelt` 0…1: Drinnen sucht jemand. Nur der Filz bewegt sich, die Sohle steht. */
type HüttenState = { readonly t: number; readonly wackelt: number };
export const hundehütte: Model<HüttenState> = model<HüttenState>({
  name: 'hundehütte', area: { x0: -1.6, x1: 2.0, z0: -2.0, z1: 2.4, top: 2.1 },
  base: (g) => {
    slab(g, sole, 0.2, 0, 0, 0, 0x5c4334, { lying: true, snow: 0.4 });
    // Fersenrand, plattgetreten
    surface(g, 18, 5, (u, v) => { const a = (u - 0.5) * Math.PI, r = 0.93 - 0.08 * v; return [Math.sin(a) * r * 0.93, 0.18 + 0.34 * Math.sin(v * 1.57) * (1 - 0.45 * Math.cos(a)), 0.3 + Math.cos(a) * (1.42 - 0.2 * v)]; }, 0x37605a, { both: 0xead9bd, snow: 0.3 });
  },
  detail: (g) => {
    // Lammfell am Fersenrand
    for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9 - 0.5) * Math.PI; fell(g, 0.13, 7, () => 0xb98f63, i + 230, { x: Math.sin(a) * 0.82, y: 0.5 - 0.15 * Math.cos(a), z: 0.3 + Math.cos(a) * 1.24 }); }
    slab(g, sole.map(([x, y]): P2 => [x * 0.88, y * 0.9]), 0.05, 0, 0.19, 0, 0xead9bd, { lying: true, snow: 0 });
    // Decke, angenagter Bleistift, Napf aus einem Druckknopf
    g.ball(0.52, 0, 0.26, 0.55, C.beere, { snow: 0, sy: 0.22, sz: 1.1 }, 12);
    ring(g, 0.5, 0.08, 0, 0.28, 0.55, 0xb84a62, { snow: 0, rx: Math.PI / 2, sy: 1.1 });
    cast(g, 'kaustift', (q) => { q.cyl(0.07, 0.07, 0.62, 0, 0, 0, C.senf, DRY, 6); q.cone(0.07, 0.16, 0, 0.62, 0, C.holzHell, DRY, 6); q.cone(0.025, 0.06, 0, 0.72, 0, C.dunkel, DRY, 6); q.cyl(0.075, 0.075, 0.1, 0, -0.1, 0, 0xe79aa6, DRY, 6); for (const y of [0.2, 0.33, 0.41]) q.ball(0.045, 0.06, y, 0, C.holzHell, DRY, 5); }, -1.4, 0.08, -0.5, { rx: Math.PI / 2 });
    turn(g, [[0.36, 0], [0.38, 0.08], [0.28, 0.2], [0.23, 0.2], [0.22, 0.08], [0, 0.08]], 1.35, 0, 1.55, C.stahl, { seg: 16, snow: 0 });
    slab(g, circle(0.22, 14), 0.01, 1.35, 0.14, 1.55, C.wasser, { lying: true, snow: 0 });
    skein(g, 0.2, -1.35, 0.2, 0.62, C.creme, 3);
    pin(g, 1.45, 0, 0.3, 1.2, C.beere, { r: 0.04 });
    // Laufnaht an der Sohle
    for (let i = 0; i < 28; i++) { const [x, y] = sole[i]!, a = Math.atan2(x, -y); g.box(0.12, 0.045, 0.03, x * 1.005, 0.11, -y * 1.005, C.creme, { ry: a, snow: 0 }); }
  },
  parts: [{ name: 'filz', at: [0, 0.18, 0], draw: (g) => g.at(0, -0.18, 0, 0, () => {
      // Futter mit ebenen Feldern: Mit weichen Normalen fingen einzelne Dreiecke Licht, das von hinten kommt.
      surface(g, 16, 12, upper(-0.05), 0xead9bd, { snow: 0, flip: true, hard: true });
      surface(g, 16, 12, upper(0), 0x4a7a6c, { snow: 0.15, tint: (i, j) => (i % 3 === 0 ? (j % 3 === 0 ? 0xf0c860 : 0xc9963a) : j % 3 === 0 ? 0xc9963a : 0x3d7568) });
      // Lammfellkragen
      for (let i = 0; i < 13; i++) { const q = upper(0.02)(i / 12, 0.01); fell(g, 0.15, 7, () => 0xb98f63, i + 200, { x: q[0], y: q[1], z: q[2] }); }
    }) }],
  pose: ({ t, wackelt }) => ({ filz: { rz: 0.055 * wackelt * Math.sin(t * 9.4), ry: 0.03 * wackelt * Math.sin(t * 6.1), sy: 1 + 0.045 * wackelt * Math.sin(t * 12.7) } }),
  signs: [{ text: 'Fussel', w: 0.8, h: 0.28, o: { bg: '#f0e3c6', fg: '#7a2538', px: 220 }, at: [1.45, 0.82, 0.36], ry: 0.12 }],
});

/* ------------------------------------------------------- Zählrahmen */
/** Zwirns Zählrahmen: eine Perle je Schaf, in dessen Garnfarbe. Gezählte rutschen nach rechts. */
export type ZählState = { /** 0 bis 14, Bruchteile sind unterwegs */ readonly gezählt: number };
const bead = (i: number) => ({ row: Math.floor(i / 7), n: i % 7 });
export const zählrahmen: Model<ZählState> = model<ZählState>({
  name: 'zählrahmen', area: { x0: -1.6, x1: 1.6, z0: -0.5, z1: 0.9, top: 2.3 },
  base: (g) => {
    for (const s of [-1, 1]) { g.box(0.12, 1.75, 0.14, s * 1.32, 0.25, 0, C.holz, { snow: 0.3 }); g.beam([s * 1.32, 0.45, 0], [s * 1.42, 0, 0.5], 0.05, C.holz); g.beam([s * 1.32, 0.45, 0], [s * 1.42, 0, -0.4], 0.05, C.holz); }
    for (const y of [0.55, 1.98]) g.box(2.9, 0.12, 0.16, 0, y, 0, C.holzHell, { snow: 0.4 });
  },
  detail: (g) => {
    for (const y of [1.02, 1.6]) g.beam([-1.3, y, 0], [1.3, y, 0], 0.022, C.stahl, DRY);
    for (const s of [-1, 1]) for (const y of [0.61, 2.04]) g.ball(0.05, s * 1.32, y, 0.09, C.messing, DRY, 6);
    // Schemel daneben, warm eingewickelt
    turn(g, [[0.22, 0], [0.26, 0.4], [0.3, 0.46], [0.28, 0.54], [0, 0.56]], 0.2, 0, 0.6, C.flieder, { seg: 12, soft: true, snow: 0.2 });
    // Neben Perle neun ist das Holz vom Kinn blank gerieben
    g.box(0.34, 0.012, 0.13, -0.55, 2.1, 0, 0xf0d6a4, DRY);
  },
  parts: HERDE.map((s, i) => { const { row, n } = bead(i); return { name: `perle${i}`, at: [-1.12 + (6 - n) * 0.165, 1.6 - row * 0.58, 0] as const, draw: (g: Geo) => { const r = 0.06 + s.r * 0.14; g.cyl(0.075, 0.075, 0.15, 0, -0.075, 0, s.garn[0], { snow: 0, rz: Math.PI / 2 }, 9); g.ball(r * 1.25, 0, 0, 0, s.garn[0], { snow: 0, sx: 0.55 }, 8); if (s.garn[1] !== undefined) ring(g, r * 1.14, 0.018, 0, 0, 0, s.garn[1], { snow: 0, ry: Math.PI / 2 }); } }; }),
  pose: ({ gezählt }) => Object.fromEntries(HERDE.map((_, i) => { const { row, n } = bead(i), k = Math.min(1, Math.max(0, gezählt - (row * 7 + n))); return [`perle${i}`, { x: 1.25 * k * k * (3 - 2 * k) }]; })),
});

/* ------------------------------------------------------------- Geheimnis */
/** Fünfter roter Faden: Unter den Bommeln weidet ein echter Knopf. Vier Nadelbeine, er gibt sich Mühe. */
export const knopfschaf: Model<{ readonly t: number }> = model<{ readonly t: number }>({
  name: 'knopf', area: { x0: -0.8, x1: 0.8, z0: -0.9, z1: 0.9, top: 1.2 },
  base: () => {},
  parts: [{ name: 'knopf', at: [0, 0.3, 0], draw: (g) => {
    button(g, 0.42, 0x3f6f9e, 0, 0.36, 0, { rz: Math.PI / 2, fine: 24, snow: 0, thread: C.creme });
    for (const x of [-0.07, 0.07]) for (const z of [-0.2, 0.2]) { g.beam([x, 0.06, z], [x * 1.9, -0.3, z * 1.25], 0.016, C.stahl, DRY); g.ball(0.035, x * 1.9, -0.28, z * 1.25, C.dunkel, DRY, 6); }
    // Der Faden, an dem er früher hing, ist sein Schwanz
    threadEnd(g, 0.0, 0.42, -0.43, Math.PI);
    g.ball(0.07, 0, 0.72, 0.18, 0xf3efe6, { snow: 0, sy: 0.7 }, 6);
    g.ball(0.055, 0.03, 0.75, 0.1, 0xf3efe6, { snow: 0, sy: 0.7 }, 6);
  } }],
  // Es bückt sich wie die anderen, nur ohne Kopf
  pose: ({ t }) => ({ knopf: { rx: 0.16 * Math.max(0, Math.sin(t * 0.5)), ry: 0.05 * Math.sin(t * 0.23) } }),
});

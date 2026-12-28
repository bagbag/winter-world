import { KIND } from '../../../view/windows.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { kerze, zweig } from '../../einrichtung.ts';
import { makeRng } from '../../../core/math.ts';
import { C, DRY, fieldstones, gable, icicles, lampAt, lantern, model, planks, quads, scheibe, shingles, snowPad, stab, stone, turned, windowAt, type Raum } from './kit.ts';

export type KapelleState = { /** Ausschlag der Glocke in rad */ readonly glocke: number; /** 0 zu, 1 offen */ readonly tuer: number };
/** Fünf Schläge wie im Klang: ausholen, ausschwingen, ruhen. `t` sind Sekunden seit dem Anläuten. */
export const laeuten = (t: number): number => (t < 0 || t > 14 ? 0 : 0.85 * Math.min(1, t / 1.2) * (t < 6 ? 1 : Math.max(0, 1 - (t - 6) / 8) ** 1.6) * Math.sin((t * Math.PI) / 0.86));

/** Tür, 0 zu, 1 offen */
export const kapelleOffen = (hour: number): number => (hour > 7 && hour < 20.7 ? 1 : 0);

/** Schiff 2,7 × 4, Turm vorn, Tür bei (0; 2,2): dieselben Maße wie bisher. */
const NW = 2.7, TZ = 1.6, TW = 1.18, SHAFT = 4.15, BELL = 5.18;
/** Andachtsnische hinter der Tür: halbe Breite, Boden, Ansatz des Gewölbes, Scheitel, Rückwand, Schwelle */
const NI = { b: 0.385, y0: 0.18, y1: 1.2, top: 1.59, z0: 0.45, z1: TZ + TW / 2 - 0.03 } as const;
const onion = [[0.76, 0], [0.78, 0.05], [0.62, 0.15], [0.45, 0.29], [0.42, 0.38], [0.6, 0.56], [0.7, 0.78], [0.66, 1], [0.46, 1.26], [0.24, 1.48], [0.11, 1.72], [0.06, 2.0]] as const;

function base(g: Geo): void {
  // Schiff
  // Hinter der Tür bleibt der Bau für die Nische hohl.
  g.box(NW + 0.22, 0.75, NI.z0 + 2.145, 0, -0.35, (NI.z0 - 2.155) / 2, C.steinDunkel);
  g.box(NW, 2.35, NI.z0 + 1.98, 0, 0.1, (NI.z0 - 1.98) / 2, C.putz);
  for (const s of [-1, 1]) {
    g.box(1.06, 0.75, 2.05 - NI.z0, s * 0.93, -0.35, (2.05 + NI.z0) / 2, C.steinDunkel);
    g.box(0.95, 2.35, 1.98 - NI.z0, s * 0.875, 0.1, (1.98 + NI.z0) / 2, C.putz);
  }
  g.box(0.8, 0.85, 1.98 - NI.z0, 0, 1.6, (1.98 + NI.z0) / 2, C.putz);
  for (const s of [-1, 1]) slab3(g, s * 1.98 - (s > 0 ? 0.1 : 0));
  gable(g, 3.5, 4.55, 1.75, 2.34, 0, C.schindel, { t: 0.13, snow2: 0.26, snow: 0.1 });
  snowPad(g, 0.5, 3.15, 0.17, 0, 4.2, -0.62, { n: 12 });
  // Turm: Sockelgeschoss mit Türnische, darüber geschlossen
  for (const s of [-1, 1]) g.box(0.29, 0.7, TW + 0.2, s * 0.545, -0.35, TZ, C.steinDunkel);
  for (const s of [-1, 1]) g.box(0.2, 1.75, TW, s * 0.49, 0.1, TZ, C.putz);
  g.box(TW, SHAFT - 1.6, TW, 0, 1.6, TZ, C.putz);
  g.box(0.82, 0.5, 2.27 - NI.z0, 0, -0.35, (2.27 + NI.z0) / 2, C.stein, { snow: 0.2 });
  // Glockenstube, offen nach allen Seiten
  g.box(TW + 0.18, 0.13, TW + 0.18, 0, SHAFT, TZ, C.holzDunkel);
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.15, 1.24, 0.15, a * 0.51, SHAFT + 0.12, TZ + b * 0.51, C.holz, { snow: 0.2 });
  for (const s of [-1, 1]) {
    g.box(TW, 0.22, 0.06, 0, SHAFT + 0.12, TZ + s * 0.55, C.schindelRot, { snow: 0.1 });
    g.box(0.06, 0.22, TW, s * 0.55, SHAFT + 0.12, TZ, C.schindelRot, { snow: 0.1 });
  }
  g.box(TW + 0.2, 0.14, TW + 0.2, 0, 5.38, TZ, C.holzDunkel, { snow: 0.2 });
  // Zwiebelhaube, Kugel und Kreuz
  g.at(0, 5.5, TZ, Math.PI / 8, () => turned(g, onion, 0, 0, 0, C.schindelRot, { snow: 0.75 }, 16));
  g.ball(0.12, 0, 7.53, TZ, C.messing, { snow: 0.2 }, 8);
  g.box(0.05, 0.52, 0.05, 0, 7.62, TZ, C.messing, DRY);
  g.box(0.3, 0.05, 0.05, 0, 7.92, TZ, C.messing, DRY);
  // Stufe vor der Tür
  g.box(1.35, 0.22, 0.6, 0, -0.12, 2.42, C.stein);
}
/** Giebelwand unter dem Dach */
function slab3(g: Geo, z: number): void {
  const h = 1.72 * (NW / 3.5), y = 2.44;
  quads(g, [
    [[-NW / 2, y, z + 0.1], [NW / 2, y, z + 0.1], [0, y + h + 0.2, z + 0.1], [0, y + h + 0.2, z + 0.1]],
    [[NW / 2, y, z], [-NW / 2, y, z], [0, y + h + 0.2, z], [0, y + h + 0.2, z]],
  ], C.putz, DRY);
}

function detail(g: Geo): void {
  shingles(g, 3.5, 4.55, 1.75, 2.34, 0, [C.schindel, 0x7d6755, 0x5e4c3e]);
  // Sockel aus Feldsteinen
  for (const s of [-1, 1]) g.at(s * (NW / 2 + 0.1), -0.2, 0, (s * Math.PI) / 2, () => g.at(-2.1, 0, 0, 0, () => fieldstones(g, 4.05, 0.58, 3 + s)));
  g.at(-1.46, -0.2, -2.14, Math.PI, () => g.at(-2.9, 0, 0, 0, () => fieldstones(g, 2.9, 0.58, 8)));
  for (const s of [-1, 1]) g.at(s * 0.98 - 0.35, -0.2, 2.05, 0, () => fieldstones(g, 0.7, 0.58, 5 + s));
  // Ecksteine am Turm
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) g.box(i % 2 ? 0.17 : 0.27, 0.19, 0.03, s * (TW / 2 - (i % 2 ? 0.075 : 0.125)), 0.36 + i * 0.37, TZ + TW / 2 + 0.005, i % 3 ? C.steinWarm : C.stein, { snow: 0.3 });
  // Türrahmen, Vordach und Laterne
  for (const s of [-1, 1]) g.box(0.1, 1.55, 0.08, s * 0.41, 0.12, TZ + TW / 2 + 0.025, C.holzDunkel, DRY);
  g.box(0.95, 0.12, 0.1, 0, 1.595, TZ + TW / 2 + 0.03, C.holzDunkel, DRY);
  g.at(0, 0, 2.42, 0, () => {
    gable(g, 1.3, 0.62, 0.36, 1.78, 0, C.schindel, { t: 0.06, snow2: 0.12, snow: 0.2 });
    for (const s of [-1, 1]) g.beam([s * 0.5, 1.4, -0.2], [s * 0.5, 1.82, 0.18], 0.035, C.holzDunkel, DRY);
  });
  lantern(g, 0.74, 1.62, 2.36, 0.8);
  g.beam([0.74, 1.6, 2.16], [0.74, 1.62, 2.4], 0.02, C.eisen, DRY);
  // Fensterlaibungen mit Rundbogen und Schneebank
  for (const s of [-1, 1]) for (const z of [-1.15, 0.15]) g.at(s * (NW / 2 + 0.01), 0.72, z, (s * Math.PI) / 2, () => {
    for (const k of [-1, 1]) g.box(0.1, 1.22, 0.07, k * 0.35, 0.02, 0.02, C.steinWarm, DRY);
    for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * Math.PI; g.box(0.23, 0.11, i === 2 ? 0.098 : 0.09, Math.cos(a) * 0.35, 1.2 + Math.sin(a) * 0.2, 0.02, i === 2 ? C.stein : C.steinWarm, { rz: a - Math.PI / 2, snow: 0.4 }); }
    g.box(0.9, 0.08, 0.18, 0, -0.06, 0.06, C.steinWarm);
  });
  // Rückwand: Rundfenster
  g.torus(0.3, 0.06, 0, 2.55, -2.0, C.steinWarm, { snow: 0.3 });
  g.cyl(0.27, 0.27, 0.04, 0, 2.53, -1.99, 0xffc46a, { rx: Math.PI / 2, glow: 1.6, snow: 0 }, 14);
  // Zifferloser Turm: kleiner Schlitz, Schindelschürze der Glockenstube
  g.box(0.14, 0.42, 0.03, 0, 2.65, TZ + TW / 2 + 0.005, 0xffc46a, { glow: 1.4, snow: 0 });
  for (const s of [0, 1, 2, 3]) g.at(0, SHAFT + 0.12, TZ, (s * Math.PI) / 2, () => {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) g.box(r ? 0.142 : 0.16, 0.15, 0.025, (i - 3) * 0.17, -0.02 + r * 0.115, 0.6 - r * 0.007, [C.schindelRot, 0x7a3428, 0x9c4a3a][(i * 2 + r) % 3]!, { rx: -0.1, snow: 0.05 });
    // Bogenbretter zwischen den Pfosten
    for (const k of [-1, 1]) g.beam([k * 0.45, 5.12 - SHAFT, 0.53], [k * 0.18, 5.35 - SHAFT, 0.53], 0.04, C.holz, DRY);
  });
  // Grate der Haube
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    for (let i = 3; i < onion.length - 2; i++) {
      const [r0, y0] = onion[i]!, [r1, y1] = onion[i + 1]!;
      g.beam([Math.cos(a) * r0, 5.5 + y0, TZ + Math.sin(a) * r0], [Math.cos(a) * r1, 5.5 + y1, TZ + Math.sin(a) * r1], 0.018, 0x6e2d22, { snow: 0.2 });
    }
  }
  // Licht unter der Haube
  g.ball(0.07, 0, 5.3, TZ - 0.3, 0xffd08a, { glow: 4, snow: 0 }, 7);
  for (const s of [-1, 1]) icicles(g, [s * 1.78, 2.28, -2.1], [s * 1.78, 2.28, 2.1], 13, 0.34, 4 + s);
  icicles(g, [-0.62, 1.74, 2.72], [0.62, 1.74, 2.72], 5, 0.14, 9);
  // Geräumter Schnee, Schaufel, Bank
  snowPad(g, 0.55, 1.5, 0.3, -1.66, -0.03, -1.2, { n: 12, seed: 5 });
  g.beam([-1.74, 0.05, -0.3], [-1.5, 1.05, -0.5], 0.022, C.holzHell, DRY);
  g.box(0.24, 0.3, 0.03, -1.76, -0.02, -0.28, C.eisen, { rx: 0.25, snow: 0.2 });
  g.at(-1.62, 0, 0.75, -Math.PI / 2, () => {
    planks(g, 1.2, 0.1, -0.6, 0.3, 0.1, [C.holzHell], { d: 0.3, size: 0.1 });
    for (const s of [-1, 1]) stone(g, 0.2, 0.34, 0.3, s * 0.42, -0.03, -0.04, C.stein);
    snowPad(g, 0.5, 0.26, 0.09, -0.3, 0.39, 0.1, { n: 8 });
  });
}

/* ---------------------------------------------------------------- Innen */
const { b: NB } = NI, bogenPunkt = (i: number): readonly [number, number] => [-Math.cos((i / 8) * Math.PI) * NB, NI.y1 + Math.sin((i / 8) * Math.PI) * (NI.top - NI.y1)];

/** Innenhaut: Steinboden, getünchte Wände, blaues Gewölbe */
function haut(g: Geo): void {
  const putz = { stuff: 'putz' } as const, { y0, y1, top, z0, z1 } = NI, weiss = 0xe9dcc2, blau = 0x2f5285, stirn: [V3, V3, V3, V3][] = [], hinten: typeof stirn = [], decke: typeof stirn = [];
  quads(g, [[[-NB, y0 + 0.004, 2.24], [NB, y0 + 0.004, 2.24], [NB, y0 + 0.004, z0], [-NB, y0 + 0.004, z0]]], C.steinWarm, { stuff: 'stein' });
  quads(g, [
    [[-NB, y0, z0 + 0.01], [NB, y0, z0 + 0.01], [NB, y1, z0 + 0.01], [-NB, y1, z0 + 0.01]],
    [[-NB, y0, z1], [-NB, y0, z0], [-NB, y1, z0], [-NB, y1, z1]], [[NB, y0, z0], [NB, y0, z1], [NB, y1, z1], [NB, y1, z0]],
  ], weiss, putz);
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = bogenPunkt(i), [bx, by] = bogenPunkt(i + 1);
    decke.push([[ax, ay, z1], [ax, ay, z0], [bx, by, z0], [bx, by, z1]]);
    hinten.push([[ax, y1, z0 + 0.01], [bx, y1, z0 + 0.01], [bx, by, z0 + 0.01], [ax, ay, z0 + 0.01]]);
    stirn.push([[ax, ay, z1], [bx, by, z1], [bx, top + 0.02, z1], [ax, top + 0.02, z1]]);
  }
  quads(g, decke, blau, putz); quads(g, hinten, blau, putz); quads(g, stirn, weiss, putz);
  // Gemalter Sockel
  quads(g, [[[-NB + 0.004, y0, z1], [-NB + 0.004, y0, z0], [-NB + 0.004, y0 + 0.3, z0], [-NB + 0.004, y0 + 0.3, z1]], [[NB - 0.004, y0, z0], [NB - 0.004, y0, z1], [NB - 0.004, y0 + 0.3, z1], [NB - 0.004, y0 + 0.3, z0]]], 0x8c3f30, putz);
}

/** Geschnitzte Ziege, wo sonst das Schaf stünde */
function schnitzziege(g: Geo): void {
  const o = { stuff: 'holz' } as const, c = 0xc08a52;
  g.box(0.13, 0.065, 0.055, 0, 0.055, 0, c, o); g.box(0.035, 0.08, 0.04, 0.065, 0.095, 0, c, { ...o, rz: -0.4 }); g.box(0.065, 0.035, 0.036, 0.1, 0.16, 0, c, { ...o, rz: -0.25 });
  for (const x of [-0.05, 0.045]) for (const z of [-0.017, 0.017]) g.box(0.016, 0.06, 0.016, x, 0, z, 0xa87440, o);
  for (const z of [-0.012, 0.012]) stab(g, [0.085, 0.19, z], [0.045, 0.235, z * 1.8], 0.007, 0x6a4528);
}

const AZ = NI.z0 + 0.21, TISCH = 0.62;
function nische(g: Geo): void {
  const { y0 } = NI, stoff = { stuff: 'stoff' } as const, holz = { stuff: 'holz' } as const, r = makeRng(8);
  // Läufer und Altar mit Tuch
  g.box(0.34, 0.008, 1.42, 0, y0 + 0.003, 1.5, 0x8f2f28, stoff);
  for (const s of [-1, 1]) g.box(0.018, 0.003, 1.42, s * 0.14, y0 + 0.01, 1.5, C.messing, stoff);
  g.box(0.6, TISCH - y0 - 0.02, 0.26, 0, y0, AZ, C.holz, holz);
  g.box(0.68, 0.022, 0.32, 0, TISCH - 0.022, AZ, C.leinen, stoff); g.box(0.4, 0.24, 0.012, 0, TISCH - 0.245, AZ + 0.158, C.leinen, stoff);
  for (let i = 0; i < 6; i++) g.box(0.045, 0.045, 0.01, -0.165 + i * 0.066, TISCH - 0.268, AZ + 0.158, C.leinen, { ...stoff, rz: Math.PI / 4 });
  scheibe(g, 0.055, 0, TISCH - 0.12, AZ + 0.166, C.messing, {}, 8);
  // Zwei ungleich weit heruntergebrannte Kerzen
  kerze(g, -0.24, TISCH, AZ + 0.03, 0.2, { r: 0.032, glow: -3 }); kerze(g, 0.25, TISCH, AZ + 0.03, 0.12, { r: 0.032, glow: -3 });
  for (let i = 0; i < 5; i++) zweig(g, [(i - 2) * 0.03, TISCH + 0.02, AZ - 0.06], [(i - 2) * 0.5, 0.75 - Math.abs(i - 2) * 0.22, 0.12], 0.24, r);
  g.at(0.02, TISCH, AZ + 0.06, 0.25, () => schnitzziege(g));
  // Strohstern, gemalte Sterne
  for (let i = 0; i < 4; i++) g.box(0.3, 0.028, 0.012, 0, 1.17, NI.z0 + 0.05 + i * 0.004, 0xffe3a0, { rz: (i * Math.PI) / 4, glow: 1.6 });
  for (let i = 0; i < 16; i++) {
    const a = ((1 + (i * 5) % 7) / 8) * Math.PI, q = 0.985, d: V3 = [Math.cos(a), -Math.sin(a), 0];
    scheibe(g, 0.017 + (i % 3) * 0.005, -Math.cos(a) * NB * q, NI.y1 + Math.sin(a) * (NI.top - NI.y1) * q, 0.62 + i * 0.095, 0xf0c860, { ry: Math.atan2(d[0], d[2]), rx: -Math.asin(d[1]), rz: i }, 5);
  }
  // Votivbilder: einmal Lawine, einmal Beinbruch, dreimal Ziege. Alle gut ausgegangen.
  for (const [i, [s, z, y]] of ([[-1, 0.95, 0.86], [-1, 1.27, 0.9], [-1, 1.59, 0.85], [1, 1.1, 0.88], [1, 1.45, 0.87]] as const).entries()) g.at(s * (NB - 0.008), y, z, (-s * Math.PI) / 2, () => {
    const [himmel, ding] = ([[0x7fa9cf, 0xf4f8ff], [0xd9b98a, 0xb5342f], [0x86b06a, 0xf2ece0], [0x86b06a, 0xd9a56c], [0x86b06a, 0xb4b0aa]] as const)[i]!;
    g.box(0.22, 0.19, 0.016, 0, 0, 0, C.holzDunkel, { ...holz, rz: (i % 3 - 1) * 0.05 });
    quads(g, [[[-0.085, 0.025, 0.012], [0.085, 0.025, 0.012], [0.085, 0.165, 0.012], [-0.085, 0.165, 0.012]]], himmel, { stuff: 'putz' });
    scheibe(g, 0.042, 0, 0.085, 0.015, ding, { sx: 1.25 }, 7);
    if (i > 1) scheibe(g, 0.022, 0.055, 0.12, 0.017, ding, {}, 5);
  });
  // Schemel, darauf ein einzelner Fäustling; nasse Tritte bis zur Mitte
  g.box(0.24, 0.03, 0.15, 0.24, y0 + 0.15, 1.72, C.holzHell, holz); for (const s of [-1, 1]) g.box(0.03, 0.15, 0.12, 0.24 + s * 0.08, y0, 1.72, C.holz, holz);
  g.ball(0.046, 0.23, y0 + 0.2, 1.73, 0x3f78b8, { ...stoff, sx: 1.4, sy: 0.55 }, 6); g.ball(0.02, 0.24, y0 + 0.2, 1.775, 0x3f78b8, { ...stoff, sy: 0.7 }, 5); g.cyl(0.036, 0.036, 0.04, 0.3, y0 + 0.175, 1.73, C.leinen, { ...stoff, rz: Math.PI / 2, sx: 0.6 }, 6);
  for (let i = 0; i < 5; i++) scheibe(g, 0.036, (i % 2 ? 0.05 : -0.05), y0 + 0.0125, 2.05 - i * 0.17, 0x5e221e, { rx: -Math.PI / 2, sy: 1.7 }, 6);
}

export const kapelleRaum: Raum = {
  plan: [{
    box: { x0: -NB - 0.005, x1: NB + 0.005, y0: NI.y0, y1: NI.top + 0.02, z0: NI.z0, z1: NI.z1 + 0.02 },
    lights: [
      { kind: 'fenster', at: [0, 0.9, NI.z1], size: [0.76, 1.4], ry: Math.PI, on: (w) => kapelleOffen(w.hour) },
      // Die beiden Kerzen brennen Tag und Nacht.
      { kind: 'kerze', at: [-0.2, TISCH + 0.27, AZ + 0.08], power: 0.13, on: () => 1 }, { kind: 'kerze', at: [0.22, TISCH + 0.19, AZ + 0.08], power: 0.1, on: () => 1 },
    ],
  }],
  fest: haut, nah: nische, bewegt: [],
};

const leaf = (s: number) => (g: Geo): void => {
  planks(g, 0.36, 1.45, s > 0 ? -0.36 : 0, 0, 0, [0x7a2f28, 0x6e2a24], { upright: true, size: 0.12, d: 0.05, snow: 0 });
  for (const y of [0.25, 1.1]) g.box(0.3, 0.045, 0.02, s * -0.17, y, 0.035, C.eisen, DRY);
  g.torus(0.09, 0.03, s * -0.2, 0.86, 0.05, C.tanne, DRY);
};
export const kapelle: Model<KapelleState> = model<KapelleState>({
  name: 'kapelle',
  area: { x0: -1.98, x1: 1.95, z0: -2.35, z1: 2.8, top: 8.14 },
  base, detail,
  parts: [
    {
      name: 'glocke', at: [0, BELL, TZ],
      draw: (g) => {
        g.snow = 0;
        g.beam([-0.5, 0, 0], [0.5, 0, 0], 0.045, C.holzDunkel);
        g.box(0.22, 0.12, 0.12, 0, -0.08, 0, C.holzDunkel);
        turned(g, [[0.37, -0.74], [0.39, -0.7], [0.29, -0.54], [0.23, -0.3], [0.2, -0.16], [0.12, -0.08], [0, -0.06]], 0, 0, 0, 0xc4933a, {}, 14);
        turned(g, [[0, -0.2], [0.19, -0.28], [0.35, -0.72]], 0, 0, 0, 0x7a5a22, { rx: 0 }, 10);
        g.snow = 1;
      },
    },
    { name: 'klöppel', at: [0, BELL - 0.14, TZ], draw: (g) => { g.beam([0, 0, 0], [0, -0.62, 0], 0.018, C.eisen, DRY); g.ball(0.06, 0, -0.64, 0, C.eisen, DRY, 7); } },
    { name: 'türL', at: [-0.36, 0.17, TZ + TW / 2 + 0.03], draw: leaf(-1) },
    { name: 'türR', at: [0.36, 0.17, TZ + TW / 2 + 0.03], draw: leaf(1) },
  ],
  // Der Klöppel bleibt zurück und schlägt am Rand an.
  pose: (s) => ({ glocke: { rx: s.glocke }, klöppel: { rx: s.glocke * 0.55 }, türL: { ry: -2.5 * s.tuer }, türR: { ry: 2.5 * s.tuer } }),
  lamps: [lampAt(0, 1.6, 3.4, 5, 0.75), lampAt(0, 5.3, TZ, 3.2, 0.45)],
  windows: [-1, 1].flatMap((s) => [-1.15, 0.15].map((z) => windowAt(s * (NW / 2 + 0.03), 1.4, z, (s * Math.PI) / 2, 0.6, 1.2, KIND.bogen))),
  signs: [{ text: 'Bitte leise läuten.\nDer Berg schläft.', w: 0.62, h: 0.3, at: [-0.98, 1.25, 2.02], ry: 0, o: { bg: '#5a3b26', fg: '#f3e6c4', px: 260 } }],
});

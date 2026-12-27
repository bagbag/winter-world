import { TAU, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose } from '../../model.ts';
import { C, DRY, lathe, pen, type P2, type Pen } from './kit.ts';
import { KARTEN, type Karte, type WetteramtState } from './zustand.ts';

/** Zwei Tischkalender als Vorhersagetafel: links das Wetter von jetzt, rechts die Vorhersage. */
const W = 2.6, TOP = 4.45, X = 1.52, LEHNE = 0.17;
const BACK: Record<Karte, number> = { klar: 0x6fb7dd, wolken: 0x9fb2c0, schnee: 0x2f5f9e, sturm: 0x2b2f52, nebel: 0xc7c6bd, egal: 0xe2a08d };

const wolke = (p: Pen, x: number, y: number, k: number, color: number, layer: number) => {
  for (const [r, a, b] of [[0.3, -0.42, 0], [0.44, -0.05, 0.18], [0.32, 0.4, 0.04]] as const) p.disc(r * k, x + a * k, y + b * k, color, layer);
  p.poly([[x - 0.42 * k, y - 0.3 * k], [x + 0.4 * k, y - 0.28 * k], [x + 0.4 * k, y + 0.1 * k], [x - 0.42 * k, y + 0.1 * k]], color, layer);
};
const flocke = (p: Pen, x: number, y: number, k: number, w: number, color: number, layer: number) => {
  for (let i = 0; i < 6; i++) {
    const c = Math.cos((i / 6) * TAU + Math.PI / 6), s = Math.sin((i / 6) * TAU + Math.PI / 6), at = (u: number, v: number): P2 => [x + (u * c - v * s) * k, y + (u * s + v * c) * k];
    p.bar(at(0, 0), at(1, 0), w, color, layer);
    for (const q of [-1, 1]) p.bar(at(0.55, 0), at(0.82, q * 0.26), w * 0.85, color, layer);
  }
};
/** Wetterzeichen, etwa 2 × 2 groß um den Ursprung. Auch für Zeitung und Fähnchen geeignet. */
export const zeichen: Record<Karte, (p: Pen) => void> = {
  klar: (p) => {
    p.disc(0.56, 0, 0, C.gold, 1, 24);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, l = i % 2 ? 0.86 : 1.02, b = 0.13;
      p.poly([[Math.cos(a - b) * 0.64, Math.sin(a - b) * 0.64], [Math.cos(a + b) * 0.64, Math.sin(a + b) * 0.64], [Math.cos(a) * l, Math.sin(a) * l]].map(([x, y]) => [x!, y!]), C.gold, 1);
    }
    for (const s of [-1, 1]) { p.disc(0.055, s * 0.18, 0.1, 0x7a4a1c, 2, 10); p.disc(0.09, s * 0.32, -0.06, 0xf59a4a, 2, 10); }
    p.path([[-0.2, -0.12], [-0.1, -0.21], [0.1, -0.21], [0.2, -0.12]], 0.05, 0x7a4a1c, 2);
  },
  wolken: (p) => { wolke(p, 0.32, 0.38, 0.95, 0x74879a, 1); wolke(p, -0.12, -0.12, 1.45, 0xf4f1ea, 2); },
  schnee: (p) => { flocke(p, 0, 0.02, 0.92, 0.13, 0xffffff, 1); for (const [x, y] of [[-0.92, 0.82], [0.92, -0.8], [0.9, 0.84], [-0.9, -0.82]] as const) p.disc(0.1, x, y, 0xffffff, 1, 10); },
  sturm: (p) => {
    for (const [y, l, k] of [[0.34, 0.75, 0.3], [-0.08, 0.95, 0.36]] as const) {
      const bow: P2[] = Array.from({ length: 10 }, (_, i) => [l - 0.42 + Math.cos(-Math.PI / 2 + (i / 9) * 4.1) * k * 0.8, y + k * 0.8 + Math.sin(-Math.PI / 2 + (i / 9) * 4.1) * k * 0.8]);
      p.path([[-0.98, y], ...bow], 0.13, 0xe8eefc, 1);
    }
    p.path([[-0.75, -0.46], [0.55, -0.46]], 0.13, 0xe8eefc, 1);
    for (const [x, y, k] of [[-0.62, 0.8, 0.22], [0.75, -0.75, 0.24], [-0.4, -0.84, 0.2]] as const) flocke(p, x, y, k, 0.06, 0x9ec8f0, 1);
  },
  nebel: (p) => {
    p.disc(0.46, 0.1, 0.42, 0xf3e7b8, 1, 20);
    for (let k = 0; k < 4; k++) p.path(Array.from({ length: 11 }, (_, i): P2 => [-0.95 + i * 0.19 + (k % 2) * 0.05, 0.42 - k * 0.4 + Math.sin(i * 1.05 + k) * 0.07]), 0.17, k % 2 ? 0x7f8a90 : 0x98a2a6, 2);
  },
  // Vorhersage: egal. Erst einmal Tee.
  egal: (p) => {
    p.poly([[-0.62, 0.22], [0.5, 0.22], [0.36, -0.5], [0.16, -0.64], [-0.28, -0.64], [-0.48, -0.5]], C.papier, 2);
    p.poly([[0.42, 0.14], [0.86, 0.1], [0.86, -0.32], [0.36, -0.42]], C.papier, 1, [[[0.46, 0], [0.7, -0.02], [0.7, -0.2], [0.42, -0.28]]]);
    p.bar([-0.8, -0.72], [0.68, -0.72], 0.11, C.papier, 2);
    p.bar([-0.56, 0.17], [0.44, 0.17], 0.09, 0x8a4a22, 3);
    for (const x of [-0.32, 0.02, 0.34]) p.path([[x, 0.4], [x + 0.09, 0.56], [x - 0.07, 0.74], [x + 0.05, 0.92]], 0.06, C.papier, 1);
    p.path([[-0.24, -0.18], [0.08, -0.18]], 0.05, C.tinte, 3);
    for (const x of [-0.24, 0.08]) p.disc(0.045, x, -0.02, C.tinte, 3, 8);
  },
};

const karte = (k: Karte) => (g: Geo): void => {
  const o = { snow: 0, glow: 0.42 };
  g.box(W, W, 0.035, 0, -W - 0.1, -0.018, C.papier, o);
  g.box(W - 0.22, W - 0.22, 0.01, 0, -W + 0.01, 0.018, BACK[k], o);
  g.at(0, -W / 2 - 0.1, 0, 0, () => zeichen[k](pen(g, 0.026, 1.02, { snow: 0, glow: 0.6 })));
};
/** Von vorn hoch, über den Ring und hinten hinunter */
const winkel = (f: number): number => -(LEHNE + 0.02 + f * (TAU - 2 * LEHNE - 0.04));

function stapel(name: string, v: number): Record<string, Pose> {
  const i = Math.floor(v), f = smooth(0, 1, v - i), out: Record<string, Pose> = {};
  KARTEN.forEach((_, k) => {
    out[`${name}${k}`] =
      k === i ? { rx: winkel(f) }
      : k === i + 1 && f > 0 ? { rx: winkel(0) + 0.03 * (1 - f) }
      : k === i - 1 ? { rx: winkel(1) - 0.03 * f }
      : { show: false };
  });
  return out;
}

const teile = (name: string, x: number): Part[] => KARTEN.map((k, i) => ({ name: `${name}${i}`, at: [x, TOP, 0], draw: karte(k) }));

export const tafel: Model<WetteramtState> = {
  name: 'Vorhersagetafel',
  area: { x0: -3.1, x1: 3.1, z0: -2.9, z1: 2.9, top: 7.2 },
  base: (g) => {
    for (const s of [-1, 1]) {
      for (const x of [-2.98, 0, 2.98]) g.beam([x, TOP + 0.1, s * 0.02], [x, -0.05, s * 0.66], 0.1, C.brettDunkel, DRY);
      for (const x of [-X, X]) g.box(W + 0.16, W + 0.2, 0.06, x, TOP - 0.14 - (W + 0.2) * 0.99, s * 0.12, C.petrol, { rx: -s * 0.13, snow: 0 });
      g.beam([-3.05, 1.4, s * 0.52], [3.05, 1.4, s * 0.52], 0.09, C.brett, { snow: 0.3 });
    }
    for (const [x, c] of [[-X, C.petrol], [X, C.rot]] as const) g.box(1.9, 0.52, 0.07, x, 0.78, 0.68, c, { snow: 0.1 });
    g.beam([-3.1, TOP, 0], [3.1, TOP, 0], 0.05, C.zinn, DRY);
  },
  detail: (g) => {
    for (const x of [-X, X]) for (const i of [-3, -1, 1, 3]) g.torus(0.12, 0.03, x + i * 0.32, TOP, 0, C.zinn, { ry: Math.PI / 2, snow: 0 });
    for (const x of [-2.98, 0, 2.98]) g.ball(0.15, x, TOP + 0.18, 0, C.messing, { snow: 0.3 }, 9);
    // Lämpchen strahlen von der Leiste herauf
    for (const x of [-X - 0.8, -X, -X + 0.8, X - 0.8, X, X + 0.8]) {
      g.beam([x, 1.45, 0.55], [x, 1.42, 0.95], 0.02, C.eisen, DRY);
      g.at(x, 1.42, 0.98, 0, () => { lathe(g, [[0.04, -0.06], [0.13, 0.1]], 8, C.eisen, DRY); g.ball(0.085, 0, 0.09, 0, C.warm, { snow: 0, glow: 2.4 }, 7); });
    }
    g.beam([-2.98, 2, -0.38], [0, 1.4, -0.52], 0.05, C.brett, DRY);
    g.beam([2.98, 2, -0.38], [0, 1.4, -0.52], 0.05, C.brett, DRY);
    // Hinten: Strichliste. Links Treffer, rechts der Rest.
    g.at(0, 0, -0.6, Math.PI, () => {
      g.box(2.6, 0.9, 0.05, 0, 1.5, 0, C.tinte, { rx: -0.13, snow: 0 });
      g.at(0, 1.93, 0.07, 0, () => {
        const p = pen(g, 0.03);
        p.bar([-0.72, -0.34], [-0.72, 0.34], 0.03, C.papier, 1);
        p.bar([-0.98, -0.2], [-0.98, 0.16], 0.04, C.papier, 1);
        for (let k = 0; k < 4; k++) { for (let i = 0; i < 4; i++) p.bar([-0.52 + k * 0.42 + i * 0.075, -0.2], [-0.52 + k * 0.42 + i * 0.075, 0.18], 0.03, C.papier, 1); p.bar([-0.57 + k * 0.42, -0.1], [-0.24 + k * 0.42, 0.1], 0.03, C.papier, 2); }
      });
    });
    g.box(0.7, 0.05, 0.12, 2.3, 1.49, 0.62, C.brett, DRY);
    for (const [x, c] of [[2.1, C.papier], [2.28, C.rot], [2.46, C.gold]] as const) g.beam([x, 1.57, 0.6], [x + 0.13, 1.57, 0.62], 0.025, c, DRY);
  },
  parts: [...teile('jetzt', -X), ...teile('nachher', X)],
  pose: (s) => ({ ...stapel('jetzt', s.jetzt), ...stapel('nachher', s.nachher) }),
  lamps: [{ x: 0, y: 1, z: 1.4, r: 4.5, color: C.warm, power: 0.5 }],
  windows: [],
  signs: [
    { text: 'Jetzt', w: 1.8, h: 0.44, o: { bg: '#23666c', border: '', px: 130, lamp: 9 }, at: [-X, 1.04, 0.725], ry: 0 },
    { text: 'Nachher', w: 1.8, h: 0.44, o: { bg: '#a32f29', border: '', px: 130, lamp: 9 }, at: [X, 1.04, 0.725], ry: 0 },
  ],
  smokes: [],
};

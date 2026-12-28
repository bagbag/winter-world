import * as THREE from 'three';
import { smooth } from '../core/math.ts';
import type { Parcel } from '../sim/parcels.ts';
import { LEGS, TOYS, legNo, type ToyKind } from '../sim/workshop.ts';
import type { Shape } from './workshop-kit.ts';

/** Warenfarben der ganzen Welt: Holz gelb, Band rot, Papier blau. */
export const WARE = { holz: 0xe8b23c, band: 0xd42f2a, papier: 0x3f7fd0 } as const;
const PLUSH = 0xa9713f, CREAM = 0xf6ecd6, GOLD = 0xe2ab3c, INK = 0x2a2320;
const HALF = Math.PI / 2;
/** Höhe des fertigen Päckchens je Spielzeug */
export const TALL: Record<ToyKind, number> = { teddy: 0.95, bahn: 0.72, kreisel: 0.8, haus: 0.98, drachen: 1, steine: 0.76, pferd: 0.92 };
export const BOX_W = 0.92;

const teddy: Shape = (g) => {
  g.ball(0.22, 0, 0.27, 0, PLUSH, { sy: 1.05 }, 12);
  g.ball(0.17, 0, 0.6, 0.01, PLUSH, {}, 12);
  for (const s of [-1, 1]) {
    g.ball(0.065, s * 0.13, 0.735, 0, PLUSH, {}, 8);
    g.ball(0.075, s * 0.23, 0.36, 0.05, PLUSH, { sy: 1.5, rz: s * 0.7 }, 8);
    g.ball(0.085, s * 0.13, 0.1, 0.14, PLUSH, { sz: 1.5 }, 8);
  }
};
const teddyTrim: Shape = (g) => {
  g.ball(0.13, 0, 0.27, 0.12, 0xe0b988, { sz: 0.8 }, 10);
  g.ball(0.08, 0, 0.555, 0.13, 0xe8c79c, {}, 9);
  g.ball(0.03, 0, 0.585, 0.205, INK, { snow: 0.9 }, 7);
  for (const s of [-1, 1]) {
    g.ball(0.026, s * 0.068, 0.65, 0.145, INK, { snow: 1 }, 7);
    g.ball(0.036, s * 0.13, 0.735, 0.045, 0xe0b988, {}, 7);
    g.ball(0.07, s * 0.075, 0.44, 0.15, WARE.band, { sx: 1.2, sy: 0.75, sz: 0.6 }, 8);
    g.ball(0.045, s * 0.13, 0.1, 0.26, 0xe0b988, { sz: 0.4 }, 7);
  }
  g.ball(0.034, 0, 0.44, 0.19, 0xb02420, {}, 7);
};
const train: Shape = (g) => {
  g.box(0.74, 0.09, 0.3, 0, 0.14, 0, 0xd8d8d8);
  g.cyl(0.14, 0.14, 0.42, 0.13, 0.16, 0, 0xffffff, { rz: HALF }, 14);
  g.box(0.26, 0.34, 0.32, -0.22, 0.2, 0, 0xf0f0f0);
  g.box(0.32, 0.05, 0.38, -0.22, 0.54, 0, 0xbcbcbc);
};
const trainWheels: Shape = (g) => {
  for (const x of [-0.24, 0.02, 0.26]) for (const s of [-1, 1]) {
    g.cyl(0.115, 0.115, 0.06, x, 0.085, s * 0.19, 0x3b2c24, { rx: HALF }, 14);
    g.cyl(0.045, 0.045, 0.075, x, 0.078, s * 0.19, GOLD, { rx: HALF }, 8);
  }
};
const trainTrim: Shape = (g) => {
  g.cyl(0.05, 0.04, 0.17, 0.24, 0.48, 0, 0x33302e, {}, 10);
  g.cyl(0.075, 0.05, 0.05, 0.24, 0.63, 0, GOLD, {}, 10);
  g.ball(0.055, 0.06, 0.52, 0, GOLD, { snow: 1 }, 9);
  for (const s of [-1, 1]) g.box(0.13, 0.13, 0.012, -0.22, 0.34, s * 0.164, 0xffe9a8, { glow: -0.5 });
  g.torus(0.142, 0.016, 0.3, 0.37, 0, GOLD, { ry: HALF });
  g.torus(0.142, 0.016, 0.05, 0.37, 0, GOLD, { ry: HALF });
  g.ball(0.05, 0.36, 0.37, 0, 0xfff2c0, { glow: -1 }, 8);
};
const top: Shape = (g) => {
  g.cone(0.3, 0.3, 0, -0.02, 0, 0xffffff, { rx: Math.PI }, 20);
  g.cyl(0.3, 0.3, 0.09, 0, 0.27, 0, 0xffffff, {}, 20);
  g.cyl(0.11, 0.3, 0.1, 0, 0.36, 0, 0xe4e4e4, {}, 20);
  g.cyl(0.035, 0.045, 0.24, 0, 0.44, 0, 0xc9c9c9, {}, 8);
};
const topTrim: Shape = (g) => {
  g.cyl(0.306, 0.306, 0.03, 0, 0.3, 0, GOLD, { snow: 0.9 }, 20);
  g.ball(0.055, 0, 0.7, 0, WARE.band, { snow: 0.9 }, 9);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.ball(0.045, Math.sin(a) * 0.205, 0.415, Math.cos(a) * 0.205, i % 2 ? CREAM : 0xffd23c, { sy: 0.5 }, 7);
  }
};
const house: Shape = (g) => {
  g.box(0.62, 0.44, 0.44, 0, 0, 0, 0xffffff);
  g.roof(0.74, 0.3, 0.58, 0, 0.44, 0, 0xb4b4b4);
};
const houseTrim: Shape = (g) => {
  g.box(0.14, 0.24, 0.02, 0, 0.01, 0.225, 0x7a3f26);
  g.ball(0.013, 0.04, 0.13, 0.24, GOLD, {}, 5);
  for (const x of [-0.2, 0.2]) {
    g.box(0.15, 0.16, 0.016, x, 0.2, 0.222, CREAM);
    g.box(0.11, 0.12, 0.02, x, 0.22, 0.227, 0xffdf8a, { glow: -0.9 });
    g.box(0.015, 0.12, 0.03, x, 0.22, 0.226, CREAM);
  }
  g.cyl(0.05, 0.05, 0.03, 0, 0.5, 0.25, 0xffdf8a, { rx: HALF, glow: -0.9 }, 12);
  g.box(0.1, 0.24, 0.1, 0.2, 0.58, -0.04, 0xa8503a);
  g.box(0.13, 0.04, 0.13, 0.2, 0.8, -0.04, CREAM);
  for (const s of [-1, 1]) g.box(0.76, 0.03, 0.03, 0, 0.43, s * 0.29, CREAM);
};
const kiteShape = new THREE.Shape([[0, 0], [0.31, 0.5], [0, 0.82], [-0.31, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
const kite: Shape = (g) => void g.add(new THREE.ExtrudeGeometry(kiteShape, { depth: 0.025, bevelEnabled: false }), 0, 0.04, -0.012, 1, 1, 1, 0xffffff);
const kiteTail: Shape = (g) => {
  g.beam([0, 0.05, 0.025], [0, 0.85, 0.025], 0.014, WARE.holz);
  g.beam([-0.3, 0.54, 0.025], [0.3, 0.54, 0.025], 0.014, WARE.holz);
  let q: readonly number[] = [0, 0.05, 0];
  for (let i = 1; i <= 5; i++) {
    const n = [Math.sin(i * 1.7) * 0.09 + i * 0.045, 0.05 + Math.abs(Math.sin(i)) * 0.03, 0.06 + i * 0.045];
    g.beam(q, n, 0.008, CREAM);
    for (const s of [-1, 1]) g.box(0.06, 0.035, 0.012, n[0]! + s * 0.032, n[1]!, n[2]!, i % 2 ? WARE.band : 0xffd23c, { rz: s * 0.4 });
    q = n;
  }
};
const kiteTrim: Shape = (g) => {
  for (const s of [-1, 1]) {
    g.ball(0.042, s * 0.09, 0.58, 0.03, INK, { sz: 0.4, snow: 0.9 }, 8);
    g.ball(0.05, s * 0.15, 0.46, 0.022, 0xff9d8a, { sz: 0.25 }, 8);
  }
  for (let i = -3; i <= 3; i++) g.ball(0.018, i * 0.033, 0.4 + i * i * 0.0055, 0.03, INK, { sz: 0.5 }, 5);
};
const blocks: Shape = (g) => {
  g.box(0.32, 0.32, 0.32, -0.19, 0, 0.02, 0xffffff, { ry: 0.12 });
  g.box(0.32, 0.32, 0.32, 0.19, 0, -0.03, 0xdedede, { ry: -0.2 });
  g.box(0.32, 0.32, 0.32, 0.01, 0.32, 0, 0xffffff, { ry: 0.35 });
};
const blockTrim: Shape = (g) => {
  g.at(-0.19, 0.16, 0.02, 0.12, () => {
    g.box(0.25, 0.25, 0.012, 0, -0.125, 0.16, 0xffd23c);
    g.ball(0.075, 0, 0, 0.165, 0xd8453a, { sz: 0.3 }, 10);
  });
  g.at(0.19, 0.16, -0.03, -0.2, () => {
    g.box(0.25, 0.25, 0.012, 0, -0.125, 0.16, CREAM);
    g.cone(0.09, 0.15, 0, -0.075, 0.168, 0x3f9a5c, { sz: 0.12 }, 4);
  });
  g.at(0.01, 0.48, 0, 0.35, () => {
    g.box(0.25, 0.25, 0.012, 0, -0.125, 0.16, 0x4a90d8);
    for (const r of [0, HALF, HALF / 2, -HALF / 2]) g.box(0.04, 0.17, 0.012, 0, -0.085, 0.168, 0xffe27a, { rz: r });
  });
};
const horse: Shape = (g) => {
  g.ball(0.17, 0, 0.43, 0, 0xffffff, { sx: 1.6 }, 12);
  g.beam([0.2, 0.46, 0], [0.31, 0.7, 0], 0.085, 0xffffff);
  g.ball(0.1, 0.36, 0.73, 0, 0xffffff, { sx: 1.45, rz: -0.45 }, 10);
  for (const x of [-0.17, 0.17]) for (const s of [-1, 1]) g.beam([x, 0.4, s * 0.08], [x * 1.35, 0.1, s * 0.14], 0.036, 0xececec);
  for (const s of [-1, 1]) {
    g.cone(0.03, 0.09, 0.29, 0.79, s * 0.05, 0xffffff, {}, 6);
    for (let i = -3; i < 3; i++) {
      const y = (k: number) => 0.045 + (k / 3) ** 2 * 0.13;
      g.beam([i * 0.13, y(i), s * 0.15], [(i + 1) * 0.13, y(i + 1), s * 0.15], 0.032, 0xc4c4c4);
    }
  }
};
const horseTrim: Shape = (g) => {
  g.ball(0.13, -0.01, 0.53, 0, WARE.band, { sx: 1.2, sy: 0.6, sz: 1.15 }, 10);
  g.torus(0.16, 0.018, -0.01, 0.44, 0, GOLD, { ry: HALF });
  for (let i = 0; i < 5; i++) g.ball(0.05, 0.17 + i * 0.03, 0.56 + i * 0.06, 0, CREAM, { sz: 0.8 }, 7);
  for (let i = 0; i < 3; i++) g.ball(0.055, -0.29 - i * 0.035, 0.44 - i * 0.07, 0, CREAM, {}, 7);
  for (const s of [-1, 1]) g.ball(0.02, 0.38, 0.77, s * 0.085, INK, { snow: 1 }, 6);
  g.torus(0.085, 0.012, 0.41, 0.71, 0, WARE.band, { ry: HALF - 0.4 });
};
const FORM: Record<ToyKind, [Shape, Shape]> = { teddy: [teddy, teddyTrim], bahn: [train, trainTrim], kreisel: [top, topTrim], haus: [house, houseTrim], drachen: [kite, kiteTrim], steine: [blocks, blockTrim], pferd: [horse, horseTrim] };

const W = WARE.holz, W2 = 0xd29a30, W3 = 0xf2c65c;
/** Gebinde im Wareneingang und auf dem Karton */
const BUNDLE: Record<string, Shape> = {
  'roh:holz': (g) => {
    for (let i = 0; i < 6; i++) g.box(0.74, 0.11, 0.17, 0, 0.115 * Math.floor(i / 3), -0.19 + (i % 3) * 0.19, [W, W2, W3][(i * 2) % 3]!);
    for (const x of [-0.22, 0.22]) g.box(0.03, 0.245, 0.6, x, -0.005, 0, 0x7a5a34);
  },
  'roh:stoff': (g) => {
    g.cyl(0.14, 0.14, 0.62, -0.02, -0.17, -0.12, PLUSH, { rz: HALF }, 14);
    g.cyl(0.05, 0.05, 0.66, -0.02, -0.19, -0.12, CREAM, { rz: HALF }, 8);
    g.ball(0.15, -0.16, 0.14, 0.16, CREAM, {}, 10);
    g.ball(0.12, 0.13, 0.11, 0.18, 0xe9c9a0, {}, 10);
  },
  'roh:papier': (g) => {
    for (const [x, z, y] of [[0, -0.12, 0], [0, 0.12, 0], [0, 0, 0.2]] as const) {
      g.cyl(0.115, 0.115, 0.68, x, y - 0.225, z, WARE.papier, { rz: HALF }, 14);
      g.cyl(0.045, 0.045, 0.7, x, y - 0.235, z, CREAM, { rz: HALF }, 8);
    }
  },
  'roh:band': (g) => {
    g.cyl(0.21, 0.21, 0.22, 0, 0.1, 0, WARE.band, { rx: HALF }, 16);
    for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.03, 0, 0.195, s * 0.125, CREAM, { rx: HALF }, 16);
    g.cyl(0.05, 0.05, 0.27, 0, 0.035, 0, 0x8a5f3c, { rx: HALF }, 8);
  },
};
/** Zugesägte Teile, die an der Leimbank zusammenfinden */
const PARTS: Partial<Record<ToyKind, Shape>> = {
  bahn: (g) => {
    g.box(0.74, 0.09, 0.28, 0, 0, 0.17, W);
    g.cyl(0.13, 0.13, 0.42, -0.1, -0.08, -0.18, W3, { rz: HALF }, 12);
    g.box(0.24, 0.3, 0.26, 0.22, 0, -0.18, W2);
  },
  haus: (g) => {
    for (let i = 0; i < 4; i++) g.box(0.6, 0.035, 0.42, 0.01 * i, 0.045 * i, 0.02 * i, [W, W3, W2][i % 3]!, { ry: i * 0.06 });
    for (const s of [-1, 1]) g.box(0.66, 0.035, 0.34, 0, 0.32, s * 0.15, 0xc98a2c, { rx: s * 0.8 });
  },
  pferd: (g) => {
    g.ball(0.16, -0.08, 0.16, -0.12, W, { sx: 1.6 }, 10);
    g.ball(0.1, 0.27, 0.11, -0.1, W3, { sx: 1.4 }, 9);
    for (let i = 0; i < 4; i++) g.beam([-0.3 + i * 0.13, 0.04, 0.12], [-0.26 + i * 0.13, 0.04, 0.38], 0.034, W2);
    g.beam([0.24, 0.05, 0.08], [0.34, 0.05, 0.36], 0.04, W3);
  },
};

export const TOY_SHAPES: Record<string, Shape> = {
  ...BUNDLE,
  ...Object.fromEntries(TOYS.flatMap((k) => [[`${k}:form`, FORM[k][0]], [`${k}:zier`, FORM[k][1]]])),
  ...Object.fromEntries(Object.entries(PARTS).map(([k, f]) => [`${k}:teile`, f!])),
  'bahn:räder': trainWheels,
  'drachen:schweif': kiteTail,
  // Lider über den Augen des Teddys; die Wimpern kommen erst, wenn sie zu sind, sonst schaut er böse
  'teddy:lider': (g) => {
    for (const s of [-1, 1]) g.ball(0.034, s * 0.068, 0.65, 0.143, PLUSH, {}, 8);
  },
  'teddy:wimpern': (g) => {
    for (const s of [-1, 1]) {
      for (let i = -2; i <= 2; i++) g.ball(0.0075, s * 0.068 + i * 0.012, 0.638 + i * i * 0.004, 0.175, INK, {}, 5);
    }
  },
  // Karton in Wunschfarbe, der Unterteil fährt vom ersten Moment an mit
  karton: (g) => {
    const w = BOX_W, t = 0.045, h = 0.24;
    g.box(w - 0.02, 0.035, w - 0.02, 0, 0.005, 0, 0xd8d8d8);
    for (const s of [-1, 1]) {
      g.box(w, h, t, 0, 0, s * (w / 2 - t / 2), 0xffffff);
      g.box(t, h, w - t * 2, s * (w / 2 - t / 2), 0, 0, 0xf0f0f0);
    }
  },
  // Gemalter Wunschzettel; das Bild ist das flachgedrückte Spielzeug selbst
  zettel: (g) => {
    g.box(0.62, 0.72, 0.018, 0, 0, 0, 0xfffaf0);
    for (const s of [-1, 1]) {
      g.box(0.62, 0.028, 0.024, 0, s > 0 ? 0.695 : -0.003, 0, 0xffd23c);
      g.box(0.028, 0.726, 0.024, s * 0.3, -0.003, 0, 0xffd23c);
    }
  },
  kapsel: (g) => {
    g.cyl(0.2, 0.2, 0.6, 0, -0.3, 0, 0xe9c15a, { snow: 1 }, 14);
    for (const s of [-1, 1]) g.ball(0.2, 0, s * 0.3, 0, 0xb5342f, { sy: 0.6, snow: 1 }, 12);
  },
  // Päckchen: Einheitswürfel, wird auf Größe gezogen
  paket: (g) => {
    g.box(1, 1, 1, 0, 0, 0, 0xffffff, { snow: 0.45 });
    g.box(1.03, 0.2, 1.03, 0, 0.805, 0, 0xe6e6e6, { snow: 0.45 });
  },
  zeitung: (g) => {
    g.box(1, 1, 1, 0, 0, 0, 0xd9d5ca);
    for (const [ry, dx, dz] of [[0, 0, 1], [0, 0, -1], [HALF, 1, 0], [HALF, -1, 0]] as const) {
      g.box(0.8, 0.09, 0.012, dx * 0.5, 0.82, dz * 0.5, 0x4a4843, { ry });
      for (const c of [-1, 1]) for (let i = 0; i < 7; i++) {
        const o = c * 0.21, v = i === 2 && c > 0 ? 0.16 : 0.03;
        if (c > 0 && (i === 3 || i === 4)) continue;
        g.box(i === 6 ? 0.22 : 0.34, v, 0.01, dx * 0.5 + (dx ? 0 : o), 0.68 - i * 0.09 - (v > 0.1 ? 0.13 : 0), dz * 0.5 + (dx ? o : 0), v > 0.1 ? 0x8a867c : 0x97938a, { ry });
      }
    }
    g.box(0.8, 0.012, 0.09, 0, 1, -0.3, 0x4a4843);
    for (let i = 0; i < 6; i++) g.box(0.8, 0.01, 0.03, 0, 1, -0.12 + i * 0.09, 0x97938a);
  },
  band1: (g) => void g.box(1.05, 1.03, 0.17, 0, -0.005, 0, 0xffffff, { snow: 0.7 }),
  band2: (g) => void g.box(0.17, 1.03, 1.05, 0, -0.005, 0, 0xffffff, { snow: 0.7 }),
  schleife: (g) => {
    for (const s of [-1, 1]) {
      g.torus(0.13, 0.05, s * 0.16, 0.1, 0, 0xffffff, { rx: 0.5, sx: 1.25, sy: 0.85, snow: 0.7 });
      g.box(0.09, 0.02, 0.3, s * 0.12, 0.015, 0.16, 0xe8e8e8, { ry: s * 0.6, rx: 0.12 });
    }
    g.ball(0.075, 0, 0.09, 0, 0xffffff, { snow: 0.8 }, 9);
  },
  schnur: (g) => {
    for (const o of [-0.02, 0.035]) {
      g.box(1.02, 1.015, 0.02, 0, -0.005, o, 0xb08a54);
      g.box(0.02, 1.015, 1.02, o, -0.005, 0, 0xb08a54);
    }
    for (const s of [-1, 1]) {
      g.torus(0.075, 0.014, s * 0.09, 1.05, 0, 0xb08a54, { rx: 0.9 });
      g.beam([0, 1.03, 0], [s * 0.14, 1.02, 0.16], 0.012, 0xb08a54);
    }
  },
};

export type Look = {
  raw: number; parts: number; form: number; wheels: number; tail: number; trim: number;
  /** 0 unbemalt … 1 Wunschfarbe */
  paint: number; /** Teddy: 0 flach … 1 gestopft */ puff: number; /** Deckel: 0 oben in der Maschine … 1 geschlossen */ lid: number;
  band1: number; band2: number; bow: number; oops: number;
};
const at = (id: string): number => legNo(id);
/** Bauzustand eines Stücks, allein aus Abschnitt und Fortschritt. Gleiche Lage ergibt immer das gleiche Bild. */
export function lookOf(p: Parcel): Look {
  const done = (id: string, a: number, b: number): number => {
    const i = at(id);
    return p.state !== 'werk' || p.leg > i ? 1 : p.leg < i ? 0 : LEGS[i]!.track.len - p.d < 1e-4 ? smooth(a, b, p.u) : 0;
  };
  const k = p.kind, L = { raw: 0, parts: 0, form: 0, wheels: 0, tail: 0, trim: done('c8', 0.25, 0.85), paint: 0, puff: 1, lid: 0, band1: 0, band2: 0, bow: 0, oops: 0 };
  const raw = done('d3', 0.76, 0.78);
  if (k === 'teddy' || k === 'drachen') {
    const sewn = done('c5', 0.35, 0.8);
    L.raw = raw * (1 - sewn);
    L.form = sewn;
    if (k === 'teddy') L.puff = 0.16 + 0.84 * done('c6', 0.2, 0.92);
    else L.tail = done('c6', 0.3, 0.8);
  } else if (k === 'kreisel') {
    const turned = done('c2', 0.25, 0.85);
    L.raw = raw * (1 - turned);
    L.form = turned;
  } else {
    const cut = done('c1', 0.35, 0.85);
    L.raw = raw * (1 - cut);
    if (k === 'steine') L.form = cut;
    else {
      const glued = done('c3', 0.4, 0.62);
      L.parts = cut * (1 - glued);
      L.form = glued;
      if (k === 'bahn') L.wheels = done('c2', 0.45, 0.9);
    }
  }
  L.paint = k === 'teddy' ? 0 : done('c7', 0.2, 0.8);
  L.lid = done('a2', 0.12, 0.6);
  // Bei der falschen Schleife kommt erst die Riesenschleife, wird bestaunt und wieder abgenommen
  const t0 = p.oops ? 0.52 : 0.08, w = p.oops ? 0.44 : 0.84;
  L.band1 = done('a3', t0, t0 + w * 0.36);
  L.band2 = done('a3', t0 + w * 0.3, t0 + w * 0.66);
  L.bow = done('a3', t0 + w * 0.7, t0 + w);
  if (p.oops && p.state === 'werk' && p.leg === at('a3')) L.oops = smooth(0.03, 0.14, p.u) * (1 - smooth(0.4, 0.5, p.u));
  return L;
}

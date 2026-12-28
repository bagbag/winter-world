import * as THREE from 'three';
import { PLACES, place } from '../../sim/gaben.ts';
import { HUES } from '../../sim/workshop.ts';
import type { Geo } from '../geo.ts';
import { smooth } from '../../core/math.ts';
import { buffers, bulb, hash, lathe, lit, once, pearl, plan, profile, RAIL, rim, rod, shiny, sitter, soft, stander, text, vault, WHEEL, type Draw } from './kit.ts';
import { PIVOT } from './coaches.ts';
import type { Look, Ride } from './types.ts';

/* Zweiachser. Die Achsen sitzen auf den Gleispunkten der Simulation und stellen sich im Bogen ein. */
const BRASS = 0xdba94a, IRON = 0x34373d, RED = 0xb3322a, OAK = 0x9a6a3e, CREAM = 0xf0e3c6;
const L5 = 5, H = L5 / 2 - 0.1;
/** Waren behalten ihre Farbe über den ganzen Tisch. */
export const GOODS = { holz: 0xe0ac4c, papier: 0x3f74b5, mehl: 0xf2ece0, glas: 0x4fa382, salz: 0xe79aa6 } as const;
export type Good = keyof typeof GOODS;

/** Achshalter mit Blattfeder an beiden Achsen */
const guards = (g: Geo, len: number): void => {
  for (const e of [1, -1]) for (const s of [-1, 1]) {
    const z = e * PIVOT * len, y = RAIL + WHEEL;
    for (const k of [-1, 1]) rod(g, [s * 0.7, 0.66, z + k * 0.26], [s * 0.7, y - 0.06, z + k * 0.09], 0.024, IRON);
    soft(g, 0.1, 0.17, 0.17, s * 0.745, y - 0.085, z, 0x4a4e55, {}, 0.02);
    g.cyl(0.045, 0.045, 0.03, s * 0.8, y - 0.015, z, BRASS, shiny(1, { rz: Math.PI / 2 }), 7);
    for (let i = 0; i < 4; i++) g.box(0.08, 0.02, 0.62 - i * 0.14, s * 0.75, y + 0.09 - i * 0.022 + 0.05, z, 0x6a6e75);
  }
};
const chassis = (g: Geo, len = L5): void => {
  g.box(1.36, 0.1, len - 0.24, 0, 0.64, 0, IRON);
  for (const s of [-1, 1]) g.box(0.06, 0.15, len - 0.21, s * 0.71, 0.63, 0, IRON);
  for (const e of [1, -1]) soft(g, 1.52, 0.17, 0.08, 0, 0.62, e * (len / 2 - 0.13), IRON, {}, 0.02);
  guards(g, len);
  buffers(g, len);
};
const axles = (r: Ride): void => {
  for (const e of [1, -1]) r.put('wagen/achse', r.track(e * PIVOT * r.len), 0, RAIL + WHEEL, 0, r.way / WHEEL);
};
/** Bretterboden */
const deck = (g: Geo, y: number, len = L5, w = 1.56, color = OAK): void => {
  g.box(w, 0.07, len - 0.2, 0, y - 0.07, 0, color);
  for (let i = 0; i < 9; i++) g.box(w - 0.02, 0.006, 0.02, 0, y, ((i + 0.5) / 9 - 0.5) * (len - 0.3), 0x6a4426);
};
const farAxles = (g: Geo, len: number): void => {
  g.box(1.4, 0.16, len - 0.2, 0, 0.62, 0, IRON);
  for (const e of [1, -1]) g.cyl(WHEEL, WHEEL, 1.24, 0, RAIL + WHEEL - 0.62, e * PIVOT * len, 0x4a4e55, { rz: Math.PI / 2 }, 8);
};
/** Zettelkasten und Bremsrad am Wagenende */
const fittings = (g: Geo, y: number): void => {
  rod(g, [0.45, y, -H + 0.02], [0.45, y + 0.5, -H + 0.02], 0.02, IRON);
  rim(g, 0.13, 0.018, 0.45, y + 0.5, -H + 0.02, RED, { rx: Math.PI / 2 });
};

/* ---------------------------------------------------------- Päckchenwagen */
/** Die Simulation stellt vier Päckchen auf y = 1,32 bei z = ±0,75 und x = ±0,5; so hoch liegt hier der Strohboden. */
export const PARCEL_FLOOR = 1.32;
export const parcelWagon: Look = {
  parts: {
    'päckchenwagen/kasten': (g) => {
      chassis(g);
      const y0 = 0.76, y1 = 1.27;
      soft(g, 1.56, y1 - y0, L5 - 0.24, 0, y0, 0, RED, shiny(0.35), 0.04);
      for (const s of [-1, 1]) {
        const x = s * 0.785;
        // Zuckerstangenstreifen
        for (let i = 0; i < 12; i++) g.box(0.012, 0.1, 0.19, x, y1 - 0.13, (i / 11 - 0.5) * (L5 - 0.62), CREAM, { rx: 0.5 });
        for (const z of [-1.7, -0.72, 0.72, 1.7]) {
          g.box(0.05, y1 - y0 - 0.02, 0.09, x + s * 0.017, y0 + 0.01, z, 0x8e2822);
          g.box(0.03, 0.06, 0.05, x + s * 0.045, 1.0, z, BRASS, shiny(1));
        }
        g.box(0.02, 0.035, L5 - 0.3, x, y1 - 0.02, 0, BRASS, shiny(0.8));
        text(g, 'PÄCKCHEN', x + s * 0.008, 0.95, 0, 0.145, (s * Math.PI) / 2, CREAM);
      }
      // Stirnwände mit Bogen und Laternenhalter
      for (const e of [1, -1]) {
        plan(g, 1.5, 0.08, 0.5, y1, RED, shiny(0.35), 0.03, 0.03, 0, 0, e * (H - 0.06));
        g.cyl(0.4, 0.4, 0.08, 0, 1.73, e * (H - 0.06), RED, shiny(0.35, { rx: Math.PI / 2, sz: 0.45 }), 16);
        g.box(1.51, 0.03, 0.1, 0, y1 + 0.48, e * (H - 0.06), BRASS, shiny(0.8));
        for (const s of [-1, 1]) {
          rod(g, [s * 0.7, y1, e * (H - 0.06)], [s * 0.7, 2.12, e * (H - 0.06)], 0.024, OAK);
          pearl(g, 0.045, s * 0.7, 2.14, e * (H - 0.06), BRASS, shiny(1));
        }
        // Stern
        for (let i = 0; i < 4; i++) g.box(0.05, 0.3, 0.02, 0, 1.52, e * (H - 0.005), 0xf0c437, { rz: (i * Math.PI) / 4 });
      }
      // Lichterketten unten am Kasten und über den Stirnwänden: Seitlich ragen die Päckchen über den Rand.
      const string = (at: (u: number) => readonly [number, number, number], n: number) => {
        for (let i = 0; i <= n; i++) {
          const [x, y, z] = at(i / n);
          pearl(g, 0.036, x, y - 0.035, z, [0xffc85a, 0xff5a3c, 0x6ad08a, 0x6ab0ff][i % 4]!, bulb(1.9));
          if (i < n) rod(g, [x, y, z], at((i + 1) / n), 0.007, 0x24352b);
        }
      };
      for (const s of [-1, 1]) {
        string((u) => [s * 0.81, 0.84 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.06, (u - 0.5) * 2 * (H - 0.2)], 12);
        string((u) => [(u - 0.5) * 1.4, 2.1 - Math.sin(u * Math.PI) * 0.12, s * (H - 0.06)], 5);
      }
      // Strohbett
      g.box(1.44, 0.05, L5 - 0.44, 0, PARCEL_FLOOR - 0.055, 0, 0xdcb765);
      for (let i = 0; i < 46; i++) g.box(0.02, 0.012, 0.24, (hash(i) - 0.5) * 1.42, PARCEL_FLOOR - 0.008 + (i % 2) * 0.0015, (hash(i + 90) - 0.5) * (L5 - 0.7), i % 2 ? 0xedcf86 : 0xc79f4c, { ry: hash(i + 40) * 3.1 });
    },
  },
  far: (g) => {
    farAxles(g, L5);
    g.box(1.56, 0.5, L5 - 0.2, 0, 0.77, 0, RED);
    g.box(1.44, 0.04, L5 - 0.4, 0, 1.27, 0, 0xdcb765);
    g.box(1.58, 0.08, L5 - 0.3, 0, 1.12, 0, CREAM);
    for (const e of [1, -1]) g.box(1.5, 0.52, 0.08, 0, 1.27, e * (H - 0.06), RED);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.box(0.07, 0.07, 0.07, s * 0.79, 0.78, (i / 6 - 0.5) * 4.4, 0xffc85a, bulb(1.9));
  },
  show: (r) => {
    r.put('päckchenwagen/kasten', r.body);
    axles(r);
  },
  pools: [{ z: 0, r: 3.2, power: 0.16, kind: 'warm' }],
};

/** Papier in Weiß, damit die Farbe erst beim Aufstellen dazukommt; Band und Schleife behalten ihre. Beide 1 breit, Boden auf 0. */
const giftHue = Array.from({ length: PLACES }, (_, n) => new THREE.Color().setHSL(HUES[(n * 3) % HUES.length]!, 0.6, 0.5));
/** Ein Päckchen des Kurzen Freitags. Wagen, Rampe und Bahnsteig zeigen dasselbe. */
export const showGift = (put: (name: string, at: THREE.Matrix4, color?: THREE.Color) => void, n: number, at: THREE.Matrix4): void => {
  put('freitag/papier', at, giftHue[n % PLACES]);
  put('freitag/band', at);
};
/** Der Päckchenwagen ohne die Päckchen der Simulation: Seine eigenen stehen fest auf acht Plätzen. */
export const fridayWagon: Look = {
  ...parcelWagon,
  parts: {
    'freitag/papier': (g) => soft(g, 0.62, 0.6, 0.62, 0, 0, 0, 0xffffff, {}, 0.02),
    'freitag/band': (g) => {
      g.box(0.13, 0.61, 0.635, 0, 0, 0, 0xf6e7bd);
      g.box(0.635, 0.61, 0.13, 0, 0, 0, 0xf6e7bd);
      for (const s of [-1, 1]) g.ball(0.11, s * 0.1, 0.66, 0, 0xf6e7bd, { sy: 0.6 }, 7);
    },
    'freitag/brief': (g) => {
      g.box(0.42, 0.28, 0.03, 0, 0, 0, 0xfbf6e8);
      for (const s of [-1, 1]) g.cyl(0.05, 0.05, 0.012, 0, 0.14, s * 0.02, 0xc23a35, { rx: Math.PI / 2 }, 9);
    },
    'freitag/sack': (g) => {
      lathe(g, [[0.3, 0], [0.36, 0.12], [0.33, 0.42], [0.14, 0.6], [0.2, 0.72], [0, 0.7]], 0, 0, 0, 0xb99a6b, {}, 12);
      g.box(0.26, 0.17, 0.02, 0.06, 0.5, 0.2, 0xfbf6e8, { rx: -0.5, rz: 0.3 });
    },
  },
  show: (r) => {
    parcelWagon.show(r);
    for (let n = 0; n < Math.round(r.fill * PLACES); n++) {
      const [x, y, z] = place(n), ry = (hash(n) - 0.5) * 0.3;
      r.put('freitag/papier', r.body, x, y, z, 0, ry, 0, 1, 1, 1, giftHue[n]);
      r.put('freitag/band', r.body, x, y, z, 0, ry);
    }
  },
};

/* -------------------------------------------------- Begleitwagen am Zugende */
const L34 = 3.4;
export const caboose: Look = (() => {
  const h = L34 / 2 - 0.1, Z = 1.06, W = 1.5, G = 0x2f6b4a;
  return {
    parts: {
      'schluss/kasten': (g) => {
        chassis(g, L34);
        deck(g, 0.8, L34);
        for (const s of [-1, 1]) {
          const x = s * (W / 2 - 0.025);
          g.box(0.05, 0.6, Z * 2, x, 0.8, 0, G, shiny(0.35));
          g.box(0.05, 0.14, Z * 2, x, 1.92, 0, G, shiny(0.35));
          for (const [z, w] of [[-Z + 0.13, 0.26], [0, 0.3], [Z - 0.13, 0.26]] as const) g.box(0.05, 0.54, w, x, 1.39, z, G, shiny(0.35));
          for (const z of [-0.47, 0.47]) {
            g.box(0.04, 0.03, 0.68, s * (W / 2 + 0.005), 1.39, z, CREAM);
            g.box(0.03, 0.54, 0.025, x, 1.39, z, CREAM);
            // Blumenkasten mit Tannengrün
            g.box(0.12, 0.09, 0.5, s * (W / 2 + 0.05), 1.27, z, OAK);
            for (let i = 0; i < 5; i++) pearl(g, 0.055, s * (W / 2 + 0.05), 1.38, z - 0.2 + i * 0.1, i % 2 ? 0x3a7a46 : 0xc22d2d);
          }
          for (let i = 0; i < 9; i++) g.box(0.008, 0.56, 0.014, s * (W / 2 + 0.003), 0.82, -Z + 0.12 + i * 0.235, 0x245a3f);
          text(g, 'FEIERABEND', s * (W / 2 + 0.008), 1.05, 0, 0.13, (s * Math.PI) / 2, CREAM);
          // Geländer der Plattformen
          for (const e of [1, -1]) {
            rod(g, [s * 0.72, 0.8, e * (h - 0.03)], [s * 0.72, 1.4, e * (h - 0.03)], 0.02, BRASS, shiny(1));
            rod(g, [s * 0.72, 1.4, e * (h - 0.03)], [s * 0.72, 1.4, e * Z], 0.018, BRASS, shiny(1));
            rod(g, [s * 0.72, 1.1, e * (h - 0.03)], [s * 0.72, 1.1, e * Z], 0.012, BRASS, shiny(1));
          }
          g.box(0.13, 0.19, 0.12, s * 0.6, 1.5, -h + 0.05, IRON);
          g.cyl(0.055, 0.055, 0.02, s * 0.6, 1.585, -h - 0.02, 0xff3a24, bulb(3, { rx: Math.PI / 2 }), 8);
        }
        for (const e of [1, -1]) {
          rod(g, [-0.72, 1.4, e * (h - 0.03)], [0.72, 1.4, e * (h - 0.03)], 0.018, BRASS, shiny(1));
          for (const x of [-0.45, 0.45]) rod(g, [x, 0.8, e * (h - 0.03)], [x, 1.4, e * (h - 0.03)], 0.012, BRASS, shiny(1));
          for (const s of [-1, 1]) g.box(0.44, 1.26, 0.05, s * 0.52, 0.8, e * (Z - 0.02), G, shiny(0.35));
          g.box(0.62, 0.3, 0.05, 0, 1.76, e * (Z - 0.02), G, shiny(0.35));
          g.box(0.56, 0.6, 0.03, 0, 0.8, e * (Z - 0.03), OAK);
          for (const s of [-1, 1]) rod(g, [s * 0.7, 1.4, e * (h - 0.04)], [s * 0.7, 2.08, e * (h - 0.04)], 0.02, BRASS, shiny(1));
        }
        vault(g, 1.66, 0.22, L34 - 0.16, 0.06, 2.06, 0, 0x59616a, shiny(0.2));
        // Ofenrohr mit Knick
        g.cyl(0.06, 0.06, 0.5, 0.42, 2.15, 0.45, IRON, shiny(0.4), 8);
        g.cone(0.12, 0.09, 0.42, 2.7, 0.45, IRON, {}, 8);
        // Schlitten auf dem Dach, für die letzte Meile
        for (const s of [-0.14, 0.14]) {
          rod(g, [-0.25 + s, 2.36, -0.95], [-0.25 + s, 2.36, 0.1], 0.02, RED);
          rod(g, [-0.25 + s, 2.36, 0.1], [-0.25 + s, 2.48, 0.24], 0.02, RED);
        }
        for (let i = 0; i < 4; i++) g.box(0.36, 0.02, 0.12, -0.25, 2.46, -0.85 + i * 0.26, OAK);
        g.box(0.3, 0.09, 0.03, -0.25, 2.37, -0.75, OAK);
        g.box(0.3, 0.09, 0.03, -0.25, 2.37, -0.1, OAK);
      },
      'schluss/raum': (g) => {
        g.box(W - 0.1, 0.03, Z * 2 - 0.08, 0, 0.8, 0, 0x7a5236, lit(0.5));
        g.box(W - 0.1, 0.03, Z * 2 - 0.08, 0, 2.02, 0, 0xf4dfb4, lit(0.75));
        for (const s of [-1, 1]) g.box(0.012, 0.56, Z * 2 - 0.08, s * (W / 2 - 0.06), 0.82, 0, 0xd8a468, lit(0.5));
        for (const e of [1, -1]) for (const s of [-1, 1]) g.box(0.42, 1.2, 0.012, s * 0.52, 0.82, e * (Z - 0.055), 0xd8a468, lit(0.5));
        // Kanonenofen, Tisch mit Karten, Ball in der Hängematte
        lathe(g, [[0.14, 0], [0.17, 0.1], [0.15, 0.4], [0.1, 0.46], [0.06, 0.48]], 0.42, 0.82, 0.45, IRON, shiny(0.4), 10);
        g.box(0.12, 0.09, 0.02, 0.42, 0.97, 0.285, 0xff8a2a, bulb(2));
        g.cyl(0.055, 0.055, 0.75, 0.42, 1.28, 0.45, IRON, {}, 7);
        g.box(0.5, 0.03, 0.42, -0.4, 1.28, 0.1, 0xc98f52, lit(0.5));
        for (let i = 0; i < 4; i++) g.box(0.07, 0.004, 0.1, -0.5 + i * 0.07, 1.312, 0.1 + (i % 2) * 0.08, 0xffffff, lit(0.8, { ry: i }));
        pearl(g, 0.055, 0, 1.96, 0, 0xffe2b0, bulb(2.4));
      },
      'schluss/haube': (g) => vault(g, 1.58, 0.2, L34 - 0.24, 0.07, 0, 0, 0xeaf1fa),
      'schluss/wart': (g) => {
        stander(g, 0, 0, 0, 0x27406a, 0xb5342f, 'schirm', 0, 0.12);
      },
      'schluss/laterne': (g) => {
        rod(g, [0, 0, 0], [0, -0.14, 0], 0.01, IRON);
        g.cyl(0.05, 0.06, 0.13, 0, -0.28, 0, 0xffb347, bulb(2.8), 8);
        g.cone(0.07, 0.06, 0, -0.16, 0, IRON, {}, 8);
      },
      'schluss/kartenspieler': (g) => sitter(g, 0, 0, 0, 0x4a7a52, 0x5a4a3c, 'hut'),
    },
    far: (g) => {
      farAxles(g, L34);
      g.box(1.5, 1.2, Z * 2, 0, 0.8, 0, G);
      for (const s of [-1, 1]) for (const z of [-0.47, 0.47]) g.box(0.03, 0.5, 0.62, s * 0.755, 1.4, z, 0xffbf74, lit(1));
      g.box(1.66, 0.2, L34 - 0.16, 0, 2.06, 0, 0x59616a);
      g.box(1.44, 0.05, L34 - 0.3, 0, 1.38, 0, BRASS);
      for (const s of [-1, 1]) g.box(0.12, 0.12, 0.05, s * 0.6, 1.52, -h, 0xff3a24, bulb(3));
    },
    show: (r) => {
      r.put('schluss/kasten', r.body);
      r.put('schluss/raum', r.body);
      axles(r);
      if (r.folk) {
        r.put('schluss/wart', r.body, -0.28, 0.8, -h + 0.28, 0, Math.PI + Math.sin(r.time * 0.25) * 0.3);
        r.put('schluss/laterne', r.body, 0.35, 1.38, -h - 0.06, Math.sin(r.time * 2.1) * 0.12 + Math.min(0.25, r.v * 0.03), 0, Math.sin(r.time * 1.7) * 0.1);
        r.put('schluss/kartenspieler', r.body, -0.42, 1.08, -0.32, 0, 0.1);
      }
      if (r.snow > 0.03) r.put('schluss/haube', r.body, 0, 2.03 + r.snow * 0.1);
      if (r.tick(1.5)) r.puff(0.42, 2.8, 0.45, 0.15, 0.86, 2.4, 0.7);
    },
    pools: [{ z: 0, r: 3, power: 0.34, kind: 'warm' }, { z: -2.4, r: 1.8, power: 0.45, kind: 'rot' }],
  };
})();

/* ------------------------------------------------------ Langer Samstag: Wagen */
const TIMBER = 0x8a4f2c;
const mark = (g: Geo, s: string, y: number, x = 0.72, c = CREAM): void => {
  for (const k of [-1, 1]) text(g, s, k * x, y, 0, 0.14, (k * Math.PI) / 2, c);
};
/** `i`-tes von `n` Stücken: wächst zuletzt, während sich die Ladung füllt */
const share = (fill: number, i: number, n: number): number => smooth(0, 1, fill * n - i);
const piece = (r: Ride, name: string, i: number, n: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1): void => {
  const k = share(r.fill, i, n);
  if (k > 0.01) r.put(name, r.body, x, y + (1 - k) * 0.5, z, rx, ry, rz, s * (0.6 + 0.4 * k));
};
const cargo = (name: Good, parts: Record<string, Draw>, load: (r: Ride) => void, far: Draw): Look => ({
  parts, far, pools: [],
  show: (r) => {
    r.put(`${name}/wagen`, r.body);
    axles(r);
    load(r);
  },
});

/* Holz: Rungenwagen mit Stämmen, die wie Streichhölzer rote Köpfe haben */
const LOGS = Array.from({ length: 15 }, (_, i) => {
  const row = i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : i < 14 ? 3 : 4, first = [0, 5, 9, 12, 14][row]!, n = 5 - row;
  return [((i - first) - (n - 1) / 2) * 0.29, 0.99 + row * 0.25] as const;
});
export const woodWagon = cargo('holz', {
  'holz/wagen': (g) => {
    chassis(g);
    deck(g, 0.84);
    for (const s of [-1, 1]) for (const z of [-1.75, -0.6, 0.6, 1.75]) {
      soft(g, 0.09, 1.0, 0.1, s * 0.755, 0.68, z, TIMBER, {}, 0.02);
      g.box(0.1, 0.05, 0.12, s * 0.755, 1.64, z, BRASS, shiny(0.8));
    }
    for (const z of [-1.4, 0, 1.4]) g.box(1.46, 0.06, 0.1, 0, 0.84, z, TIMBER);
    mark(g, 'HOLZ', 0.7, 0.792);
    fittings(g, 0.84);
  },
  'holz/stamm': (g) => {
    g.cyl(0.135, 0.135, 4.1, 0, -2.05, 0, GOODS.holz, { rx: Math.PI / 2 }, 9);
    g.cyl(0.115, 0.115, 0.02, 0, -0.01, -2.055, 0xf3dba0, { rx: Math.PI / 2 }, 9);
    g.ball(0.165, 0, 0, 2.1, 0xc0392f, { sz: 1.35 }, 8);
  },
}, (r) => LOGS.forEach(([x, y], i) => piece(r, 'holz/stamm', i, LOGS.length, x, y, 0, 0, i % 2 ? Math.PI : 0)), (g) => {
  farAxles(g, L5);
  g.box(1.56, 0.08, L5 - 0.2, 0, 0.77, 0, OAK);
  for (const s of [-1, 1]) for (const z of [-1.75, -0.6, 0.6, 1.75]) g.box(0.09, 1, 0.1, s * 0.755, 0.68, z, TIMBER);
});

/* Papier: Rollen quer in Mulden, die letzte wird gerade erst dick */
export const paperWagon = cargo('papier', {
  'papier/wagen': (g) => {
    chassis(g);
    deck(g, 0.84);
    for (const s of [-1, 1]) {
      g.box(0.06, 0.34, L5 - 0.3, s * 0.75, 0.84, 0, 0x44618a, shiny(0.35));
      g.box(0.07, 0.03, L5 - 0.28, s * 0.75, 1.17, 0, CREAM);
      for (let i = 0; i < 6; i++) g.box(0.03, 0.34, 0.06, s * 0.785, 0.84, (i / 5 - 0.5) * 4.3, 0x35506f);
    }
    for (const e of [1, -1]) g.box(1.5, 0.6, 0.06, 0, 0.84, e * (H - 0.06), 0x44618a, shiny(0.35));
    for (let i = 0; i <= 5; i++) profile(g, [[-0.12 + (i - 2.5) * 0.86, 0.84], [0.12 + (i - 2.5) * 0.86, 0.84], [(i - 2.5) * 0.86, 0.98]], 1.42, TIMBER, {}, 0);
    mark(g, 'PAPIER', 1.02, 0.803);
    fittings(g, 0.84);
  },
  'papier/rolle': (g) => {
    g.cyl(1, 1, 1.36, 0, -0.68, 0, GOODS.papier, { rz: Math.PI / 2 }, 18);
    for (const s of [-1, 1]) {
      for (const k of [0.88, 0.7, 0.5]) g.cyl(k, k, 0.006, s * (0.682 + (1 - k) * 0.018), -0.003, 0, k === 0.7 ? 0x9dbbe0 : 0xe6eefa, { rz: Math.PI / 2 }, 16);
      g.cyl(0.24, 0.24, 0.02, s * 0.694, -0.01, 0, 0xb98a56, { rz: Math.PI / 2 }, 8);
    }
    g.box(1.2, 0.02, 0.4, 0, 0.99, 0, 0x9dbbe0);
  },
}, (r) => {
  for (let i = 0; i < 5; i++) {
    const k = share(r.fill, i, 5), R = 0.12 + 0.3 * Math.sqrt(k);
    if (k > 0.01) r.put('papier/rolle', r.body, 0, 0.87 + R, (i - 2) * 0.86, i * 1.1, 0, 0, 1, R, R);
  }
}, (g) => {
  farAxles(g, L5);
  g.box(1.56, 0.36, L5 - 0.24, 0, 0.8, 0, 0x44618a);
});

/* Mehl: Kesselwagen wie eine Mehltüte, an der Seite zeigt ein Schauglas den Stand */
export const flourWagon = cargo('mehl', {
  'mehl/wagen': (g) => {
    chassis(g);
    deck(g, 0.8);
    const y = 1.5, R = 0.62, o = { rx: Math.PI / 2 };
    lathe(g, [[0, 0], [0.4, 0.03], [R - 0.06, 0.12], [R, 0.26], [R, 3.94], [R - 0.06, 4.08], [0.4, 4.17], [0, 4.2]], 0, y, -2.1, GOODS.mehl, shiny(0.35, o), 18);
    for (const z of [-1.5, 0, 1.5]) {
      g.add(hoop(), 0, y, z, R + 0.015, R + 0.015, 0.08, 0xc79a45, shiny(1));
      profile(g, [[z - 0.16, 0.8], [z + 0.16, 0.8], [z + 0.1, 1.05], [z - 0.1, 1.05]], 1.1, TIMBER, {}, 0.01);
    }
    // Domdeckel, Laufsteg, Leiter
    g.cyl(0.24, 0.26, 0.16, 0, y + R - 0.03, 0, GOODS.mehl, shiny(0.35), 14);
    g.cyl(0.27, 0.27, 0.04, 0, y + R + 0.13, 0, BRASS, shiny(1), 14);
    g.box(0.05, 0.06, 0.3, 0.2, y + R + 0.17, 0, RED);
    for (const s of [-1, 1]) {
      g.box(0.2, 0.025, 3.2, s * 0.32, y + R - 0.02, 0, 0x8d9298);
      for (const x of [0, 0.2]) rod(g, [s * 0.72, 0.8, 1.9 + x], [s * 0.36, y + R, 1.9 + x], 0.014, IRON);
      for (let i = 0; i < 5; i++) {
        const u = (i + 0.5) / 5, xx = s * (0.72 - 0.36 * u), yy = 0.8 + (y + R - 0.8) * u;
        rod(g, [xx, yy, 1.9], [xx, yy, 2.1], 0.012, IRON);
      }
      // Schauglas: dunkler Schacht in Messing, das Mehl darin ist ein eigenes Teil
      soft(g, 0.07, 0.86, 0.3, s * (R + 0.005), y - 0.43, 0.75, BRASS, shiny(1), 0.03);
      g.box(0.02, 0.74, 0.18, s * (R + 0.036), y - 0.37, 0.75, 0x3a4450);
      for (let i = 0; i < 5; i++) g.box(0.02, 0.012, 0.05, s * (R + 0.05), y - 0.33 + i * 0.165, 0.87, 0x17181b);
      text(g, 'MEHL', s * (R + 0.02), y, -0.75, 0.3, (s * Math.PI) / 2, 0x7a4a26);
      rim(g, 0.07, 0.02, s * 0.45, 0.62, 0.3, RED, { rx: Math.PI / 2 });
    }
    fittings(g, 0.8);
  },
  'mehl/stand': (g) => {
    for (const s of [-1, 1]) g.box(0.012, 1, 0.17, s * 0.668, 0, 0.75, 0xffffff, lit(0.5));
  },
}, (r) => r.put('mehl/stand', r.body, 0, 1.13, 0, 0, 0, 0, 1, 0.02 + 0.72 * r.fill, 1), (g) => {
  farAxles(g, L5);
  g.cyl(0.62, 0.62, 4.1, 0, 1.5 - 2.05, 0, GOODS.mehl, { rx: Math.PI / 2 }, 12);
  for (const z of [-1.5, 0, 1.5]) g.cyl(0.64, 0.64, 0.08, 0, 1.46, z, 0xc79a45, { rx: Math.PI / 2 }, 12);
  g.cyl(0.25, 0.25, 0.22, 0, 2.08, 0, BRASS, {}, 8);
});
function hoop(): THREE.BufferGeometry {
  return once('reif18', () => new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(Math.PI / 2));
}

/* Glas: Christbaumkugeln in Etageren mit Stroh */
const BALLS = Array.from({ length: 24 }, (_, i) => {
  const tier = Math.floor(i / 12), k = i % 12;
  return [((k % 2) - 0.5) * 0.7, 1.09 + tier * 0.56, (Math.floor(k / 2) - 2.5) * 0.72] as const;
});
export const glassWagon = cargo('glas', {
  'glas/wagen': (g) => {
    chassis(g);
    deck(g, 0.84);
    for (const [y, t] of [[0.84, 0], [1.4, 1]] as const) {
      if (t) g.box(1.46, 0.045, L5 - 0.4, 0, y - 0.045, 0, 0xc98f52);
      g.box(1.4, 0.05, L5 - 0.5, 0, y, 0, 0xdcb765);
      for (let i = 0; i < 26; i++) g.box(0.02, 0.012, 0.22, (hash(i + t * 50) - 0.5) * 1.36, y + 0.048, (hash(i + 70 + t * 50) - 0.5) * 4.3, 0xedcf86, { ry: hash(i + 9) * 3 });
      for (const s of [-1, 1]) for (const k of [0.1, 0.26]) g.box(0.03, 0.05, L5 - 0.36, s * 0.745, y + k, 0, 0xc98f52);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.box(0.06, 1.16, 0.06, s * 0.75, 0.84, (i / 6 - 0.5) * 4.6, 0x8a5a34);
    for (const e of [1, -1]) {
      g.box(1.5, 0.05, 0.05, 0, 1.96, e * 2.3, 0x8a5a34);
      for (const y of [0.95, 1.2, 1.5, 1.75]) g.box(1.46, 0.09, 0.03, 0, y, e * 2.31, 0xc98f52);
      // Vorsicht, zerbrechlich: ein gemaltes Glas
      g.box(0.36, 0.36, 0.02, 0, 1.26, e * 2.34, 0xf7f0dc);
      g.cone(0.1, -0.14, 0, 1.44, e * 2.352, RED, { sz: 0.1 }, 8);
      g.box(0.02, 0.1, 0.012, 0, 1.32, e * 2.352, RED);
      g.box(0.12, 0.02, 0.012, 0, 1.31, e * 2.352, RED);
    }
    mark(g, 'GLAS', 0.7, 0.792);
  },
  'glas/kugel': (g) => {
    g.ball(0.235, 0, 0, 0, GOODS.glas, shiny(0.5), 12);
    g.cyl(0.05, 0.06, 0.06, 0, 0.215, 0, BRASS, shiny(1), 8);
    rim(g, 0.032, 0.009, 0, 0.3, 0, BRASS, shiny(1));
    rim(g, 0.2, 0.012, 0, 0.1, 0, 0xf4f1ea, { rx: Math.PI / 2 });
  },
}, (r) => BALLS.forEach(([x, y, z], i) => piece(r, 'glas/kugel', i, BALLS.length, x, y, z, 0.2 * Math.sin(i * 2), i, 0.2 * Math.cos(i * 3))), (g) => {
  farAxles(g, L5);
  for (const y of [0.8, 1.36]) g.box(1.46, 0.09, L5 - 0.4, 0, y, 0, 0xdcb765);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.07, 1.16, 0.07, s * 0.74, 0.84, (i / 3 - 0.5) * 4.6, 0x8a5a34);
});

/* Salz: Muldenwagen, der Berg steigt aus der Mulde */
export const saltWagon = cargo('salz', {
  'salz/wagen': (g) => {
    chassis(g);
    // Schräge Wände, innen hohl
    const c = 0x5f7078, y0 = 0.82, y1 = 1.52;
    g.box(1.1, 0.05, L5 - 0.9, 0, y0, 0, 0x4d5c63);
    for (const s of [-1, 1]) {
      g.box(0.05, 0.74, L5 - 0.5, s * 0.65, y0, 0, c, shiny(0.35, { rz: -s * 0.27 }));
      g.box(0.09, 0.05, L5 - 0.32, s * 0.755, y1, 0, 0x7d8f97, shiny(0.5));
      for (let i = 0; i < 6; i++) g.box(0.05, 0.72, 0.06, s * 0.69, y0, (i / 5 - 0.5) * 4.1, 0x4d5c63, { rz: -s * 0.27 });
      text(g, 'SALZ', s * 0.745, 1.24, 0, 0.26, (s * Math.PI) / 2, 0xf7c9d0);
      for (const z of [-1.1, 1.1]) g.box(0.03, 0.28, 0.4, s * 0.62, 0.66, z, 0x4d5c63, { rz: -s * 0.6 });
    }
    for (const e of [1, -1]) {
      g.box(1.42, 0.76, 0.05, 0, y0, e * (H - 0.22), c, shiny(0.35, { rx: e * 0.22 }));
      g.box(1.56, 0.05, 0.09, 0, y1, e * (H - 0.12), 0x7d8f97, shiny(0.5));
    }
    fittings(g, 0.86);
  },
  'salz/berg': (g) => {
    // Oberfläche einer Schüttung: flacher Rand, drei Kuppen
    const nx = 8, nz = 20, q = (a: number, b: number) => {
      const x = (a / nx - 0.5) * 2, z = (b / nz - 0.5) * 2, e = (1 - x * x) * (1 - z ** 6);
      return [x * 0.66, e * (0.42 + 0.14 * Math.sin(z * 7.4) + 0.05 * Math.sin(a * 2.3 + b * 1.7)), z * 2.06] as const;
    };
    const pos: number[] = [];
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) pos.push(...q(a, b), ...q(a, b + 1), ...q(a + 1, b + 1), ...q(a, b), ...q(a + 1, b + 1), ...q(a + 1, b));
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    m.computeVertexNormals();
    g.add(m, 0, 0, 0, 1, 1, 1, GOODS.salz);
    for (let i = 0; i < 16; i++) {
      const x = (hash(i) - 0.5) * 0.8, z = (hash(i + 30) - 0.5) * 3.4;
      g.box(0.09, 0.09, 0.09, x, 0.36 * (1 - (x / 0.66) ** 2), z, i % 2 ? 0xf7c9d0 : 0xd9808f, shiny(0.4, { ry: i, rx: i * 0.7 }));
    }
    g.box(1.3, 0.02, 4.1, 0, -0.02, 0, GOODS.salz);
  },
}, (r) => {
  if (r.fill < 0.02) return;
  // Die Mulde wird nach oben breiter, der Kegel mit der Füllung steiler
  const w = 0.8 + 0.22 * Math.min(1, r.fill * 1.2);
  r.put('salz/berg', r.body, 0, 0.88 + 0.62 * r.fill, 0, 0, 0, 0, w, 0.25 + 0.75 * r.fill, w);
}, (g) => {
  farAxles(g, L5);
  profile(g, [[-2.1, 0.82], [2.1, 0.82], [2.35, 1.5], [-2.35, 1.5]], 1.5, 0x5f7078, {}, 0);
});

/** Ladung der Fernfassung: Teil und Höhe des Ladebodens; wird mit dem Füllstand in der Höhe gestaucht. */
export const FAR_FLOOR = 0.88;
export const FAR_LOADS: Readonly<Record<string, Draw>> = {
  'holz/fern': (g) => {
    g.box(1.4, 0.7, 4.1, 0, 0, 0, GOODS.holz);
    g.box(0.7, 0.35, 4.1, 0, 0.7, 0, GOODS.holz);
    for (const e of [1, -1]) g.box(1.3, 0.6, 0.1, 0, 0.05, e * 2.08, 0xc0392f);
  },
  'papier/fern': (g) => {
    for (let i = 0; i < 5; i++) g.cyl(0.42, 0.42, 1.36, 0, 0.42 - 0.68, (i - 2) * 0.86, GOODS.papier, { rz: Math.PI / 2 }, 8);
  },
  'glas/fern': (g) => {
    for (const y of [0.1, 0.66]) for (let i = 0; i < 6; i++) for (const s of [-1, 1]) pearl(g, 0.25, s * 0.35, y + 0.14, (i - 2.5) * 0.72, GOODS.glas);
  },
  'freitags/fern': (g) => { for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(0.62, 0.6, 0.62, s * 0.36, 0, i - 1.5, [0xc23a35, 0x3f8f5a, 0x3f74b5, 0xd9a441][(i + (s > 0 ? 2 : 0)) % 4]!); },
  'salz/fern': (g) => g.cyl(0.35, 0.72, 0.5, 0, 0, 0, GOODS.salz, { sz: 2.8 }, 8),
};

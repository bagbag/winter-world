import type { Geo } from '../geo.ts';
import { bogie, bulb, lathe, lit, loft, pearl, plan, profile, RAIL, rim, rod, shiny, sitter, soft, text, vault, type Draw } from './kit.ts';
import { BASE, PIVOT, PLATE, guests, onion, plate, running, under } from './coaches.ts';
import { brummerStil, coachCabin } from '../cabin/coach.ts';
import type { Look } from './types.ts';

/* Lokomotiven ohne Dampf und der Schienenbus. Kein Fahrdraht auf dem Tisch: Die eine hat einen Akku, die andere einen Aufziehschlüssel. */
const BRASS = 0xdba94a, STEEL = 0xb9bfc6, DARK = 0x2b2d31;
/** Laterne am Fahrzeugende `e`: weiß, rot oder (null) als dunkles Glas, das ein eigenes Teil erhellt */
const lantern = (g: Geo, x: number, y: number, z: number, e: number, white: boolean | null = true, r = 0.1): void => {
  g.cyl(r * 1.25, r * 1.35, 0.09, x, y - 0.045, z, DARK, shiny(0.4, { rx: (e * Math.PI) / 2 }), 10);
  rim(g, r * 1.15, 0.016, x, y, z + e * 0.045, STEEL, shiny(1));
  g.cyl(r, r, 0.02, x, y - 0.01, z + e * 0.05, white === null ? 0x6b6f74 : white ? 0xfff0c8 : 0xff3a24, white === null ? { rx: Math.PI / 2 } : bulb(white ? 3.2 : 2.6, { rx: Math.PI / 2 }), 10);
};
const wiper = (g: Geo, x: number, y: number, z: number, e: number): void => void rod(g, [x, y, z], [x + 0.12, y + 0.24, z - e * 0.01], 0.01, 0x17181b);
/** Führerpult mit Hebeln, Uhr und einem Becher; Schauseite nach −z, der Bug liegt bei +z. */
const desk = (g: Geo, y: number, z: number, w: number): void => {
  profile(g, [[z - 0.16, y], [z + 0.1, y], [z + 0.1, y + 0.1], [z - 0.16, y + 0.03]], w, 0x6b4a34, lit(0.35), 0.01);
  for (const [x, c] of [[-0.3, 0xfff6e0], [-0.12, 0xfff6e0], [0.06, 0xfff6e0]] as const) {
    g.cyl(0.065, 0.065, 0.02, x, y + 0.08, z - 0.03, BRASS, shiny(1, { rx: -0.25 }), 12);
    g.cyl(0.052, 0.052, 0.01, x, y + 0.097, z - 0.033, c, lit(1.1, { rx: -0.25 }), 12);
    g.box(0.01, 0.006, 0.045, x + 0.008, y + 0.105, z - 0.025, 0xc22d2d, { ry: x * 5 + 0.6 });
  }
  rod(g, [0.24, y + 0.06, z - 0.03], [0.28, y + 0.24, z - 0.1], 0.014, STEEL, shiny(1));
  pearl(g, 0.035, 0.28, y + 0.25, z - 0.1, 0xc22d2d, lit(0.4));
  g.cyl(0.04, 0.035, 0.09, 0.42, y + 0.06, z, 0x3f74b5, lit(0.4), 8);
};
const cabRoom = (g: Geo, w: number, l: number, y0: number, y1: number, z: number, wall: number): void => {
  g.box(w - 0.11, 0.03, l, 0, y0, z, 0x5a4a3c, lit(0.4));
  g.box(w - 0.11, 0.03, l, 0, y1 - 0.05, z, 0xf0dcb4, lit(0.75));
  for (const s of [-1, 1]) g.box(0.012, 0.56, l, s * (w / 2 - 0.055), y0, z, wall, lit(0.45));
  pearl(g, 0.05, 0, y1 - 0.1, z, 0xffe2b0, bulb(2.4));
};

/* ----------------------------------------------- Päckchenzug und Kurzer Freitag: die Aufziehlok */
const CREAM = 0xf0e3c6;
const KEY_Z = -1.95;
/** Dieselbe Lok in zwei Anstrichen: `G` Farbe, `GD` dunkler für die Schlitze */
const windup = (kasten: string, G: number, GD: number, name: string, size: number, number: string): Look => ({
  parts: {
    [kasten]: (g) => {
      const L = 5.6, h = L / 2 - 0.1, C = 1.02;
      plan(g, 1.56, L - 0.2, 0.16, 0.72, 0xb3322a, shiny(0.35), 0.1, 0.1, 0);
      // Vorbauten mit Lüftungsschlitzen, Handlauf und Scheinwerfern
      for (const e of [1, -1]) {
        loft(g, e > 0 ? [{ z: h - 0.02, w: 1.24, y0: 0.86, y1: 1.52, r: 0.45 }, { z: h - 0.16, w: 1.4, y0: 0.86, y1: 1.64, r: 0.4 }, { z: C, w: 1.42, y0: 0.86, y1: 1.68, r: 0.4 }] : [{ z: -C, w: 1.42, y0: 0.86, y1: 1.68, r: 0.4 }, { z: -h + 0.16, w: 1.4, y0: 0.86, y1: 1.64, r: 0.4 }, { z: -h + 0.02, w: 1.24, y0: 0.86, y1: 1.52, r: 0.45 }], G, shiny(0.4));
        for (const s of [-1, 1]) {
          for (let i = 0; i < 5; i++) g.box(0.012, 0.3, 0.05, s * 0.708, 1.0, e * (1.3 + i * 0.15), GD);
          rod(g, [s * 0.78, 1.3, e * (h - 0.12)], [s * 0.78, 1.3, e * (C + 0.1)], 0.014, BRASS, shiny(1));
          for (const z of [h - 0.12, C + 0.6, C + 0.1]) rod(g, [s * 0.78, 0.88, e * z], [s * 0.78, 1.3, e * z], 0.012, BRASS, shiny(1));
          lantern(g, s * 0.42, 1.14, e * (h + 0.02), e, e > 0);
          g.box(0.26, 0.03, 0.3, s * 0.72, 0.48, e * 2.35, 0x4a4e55);
        }
        if (e > 0) lantern(g, 0, 1.4, h + 0.0, 1);
        for (const y of [0.98]) g.box(1.3, 0.025, 0.02, 0, y, e * (h - 0.01), BRASS, shiny(0.8));
      }
      // Schleife auf der Haube: Diese Lok ist selbst ein Geschenk.
      g.box(1.44, 0.02, 0.16, 0, 1.672, 1.65, 0xc22d2d);
      for (const s of [-1, 1]) {
        g.box(0.02, 0.66, 0.16, s * 0.715, 0.9, 1.65, 0xc22d2d);
        g.ball(0.17, s * 0.16, 1.78, 1.65, 0xc22d2d, { sx: 1.25, sy: 0.7, sz: 0.75, rz: s * 0.35 }, 9);
        g.box(0.09, 0.02, 0.36, s * 0.1, 1.69, 1.85, 0xc22d2d, { ry: s * 0.35 });
      }
      pearl(g, 0.075, 0, 1.76, 1.65, 0xa3231f);
      // Führerhaus: Pfosten statt Wand, wo Fenster sind
      for (const s of [-1, 1]) {
        g.box(0.05, 0.88, C * 2, s * 0.755, 0.88, 0, G, shiny(0.4));
        for (const z of [-C + 0.06, 0, C - 0.06]) g.box(0.05, 0.5, 0.12, s * 0.755, 1.72, z, G, shiny(0.4));
        g.box(0.055, 0.1, C * 2, s * 0.755, 2.18, 0, G, shiny(0.4));
        // Die Leiste umgreift die Wand: innen, oben und an den Enden steht sie über.
        g.box(0.066, 0.03, C * 2 + 0.02, s * 0.757, 1.735, 0, BRASS, shiny(1));
        g.box(0.012, 0.022, C * 2 - 0.1, s * 0.783, 1.0, 0, CREAM);
        text(g, name, s * 0.785, 1.36, 0, size, (s * Math.PI) / 2, CREAM);
        text(g, number, s * 0.785, 1.14, 0, 0.1, (s * Math.PI) / 2, BRASS, shiny(0.6));
      }
      for (const e of [1, -1]) {
        for (const x of [-0.7, 0, 0.7]) g.box(x ? 0.12 : 0.08, 0.5, 0.05, x, 1.7, e * (C - 0.02), G, shiny(0.4));
        g.box(1.5, 0.12, 0.05, 0, 2.16, e * (C - 0.02), G, shiny(0.4));
        // Bis zum Boden: Hinter der runden Haube bliebe sonst neben der Täfelung ein Spalt nach draußen.
        g.box(1.5, 0.86, 0.05, 0, 0.88, e * (C - 0.02), G, shiny(0.4));
        for (const x of [-0.5, 0.2]) wiper(g, x, 1.76, e * (C + 0.02), e);
      }
      plan(g, 1.68, C * 2 + 0.3, 0.16, 2.26, 0x4b555c, shiny(0.3), 0.18, 0.18, 0, 0.06);
      g.cyl(0.09, 0.11, 0.12, 0.4, 2.42, 0.5, 0xffa22a, bulb(1.2), 9);
      for (const s of [-0.09, 0.09]) lathe(g, [[0.02, 0], [0.025, 0.2], [0.06, 0.28]], s - 0.35, 2.47, 0.7, BRASS, shiny(1, { rx: Math.PI / 2 }), 8);
      under(g, L, { frame: DARK });
    },
    'elok/innen': (g) => {
      cabRoom(g, 1.5, 1.96, 0.96, 2.27, 0, 0xc78a4c);
      desk(g, 1.62, 0.78, 1.2);
    },
    'elok/schlüssel': (g) => {
      // Aufziehschlüssel, ohne den kein Spielzeug fährt
      g.cyl(0.055, 0.055, 0.3, 0, 0, 0, BRASS, shiny(1), 8);
      g.cyl(0.13, 0.15, 0.05, 0, 0, 0, STEEL, shiny(0.8), 10);
      g.box(0.05, 0.14, 0.12, 0, 0.26, 0, BRASS, shiny(1));
      for (const s of [-1, 1]) rim(g, 0.15, 0.045, 0, 0.42, s * 0.16, BRASS, shiny(1, { ry: Math.PI / 2 }));
    },
    'elok/haube': (g) => plan(g, 1.6, 2.2, 0.16, 0, 0xeaf1fa, {}, 0.18, 0.18, 0, 0.06),
    'elok/drehgestell': bogie(BASE, 0x3b3f46),
    'elok/fahrer': (g) => sitter(g, 0, 0, 0, 0xb5342f, 0x2f6b4a, 'mütze'),
  },
  far: (g) => {
    g.box(1.56, 0.16, 5.4, 0, 0.72, 0, 0xb3322a);
    for (const e of [1, -1]) {
      g.box(1.4, 0.78, 1.7, 0, 0.86, e * 1.85, G);
      for (const s of [-1, 1]) g.box(0.2, 0.2, 0.06, s * 0.42, 1.04, e * 2.72, e > 0 ? 0xfff0c8 : 0xff3a24, bulb(3));
      g.box(1.3, 0.3, 1.2, 0, RAIL, e * 1.68, DARK);
    }
    g.box(1.56, 0.84, 2.04, 0, 0.88, 0, G);
    g.box(1.5, 0.5, 1.98, 0, 1.7, 0, 0xffbf74, lit(0.95));
    g.box(1.68, 0.16, 2.3, 0, 2.2, 0, 0x4b555c);
    g.box(1.46, 0.08, 0.2, 0, 1.63, 1.65, 0xc22d2d);
    g.box(0.06, 0.34, 0.5, 0, 1.75, KEY_Z, BRASS);
  },
  show: (r) => {
    r.put(kasten, r.body);
    r.put('elok/innen', r.body);
    r.put('elok/schlüssel', r.body, 0, 1.66, KEY_Z, 0, r.way * 0.35);
    running(r, 'elok/drehgestell');
    if (r.folk) r.put('elok/fahrer', r.body, -0.42, 1.26, 0.25, 0, r.v < 0.1 ? -1.1 : Math.sin(r.time * 0.3) * 0.2);
    if (r.snow > 0.03) r.put('elok/haube', r.body, 0, 2.27 + r.snow * 0.09, 0);
  },
  pools: [{ z: 5.2, r: 5.2, power: 0.85, kind: 'vorn' }, { z: 0, r: 3.2, power: 0.3, kind: 'warm' }],
  eye: { x: 0.36, y: 2.03, z: 0.42 },
  winke: { x: -0.78, y: 1.8, z: 0.5 },
});
export const parcelLoco = windup('elok/kasten', 0x2f7550, 0x245a3f, 'PÄCKCHENZUG', 0.14, 'E-24');
export const fridayLoco = windup('freitag/kasten', 0x33638f, 0x264b6d, 'KURZER FREITAG', 0.12, 'F-5');

/* ---------------------------------------------------------- Roter Brummer */
const RL = 7.2, RR = 0.42;
export const railbus: Look = (() => {
  const R = 0xc0392f, C = 0xf3e6c9, h = RL / 2 - 0.1, L = h * 2, SILL = 1.4, TOP = 2.02, W = 1.6;
  const wins = Array.from({ length: 6 }, (_, i) => ({ z: (i - 2.5) * 0.86, w: 0.72 }));
  const seats = wins.flatMap((b, i) => [-1, 1].map((s) => [s * 0.42, b.z, i < 3 ? 0 : Math.PI] as const));
  return {
    parts: {
      'brummer/kasten': (g) => {
        plan(g, W, L, SILL - 0.7, 0.7, R, shiny(0.45), RR, RR, 0.05);
        plan(g, W + 0.012, L + 0.012, 0.13, 1.2, C, shiny(0.45), RR, RR, 0.05);
        plan(g, W, L, 0.14, TOP, C, shiny(0.45), RR, RR, 0.05);
        // Fensterpfosten, vorn und hinten im Bogen
        const cuts = [-h + RR + 0.02, ...wins.flatMap((b) => [b.z - b.w / 2, b.z + b.w / 2]), h - RR - 0.02];
        for (let i = 0; i < cuts.length; i += 2) for (const s of [-1, 1]) g.box(0.05, TOP - SILL + 0.01, cuts[i + 1]! - cuts[i]!, s * (W / 2 - 0.025), SILL, (cuts[i]! + cuts[i + 1]!) / 2, C, shiny(0.45));
        for (const e of [1, -1]) for (const s of [-1, 1]) {
          g.box(0.06, TOP - SILL + 0.01, 0.05, s * (W / 2 - RR * 0.32), SILL, e * (h - RR * 0.32), C, shiny(0.45, { ry: s * e * 0.78 }));
          g.box(0.05, TOP - SILL + 0.01, 0.05, s * 0.17, SILL, e * (h - 0.025), C, shiny(0.45));
          wiper(g, s * 0.34, SILL + 0.02, e * (h + 0.012), e);
          lantern(g, s * 0.5, 1.0, e * (h - 0.06), e, e > 0, 0.1);
          lantern(g, s * 0.5, 0.82, e * (h - 0.06), e, false, 0.035);
          // Türen mit Trittstufen
          const z = e * (h - 0.72);
          for (const k of [-0.2, 0.2]) g.box(0.014, TOP - 0.76, 0.02, s * (W / 2 + 0.002), 0.74, z + k, 0x7a221d);
          rod(g, [s * (W / 2 + 0.03), 1.0, z - 0.26 * e], [s * (W / 2 + 0.03), 1.6, z - 0.26 * e], 0.012, STEEL, shiny(1));
          g.box(0.14, 0.03, 0.4, s * 0.76, 0.5, z, 0x4a4e55);
        }
        // Zugzielanzeige und breites Lächeln unter den Scheiben
        for (const e of [1, -1]) {
          soft(g, 0.8, 0.178, 0.05, 0, TOP - 0.008, e * (h + 0.01), DARK, {}, 0.02);
          text(g, 'BRUMMER', 0, TOP + 0.085, e * (h + 0.038), 0.095, e > 0 ? 0 : Math.PI, 0xffd27a, bulb(1.2));
          for (let i = -4; i <= 4; i++) g.box(0.09, 0.03, 0.02, i * 0.084, 0.86 + i * i * 0.0055, e * (h + 0.006), STEEL, shiny(1, { rz: i * 0.13 }));
        }
        for (const s of [-1, 1]) {
          text(g, 'ROTER BRUMMER', s * (W / 2 + 0.008), 0.98, 0, 0.15, (s * Math.PI) / 2, C);
          for (const b of wins) g.box(0.03, 0.03, b.w + 0.02, s * (W / 2 + 0.002), SILL, b.z, STEEL, shiny(1));
        }
        // Dachgepäck, Hupe, Auspuff
        for (const s of [-1, 1]) rod(g, [s * 0.5, 2.5, -1.9], [s * 0.5, 2.5, 0.3], 0.018, STEEL, shiny(1));
        for (const z of [-1.9, -0.8, 0.3]) rod(g, [-0.5, 2.5, z], [0.5, 2.5, z], 0.018, STEEL, shiny(1));
        for (const z of [-1.9, -0.8, 0.3]) for (const s of [-1, 1]) rod(g, [s * 0.5, 2.36, z], [s * 0.5, 2.5, z], 0.016, STEEL);
        soft(g, 0.42, 0.26, 0.6, -0.2, 2.52, -1.4, 0x7a4a26, shiny(0.2));
        soft(g, 0.36, 0.2, 0.46, 0.24, 2.52, -1.3, 0x3f74b5, shiny(0.2));
        g.box(0.44, 0.03, 0.06, -0.2, 2.785, -1.4, BRASS);
        for (let i = 0; i < 3; i++) g.cone(0.24 - i * 0.05, 0.42, 0, 2.62 - 0.21, -0.65 + i * 0.3, 0x28583a, { rx: Math.PI / 2 }, 9);
        g.cyl(0.05, 0.05, 0.2, 0.55, 2.34, 2.2, DARK, {}, 7);
        for (const s of [-0.1, 0.1]) lathe(g, [[0.02, 0], [0.025, 0.2], [0.065, 0.3]], s - 0.3, 2.47, 2.5, BRASS, shiny(1, { rx: Math.PI / 2 }), 8);
        under(g, RL, { frame: DARK });
      },
      'brummer/dach': (g) => plan(g, W + 0.02, L, 0.26, TOP + 0.13, 0xb9b3a4, shiny(0.4), RR, RR, 0, 0.12),
      'brummer/raum': (g) => {
        plan(g, W - 0.12, L - 0.12, 0.03, 0.78, 0x5f6a72, lit(0.5), RR - 0.05, RR - 0.05, 0);
        plan(g, W - 0.12, L - 0.12, 0.03, TOP + 0.09, 0xf4dfb4, lit(0.75), RR - 0.05, RR - 0.05, 0);
        for (const s of [-1, 1]) g.box(0.012, 0.6, L - 1, s * (W / 2 - 0.062), 0.8, 0, 0xc98f52, lit(0.5));
        for (const [x, z, ry] of seats) g.at(x, 0.8, z, ry, () => {
          soft(g, 0.5, 0.28, 0.36, 0, 0.02, 0.02, 0xb5453a, lit(0.45), 0.04);
          soft(g, 0.5, 0.6, 0.08, 0, 0.2, -0.19, 0xb5453a, lit(0.45), 0.04);
        });
        for (const e of [1, -1]) g.at(0, 0, 0, e > 0 ? 0 : Math.PI, () => desk(g, 1.3, h - 0.24, 1.0));
        for (let i = 0; i < 5; i++) pearl(g, 0.05, 0, TOP + 0.05, (i - 2) * 1.3, 0xffe2b0, bulb(2.4));
      },
      'brummer/drehgestell': bogie(BASE, 0x3b3f46),
      'brummer/haube': (g) => plan(g, W - 0.12, L - 0.16, 0.24, 0, 0xeaf1fa, {}, RR - 0.06, RR - 0.06, 0, 0.11),
      'brummer/fahrer': (g) => sitter(g, 0, 0, 0, 0x27406a, 0xb5342f, 'schirm'),
    },
    far: (g) => {
      plan(g, W, L, 0.7, 0.7, R, {}, RR, RR, 0);
      plan(g, W + 0.01, L + 0.01, 0.13, 1.2, C, {}, RR, RR, 0);
      plan(g, W - 0.06, L - 0.06, TOP - SILL, SILL, 0xffbf74, lit(0.95), RR, RR, 0);
      for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) g.box(0.04, TOP - SILL, 0.14, s * (W / 2 - 0.02), SILL, (i / 6 - 0.5) * 5.2, C);
      plan(g, W, L, 0.36, TOP, 0xb9b3a4, {}, RR, RR, 0);
      g.box(0.9, 0.24, 1.7, 0, 2.44, -0.9, 0x5a5236);
      for (const e of [1, -1]) {
        g.box(1.3, 0.3, 1.2, 0, RAIL, e * PIVOT * RL, DARK);
        for (const s of [-1, 1]) g.box(0.2, 0.2, 0.06, s * 0.5, 0.9, e * (h - 0.02), e > 0 ? 0xfff0c8 : 0xff3a24, bulb(3));
      }
    },
    show: (r) => {
      // Der Brummer brummt: Im Stand zittert der ganze Kasten ein wenig.
      const y = r.ridden ? 0 : r.v < 0.1 ? Math.sin(r.time * 38) * 0.0025 : Math.sin(r.way * 2.4) * 0.006;
      r.put('brummer/kasten', r.body, 0, y);
      r.put('brummer/dach', r.body, 0, y);
      r.put('brummer/raum', r.body, 0, y);
      running(r, 'brummer/drehgestell');
      guests(r, seats, 0.6, 1.12);
      if (r.folk) r.put('brummer/fahrer', r.body, -0.3, 1.1, h - 0.62, 0, Math.sin(r.time * 0.35) * 0.2);
      if (r.snow > 0.03) r.put('brummer/haube', r.body, 0, TOP + 0.15 + r.snow * 0.1);
      if (r.tick(r.v > 0.3 ? 5 : 2)) r.puff(0.55, 2.58, 2.2, 0.12, 0.62, 1.4, 0.7);
    },
    pools: [{ z: 6, r: 5.5, power: 0.9, kind: 'vorn' }, { z: 0, r: 4.6, power: 0.4, kind: 'warm' }, { z: -4, r: 1.8, power: 0.35, kind: 'rot' }],
    seats: { at: seats, y: 1.12 },
    cabin: coachCabin({ half: h, round: RR, windows: wins, seats, door: h - 0.72 }, brummerStil((g) => desk(g, 1.3, h - 0.24, 1.0))),
    eye: { x: 0.26, y: 1.84, z: h - 0.52 },
    winke: { x: -W / 2, y: SILL + 0.08, z: h - 0.72 },
  };
})();

/* -------------------------------------------- Tellerrand-Express: Triebkopf */
const EL = 6.4;
export const plateLoco: Look = (() => {
  const h = EL / 2 - 0.1, W0 = PLATE.low, B = PLATE.band, W = 1.58;
  const FRONT = 1.72, BACK = 0.5; // Führerraum zwischen Bug und Maschinenraum
  return {
    parts: {
      'triebkopf/kasten': (g) => {
        // Nase und Maschinenraum aus einem Guss
        loft(g, [
          { z: h, w: 0.5, y0: 0.62, y1: 1.12, r: 0.7 }, { z: h - 0.06, w: 0.86, y0: 0.56, y1: 1.28, r: 0.75 }, { z: h - 0.24, w: 1.2, y0: 0.5, y1: 1.42, r: 0.75 },
          { z: h - 0.6, w: 1.46, y0: 0.5, y1: 1.52, r: 0.6 }, { z: h - 1.0, w: W, y0: 0.62, y1: 1.6, r: 0.5 }, { z: FRONT - 0.06, w: W, y0: 0.68, y1: 1.66, r: 0.45 },
        ], W0, shiny(0.5));
        for (const s of [-1, 1]) g.box(0.05, 0.94, FRONT - BACK, s * (W / 2 - 0.025), 0.68, (FRONT + BACK) / 2, W0, shiny(0.5));
        loft(g, [{ z: BACK, w: W, y0: 0.68, y1: 2.42, r: 0.42 }, { z: -h, w: W, y0: 0.68, y1: 2.42, r: 0.42 }], W0, shiny(0.5));
        // Blaues Dach mit Goldkante, zum Bug hin als Schirm über der Scheibe
        loft(g, [{ z: FRONT + 0.12, w: 1.3, y0: 2.12, y1: 2.24, r: 0.8 }, { z: FRONT - 0.1, w: W, y0: 2.1, y1: 2.38, r: 0.8 }, { z: BACK - 0.2, w: W + 0.03, y0: 2.08, y1: 2.45, r: 0.8 }, { z: -h - 0.01, w: W + 0.03, y0: 2.08, y1: 2.45, r: 0.8 }], B, shiny(0.5));
        for (const s of [-1, 1]) {
          const x = s * (W / 2 + 0.004);
          g.box(0.05, 0.52, 0.12, s * (W / 2 - 0.025), 1.6, BACK + 0.04, W0, shiny(0.5));
          g.box(0.05, 0.52, 0.09, s * (W / 2 - 0.025), 1.6, (FRONT + BACK) / 2, W0, shiny(0.5));
          rod(g, [s * (W / 2 - 0.04), 1.6, FRONT], [s * (W / 2 - 0.12), 2.14, FRONT - 0.12], 0.045, W0, shiny(0.5));
          g.box(0.02, 0.26, EL - 1.5, x, 1.18, -0.62, B, shiny(0.5));
          for (const y of [1.16, 1.44]) g.box(0.024, 0.022, EL - 1.5, x, y, -0.62, BRASS, shiny(1));
          text(g, 'TELLERRAND-EXPRESS', x + s * 0.014, 1.31, -0.9, 0.13, (s * Math.PI) / 2, 0xfaf6ea);
          // Lüfter wie Tellerstapel, Bullaugen mit Goldrand
          for (let i = 0; i < 3; i++) g.at(x + s * 0.005, 1.78, -0.35 - i * 0.62, (s * Math.PI) / 2, () => {
            g.cyl(0.16, 0.16, 0.02, 0, -0.01, 0, 0x22304a, { rx: Math.PI / 2 }, 14);
            rim(g, 0.17, 0.022, 0, 0, 0.012, BRASS, shiny(1));
          });
          for (let i = 0; i < 5; i++) g.box(0.014, 0.05, 0.44, x, 1.62 + i * 0.075, -2.5, 0x9aa4b4);
          rod(g, [x + s * 0.03, 1.0, BACK - 0.1], [x + s * 0.03, 1.9, BACK - 0.1], 0.014, BRASS, shiny(1));
          g.box(0.14, 0.03, 0.36, s * 0.76, 0.52, BACK + 0.25, 0x4a4e55);
          lantern(g, s * 0.42, 0.86, h - 0.12, 1, true, 0.075);
          g.cyl(0.05, 0.05, 0.03, s * 0.6, 1.0, -h - 0.01, 0xff3a24, bulb(0.6, { rx: Math.PI / 2 }), 8);
        }
        onion(g, EL - 2.4, 0.92);
        // Frontscheibe: schmale Mittelstrebe, unten Gesims
        rod(g, [0, 1.62, FRONT + 0.0], [0, 2.14, FRONT - 0.02], 0.022, W0, shiny(0.5));
        for (const x of [-0.3, 0.3]) wiper(g, x, 1.67, FRONT + 0.03, 1);
        // Der Teller am Bug, in seiner Mitte das Spitzenlicht
        g.at(0, 1.22, h - 0.06, 0, () => plate(g, 0.33));
        g.cyl(0.13, 0.13, 0.03, 0, 1.205, h - 0.03, 0xfff0c8, bulb(3.2, { rx: Math.PI / 2 }), 14);
        for (const s of [-1, 1]) {
          // Messer und Gabel als Zierleisten
          rod(g, [s * 0.36, 1.05, h - 0.1], [s * 0.72, 1.36, h - 0.85], 0.02, STEEL, shiny(1));
          lathe(g, [[0.02, 0], [0.025, 0.24], [0.07, 0.36]], s * 0.12, 2.49, FRONT - 0.5, BRASS, shiny(1, { rx: Math.PI / 2 }), 8);
        }
        for (let i = 0; i < 3; i++) g.cyl(0.3, 0.3, 0.05, 0, 2.43, -0.6 - i * 0.85, 0x274a8a, shiny(0.4), 14);
        // Auspuffhauben als umgedrehte Tassen
        for (const s of [-1, 1]) lathe(g, [[0.12, 0], [0.12, 0.05], [0.09, 0.14], [0.05, 0.16]], s * 0.3, 2.4, -2.6, W0, shiny(0.4), 12);
        under(g, EL, { frame: PLATE.frame });
      },
      'triebkopf/innen': (g) => {
        cabRoom(g, W - 0.02, FRONT - BACK, 0.98, 2.16, (FRONT + BACK) / 2, 0xd8b078);
        g.box(W - 0.1, 1.1, 0.03, 0, 1.0, BACK + 0.03, 0xd8b078, lit(0.5));
        desk(g, 1.5, FRONT - 0.2, 1.2);
        // Kuckucksuhr und Postkarten von zwölf Sekunden langen Bekanntschaften
        for (let i = 0; i < 5; i++) g.box(0.12, 0.085, 0.01, -0.5 + i * 0.22, 1.86 + (i % 2) * 0.05, BACK + 0.055, [0x3f74b5, 0xe0ac4c, 0x4fa382, 0xb8443a, 0xe79aa6][i]!, lit(0.8, { rz: (i % 3 - 1) * 0.1 }));
      },
      'triebkopf/drehgestell': bogie(BASE, 0x4a5364),
      'triebkopf/fahrerin': (g) => {
        sitter(g, 0, 0, 0, 0x2f5aa8, 0x8a3a22, 'haar');
        g.cyl(0.165, 0.18, 0.09, 0, 0.7, -0.02, 0x22304a, {}, 10);
        g.box(0.2, 0.02, 0.11, 0, 0.7, 0.16, 0x17181b, { rx: 0.25 });
        rim(g, 0.13, 0.045, 0, 0.44, 0, 0xe0b04a, { rx: Math.PI / 2 });
      },
      'triebkopf/haube': (g) => loft(g, [{ z: 1.4, w: 1.36, y0: 0, y1: 0.3, r: 0.8 }, { z: 0.2, w: 1.46, y0: 0, y1: 0.36, r: 0.8 }, { z: -h + 0.08, w: 1.46, y0: 0, y1: 0.36, r: 0.8 }], 0xeaf1fa),
    },
    far: (g) => {
      loft(g, [{ z: h, w: 0.7, y0: 0.6, y1: 1.2, r: 0.7 }, { z: h - 0.4, w: 1.4, y0: 0.6, y1: 1.5, r: 0.6 }, { z: FRONT, w: W, y0: 0.68, y1: 1.64, r: 0.4 }, { z: BACK, w: W, y0: 0.68, y1: 1.64, r: 0.4 }], W0);
      loft(g, [{ z: BACK, w: W, y0: 0.68, y1: 2.42, r: 0.42 }, { z: -h, w: W, y0: 0.68, y1: 2.42, r: 0.42 }], W0);
      g.box(W - 0.1, 0.5, FRONT - BACK - 0.05, 0, 1.6, (FRONT + BACK) / 2, 0xffbf74, lit(0.95));
      loft(g, [{ z: FRONT + 0.1, w: 1.4, y0: 2.1, y1: 2.3, r: 0.8 }, { z: BACK, w: W + 0.03, y0: 2.08, y1: 2.45, r: 0.8 }, { z: -h - 0.01, w: W + 0.03, y0: 2.08, y1: 2.45, r: 0.8 }], B);
      g.box(W + 0.02, 0.26, EL - 1.5, 0, 1.18, -0.62, B);
      g.cyl(0.2, 0.2, 0.1, 0, 1.15, h - 0.02, 0xfff0c8, bulb(3.2, { rx: Math.PI / 2 }), 8);
      for (const e of [1, -1]) g.box(1.3, 0.34, 1.2, 0, RAIL, e * PIVOT * EL, DARK);
    },
    show: (r) => {
      r.put('triebkopf/kasten', r.body);
      r.put('triebkopf/innen', r.body);
      running(r, 'triebkopf/drehgestell');
      if (r.folk) r.put('triebkopf/fahrerin', r.body, -0.4, 1.28, 0.95, 0, r.v < 0.1 ? -1.3 : Math.sin(r.time * 0.3) * 0.25);
      if (r.snow > 0.03) r.put('triebkopf/haube', r.body, 0, 2.05 + r.snow * 0.1);
      if (r.tick(r.v > 0.3 ? 7 : 1.5)) r.puff(r.tick(4) ? 0.3 : -0.3, 2.62, -2.6, 0.14, 0.8, 1.3, 1);
    },
    pools: [{ z: 5.8, r: 6, power: 1, kind: 'vorn' }, { z: 10.5, r: 7.5, power: 0.5, kind: 'vorn' }, { z: 1, r: 3.4, power: 0.3, kind: 'warm' }],
    eye: { x: 0.36, y: 1.95, z: 1.16 },
  };
})();

/* ------------------------------------------- Langer Samstag: die Gelenklok */
const KL = 6.8;
export const saturdayLoco: Look = (() => {
  const C = 0x8a5230, D = 0x5e3720, RED = 0xb3322a, r = 0.34, AX = RAIL + r, BASE3 = 0.72;
  const P0 = PIVOT * KL; // 2.04
  const nose: Draw = (g) => {
    // Vorbau sitzt auf dem Drehgestell und schwenkt mit; Ursprung im Drehpunkt, Bug +z
    const F = KL / 2 - 0.1 - P0;
    loft(g, [{ z: F, w: 0.86, y0: 0.8, y1: 1.36, r: 0.5 }, { z: F - 0.18, w: 0.98, y0: 0.8, y1: 1.5, r: 0.45 }, { z: -0.92, w: 1.04, y0: 0.8, y1: 1.62, r: 0.4 }], C, shiny(0.4));
    g.box(1.5, 0.1, F + 0.85, 0, 0.72, (F - 0.87) / 2, D);
    soft(g, 1.54, 0.23, 0.1, 0, 0.6, F - 0.03, RED, shiny(0.35), 0.03);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) g.box(0.012, 0.32, 0.055, s * 0.515, 0.98, -0.7 + i * 0.2, D, { rz: s * 0.02 });
      g.box(0.05, 0.3, 2.0, s * 0.42, AX - 0.12, 0, RED);
      rod(g, [s * 0.72, 1.12, F - 0.05], [s * 0.72, 1.12, -0.85], 0.013, BRASS, shiny(1));
      for (const z of [F - 0.05, 0, -0.85]) rod(g, [s * 0.72, 0.8, z], [s * 0.72, 1.12, z], 0.012, BRASS, shiny(1));
      g.box(0.24, 0.03, 0.24, s * 0.66, 0.46, F - 0.2, 0x3a3d42);
      lantern(g, s * 0.5, 0.98, F - 0.02, 1, null, 0.085);
      rod(g, [s * 0.5, 0.82, F - 0.06], [s * 0.5, 0.92, F - 0.06], 0.03, DARK);
    }
    lantern(g, 0, 1.22, F + 0.02, 1, null, 0.085);
    // Blindwelle
    g.cyl(0.13, 0.13, 1.2, 0, AX - 0.6 + 0.05, -1.04, D, { rz: Math.PI / 2 }, 10);
    for (const s of [-1, 1]) {
      g.cyl(0.055, 0.075, 0.13, s * 0.46, 0.6, F + 0.055, DARK, { rx: Math.PI / 2 }, 8);
      g.cyl(0.115, 0.115, 0.035, s * 0.46, 0.65, F + 0.14, 0x8d9298, shiny(0.7, { rx: Math.PI / 2 }), 10);
    }
    rod(g, [0, 0.66, F], [0, 0.6, F + 0.36], 0.035, 0x55595f);
  };
  return {
    parts: {
      'samstag/haus': (g) => {
        const Z = 1.02;
        plan(g, 1.6, Z * 2, 0.92, 0.84, C, shiny(0.4), 0.08, 0.08, 0.05);
        g.box(1.4, 0.12, Z * 2, 0, 0.72, 0, D);
        for (const s of [-1, 1]) {
          for (const z of [-Z + 0.08, -0.3, 0.3, Z - 0.08]) g.box(0.05, 0.48, 0.13, s * 0.775, 1.74, z, C, shiny(0.4));
          g.box(0.05, 0.12, Z * 2, s * 0.775, 2.18, 0, C, shiny(0.4));
          g.box(0.07, 0.03, Z * 2 + 0.01, s * 0.775, 1.75, 0, BRASS, shiny(1));
          text(g, 'LANGER', s * 0.806, 1.48, 0, 0.15, (s * Math.PI) / 2, 0xf0e3c6);
          text(g, 'SAMSTAG', s * 0.806, 1.24, 0, 0.15, (s * Math.PI) / 2, 0xf0e3c6);
          rod(g, [s * 0.82, 1.0, -Z + 0.03], [s * 0.82, 1.7, -Z + 0.03], 0.013, BRASS, shiny(1));
        }
        for (const e of [1, -1]) {
          for (const x of [-0.72, -0.24, 0.24, 0.72]) g.box(0.1, 0.48, 0.05, x, 1.74, e * (Z - 0.025), C, shiny(0.4));
          g.box(1.56, 0.12, 0.05, 0, 2.18, e * (Z - 0.025), C, shiny(0.4));
          for (const x of [-0.55, 0.4]) wiper(g, x, 1.78, e * (Z + 0.01), e);
        }
        vault(g, 1.68, 0.2, Z * 2 + 0.28, 0.06, 2.28, 0, 0x5a5048, shiny(0.25));
        // Akkukästen auf dem Dach und eine Wäscheleine, denn samstags wird gewaschen
        for (const z of [-0.5, 0.45]) soft(g, 0.6, 0.14, 0.6, 0, 2.5, z, 0x6d6258, shiny(0.3), 0.03);
        for (const e of [1, -1]) rod(g, [0.55, 2.4, e * 1.05], [0.55, 2.84, e * 1.05], 0.018, 0x8a6a48);
        rod(g, [0.55, 2.82, -1.05], [0.55, 2.82, 1.05], 0.008, 0xf0e3c6);
      },
      'samstag/wäsche': (g) => {
        for (const [i, c] of [0xb8443a, 0xf4f1ea, 0x3f74b5, 0xe0ac4c, 0xf4f1ea].entries()) {
          const z = -0.76 + i * 0.38;
          g.box(0.015, 0.22, 0.22, 0, -0.23, z, c);
          if (i % 2) for (const k of [-1, 1]) g.box(0.015, 0.09, 0.08, 0, -0.12, z + k * 0.14, c, { rx: k * 0.5 });
          else g.box(0.015, 0.08, 0.1, 0, -0.28, z + 0.05, c);
        }
      },
      'samstag/innen': (g) => {
        cabRoom(g, 1.56, 1.94, 0.98, 2.27, 0, 0xc78a4c);
        desk(g, 1.62, 0.76, 1.2);
      },
      'samstag/vorbau': nose,
      'samstag/licht': (g) => {
        const F = KL / 2 - 0.1 - P0;
        for (const [x, y, z] of [[-0.5, 0.98, F - 0.02], [0.5, 0.98, F - 0.02], [0, 1.22, F + 0.02]] as const) g.cyl(0.087, 0.087, 0.02, x, y - 0.01, z + 0.055, 0xfff0c8, bulb(3.2, { rx: Math.PI / 2 }), 10);
      },
      'samstag/radsatz': (g) => {
        g.cyl(0.05, 0.05, 1.2, 0, -0.6, 0, 0x5a5d63, { rz: Math.PI / 2 }, 6);
        for (const s of [-1, 1]) {
          const a = s > 0 ? 0 : Math.PI / 2;
          lathe(g, [[0, 0.06], [r - 0.06, 0.03], [r - 0.045, 0.055], [r, 0.055], [r, -0.055], [r + 0.03, -0.06], [r + 0.03, -0.085], [0, -0.085]], s * 0.555, 0, 0, STEEL, shiny(0.7, { rz: (-s * Math.PI) / 2 }), 16);
          for (let i = 0; i < 4; i++) g.cyl(0.06, 0.06, 0.03, s * 0.6, Math.cos(i * 1.57 + 0.78) * 0.17 - 0.015, Math.sin(i * 1.57 + 0.78) * 0.17, D, { rz: Math.PI / 2 }, 6);
          g.cyl(0.035, 0.035, 0.16, s * 0.68, Math.cos(a) * 0.15 - 0.08, Math.sin(a) * 0.15, STEEL, shiny(1, { rz: Math.PI / 2 }), 7);
        }
      },
      'samstag/stange': (g) => {
        g.box(0.045, 0.075, BASE3 * 2 + 0.32, 0, -0.0375, -0.16, 0xc3c9cf, shiny(1));
        for (const z of [-1.04, -BASE3, 0, BASE3]) g.cyl(0.07, 0.07, 0.055, 0, -0.0275, z, 0xc3c9cf, shiny(1, { rz: Math.PI / 2 }), 9);
      },
      'samstag/fahrer': (g) => {
        sitter(g, 0, 0, 0, 0x6a7a4a, 0x8a5230, 'schirm');
        g.ball(0.11, 0, 0.5, 0.1, 0xd9d2c4, { sy: 1.1, sz: 0.6 }, 7);
      },
      'samstag/haube': (g) => vault(g, 1.6, 0.18, 2.2, 0.07, 0, 0, 0xeaf1fa),
    },
    far: (g) => {
      g.box(1.6, 0.92, 2.04, 0, 0.84, 0, C);
      g.box(1.5, 0.5, 1.98, 0, 1.74, 0, 0xffbf74, lit(0.95));
      g.box(1.66, 0.2, 2.3, 0, 2.24, 0, 0x5a5048);
      for (const e of [1, -1]) {
        g.box(1.04, 0.8, 2.2, 0, 0.8, e * 2.2, C);
        g.box(1.54, 0.2, 2.2, 0, 0.62, e * 2.2, RED);
        g.box(1.2, 0.4, 2, 0, RAIL, e * P0, D);
        for (const s of [-1, 1]) g.box(0.18, 0.18, 0.06, s * 0.5, 0.9, e * (KL / 2 - 0.1), e > 0 ? 0xfff0c8 : 0x3a3d42, e > 0 ? bulb(3) : {});
      }
    },
    show: (q) => {
      q.put('samstag/haus', q.body);
      q.put('samstag/innen', q.body);
      q.put('samstag/licht', q.track(P0));
      for (const e of [1, -1]) {
        const t = q.track(e * P0), a = (q.way / r) * e;
        q.put('samstag/vorbau', t, 0, 0, 0, 0, e > 0 ? 0 : Math.PI);
        for (const z of [BASE3, 0, -BASE3]) q.put('samstag/radsatz', t, 0, AX, e * z, a, e > 0 ? 0 : Math.PI);
        for (const s of [-1, 1]) {
          const b = a + (s > 0 ? 0 : Math.PI / 2);
          q.put('samstag/stange', t, e * s * 0.72, AX + Math.cos(b) * 0.15, e * Math.sin(b) * 0.15, 0, e > 0 ? 0 : Math.PI);
        }
      }
      if (q.folk) {
        q.put('samstag/fahrer', q.body, -0.42, 1.26, 0.25, 0, q.v < 0.1 ? -1.1 : Math.sin(q.time * 0.2) * 0.2);
        q.put('samstag/wäsche', q.body, 0.55, 2.82, 0, 0, 0, Math.sin(q.time * 2.3) * 0.12 + Math.min(0.3, q.v * 0.03));
      }
      if (q.snow > 0.03) q.put('samstag/haube', q.body, 0, 2.25 + q.snow * 0.1);
    },
    pools: [{ z: 5.9, r: 5.4, power: 0.9, kind: 'vorn' }, { z: 0, r: 3.4, power: 0.3, kind: 'warm' }],
    eye: { x: 0.36, y: 2.03, z: 0.42 },
  };
})();

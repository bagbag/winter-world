import type { Geo } from '../geo.ts';
import { bogie, buffers, bulb, hash, head, lathe, lit, pearl, plan, RAIL, rim, rod, shiny, sitter, soft, stander, text, vault, WHEEL, wheelset, type Draw } from './kit.ts';
import { coachCabin, tellerStil, winterStil } from '../cabin/coach.ts';
import type { Look, Ride, Seat } from './types.ts';

/*
 * Personen-, Speise- und Gepäckwagen des Winterexpress und die Wagen des Tellerrand-Express.
 * Die Fenster sind echte Öffnungen: Innen stehen Bänke, Tische und Fahrgäste im Licht der Deckenlampen.
 */
export const BASE = 0.42;
export const PIVOT = 0.3;
const BRASS = 0xdba94a;
const W = 1.58, FLOOR = 0.8, SILL = 1.42, HEAD = 2.0, EAVE = 2.14;
type Livery = { readonly low: number; readonly band: number; readonly line: number; readonly roof: number; readonly frame: number; readonly round: number };
export const WINTER: Livery = { low: 0x84272b, band: 0x84272b, line: 0xe3c178, roof: 0x59616a, frame: 0x2d2f34, round: 0.07 };
export const PLATE: Livery = { low: 0xf1eee4, band: 0x2f5aa8, line: 0xdba94a, roof: 0x2f5aa8, frame: 0x3a4250, round: 0.24 };

type Bay = { readonly z: number; readonly w: number };
/** Fenster gleichmäßig zwischen den Einstiegen */
const bays = (len: number, n: number, from = -1, to = 1): Bay[] => {
  const a = len / 2 - 0.1 - 0.72, pitch = ((to - from) * a) / n;
  return Array.from({ length: n }, (_, i) => ({ z: from * a + (i + 0.5) * pitch, w: pitch - 0.13 }));
};
/** Wand zwischen Brüstung und Dach: überall Pfosten, wo kein Fenster ist */
function posts(g: Geo, len: number, list: readonly Bay[], color: number, o = shiny(0.35)): void {
  const h = len / 2 - 0.1, cuts = [...list].sort((a, b) => a.z - b.z);
  let from = -h + 0.02;
  for (const c of [...cuts, { z: h - 0.02, w: 0 }]) {
    const to = c.z - c.w / 2;
    if (to - from > 0.01) for (const s of [-1, 1]) g.box(0.05, HEAD - SILL + 0.01, to - from, s * (W / 2 - 0.025), SILL, (from + to) / 2, color, o);
    from = c.z + c.w / 2;
  }
}
function body(g: Geo, len: number, l: Livery, list: readonly Bay[], name: string, ends: readonly (1 | -1)[] = [1, -1]): void {
  const h = len / 2 - 0.1, L = h * 2, door = h - 0.38;
  const doorBays = [1, -1].map((e) => ({ z: e * door, w: 0.32 }));
  plan(g, W, L, SILL - 0.74, 0.74, l.low, shiny(0.35), l.round, l.round, 0.05);
  posts(g, len, [...list, ...doorBays], l.band);
  plan(g, W, L, EAVE - HEAD, HEAD, l.band, shiny(0.35), l.round, l.round, 0.05);
  // Stirnwände mit Übergang
  for (const e of [1, -1]) {
    for (const s of [-1, 1]) g.box(0.46, HEAD - SILL + 0.01, 0.05, s * (W / 2 - 0.23 - l.round * 0.5), SILL, e * (h - 0.025), l.band, shiny(0.35));
    g.box(0.5, HEAD - SILL + 0.01, 0.03, 0, SILL, e * (h - 0.06), 0x5a3a26);
    if (!ends.includes(e as 1 | -1)) continue;
    // Faltenbalg: zwei Rippen, die in der Kurve locker ineinander liegen
    for (const [k, w] of [[0.05, 0.86], [0.12, 0.92], [0.19, 0.84]] as const) {
      for (const s of [-1, 1]) g.box(0.07, 1.16, 0.05, s * (w / 2), 0.86, e * (h + k), 0x24262a);
      g.box(w + 0.07, 0.07, 0.05, 0, 1.98, e * (h + k), 0x24262a);
    }
    g.box(0.8, 0.05, 0.24, 0, 0.8, e * (h + 0.12), 0x4a4e55);
  }
  // Zierlinien, Anschrift
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.004);
    for (const y of [SILL - 0.05, 0.8]) g.box(0.014, 0.022, L - l.round * 2 - 0.02, x, y, 0, l.line, shiny(0.8));
    g.box(0.014, 0.022, L - l.round * 2 - 0.02, x, EAVE - 0.03, 0, l.line, shiny(0.8));
    text(g, name, x + s * 0.006, 1.13, 0, 0.17, (s * Math.PI) / 2, l.line, shiny(0.8));
    for (const e of [1, -1]) {
      // Tür mit Griffstange und Trittbrettern
      const z = e * door;
      for (const k of [-0.21, 0.21]) g.box(0.012, HEAD - 0.8, 0.02, x, 0.78, z + k, 0x3a1518);
      g.box(0.03, 0.03, 0.06, x + s * 0.012, 1.34, z - 0.12 * e, BRASS, shiny(1));
      rod(g, [x + s * 0.035, 1.05, z - 0.27 * e], [x + s * 0.035, 1.75, z - 0.27 * e], 0.012, BRASS, shiny(1));
      g.box(0.15, 0.03, 0.42, s * 0.79, 0.6, z, 0x6a4a30);
      g.box(0.13, 0.03, 0.42, s * 0.78, 0.4, z, 0x6a4a30);
      for (const k of [-0.18, 0.18]) g.box(0.03, 0.36, 0.025, s * 0.74, 0.4, z + k, 0x1f2024);
    }
    // Fensterrahmen unten, innen läuft ein Vorhang
    for (const b of list) g.box(0.035, 0.03, b.w + 0.05, x, SILL - 0.015, b.z, l.line, shiny(0.6));
  }
  if (l === PLATE) onion(g, len);
  under(g, len, l);
}
/** Dach mit Lüftern. Wo man mitfährt, ist es ein eigenes Teil und weicht der hohen Decke des Innenraums. */
function roof(g: Geo, len: number, l: Livery): void {
  const L = len - 0.2;
  if (l.round < 0.1) vault(g, W + 0.06, 0.26, L + 0.1, 0.05, EAVE, 0, l.roof, shiny(0.2));
  else plan(g, W + 0.02, L, 0.3, EAVE, l.roof, shiny(0.4), l.round, l.round, 0, 0.13);
  for (let i = 0, n = Math.round(len / 1.4); i < n; i++) {
    const z = ((i + 0.5) / n - 0.5) * (L - 0.6);
    g.cyl(0.055, 0.055, 0.22, 0.26 * (i % 2 ? 1 : -1), 2.42 - 0.11, z, 0x7a828a, shiny(0.4, { rx: Math.PI / 2 }), 7);
    g.box(0.05, 0.08, 0.06, 0.26 * (i % 2 ? 1 : -1), 2.33, z, 0x7a828a);
  }
}
/** Rahmen, Sprengwerk, Batteriekasten, Luftbehälter */
export function under(g: Geo, len: number, l: { frame: number }): void {
  const L = len - 0.24;
  g.box(1.3, 0.1, L, 0, 0.64, 0, l.frame);
  for (const s of [-1, 1]) {
    g.box(0.05, 0.13, L, s * 0.7, 0.62, 0, l.frame);
    if (len < 5.2) continue;
    rod(g, [s * 0.62, 0.62, -1.05], [s * 0.62, 0.42, -0.45], 0.02, l.frame);
    rod(g, [s * 0.62, 0.42, -0.45], [s * 0.62, 0.42, 0.45], 0.02, l.frame);
    rod(g, [s * 0.62, 0.42, 0.45], [s * 0.62, 0.62, 1.05], 0.02, l.frame);
  }
  soft(g, 0.32, 0.22, 0.6, 0.46, 0.42, 0.05, 0x44484f, {}, 0.02);
  g.cyl(0.11, 0.11, 0.7, -0.42, 0.16, 0, 0x44484f, { rx: Math.PI / 2 }, 9);
  buffers(g, len);
}
/** Boden, Decke, Rückseiten der Wände */
function room(g: Geo, len: number, list: readonly Bay[], wall: number, floor: number): void {
  const L = len - 0.34;
  g.box(W - 0.12, 0.03, L, 0, FLOOR - 0.02, 0, floor, lit(0.5));
  g.box(W - 0.12, 0.03, L, 0, EAVE - 0.03, 0, 0xf4dfb4, lit(0.75));
  for (const s of [-1, 1]) {
    g.box(0.012, SILL - FLOOR - 0.03, L, s * (W / 2 - 0.062), FLOOR, 0, wall, lit(0.5));
    g.box(0.012, EAVE - HEAD, L, s * (W / 2 - 0.062), HEAD, 0, wall, lit(0.6));
  }
  // Zwischenwände enden in der Decke, nicht mit ihr.
  for (const e of [1, -1]) g.box(W - 0.14, EAVE - FLOOR - 0.01, 0.02, 0, FLOOR, e * (L / 2 - 0.02), wall, lit(0.55));
  for (const e of [1, -1]) for (const s of [-1, 1]) g.box(0.5, EAVE - FLOOR - 0.01, 0.03, s * 0.47, FLOOR, e * (len / 2 - 0.86), wall, lit(0.55));
  const lamps = Math.max(2, Math.round(list.length / 2));
  for (let i = 0; i < lamps; i++) pearl(g, 0.055, 0, EAVE - 0.09, ((i + 0.5) / lamps - 0.5) * (len - 1.8), 0xffe2b0, bulb(2.4));
}
const trucks = (g: Geo, len: number): void => {
  for (const e of [1, -1]) g.box(1.3, 0.34, 1.2, 0, RAIL, e * PIVOT * len, 0x2a2c31);
};
/** Zwei Drehgestelle auf den Gleispunkten der Simulation, je zwei rollende Radsätze */
export function running(r: Ride, frame = 'wagen/drehgestell', axle = 'wagen/achse', base = BASE): void {
  for (const e of [1, -1]) {
    const t = r.track(e * PIVOT * r.len);
    r.put(frame, t);
    for (const z of [base, -base]) r.put(axle, t, 0, RAIL + WHEEL, z, r.way / WHEEL);
  }
}
export const GUESTS: readonly (readonly [coat: number, hat: number, style: Parameters<typeof head>[5]])[] = [
  [0x2f6fa3, 0xe0b04a, 'mütze'], [0xb8443a, 0x3a241a, 'haar'], [0x4a7a52, 0x5a4a3c, 'hut'], [0xd99a3c, 0xb5342f, 'mütze'], [0x7a5a92, 0xb9b3ab, 'haar'], [0x3f8a8a, 0xf0e3c6, 'mütze'], [0xc7788a, 0x6a3a22, 'haar'],
];
/** Sitzhöhe */
export const SEAT = FLOOR + 0.31;
/** Fahrgäste sitzen auf den Plätzen; wer da ist, wechselt mit jeder Reise. */
export function guests(r: Ride, seats: readonly Seat[], share = 0.66, y = SEAT): void {
  if (!r.folk) return;
  seats.forEach(([x, z, ry], i) => {
    const h = hash(i * 3.1 + r.seed * 17 + r.tour * 5.3);
    if (h > share || r.taken.has(i)) return;
    const k = Math.floor((h / share) * GUESTS.length), look = Math.sin(r.time * 0.23 + i * 2.4);
    // Meist nach vorn, ab und zu aus dem Fenster
    // Rücken an Rücken stecken die Mäntel ineinander: Jeder zweite sitzt etwas höher.
    r.put(`gast/${k}`, r.body, x, y + (i % 2) * 0.012, z, 0, ry + (look > 0.3 ? Math.sign(x) * (Math.cos(ry) > 0 ? 1 : -1) * (look - 0.3) * 1.5 : 0));
  });
}
const curtain = (g: Geo, list: readonly Bay[], color: number): void => {
  for (const b of list) for (const s of [-1, 1]) for (const k of [-1, 1]) g.box(0.025, 0.5, 0.075, s * (W / 2 - 0.08), HEAD - 0.5, b.z + k * (b.w / 2 - 0.02), color, lit(0.6));
};

/* --------------------------------------------------------- Personenwagen */
const L64 = 6.4;
const SEATS = bays(L64, 6);
/** Je zwei Fenster ein Abteil mit Bänken gegenüber und einem Klapptisch */
const seatPlan = SEATS.flatMap((b, i) => [-1, 1].map((s) => [s * 0.42, b.z + (i % 2 ? 0.06 : -0.06), i % 2 ? Math.PI : 0] as const));
const benches: Draw = (g) => {
  for (const [x, z, ry] of seatPlan) g.at(x, FLOOR, z, ry, () => {
    soft(g, 0.52, 0.1, 0.36, 0, 0.2, 0.02, 0x3f6b54, lit(0.42), 0.03);
    soft(g, 0.52, 0.62, 0.09, 0, 0.2, -0.2, 0x3f6b54, lit(0.42), 0.03);
    g.box(0.5, 0.2, 0.3, 0, 0, 0, 0x6a4426, lit(0.35));
  });
  for (let i = 0; i < 6; i += 2) for (const s of [-1, 1]) {
    const z = (SEATS[i]!.z + SEATS[i + 1]!.z) / 2;
    g.box(0.34, 0.03, 0.22, s * 0.52, 1.36, z, 0xc98f52, lit(0.5));
    g.cyl(0.03, 0.025, 0.06, s * 0.5, 1.39, z + 0.04, 0xf4f1ea, lit(0.8), 6);
    // Gepäcknetz
    g.box(0.24, 0.02, 1.4, s * 0.6, 1.96, z, 0xc98f52, lit(0.5));
    soft(g, 0.2, 0.12, 0.34, s * 0.6, 1.98, z + 0.3 * s, [0x7a4a26, 0x3f74b5, 0xb8443a][(i / 2 + (s > 0 ? 1 : 0)) % 3]!, lit(0.45), 0.03);
  }
};
const passengerCoach = (l: Livery, name: string, wall: number, tag: string, stil: Parameters<typeof coachCabin>[1]): Look => ({
  parts: {
    [`${tag}/kasten`]: (g) => body(g, L64, l, SEATS, name),
    [`${tag}/dach`]: (g) => roof(g, L64, l),
    [`${tag}/raum`]: (g) => {
      room(g, L64, SEATS, wall, 0x7a5236);
      benches(g);
      curtain(g, SEATS, l === WINTER ? 0x3f7a58 : 0x2f5aa8);
    },
    [`${tag}/haube`]: cap(L64, l),
  },
  far: (g) => farCoach(g, L64, l),
  show: (r) => {
    r.put(`${tag}/kasten`, r.body);
    r.put(`${tag}/dach`, r.body);
    r.put(`${tag}/raum`, r.body);
    running(r);
    guests(r, seatPlan);
    snowOn(r, `${tag}/haube`, l);
    // Dampfheizung zischt an den Kupplungen
    if (l === WINTER && r.v < 1 && r.tick(0.35)) r.puff(0.1, 0.5, -L64 / 2, 0.14, 1, 1.6, 0.5);
  },
  pools: [{ z: 0, r: 4.2, power: 0.36, kind: 'warm' }],
  seats: { at: seatPlan, y: SEAT },
  cabin: coachCabin({ half: L64 / 2 - 0.1, round: l.round, windows: SEATS, seats: seatPlan, door: L64 / 2 - 0.48 }, stil),
});
const cap = (len: number, l: Livery): Draw => (g) => (l.round < 0.1 ? vault(g, W - 0.02, 0.25, len - 0.24, 0.05, 0, 0, 0xeaf1fa) : plan(g, W - 0.12, len - 0.34, 0.26, 0, 0xeaf1fa, {}, l.round, l.round, 0, 0.11));
const snowOn = (r: Ride, part: string, l: Livery): void => {
  if (r.snow > 0.03) r.put(part, r.body, 0, EAVE - (l.round < 0.1 ? 0.03 : 0.04) + r.snow * 0.11, 0);
};
const farCoach = (g: Geo, len: number, l: Livery, dark = false): void => {
  const L = len - 0.2;
  g.box(W, SILL - 0.72, L, 0, 0.72, 0, l.low);
  g.box(W - 0.06, HEAD - SILL, L - 0.1, 0, SILL, 0, dark ? l.band : 0xffbf74, dark ? {} : lit(0.95));
  if (!dark) for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) g.box(0.04, HEAD - SILL, 0.2, s * (W / 2 - 0.02), SILL, (i / 6 - 0.5) * (L - 0.6), l.band);
  for (const e of [1, -1]) g.box(W, HEAD - SILL, 0.06, 0, SILL, e * (L / 2 - 0.03), l.band);
  g.box(W, EAVE - HEAD, L, 0, HEAD, 0, l.band);
  vault(g, W + 0.04, 0.24, L, 0.05, EAVE, 0, l.roof);
  g.box(W + 0.02, 0.05, L - 0.02, 0, SILL - 0.06, 0, l.line);
  trucks(g, len);
};
export const coach = passengerCoach(WINTER, 'WINTEREXPRESS', 0xd8a468, 'wagen', winterStil);

/* ------------------------------------------------------------ Speisewagen */
const DINE = bays(L64, 4, -0.36, 1);
const TABLES = DINE.flatMap((b) => [-1, 1].map((s) => [s * 0.45, b.z] as const));
const diners = TABLES.flatMap(([x, z]) => [[x, z - 0.36, 0], [x, z + 0.36, Math.PI]] as const);
const dining = (l: Livery, tag: string, wall: number, cloth: number, name: string): Look => {
  const kitchen: Bay[] = [{ z: -1.7, w: 0.5 }];
  const all = [...DINE, ...kitchen];
  return {
    parts: {
      [`${tag}/kasten`]: (g) => {
        body(g, L64, l, all, name);
        roof(g, L64, l);
        // Küchenschornstein mit Hut
        g.cyl(0.07, 0.07, 0.36, 0.35, 2.3, -1.75, 0x3a3d42, shiny(0.4), 8);
        g.cone(0.13, 0.09, 0.35, 2.68, -1.75, 0x3a3d42, {}, 8);
        for (const s of [-1, 1]) {
          // Speisekarte neben der Tür
          g.box(0.012, 0.22, 0.17, s * (W / 2 + 0.008), 1.46, 2.3 * -1 + 0.02, 0xf7f0dc);
          for (let i = 0; i < 4; i++) g.box(0.012, 0.014, 0.11, s * (W / 2 + 0.013), 1.5 + i * 0.04, -2.28, 0x6a4a3a);
        }
      },
      [`${tag}/raum`]: (g) => {
        room(g, L64, all, wall, 0x6a3a2c);
        curtain(g, DINE, l === WINTER ? 0xc9a04a : 0x2f5aa8);
        g.box(W - 0.14, EAVE - FLOOR - 0.01, 0.04, 0, FLOOR, -1.02, wall, lit(0.5));
        for (const [x, z] of TABLES) {
          g.box(0.46, 0.035, 0.38, x, 1.33, z, cloth, lit(0.8));
          g.box(0.47, 0.13, 0.39, x, 1.21, z, cloth, lit(0.6));
          g.box(0.06, 0.42, 0.06, x, FLOOR, z, 0x6a4426, lit(0.3));
          for (const k of [-0.11, 0.11]) g.cyl(0.075, 0.06, 0.015, x - Math.sign(x) * 0.04, 1.367, z + k, 0xffffff, lit(0.9), 8);
          // Tischlampe mit rotem Schirm
          g.cyl(0.012, 0.03, 0.12, x + Math.sign(x) * 0.17, 1.365, z, BRASS, shiny(1), 6);
          g.cone(0.07, 0.09, x + Math.sign(x) * 0.17, 1.46, z, 0xe8583a, bulb(1.5), 8);
          for (const k of [-1, 1]) g.at(x, FLOOR, z + k * 0.4, k > 0 ? Math.PI : 0, () => {
            soft(g, 0.42, 0.08, 0.3, 0, 0.23, 0, 0x7a2b2b, lit(0.42), 0.03);
            soft(g, 0.42, 0.52, 0.07, 0, 0.23, -0.17, 0x7a2b2b, lit(0.42), 0.03);
          });
        }
        // Küche: Herd, Töpfe, Regal
        soft(g, 0.5, 0.52, 1.1, -0.42, FLOOR, -1.75, 0xdfe4e6, lit(0.6), 0.03);
        for (const [z, r, c] of [[-1.5, 0.12, 0xb8443a], [-1.95, 0.1, 0xc98f52]] as const) g.cyl(r, r, 0.15, -0.42, FLOOR + 0.52, z, c, shiny(0.8), 10);
        for (let i = 0; i < 5; i++) g.cyl(0.04, 0.04, 0.11, 0.62, 1.5, -1.45 - i * 0.13, [0x4fa382, 0xb8443a, 0xe0ac4c][i % 3]!, lit(0.6), 6);
        g.box(0.18, 0.03, 0.8, 0.62, 1.47, -1.7, 0xc98f52, lit(0.5));
      },
      [`${tag}/haube`]: cap(L64, l),
    },
    far: (g) => farCoach(g, L64, l),
    show: (r) => {
      r.put(`${tag}/kasten`, r.body);
      r.put(`${tag}/raum`, r.body);
      running(r);
      guests(r, diners, 0.6);
      if (r.folk) {
        // Die Kellnerin pendelt, das Tablett bleibt waagerecht
        const u = Math.sin(r.time * 0.22), dir = Math.cos(r.time * 0.22);
        r.put('kellnerin', r.body, 0, FLOOR, 0.9 + u * 1.5, 0, dir > 0 ? 0 : Math.PI);
        r.put('koch', r.body, 0.1, FLOOR, -1.75, 0, -Math.PI / 2 + Math.sin(r.time * 0.7) * 0.4);
      }
      snowOn(r, `${tag}/haube`, l);
      if (r.tick(1.4)) r.puff(0.35, 2.75, -1.75, 0.16, 0.9, 2.2, 0.8);
    },
    pools: [{ z: 0, r: 4.2, power: 0.42, kind: 'warm' }],
  };
};
export const diner = dining(WINTER, 'speise', 0xb06a44, 0xfaf6ea, 'SPEISEWAGEN');

/* ------------------------------------------------------------ Gepäckwagen */
const L56 = 5.6;
const LUG: Bay[] = [{ z: 2.0, w: 0.5 }, { z: -1.95, w: 0.5 }];
export const luggage: Look = {
  parts: {
    'gepäck/kasten': (g) => {
      const l: Livery = { ...WINTER, low: 0x2f5140, band: 0x2f5140 };
      body(g, L56, l, LUG, 'GEPÄCK');
      roof(g, L56, l);
      // Schiebetor je Seite auf Laufschiene, halb offen: Dahinter stapelt sich, was mitwill.
      for (const s of [-1, 1]) {
        g.box(0.03, 0.05, 2.7, s * (W / 2 + 0.03), 2.03, 0.3, 0x2b2d31);
        g.box(0.035, 1.22, 1.1, s * (W / 2 + 0.03), 0.8, 0.95, 0x3f6a56, shiny(0.3));
        for (const k of [0.55, 1.35]) rod(g, [s * (W / 2 + 0.055), 0.86, k], [s * (W / 2 + 0.055), 1.96, k === 0.55 ? 1.35 : 0.55], 0.02, 0x2b4a3b);
        g.box(0.03, 0.03, 0.2, s * (W / 2 + 0.06), 1.35, 0.5, BRASS, shiny(1));
        // Schlusslaternen
        g.box(0.13, 0.19, 0.12, s * 0.62, 1.52, -L56 / 2 + 0.04, 0x2b2d31);
        g.cyl(0.055, 0.055, 0.02, s * 0.62, 1.6, -L56 / 2 - 0.03, 0xff3a24, bulb(3, { rx: Math.PI / 2 }), 8);
      }
      // Ausguck des Zugführers
      plan(g, 1.0, 0.95, 0.09, 2.36, 0x2f5140, shiny(0.35), 0.05, 0.05, 0);
      for (const x of [-0.44, 0.44]) for (const z of [-0.42, 0.42]) g.box(0.08, 0.27, 0.08, x, 2.42, -0.6 + z, 0x2f5140, shiny(0.35));
      g.box(0.88, 0.25, 0.8, 0, 2.42, -0.6, 0xffc27a, lit(0.9));
      vault(g, 1.1, 0.12, 1.1, 0.04, 2.68, -0.6, 0x59616a, shiny(0.2));
      // Schild am Wagenende: Hier hört der Zug auf.
      soft(g, 0.72, 0.26, 0.03, 0, 1.16, -L56 / 2 + 0.07, 0xf0e3c6, {}, 0.01);
      text(g, 'ENDE', 0, 1.29, -L56 / 2 + 0.045, 0.14, Math.PI, 0x84272b);
    },
    'gepäck/raum': (g) => {
      room(g, L56, LUG, 0xb98a56, 0x7a5236);
      const cols = [0x7a4a26, 0x3f74b5, 0xb8443a, 0x4fa382, 0xe0ac4c, 0xf0e3c6];
      for (let i = 0; i < 13; i++) {
        const h = 0.2 + hash(i) * 0.18, x = ((i % 3) - 1) * 0.42, z = -1.2 + Math.floor(i / 3) * 0.5, y = FLOOR + (i > 9 ? 0.4 : 0);
        soft(g, 0.36, h, 0.42, x, y, z, cols[i % 6]!, lit(0.45), 0.03);
        g.box(0.37, 0.03, 0.43, x, y + h * 0.5, z, 0x3a2418, lit(0.3));
      }
    },
    'gepäck/haube': cap(L56, WINTER),
  },
  far: (g) => {
    farCoach(g, L56, { ...WINTER, low: 0x2f5140, band: 0x2f5140 }, true);
    g.box(1, 0.34, 0.95, 0, 2.36, -0.6, 0xffc27a, lit(0.9));
    g.box(1.1, 0.12, 1.1, 0, 2.7, -0.6, 0x59616a);
    for (const s of [-1, 1]) g.box(0.12, 0.12, 0.05, s * 0.62, 1.55, -L56 / 2, 0xff3a24, bulb(3));
  },
  show: (r) => {
    r.put('gepäck/kasten', r.body);
    r.put('gepäck/raum', r.body);
    running(r);
    if (r.folk) r.put('schaffner', r.body, -0.5, FLOOR + 0.2, -1.95, 0, -Math.PI / 2 + Math.sin(r.time * 0.3) * 0.5);
    snowOn(r, 'gepäck/haube', WINTER);
  },
  pools: [{ z: 0, r: 3.4, power: 0.2, kind: 'warm' }, { z: -3.4, r: 1.8, power: 0.4, kind: 'rot' }],
};

/* --------------------------------------------------- Tellerrand-Express: Wagen */
export const plateCoach = passengerCoach(PLATE, 'TELLERRAND', 0xe2b27a, 'teller', tellerStil);
export const plateDiner = dining(PLATE, 'tellerspeise', 0xc58a52, 0xffffff, 'TIEFER TELLER');
/** Zwiebelmuster unter der Fensterkante: Tupfen und Bögen in Kobaltblau */
export function onion(g: Geo, len: number, y = 0.94): void {
  const n = Math.round(len / 0.32);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const z = ((i + 0.5) / n - 0.5) * (len - 0.5);
    if (Math.abs(z) < 0.95) continue;
    g.at(s * (W / 2 + 0.008), y, z, (s * Math.PI) / 2, () => {
      g.box(0.06, 0.06, 0.008, 0, 0.07, 0, 0x2f5aa8, { rz: Math.PI / 4 });
      for (const k of [-1, 1]) g.box(0.03, 0.09, 0.008, k * 0.07, 0, 0, 0x2f5aa8, { rz: k * 0.8 });
    });
  }
}
const TAIL = 6.4;
const VIEW = bays(TAIL, 5, -0.55, 1);
const lounge = [[-0.35, -2.1, Math.PI + 0.5], [0.35, -2.1, Math.PI - 0.5], [-0.42, -1.35, Math.PI / 2], [0.42, -1.35, -Math.PI / 2], ...VIEW.flatMap((b) => [[-0.42, b.z, Math.PI], [0.42, b.z, Math.PI]] as const)] as const;
/** Schlusswagen mit rundem Ausguckheck und Glaskuppel */
export const plateTail: Look = {
  parts: {
    'tellerheck/kasten': (g) => {
      const l = PLATE, h = TAIL / 2 - 0.1, L = h * 2;
      plan(g, W, L, SILL - 0.74, 0.74, l.low, shiny(0.35), l.round, 0.76, 0.05);
      plan(g, W, L, EAVE - HEAD, HEAD, l.band, shiny(0.35), l.round, 0.76, 0.05);
      const door = { z: h - 0.38, w: 0.32 };
      let from = -h + 0.78;
      for (const b of [...VIEW, door, { z: h - 0.1, w: 0 }]) {
        const to = b.z - b.w / 2;
        if (to - from > 0.01) for (const s of [-1, 1]) g.box(0.05, HEAD - SILL + 0.01, to - from, s * (W / 2 - 0.025), SILL, (from + to) / 2, l.band, shiny(0.35));
        from = b.z + b.w / 2;
      }
      g.box(W - 0.3, HEAD - SILL, 0.05, 0, SILL, h - 0.03, l.band);
      // Pfosten im Halbkreis des Hecks
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * Math.PI;
        g.box(0.06, HEAD - SILL + 0.01, 0.05, Math.cos(a) * (W / 2 - 0.03), SILL, -h + 0.76 - Math.sin(a) * 0.73, l.band, shiny(0.35, { ry: a }));
      }
      for (const [y, c] of [[SILL - 0.05, BRASS], [0.79, BRASS], [EAVE - 0.03, BRASS]] as const) plan(g, W + 0.02, L + 0.02, 0.022, y, c, shiny(0.8), l.round, 0.77, 0.03);
      onion(g, TAIL - 1.2);
      for (const s of [-1, 1]) text(g, 'TELLERRAND', s * (W / 2 + 0.01), 1.13, 0, 0.17, (s * Math.PI) / 2, 0x2f5aa8);
      under(g, TAIL, { frame: PLATE.frame });
      plan(g, W + 0.02, L, 0.26, EAVE, l.roof, shiny(0.4), l.round, 0.76, 0, 0.12);
      // Kuppel wie eine Käseglocke, mit Knauf
      g.cyl(0.62, 0.64, 0.08, 0, EAVE + 0.2, 0.3, BRASS, shiny(1), 18);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        for (let k = 0; k < 3; k++) {
          const p = (t: number) => [Math.cos(a) * Math.cos(t) * 0.58, EAVE + 0.26 + Math.sin(t) * 0.42, 0.3 + Math.sin(a) * Math.cos(t) * 0.58];
          rod(g, p((k / 3) * 1.5), p(((k + 1) / 3) * 1.5), 0.016, BRASS, shiny(1));
        }
      }
      pearl(g, 0.07, 0, EAVE + 0.72, 0.3, BRASS, shiny(1));
      // Zwei Schlusslichter und ein Teller mit Zugzeichen
      for (const s of [-1, 1]) g.cyl(0.07, 0.07, 0.04, s * 0.42, 1.02, -h + 0.1, 0xff3a24, bulb(3, { rx: Math.PI / 2, rz: 0 }), 10);
      g.at(0, 1.08, -h - 0.015, Math.PI, () => plate(g, 0.2));
    },
    'tellerheck/raum': (g) => {
      const L = TAIL - 0.34;
      g.box(W - 0.12, 0.03, L - 0.9, 0, FLOOR - 0.02, 0.4, 0x2f4f7a, lit(0.5));
      g.cyl(W / 2 - 0.09, W / 2 - 0.09, 0.03, 0, FLOOR - 0.02, -TAIL / 2 + 0.88, 0x2f4f7a, lit(0.5), 16);
      g.box(W - 0.12, 0.03, L - 0.9, 0, EAVE - 0.03, 0.4, 0xf4dfb4, lit(0.8));
      g.cyl(W / 2 - 0.09, W / 2 - 0.09, 0.03, 0, EAVE - 0.03, -TAIL / 2 + 0.88, 0xf4dfb4, lit(0.8), 16);
      for (const s of [-1, 1]) g.box(0.012, 0.6, L - 1, s * (W / 2 - 0.062), FLOOR, 0.4, 0xe2b27a, lit(0.5));
      g.box(W - 0.2, EAVE - FLOOR - 0.01, 0.03, 0, FLOOR, TAIL / 2 - 0.86, 0xe2b27a, lit(0.5));
      g.ball(0.4, 0, EAVE + 0.2, 0.3, 0xffd694, lit(0.9, { sy: 0.8 }), 9);
      for (const [x, z, ry] of lounge) g.at(x, FLOOR, z, ry, () => {
        soft(g, 0.42, 0.24, 0.36, 0, 0.05, 0, 0x2f5aa8, lit(0.5), 0.06);
        soft(g, 0.42, 0.56, 0.1, 0, 0.12, -0.19, 0x2f5aa8, lit(0.5), 0.05);
      });
      for (let i = 0; i < 4; i++) pearl(g, 0.05, 0, EAVE - 0.09, -2.2 + i * 1.35, 0xffe2b0, bulb(2.4));
    },
    'tellerheck/haube': (g) => plan(g, W - 0.1, TAIL - 0.34, 0.22, 0, 0xeaf1fa, {}, 0.24, 0.72, 0, 0.1),
  },
  far: (g) => {
    farCoach(g, TAIL, PLATE);
    g.ball(0.55, 0, EAVE + 0.2, 0.3, 0xffd694, lit(0.9, { sy: 0.8 }), 7);
    for (const s of [-1, 1]) g.box(0.12, 0.12, 0.05, s * 0.45, 1.02, -TAIL / 2 + 0.06, 0xff3a24, bulb(3));
  },
  show: (r) => {
    r.put('tellerheck/kasten', r.body);
    r.put('tellerheck/raum', r.body);
    running(r);
    guests(r, lounge, 0.62);
    if (r.snow > 0.03) r.put('tellerheck/haube', r.body, 0, EAVE - 0.05 + r.snow * 0.1, 0);
  },
  pools: [{ z: 0, r: 4.4, power: 0.42, kind: 'warm' }, { z: -3.6, r: 2, power: 0.4, kind: 'rot' }],
  seats: { at: lounge, y: SEAT },
};
/** Porzellanteller mit blauem Rand, Schauseite +z */
export function plate(g: Geo, r: number): void {
  lathe(g, [[0, 0], [r * 0.6, 0], [r * 0.7, r * 0.12], [r, r * 0.2], [r, r * 0.14], [r * 0.7, 0], [r * 0.55, -r * 0.1], [0, -r * 0.1]], 0, 0, 0, 0xfaf8f0, shiny(0.35, { rx: Math.PI / 2 }), 20);
  for (const [k, w] of [[0.95, 0.035], [0.66, 0.02]] as const) rim(g, r * k, r * w, 0, 0, r * (k > 0.8 ? 0.2 : 0.1), 0x2f5aa8);
}

/* --------------------------------------------------------- gemeinsame Teile */
export const COMMON: Readonly<Record<string, Draw>> = {
  'wagen/drehgestell': bogie(BASE),
  'wagen/achse': wheelset(WHEEL, 12),
  kellnerin: (g) => {
    stander(g, 0, 0, 0, 0x26303c, 0x8a4a2a, 'haar', 0, 0.3);
    g.box(0.24, 0.3, 0.02, 0, 0.3, 0.2, 0xffffff, { rx: -0.16 });
    g.cyl(0.17, 0.17, 0.015, 0, 0.55, 0.4, 0xc9ced4, shiny(1), 12);
    for (const [x, z] of [[-0.07, 0.36], [0.07, 0.42]] as const) g.cyl(0.035, 0.03, 0.07, x, 0.565, z, 0xb8443a, {}, 7);
  },
  koch: (g) => {
    stander(g, 0, 0, 0, 0xf4f1ea, 0xffffff, 'haar', 0, 0.3);
    g.cyl(0.15, 0.13, 0.2, 0, 1.0, -0.01, 0xffffff, {}, 9);
  },
  schaffner: (g) => sitter(g, 0, 0, 0, 0x27406a, 0x27406a, 'schirm'),
  ...Object.fromEntries(GUESTS.map(([coat, hat, style], i) => [`gast/${i}`, ((g) => sitter(g, 0, 0, 0, coat, hat, style)) as Draw])),
};

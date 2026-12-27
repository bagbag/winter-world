import { TAU, clamp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, WARES, board, bunting, carton, cross, flat, jarLamp, lamp, lath, lights, pencil, pin, plate, rod, sag, sheet, slab, tape, turn, type Model, type V3 } from './kit.ts';

/** Alles, was man zum Einweihen braucht. Festplatz, Band, Bühne, Ehrentribüne, Wegweiser. */

/* ------------------------------------------------------------ Festplatz */
/** Zeichenblatt als Pflaster, mit Klebeband auf der Platte befestigt. Der Brunnen ist vorerst gezeichnet. */
export const PLATZ = { w: 27, d: 12.5, brunnen: { x: 0, z: 1.6, r: 2.1 } } as const;
const INK = 0x6f8fb5;
/** Tuschelinie am Boden */
const inked = (g: Geo, a: readonly [number, number], b: readonly [number, number], w: number, color: number = INK, y = 0.05): void => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  flat(g, [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]], (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, color, { rx: -Math.PI / 2, rz: -Math.atan2(b[1] - a[1], b[0] - a[0]), snow: 0.15 });
};
const inkRing = (g: Geo, x: number, z: number, r: number, w: number, n = 40, dash = false): void => {
  for (let i = 0; i < n; i++) if (!dash || i % 2) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; inked(g, [x + Math.cos(a) * r, z + Math.sin(a) * r], [x + Math.cos(b) * r, z + Math.sin(b) * r], w); }
};
export const festplatz: Model = {
  name: 'Festplatz',
  area: { x0: -PLATZ.w / 2, x1: PLATZ.w / 2, z0: -PLATZ.d / 2, z1: PLATZ.d / 2, top: 0.4 },
  base: (g) => {
    const { w, d, brunnen: b } = PLATZ;
    // Blatt mit einer aufgerollten Ecke vorn rechts
    sheet(g, 24, 12, (u, v) => {
      const c = Math.max(0, u + v - 1.86) * 9, x = (u - 0.5) * w, z = (v - 0.5) * d;
      return [x - c * 0.7, 0.035 + Math.min(0.5, c * c * 0.3), z - c * 0.7];
    }, C.papier, { snow: 0.3 });
    inkRing(g, b.x, b.z, b.r, 0.12);
    inkRing(g, b.x, b.z, b.r * 0.78, 0.07);
    for (const s of [-1, 1]) { inked(g, [s * (w / 2 - 0.5), -d / 2 + 0.5], [s * (w / 2 - 0.5), d / 2 - 1.9], 0.09); inked(g, [-w / 2 + 0.5, s * (d / 2 - 0.5)], [w / 2 - (s > 0 ? 2 : 0.5), s * (d / 2 - 0.5)], 0.09); }
  },
  detail: (g) => {
    const { w, d, brunnen: b } = PLATZ, rng = makeRng(4);
    // Pflaster: Zuerst sorgfältig, nach außen wurde es Abend
    for (let r = 0; r < 12; r++) for (let c = 0; c < 26; c++) {
      const x = -12.4 + c * 0.98 + (r % 2) * 0.48, z = -5.4 + r * 0.95, k = Math.hypot(x - b.x, z - b.z);
      if (k < b.r + 0.7 || Math.abs(x) > w / 2 - 1.2 || z > d / 2 - 1.2 || rng() < (k - 4) / 9) continue;
      inked(g, [x - 0.42, z - 0.36], [x + 0.42, z - 0.36], 0.035); inked(g, [x - 0.42, z + 0.36], [x + 0.42, z + 0.36], 0.035);
      inked(g, [x - 0.42, z - 0.36], [x - 0.42, z + 0.36], 0.035); inked(g, [x + 0.42, z - 0.36], [x + 0.42, z + 0.36], 0.035);
    }
    // Wasserstrahlen und Wellen des gezeichneten Brunnens
    inkRing(g, b.x, b.z, b.r * 0.5, 0.05, 24, true); inkRing(g, b.x, b.z, b.r * 0.25, 0.05, 16);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; inked(g, [b.x + Math.cos(a) * 0.65, b.z + Math.sin(a) * 0.65], [b.x + Math.cos(a) * 1.0, b.z + Math.sin(a) * 1.0], 0.05); }
    // Gestrichelter Weg vom Band zum Portal, Maß am Rand
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (-5.5 + i * 0.7 < b.z - b.r - 0.5) inked(g, [s * 1, -5.9 + i * 0.7], [s * 1, -5.5 + i * 0.7], 0.06, WARE.band);
    for (const [x, z, a] of [[-13.2, -5.9, 0.8], [13.2, -5.9, -0.8], [-13.2, 5.9, -0.8], [-4.5, 6.2, 1.5], [5, 6.2, 1.6]] as const) g.box(1.7, 0.03, 0.5, x, 0.045, z, C.band, { ry: a, snow: 0.1 });
    // Der Zeichenstift liegt noch da, Radiergummi und Krümel auch
    pencil(g, [9.2, 0.19, 5.1], [12.1, 0.19, 4.4], 0.14, WARE.holz, { snow: 0.3 });
    g.box(0.8, 0.32, 0.5, 8.4, 0.045, 4.6, WARE.salz, { ry: 0.5, snow: 0.3 });
    g.box(0.34, 0.33, 0.51, 8.6, 0.045, 4.5, WARE.papier, { ry: 0.5, snow: 0.3 });
    for (let i = 0; i < 9; i++) g.ball(0.05, 7.5 + rng() * 0.9, 0.06, 4.2 + rng() * 0.9, WARE.salz, DRY, 5);
  },
  parts: [], pose: () => ({}), lamps: [], windows: [], smokes: [],
  signs: [],
};

/* ------------------------------------------------------- Einweihungsband */
/** `cut` läuft beim Durchschneiden von 0 nach 1: Schere zu, dann fallen die Hälften. */
export type BandState = { readonly cut: number; readonly time: number };
/** Pfosten bei x = ±HALF; wer schneidet, steht bei (0, 0, 0,8) und schaut nach −z. */
const HALF = 2.3, TIE = 1.05;
export const einweihungsband: Model<BandState> = {
  name: 'Einweihungsband',
  area: { x0: -2.8, x1: 3.9, z0: -0.9, z1: 0.9, top: 1.7 },
  base: (g) => {
    for (const s of [-1, 1]) {
      turn(g, [[0.4, 0], [0.4, 0.07], [0.12, 0.16], [0.07, 0.3], [0.07, 1.15], [0.12, 1.2], [0.07, 1.26], [0, 1.28]], s * HALF, 0, 0, C.gold, { seg: 14, soft: true, snow: 0.2 });
      g.ball(0.15, s * HALF, 1.38, 0, C.gold, { snow: 0.3 }, 10);
    }
    // Kissen auf einer Garnrolle für die Schere
    g.cyl(0.34, 0.34, 0.09, 3.3, 0, 0, C.leiste, DRY, 12); g.cyl(0.21, 0.21, 0.55, 3.3, 0.09, 0, WARE.papier, DRY, 12); g.cyl(0.34, 0.34, 0.09, 3.3, 0.64, 0, C.leiste, DRY, 12);
    g.box(0.72, 0.16, 0.6, 3.3, 0.73, 0, C.samt, DRY);
  },
  detail: (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) { g.ball(0.05, 3.3 + x * 0.36, 0.81, z * 0.3, C.gold, DRY, 6); g.beam([3.3 + x * 0.36, 0.8, z * 0.3], [3.3 + x * 0.42, 0.62, z * 0.36], 0.028, C.gold, DRY); }
    for (let i = 0; i < 5; i++) g.cyl(0.222, 0.222, 0.03, 3.3, 0.13 + i * 0.1, 0, 0x6fa0d6, DRY, 12);
    // Rollen unter den Pfosten: Das Band hat einen vollen Terminkalender.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.cyl(0.06, 0.06, 0.05, s * HALF + Math.cos(a) * 0.38, 0.02, Math.sin(a) * 0.38, C.eisen, { rz: Math.PI / 2, ry: a, snow: 0 }, 8); }
    // Schnipsel früherer Eröffnungen
    const r = makeRng(17);
    for (let i = 0; i < 16; i++) g.box(0.12, 0.012, r.range(0.2, 0.45), r.range(-1.7, 1.7), 0.06 + (i % 4) * 0.01, r.range(-0.8, 0.8), WARE.band, { ry: r() * 6, snow: 0 });
  },
  parts: [
    ...[-1, 1].map((s) => ({
      name: s < 0 ? 'bandLinks' : 'bandRechts', at: [s * HALF, TIE + 0.12, 0] as V3,
      draw: (g: Geo): void => sheet(g, 8, 1, (u, v) => [-s * u * HALF, (v - 0.5) * 0.26 - Math.sin(u * Math.PI * 0.5) * 0.14, 0.015 * Math.sin(u * 14)], WARE.band, { snow: 0, glow: 0.12 }),
    })),
    {
      name: 'schleife', at: [0, TIE, 0.05],
      draw: (g) => {
        for (const s of [-1, 1]) {
          sheet(g, 10, 1, (u, v) => { const a = u * TAU; return [s * (0.05 + (1 - Math.cos(a)) * 0.27), Math.sin(a) * 0.15 * (1 + 0.4 * (1 - Math.cos(a))) + s * 0.01, (v - 0.5) * 0.17 + 0.05]; }, WARE.band, { snow: 0, glow: 0.12 });
          sheet(g, 5, 1, (u, v) => [s * (0.04 + u * 0.26) + (v - 0.5) * 0.15, -u * 0.52 + (v - 0.5) * s * 0.04, 0.06 + Math.sin(u * 5) * 0.03], WARE.band, { snow: 0, glow: 0.12 });
        }
        g.ball(0.1, 0, 0, 0.06, 0xe2473c, { snow: 0, glow: 0.12 }, 8);
      },
    },
    ...[-1, 1].map((s) => ({
      name: s < 0 ? 'klingeLinks' : 'klingeRechts', at: [3.3, 0.93 + s * 0.012, -0.02] as V3,
      draw: (g: Geo): void => {
        // Spitze nach −z, Griff nach +z; beide Hälften drehen um die Schraube
        g.at(0, 0, 0, 0, () => slab(g, [[s * 0.012, 0.62], [s * 0.05, 0], [s * -0.045, -0.06], [s * -0.07, 0.02], [s * -0.01, 0.62]], 0.02, 0, 0, 0, C.stahl, { rx: -Math.PI / 2, snow: 0 }));
        g.beam([0, 0.01, 0], [s * 0.12, 0.01, 0.3], 0.03, C.gold, DRY);
        g.torus(0.12, 0.03, s * 0.17, 0.01, 0.42, C.gold, { rx: Math.PI / 2, snow: 0 });
        if (s > 0) g.cyl(0.035, 0.035, 0.03, 0, 0.01, 0, C.gold, DRY, 8);
      },
    })),
  ],
  pose: ({ cut, time }) => {
    const near = smooth(0, 0.15, cut) - smooth(0.9, 1, cut), snip = smooth(0.2, 0.32, cut) - smooth(0.34, 0.4, cut), fall = smooth(0.3, 0.6, cut);
    // Beim Schneiden schwebt die Schere vor dem Band; die Hand dazu setzt die Figur.
    const lift = { x: -3.3 * near, y: 0.1 * near, z: 0.42 * near }, open = 0.35 * near * (1 - snip);
    const swing = Math.exp(-6 * clamp(cut - 0.5, 0, 1)) * Math.sin(cut * 26) * fall * 0.18, air = Math.sin(time * 1.3) * 0.02;
    return {
      bandLinks: { rz: -1.28 * fall + swing, rx: air, sx: 1 - 0.55 * fall }, bandRechts: { rz: 1.28 * fall - swing, rx: air, sx: 1 - 0.55 * fall },
      schleife: { y: -0.98 * fall * fall, z: 0.3 * fall, rx: -1.35 * fall, rz: 0.4 * fall },
      klingeLinks: { ...lift, ry: -open }, klingeRechts: { ...lift, ry: open },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};

/* ------------------------------------------------------------- Festbühne */
/** Boden der Bühne und die Plätze darauf; das Pult steht vorn rechts. */
export const BUEHNE = { y: 0.8, w: 7, d: 4.2, pult: [1.7, 0.8, 0.55] as V3, kapelle: [[-2.5, 0.8, 0.2], [-1.5, 0.8, -0.4], [-0.5, 0.8, 0.2]] as readonly V3[] } as const;
const S = BUEHNE;
export const festbuehne: Model = {
  name: 'Festbühne',
  area: { x0: -4.2, x1: 4.2, z0: -2.9, z1: 3, top: 5 },
  base: (g) => {
    const { y, w, d } = S;
    // Podest aus Paketen, darauf Bretter verschiedener Herkunft
    for (const [x, z, k, a] of [[-2.7, -1.3, 1.5, 0.05], [-0.9, -1.2, 1.4, -0.04], [0.9, -1.3, 1.5, 0.03], [2.7, -1.2, 1.4, -0.06], [-2.7, 1.1, 1.4, -0.03], [-0.9, 1.15, 1.5, 0.04], [0.9, 1.1, 1.4, 0], [2.7, 1.15, 1.5, 0.05]] as const) carton(g, k, y - 0.1, 1.4, x, 0, z, a, (x + z) % 2 > 0 ? C.pappe : C.pappeHell, false);
    const r = makeRng(6), tones = [C.leiste, 0xcfa56c, 0xe3c08d, C.leisteDunkel];
    for (let i = 0; i < 12; i++) g.box(w - 0.1 + r.range(-0.12, 0.3), 0.1, d / 12 - 0.02, r.range(-0.1, 0.1), y - 0.1, -d / 2 + ((i + 0.5) * d) / 12, tones[i % 4]!, { snow: 0.25 });
    // Rückwand: ein Streifen Himmel auf Papier, zwischen zwei Latten gespannt
    for (const s of [-1, 1]) { lath(g, [s * 3.35, 0, -2.2], [s * 3.35, 4.7, -2.2], 0.2, 0.16, C.leiste, { snow: 0.3 }); lath(g, [s * 3.35, 3.1, -2.28], [s * 3.35, 0.1, -2.85], 0.14, 0.12, C.leisteDunkel, { snow: 0.3 }); }
    sheet(g, 12, 4, (u, v) => [(u - 0.5) * 6.5, y + 0.25 + v * 3.25, -2.06 + Math.sin(u * 19) * 0.045], WARE.papier, { snow: 0, glow: 0.22 });
    g.beam([-3.6, 4.4, -2.1], [3.6, 4.4, -2.1], 0.09, C.leisteDunkel, { snow: 0.4 });
    // Pappmond und Papierwolken
    g.cyl(0.62, 0.62, 0.05, -1.8, 2.95, -1.93, 0xffe39a, { rx: Math.PI / 2, snow: 0, glow: 0.7 }, 24);
    for (const [x, yy, k] of [[0.5, 3.2, 1], [2.2, 2.5, 0.8]] as const) for (const [dx, q] of [[-0.42, 0.26], [0, 0.38], [0.45, 0.28]] as const) g.cyl(q * k, q * k, 0.04, x + dx * k, yy + (q - 0.26) * 0.7 * k, -1.92 + dx * 0.03, C.stuck, { rx: Math.PI / 2, snow: 0, glow: 0.25 }, 14);
    // Treppe an der Seite
    for (let i = 0; i < 3; i++) g.box(0.36, y - 0.2 - i * 0.2, 1.2, w / 2 + 0.28 + i * 0.34, 0, 0.3, i % 2 ? C.leiste : 0xcfa56c, { snow: 0.3 });
    // Rednerpult: hochkant gestellte Streichholzschachtel mit schräger Platte
    const [px, , pz] = S.pult;
    g.box(0.72, 0.66, 0.42, px, y, pz + 0.35, WARE.papier, DRY);
    g.box(0.86, 0.06, 0.6, px, y + 0.7, pz + 0.35, C.leiste, { rx: 0.32, snow: 0 });
  },
  detail: (g) => {
    const { y, w, d } = S, [px, , pz] = S.pult;
    for (const [x, a] of [[-2.7, 0.3], [-0.9, -0.2], [0.9, 0.1], [2.7, -0.3]] as const) { tape(g, x, y * 0.5, 1.88, 1.1, 0.2, { rz: a * 0.3 }); }
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) g.cyl(0.03, 0.03, 0.012, s * 2.9, y, -d / 2 + ((i + 0.5) * d) / 12, C.stahl, DRY, 6);
    // Falten im Himmel, Klebeband oben
    for (const x of [-2.9, -0.8, 1.2, 2.9]) tape(g, x, y + 3.45, -1.98, 0.8, 0.24, { rz: 1.5 + x * 0.04 });
    const r = makeRng(12);
    for (let i = 0; i < 16; i++) { const x = r.range(-3, 3), yy = r.range(y + 0.6, y + 3.1); slab(g, [[0, 0.09], [0.025, 0.025], [0.09, 0], [0.025, -0.025], [0, -0.09], [-0.025, -0.025], [-0.09, 0], [-0.025, 0.025]], 0.02, x, yy, -1.98, 0xffe9ae, { snow: 0, glow: 1.1 }); }
    // Pult: Wappen, Redenstapel, Nadelmikrofon, Wasserglas aus einer Perle
    g.box(0.44, 0.44, 0.02, px, y + 0.12, pz + 0.57, C.stuck, DRY);
    slab(g, [[-0.15, 0.03], [0.15, 0.03], [0.15, 0.2], [0.2, 0.2], [0, 0.38], [-0.2, 0.2], [-0.15, 0.2]], 0.02, px, y + 0.13, pz + 0.575, WARE.band, DRY);
    for (let i = 0; i < 5; i++) g.box(0.4, 0.02, 0.3, px - 0.12 + (i % 2) * 0.02, y + 0.77 + i * 0.022, pz + 0.33, i % 2 ? C.papier : 0xe6dabc, { rx: 0.32, ry: (i % 3) * 0.05, snow: 0 });
    g.beam([px + 0.28, y + 0.7, pz + 0.5], [px + 0.24, y + 1.12, pz + 0.38], 0.018, C.stahl, DRY); g.ball(0.07, px + 0.24, y + 1.14, pz + 0.37, C.eisen, DRY, 8);
    // Drei Stühle für die Kapelle, Notenständer aus Büroklammern
    for (const [x, , z] of S.kapelle) {
      turn(g, [[0.2, 0], [0.2, 0.06], [0.1, 0.12], [0.1, 0.34], [0.2, 0.4], [0.2, 0.46], [0, 0.46]], x, y, z, WARE.glas, { seg: 10, snow: 0 });
      g.beam([x, y, z + 0.7], [x, y + 0.72, z + 0.66], 0.018, C.stahl, DRY);
      g.box(0.42, 0.3, 0.02, x, y + 0.66, z + 0.64, C.papier, { rx: -0.35, snow: 0 });
      for (let i = 0; i < 3; i++) g.box(0.32, 0.014, 0.01, x, y + 0.73 + i * 0.07, z + 0.625 - i * 0.022, C.blei, { rx: -0.35, snow: 0 });
    }
    bunting(g, [-w / 2 - 0.1, 4.55, -2.05], [w / 2 + 0.1, 4.55, -2.05], 0.45, 15);
    // Vorhang an der Bühnenkante aus Bandresten
    for (let i = 0; i < 23; i++) if (i % 11 !== 7) sheet(g, 1, 2, (u, v) => [-3.4 + i * 0.3 + u * 0.24, y - 0.02 - v * (0.34 + (i % 3) * 0.06), d / 2 + 0.05 + v * v * 0.05], i % 3 === 1 ? C.stuck : WARE.band, { snow: 0, glow: 0.1 });
    for (let i = 0; i < 6; i++) jarLamp(g, -2.9 + i * 1.16, y, d / 2 - 0.22, 0.75);
    lights(g, sag([-3.35, 4.62, -2], [3.35, 4.62, -2], 0.25, 14));
    cross(g, 3.35, 3, -2.1, 0.6); cross(g, -3.35, 3, -2.1, 0.6);
    // Goldener Spaten: sofort einsetzbar
    g.at(-3.75, 0, 0.9, 0.5, () => { lath(g, [0, 0.35, 0.1], [0, 1.25, -0.1], 0.06, 0.06, C.leisteDunkel, DRY); slab(g, [[-0.15, 0.4], [0.15, 0.4], [0.15, 0.1], [0, -0.05], [-0.15, 0.1]], 0.03, 0, 0, 0.12, C.gold, { snow: 0, rx: -0.2 }); g.box(0.26, 0.06, 0.06, 0, 1.24, -0.1, C.gold, DRY); });
  },
  parts: [], pose: () => ({}),
  lamps: [lamp(-1.8, 1.2, 1.2, 4.2, 0.75), lamp(1.7, 1.2, 1.2, 4.2, 0.85), lamp(0, 1.4, -1.2, 4, 0.5)],
  windows: [], smokes: [],
  signs: [plate('Wir eröffnen heute:\n(bitte eintragen)', 1.55, 2.0, -1.88, 0, 1.9, 0.62)],
};

/* ---------------------------------------------------------- Ehrentribüne */
const ROWS = [0, 1, 2] as const, SEATS = [0, 1, 2, 3, 4, 5] as const, STEP = 0.5, STOOL = 0.42;
/** Sitzplätze, Blick nach +z; Höhe ist die Sitzfläche. Der letzte Hocker oben rechts bleibt Gästen von auswärts. */
export const SITZE: readonly V3[] = ROWS.flatMap((r) => SEATS.map((c): V3 => [-2.7 + c * 1.02 + (c > 2 ? 0.3 : 0), r * STEP + STOOL + (r ? 0.02 : 0), 0.9 - r * 1.15]));
/** Hocker ohne Vorzugsplatz; einer kippelt */
const stool = (g: Geo, [x, y, z]: V3, i: number, near: boolean): void => {
  const ry = ((i * 37) % 7) * 0.05 - 0.15, tone = [C.pappe, C.pappeHell, 0xa97e4f][i % 3]!;
  if (!near) { g.box(0.56, STOOL, 0.5, x, y - STOOL, z, tone, { ry, snow: 0.45 }); return; }
  g.at(x, y - STOOL, z, ry, () => {
    g.box(0.18, 0.07, 0.012, 0, 0.24, 0.25, C.pappeDunkel, DRY);
    g.box(0.18, 0.07, 0.012, 0, 0.24, -0.25, C.pappeDunkel, DRY);
    g.box(0.52, 0.03, 0.46, 0, STOOL, 0, WARES[(i * 5 + 2) % 6]!, { snow: 0.3 });
    for (const s of [-1, 1]) g.box(0.014, 0.18, 0.12, s * 0.281, 0.22, 0, C.band, DRY);
  });
};
export const ehrentribuene: Model = {
  name: 'Ehrentribüne',
  area: { x0: -3.9, x1: 3.9, z0: -2.4, z1: 1.6, top: 4.4 },
  base: (g) => {
    for (const r of ROWS.slice(1)) for (let i = 0; i < 4; i++) carton(g, 1.66, r * STEP, 1.12, -2.55 + i * 1.7, 0, 0.9 - r * 1.15, 0, (i + r) % 2 ? C.pappe : C.pappeHell, false);
    for (const r of ROWS.slice(1)) g.box(6.9, 0.03, 1.14, 0, r * STEP, 0.9 - r * 1.15, r > 1 ? 0xcfa56c : C.leiste, { snow: 0.3 });
    SITZE.forEach((p, i) => stool(g, p, i, false));
    // Geländer hinten, Fahnenlatten
    for (const s of [-1, 1]) lath(g, [s * 3.55, 0, -2.05], [s * 3.55, 4.1, -2.05], 0.16, 0.14, C.leiste, { snow: 0.4 });
    for (const y of [1.75, 2.15]) g.box(7.1, 0.1, 0.07, 0, y, -2.05, C.leisteDunkel, { snow: 0.4 });
  },
  detail: (g) => {
    SITZE.forEach((p, i) => stool(g, p, i, true));
    for (const r of ROWS.slice(1)) for (let i = 0; i < 4; i++) { const x = -2.55 + i * 1.7, z = 0.9 - r * 1.15 + 0.565; tape(g, x, r * STEP * 0.5, z, 1.3, 0.16); flat(g, [[-0.07, 0], [0.07, 0], [0.07, 0.17], [0.15, 0.17], [0, 0.32], [-0.15, 0.17], [-0.07, 0.17]], x + 0.55, r * STEP - 0.4, z + 0.016, C.pappeDunkel); }
    bunting(g, [-3.55, 4, -2.05], [3.55, 4, -2.05], 0.5, 15, 3);
    lights(g, sag([-3.55, 3.9, -2], [3.55, 3.9, -2], 0.4, 13));
    // Stufen im Mittelgang, Fähnchen im Glas, Thermoskanne, Wolldecke
    for (const r of [1, 2]) g.box(0.36, 0.25, 0.3, 0, (r - 1) * STEP + 0.03, 1.62 - r * 1.15 , C.leisteDunkel, { snow: 0.3 });
    g.at(3.45, 0, 1.15, 0, () => { g.cyl(0.2, 0.17, 0.4, 0, 0, 0, WARE.glas, DRY, 12); for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.12; g.beam([x * 0.4, 0.2, z * 0.4], [x, 0.85, z], 0.012, C.leiste, DRY); slab(g, [[0, 0], [0.26, -0.08], [0, -0.17]], 0.012, x, 0.85, z, WARES[i]!, { ry: a * 0.4, snow: 0 }); } });
    g.box(0.6, 0.05, 0.54, SITZE[7]![0], SITZE[7]![1] + 0.03, SITZE[7]![2], WARE.band, { snow: 0 });
    for (const k of [-0.15, 0.1]) g.box(0.61, 0.052, 0.05, SITZE[7]![0], SITZE[7]![1] + 0.031, SITZE[7]![2] + k, C.stuck, DRY);
    g.cyl(0.08, 0.08, 0.3, -3.35, STEP + 0.03, 0.05, C.stahl, DRY, 10); g.cyl(0.06, 0.08, 0.09, -3.35, STEP + 0.33, 0.05, WARE.band, DRY, 10);
    for (const s of [-1, 1]) cross(g, s * 3.55, 1.98, -1.95, 0.5);
  },
  parts: [], pose: () => ({}),
  lamps: [lamp(0, 1.5, 0.2, 5, 0.5)],
  windows: [], smokes: [],
  signs: [plate('Ehrentribüne\nbis 1 Ehrengast', -2.7, 2.62, -1.98, 0, 1.6, 0.56, { bg: '#9c2430', fg: '#fff0d0' }), plate('Reserviert für die Reserve', 2.55, 1.98, -1.98, 0, 1.6, 0.26)],
};

/* ------------------------------------------------------------- Schilder */
type Arrow = { readonly text: string; readonly y: number; readonly ry: number; readonly w: number; readonly color: number; readonly bg: string; readonly fg: string };
const ARROWS: readonly Arrow[] = [
  { text: 'Rathaus', y: 3.05, ry: 2.6, w: 1.5, color: WARE.papier, bg: '#3f78b8', fg: '#fff3d4' },
  { text: 'Schraubzwinge', y: 2.6, ry: -0.35, w: 1.9, color: 0xd5652c, bg: '#d5652c', fg: '#fff3d4' },
  { text: 'Fähre', y: 2.15, ry: 3.35, w: 1.2, color: WARE.glas, bg: '#3f9a62', fg: '#fff3d4' },
  { text: 'Später', y: 1.7, ry: 0.5, w: 1.3, color: C.papier, bg: '#f4ecd9', fg: '#3f3f4a' },
];
/** Wegweiser: Der Pfeil „Später“ zeigt auf die leere Platte. */
export const wegweiser: Model = {
  name: 'Wegweiser',
  area: { x0: -2.1, x1: 2.1, z0: -1.4, z1: 1.4, top: 3.8 },
  base: (g) => {
    pencil(g, [0, 0, 0], [0, 3.8, 0], 0.11, WARE.band);
    turn(g, [[0.42, 0], [0.42, 0.1], [0.2, 0.24], [0, 0.24]], 0, 0, 0, C.leim, { seg: 12, soft: true, snow: 0.3 });
    for (const a of ARROWS) g.at(0, a.y, 0, a.ry, () => slab(g, [[0.02, -0.18], [a.w, -0.18], [a.w + 0.26, 0], [a.w, 0.18], [0.02, 0.18]], 0.06, 0, 0, 0.09, a.color, { snow: 0.3 }));
  },
  detail: (g) => { for (const a of ARROWS) g.at(0, a.y, 0, a.ry, () => { tape(g, 0.1, 0, 0.158, 0.42, 0.1, { rz: 1.5 }); }); },
  parts: [], pose: () => ({}), lamps: [], windows: [], smokes: [],
  signs: ARROWS.map((a) => { const x = a.w * 0.56, z = 0.156; return plate(a.text, x * Math.cos(a.ry) + z * Math.sin(a.ry), a.y, -x * Math.sin(a.ry) + z * Math.cos(a.ry), a.ry, a.w * 0.8, 0.28, { bg: a.bg, fg: a.fg, border: '' }); }),
};
/** Einzelnes Pappschild auf einer Leiste, Tafelmitte bei y = 1,35 */
export function zettel(text: string, w = 1.7, h = 0.62, tilt = 0): Model {
  const s = plate(text, 0, 1.35, 0.06, 0, w, h);
  return {
    name: `Schild „${text.replace('\n', ' ')}“`,
    area: { x0: -w / 2 - 0.1, x1: w / 2 + 0.1, z0: -0.2, z1: 0.2, top: 1.35 + h / 2 + 0.1 },
    base: (g) => { lath(g, [tilt, 0, -0.03], [0, 1.6, -0.03], 0.11, 0.07, C.leisteDunkel, { snow: 0.3 }); board(g, s); },
    detail: (g) => { tape(g, -w / 2 + 0.03, 1.35 + h / 2 - 0.02, 0.07, 0.34, 0.12, { rz: 0.8 }); tape(g, w / 2 - 0.03, 1.35 + h / 2 - 0.02, 0.07, 0.34, 0.12, { rz: -0.8 }); pin(g, tilt * 0.6, 0, 0.1, 0.18, WARE.band, 0.02); rod(g, [tilt - 0.02, 0, 0.12], [tilt * 0.8, 0.4, 0], 0.03, C.leiste, { snow: 0.3, n: 4 }); },
    parts: [], pose: () => ({}), lamps: [], windows: [], signs: [s], smokes: [],
  };
}

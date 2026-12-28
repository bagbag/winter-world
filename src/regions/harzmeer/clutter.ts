import type { Geo } from '../../view/geo.ts';
import { HUE, hoop, lampAt, line, match, moving, nothing, patch, pin, prism, ring, sag, sheet, still, turn, type LampSpot, type Shape, type V3, area } from './kit.ts';

/* Kleinteile am Wasser. Fuß bei y = 0, wenn nichts anderes dabeisteht. */

/** Kiste aus Furnier, 0,9 × 0,7 × 0,7; die Farbe nennt die Ware. */
export const crate = (goods: number): Shape => ({
  base: (g) => {
    g.box(0.9, 0.615, 0.7, 0, 0.04, 0, HUE.card);
    g.box(0.74, 0.1, 0.54, 0, 0.62, 0, goods, { snow: 0.4 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) {
      for (const y of [0.07, 0.29, 0.51]) g.box(0.96, 0.15, 0.05, 0, y, s * 0.365, HUE.wood);
      for (const y of [0.07, 0.29, 0.51]) g.box(0.05, 0.15, 0.7, s * 0.465, y, 0, HUE.wood);
      for (const k of [-1, 1]) g.box(0.1, 0.72, 0.06, k * 0.4, 0, s * 0.4, HUE.woodDark);
      patch(g, 0.3, 0.22, 0, 0.36, s * 0.395, goods, { ry: s > 0 ? 0 : Math.PI });
    }
  },
});
/** Korken als Fass, stehend, 0,9 hoch */
export const barrel: Shape = {
  base: (g) => turn(g, [[0.36, 0], [0.42, 0.45], [0.36, 0.9], [0.3, 0.9], [0.3, 0.84], [0, 0.84]], 0, 0, 0, HUE.cork, { seg: 14 }),
  detail: (g) => {
    for (const y of [0.16, 0.72]) hoop(g, 0.4, 0.03, 0, y, 0, HUE.iron, { seg: 14 });
    for (const [x, z, a] of ring(9, 0.408, 0.3)) g.ball(0.035, x, 0.3 + ((a * 7) % 3) * 0.1, z, 0x9b6f45, { sz: 0.4, ry: a, snow: 0 }, 5);
  },
};
/** Pralles Säckchen, 1 lang, 0,45 hoch */
export const sack = (color: number = HUE.flour, mark: number = HUE.paper): Shape => ({
  base: (g) => sheet(g, 'sack', 12, 6, (u, v) => {
    const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, k = Math.cos(b) ** 0.5, c = Math.cos(a), s = Math.sin(a);
    return [Math.sign(c) * Math.abs(c) ** 0.55 * 0.5 * k, 0.22 + Math.sin(b) * 0.23, -Math.sign(s) * Math.abs(s) ** 0.55 * 0.31 * k];
  }, color, { snow: 0.5 }),
  detail: (g) => {
    patch(g, 0.62, 0.1, 0, 0.455, 0, mark, { rx: -Math.PI / 2 });
    for (const s of [-1, 1]) {
      g.cone(0.09, 0.15, s * 0.52, 0.16, 0.2, color, { rz: s * 1.1 }, 6);
      g.cone(0.09, 0.15, s * 0.52, 0.16, -0.2, color, { rz: s * 1.1 }, 6);
      g.beam([s * 0.485, 0.2, -0.22], [s * 0.485, 0.2, 0.22], 0.016, HUE.band);
    }
  },
});
/** Aufgeschossene Leine, liegt flach */
export const coil: Shape = {
  base: (g) => turn(g, [[0.44, 0], [0.46, 0.12], [0.36, 0.2], [0.2, 0.16], [0.18, 0]], 0, 0, 0, HUE.rope, { seg: 16, soft: true }),
  detail: (g) => {
    for (const [r, y] of [[0.43, 0.06], [0.41, 0.15], [0.32, 0.19], [0.23, 0.17]] as const) hoop(g, r, 0.045, 0, y, 0, HUE.rope, { seg: 18 });
    line(g, [[0.42, 0.06, 0.1], [0.62, 0.03, 0.3], [0.66, 0.03, 0.52]], 0.04, HUE.rope);
  },
};
/** Halmakegel als Poller mit umgelegter Leine, 0,95 hoch */
export const bollard: Shape = {
  base: (g) => turn(g, [[0.36, 0], [0.36, 0.08], [0.3, 0.16], [0.17, 0.5], [0.15, 0.58], [0.24, 0.66], [0.27, 0.78], [0.2, 0.91], [0, 0.96]], 0, 0, 0, HUE.band, { seg: 14, soft: true }),
  detail: (g) => { for (const y of [0.34, 0.42, 0.5]) hoop(g, 0.22 - (y - 0.34) * 0.3, 0.04, 0, y, 0, HUE.rope, { seg: 14, rz: 0.06 }); },
};
/** Mantelknopf als Rettungsring, steht senkrecht; Mitte im Ursprung, Radius 0,36 */
export const lifebuoy: Shape = {
  base: (g) => turn(g, [[0.2, -0.05], [0.36, -0.05], [0.38, 0], [0.34, 0.06], [0.2, 0.05], [0.18, 0], [0.2, -0.05]], 0, 0, 0, HUE.flour, { rx: Math.PI / 2, seg: 18, snow: 0.3 }),
  detail: (g) => { for (const [x, y, a] of ring(4, 0.28, 0.6)) g.box(0.13, 0.24, 0.135, x, y - 0.12, 0, HUE.band, { rz: -a, snow: 0 }); },
};
/** Sicherheitsnadel als Anker, lehnt senkrecht, 1,1 hoch */
export const anchor: Shape = {
  base: (g) => line(g, [[0, 1.1, 0], [0, 0.1, 0], [0.26, 0.02, 0], [0.48, 0.3, 0]], 0.05, HUE.steel),
  detail: (g) => {
    line(g, [[0, 0.1, 0], [-0.26, 0.02, 0], [-0.48, 0.3, 0]], 0.05, HUE.steel);
    g.torus(0.13, 0.035, 0, 1.2, 0, HUE.steel);
    g.beam([-0.3, 0.88, 0], [0.3, 0.88, 0], 0.045, HUE.woodDark);
    for (const s of [-1, 1]) g.cone(0.1, 0.2, s * 0.48, 0.24, 0, HUE.steel, { rz: -s * 0.5 }, 4);
  },
};
/** Kailaterne: Streichholzschaft, Glasperle als Licht, Fingerhut als Dach. 3 hoch */
export const lantern = still({
  name: 'Kailaterne', area: area(-0.3, 0.3, -0.3, 0.3, 3.1),
  base: (g) => {
    g.cyl(0.13, 0.22, 0.22, 0, 0, 0, HUE.iron, {}, 8);
    g.cyl(0.06, 0.08, 2.3, 0, 0.2, 0, HUE.iron, {}, 6);
    g.ball(0.24, 0, 2.66, 0, 0xffd08a, { glow: 4, snow: 0 }, 10);
    turn(g, [[0.32, 2.76], [0.24, 3.02], [0.1, 3.12], [0, 3.13]], 0, 0, 0, HUE.brass, { seg: 12, snow: 0.7 });
  },
  detail: (g) => {
    hoop(g, 0.3, 0.035, 0, 2.77, 0, HUE.brass, { seg: 12 });
    for (const [x, z] of ring(4, 0.25)) g.beam([x, 2.42, z], [x, 2.8, z], 0.018, HUE.iron);
    g.cyl(0.2, 0.1, 0.1, 0, 2.36, 0, HUE.iron, {}, 8);
    g.beam([0, 2.1, 0], [0.34, 2.1, 0], 0.025, HUE.iron);
  },
  lamps: [lampAt(0, 2.66, 0, 6.5, 0.85)],
});
/** Boje: Korken mit Stecknadel, Wasserlinie bei y = 0 */
export const buoy: Shape = {
  base: (g) => {
    turn(g, [[0.38, -0.4], [0.44, 0.35], [0.4, 0.4], [0, 0.4]], 0, 0, 0, HUE.cork, { seg: 14 });
    g.cyl(0.445, 0.435, 0.16, 0, 0.08, 0, HUE.band, { snow: 0 }, 14);
    pin(g, 0, 0.4, 0, 1.3, HUE.band, 0.04);
  },
  detail: (g) => {
    sheet(g, 'wimpel', 3, 1, (u, v) => [0.03 + u * 0.55, 1.45 - v * 0.34 * (1 - u) - u * 0.17, Math.sin(u * 5) * 0.05], HUE.flour, { both: true, snow: 0 });
    g.torus(0.1, 0.025, 0, 0.42, 0.24, HUE.iron, { rx: 0.4 });
  },
};
/** Gefaltete Papiermöwe, 0,5 lang, Schnabel nach +z. Flügel schlagen um ihre Wurzel. */
const wing = (s: number): Shape => ({
  base: (g) => {
    sheet(g, 'fluegel' + s, 2, 1, (u, v) => [s * u * 0.5, u * 0.12 - Math.max(0, u - 0.5) * 0.3, 0.13 - v * 0.26 - u * 0.1], HUE.flour, { both: true, snow: 0 });
    sheet(g, 'spitze' + s, 1, 1, (u, v) => [s * (0.4 + u * 0.101), 0.049 - 0.061 * u, 0.055 - u * 0.02 - v * 0.27], HUE.paper, { both: true, snow: 0 });
  },
  detail: nothing,
});
/** Flügelschlag: 0 angelegt, ±0,7 im Flug */
export const gull = moving<number>({
  name: 'Papiermöwe', area: area(-0.5, 0.5, -0.3, 0.4, 0.4),
  base: (g) => {
    sheet(g, 'moewe', 1, 2, (u, v) => [(v - 0.5) * 0.18 * (u ? 0.4 : 1), 0.16 + Math.abs(v - 0.5) * 0.24, 0.24 - u * 0.52], HUE.flour, { both: true, snow: 0 });
    g.cone(0.085, 0.2, 0, 0.24, 0.24, HUE.flour, { rx: 0.5, snow: 0 }, 4);
    g.cone(0.03, 0.13, 0, 0.27, 0.36, HUE.wood, { rx: Math.PI / 2, snow: 0 }, 4);
    for (const s of [-1, 1]) g.beam([s * 0.04, 0, 0], [s * 0.04, 0.2, 0], 0.011, HUE.wood);
  },
  parts: ([['flügelLinks', 1], ['flügelRechts', -1]] as const).map(([name, s]) => ({ ...wing(s), name, at: [s * 0.03, 0.28, 0] as const })),
  pose: (beat) => ({ 'flügelLinks': { rz: beat }, 'flügelRechts': { rz: -beat } }),
});
/** Papiermöwe mit angelegten Flügeln, als stilles Kleinteil */
export const sittingGull = (g: Geo): void => {
  gull.base(g);
  for (const s of [-1, 1]) sheet(g, 'ruhe' + s, 2, 1, (u, v) => [s * (0.05 + v * 0.07), 0.3 - v * 0.14, 0.14 - u * 0.46], s > 0 ? HUE.flour : 0xe4dfd6, { both: true, snow: 0 });
};
/** Gestell mit Fischernetz aus Nähgarn, 3,2 breit, 1,9 hoch; Korkschwimmer oben */
export const netRack: Shape = {
  base: (g) => {
    for (const s of [-1, 1]) {
      match(g, [s * 1.6, 0, -0.35], [s * 1.6, 1.95, 0], 0.06);
      match(g, [s * 1.6, 0, 0.35], [s * 1.6, 1.8, 0], 0.06, HUE.wood, false);
    }
    g.beam([-1.75, 1.8, 0], [1.75, 1.8, 0], 0.055, HUE.woodDark);
    for (let i = 0; i < 7; i++) g.cyl(0.09, 0.09, 0.2, -1.35 + i * 0.45, 1.7, 0.09, i % 2 ? HUE.cork : HUE.band, { rz: Math.PI / 2 }, 7);
  },
  detail: (g) => {
    const p = (u: number, v: number): V3 => [-1.45 + u * 2.9, 1.76 - v * (1.35 + 0.22 * Math.sin(u * 9)), 0.1 + v * (0.42 + 0.12 * Math.sin(u * 12))];
    const O = { snow: 0 };
    for (let i = 0; i < 13; i++) for (let j = 0; j < 6; j++) {
      const [a, b] = [i / 13, (i + 1) / 13], [c, d] = [j / 6, (j + 1) / 6];
      thread(g, p(a, c), p(b, d), 0x3f8a86, O);
      thread(g, p(b, c), p(a, d), 0x3f8a86, O);
    }
    for (let i = 0; i < 6; i++) g.ball(0.05, ...p((i + 0.5) / 6, 1), HUE.iron, O, 5);
  },
};
const thread = (g: Geo, a: V3, b: V3, color: number, o: { snow: number }): void => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  g.box(0.018, 0.018, l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.009, (a[2] + b[2]) / 2, color, { ...o, ry: Math.atan2(b[0] - a[0], b[2] - a[2]), rx: -Math.asin((b[1] - a[1]) / l) });
};
/** Sackkarre, lehnt nach hinten; Rad aus zwei Knöpfen */
export const handcart: Shape = {
  base: (g) => {
    for (const s of [-1, 1]) {
      g.beam([s * 0.24, 0.18, 0.1], [s * 0.24, 1.25, -0.4], 0.035, HUE.band);
      turn(g, [[0, -0.05], [0.18, -0.05], [0.2, 0], [0.18, 0.05], [0, 0.05]], s * 0.34, 0.2, 0, HUE.iron, { rz: Math.PI / 2, seg: 12 });
    }
    g.box(0.56, 0.04, 0.4, 0, 0.05, 0.3, HUE.steel);
  },
  detail: (g) => {
    for (const t of [0.25, 0.5, 0.75, 0.98]) g.beam([-0.24, 0.18 + 1.07 * t, 0.1 - 0.5 * t], [0.24, 0.18 + 1.07 * t, 0.1 - 0.5 * t], 0.028, HUE.band);
    g.beam([-0.36, 0.2, 0], [0.36, 0.2, 0], 0.03, HUE.steel);
  },
};
/** Buntstift als Pfahl, Spitze oben oder unten */
export function pencil(g: Geo, x: number, y: number, z: number, h: number, color: number, up = true, r = 0.15): void {
  const tip = r * 2.2;
  if (up) {
    prism(g, 6, r, r, h - tip, x, y, z, color);
    prism(g, 6, r * 0.34, r, tip * 0.66, x, y + h - tip, z, 0xe8c795, { snow: 0.3 });
    prism(g, 6, 0.01, r * 0.34, tip * 0.34, x, y + h - tip * 0.34, z, color, { snow: 0 });
  } else {
    prism(g, 6, r, r, h - tip, x, y + tip, z, color);
    prism(g, 6, r, r * 0.34, tip * 0.66, x, y + tip * 0.34, z, 0xe8c795, { snow: 0 });
    prism(g, 6, r * 0.34, 0, tip * 0.34, x, y, z, color, { snow: 0 });
  }
}
/** Lichterkette: Leine und Glühperlen; die Lampen dazu liefert `chainLamps`. */
export const chain = (g: Geo, a: V3, b: V3, drop: number, n: number, bulb = true): void => {
  const p = sag(a, b, drop, n);
  line(g, p, 0.018, HUE.iron, { snow: 0 });
  if (bulb) p.slice(1, -1).forEach(([x, y, z], i) => g.ball(0.07, x, y - 0.08, z, [0xffc46a, 0xff8a5a, 0x9fd8c0][i % 3]!, { glow: 3.2, snow: 0 }, 6));
};
export const chainLamps = (a: V3, b: V3): LampSpot[] => [lampAt((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, 4, 0.35)];

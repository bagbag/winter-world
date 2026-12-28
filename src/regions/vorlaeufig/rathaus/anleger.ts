import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, WARES, board, carton, cross, flat, jarLamp, lamp, lath, line, pencil, pin, plate, rect, rod, sag, slab, tape, turn, type Model, type V3 } from './kit.ts';
import { STEG } from './lage.ts';

/** Fähranleger: oben ein Wartehäuschen aus Pappe, dann ein Lineal als Steg, unten ein Floß aus Bleistiften. */
export type AnlegerState = {
  readonly time: number;
  /** Schranke am Steg 0 zu … 1 offen */ readonly gate: number;
  /** Glocke 0 still … 1 läutet */ readonly bell: number;
};
const { deck: DECK, head: HEAD, foot: FOOT, float: FLOAT } = STEG, W = 0.95;
const HUT = { x: 0.5, z: -1.5, w: 3, h: 2.35, d: 1.5 } as const;
const ink = 0x5a4326;

/**
 * Ursprung an Land auf Geländehöhe, Meer nach −x. `drop` ist der Höhenunterschied vom Land zum Floßdeck;
 * das Deck liegt 0,6 über dem Wasser, darunter braucht es 0,7 Tiefe. Das Boot legt an der Seite nach +z an.
 */
export function anleger(drop: number): Model<AnlegerState> {
  const F = -drop, mx = (FLOAT[0] + FLOAT[1]) / 2;
  const on = (t: number, y = 0): readonly [x: number, y: number] => [HEAD + (FOOT - HEAD) * t, DECK + (F - DECK) * t + y];
  const len = Math.hypot(FOOT - HEAD, F - DECK), slope = Math.atan2(DECK - F, HEAD - FOOT);
  /** Zeichnet auf dem Lineal: Mitte des Stegs im Ursprung, x zeigt zum Land */
  const onRamp = (g: Geo, w: number, h: number, d: number, x: number, z: number, color: number, y = 0): void => {
    const [cx, cy] = on(0.5), c = Math.cos(slope), s = Math.sin(slope), up = y + h / 2;
    g.box(w, h, d, cx + x * c - up * s, cy + x * s + up * c - h / 2, z, color, { rz: slope, snow: 0.12 });
  };
  return {
    name: 'Fähranleger',
    area: { x0: -24.5, x1: 3.6, z0: -3.4, z1: 3.6, top: 4 },
    base: (g) => {
      // Landkopf
      for (let i = 0; i < 11; i++) g.box(0.57, DECK, 5.4, HEAD + 0.3 + i * 0.6, 0, 0, [C.leiste, 0xcfa56c, 0xe3c08d][(i * 2) % 3]!, { snow: 0.35 });
      // Häuschen: Karton auf der Seite, Klappen als Vordach
      const { x, z, w, h, d } = HUT;
      g.box(w, h, 0.09, x, DECK, z - d / 2, C.pappe, { snow: 0.3 });
      for (const s of [-1, 1]) g.box(0.09, h, d, x + s * (w / 2), DECK, z, C.pappeHell, { snow: 0.3 });
      g.box(w + 0.16, 0.09, d + 0.1, x, DECK + h, z, C.pappe, { snow: 0.8 });
      g.box(w + 0.1, 0.07, 0.9, x, DECK + h + 0.12, z + d / 2 + 0.4, C.pappeHell, { rx: -0.32, snow: 0.7 });
      for (const s of [-1, 1]) g.box(0.07, h - 0.1, 0.55, x + s * (w / 2 + 0.17), DECK, z + d / 2 + 0.2, C.pappeHell, { ry: s * 0.75, snow: 0.2 });
      g.box(w - 0.3, 0.09, 0.5, x, DECK + 0.42, z - 0.42, C.leiste, DRY);
      for (const s of [-1, 1]) g.box(0.12, 0.42, 0.42, x + s * 1, DECK, z - 0.42, C.leisteDunkel, DRY);
      // Steg aus einem Lineal, auf zwei Böcken
      onRamp(g, len, 0.12, W * 2, 0, 0, 0xe9c06a);
      onRamp(g, len, 0.02, 0.1, 0, W - 0.05, C.eisen, 0.12);
      for (const t of [0.33, 0.68]) { const [px, py] = on(t, -0.1); for (const s of [-1, 1]) lath(g, [px, py, s * 0.6], [px + 0.1, F - 1.6, s * 1.3], 0.2, 0.2, C.leisteDunkel, DRY); g.box(0.22, 0.2, 2.2, px, py - 0.2, 0, C.leisteDunkel, DRY); }
      // Floß
      for (let i = 0; i < 9; i++) { const zz = -2.48 + i * 0.62, flip = i % 2 ? 1 : -1, a = FLOAT[0] - 0.4 + (i % 3) * 0.25, b = FLOAT[1] + 0.3 - (i % 2) * 0.3; pencil(g, [flip > 0 ? a : b, F - 0.41, zz], [flip > 0 ? b : a, F - 0.41, zz], 0.31, [WARE.glas, WARE.band, WARE.holz, WARE.papier][i % 4]!, DRY); }
      for (let i = 0; i < 14; i++) g.box(0.5, 0.1, 4.9, FLOAT[0] + 0.75 + i * 0.52, F - 0.1, 0, [C.leiste, 0xcfa56c, 0xe3c08d][i % 3]!, { snow: 0.3 });
      // Dalben: Bleistifte, mit der Spitze nach oben
      for (const [px, pz] of [[FLOAT[0] - 0.1, -3], [FLOAT[1] + 0.2, -3], [FLOAT[0] - 0.75, 1.2]] as const) pencil(g, [px, F - 2.6, pz], [px, F + 2.9, pz], 0.3, WARE.holz, { snow: 0.15 });
      for (const px of [FLOAT[0] + 1.2, FLOAT[1] - 1.2]) turn(g, [[0.26, 0], [0.2, 0.12], [0.17, 0.4], [0.32, 0.52], [0.3, 0.66], [0, 0.7]], px, F, 2.1, WARE.salz, { seg: 14, soft: true, snow: 0.3 });
    },
    detail: (g) => {
      const { x, z, w, h, d } = HUT, r = makeRng(71);
      // Teilstriche und Trittleisten auf dem Lineal
      const n = Math.floor(len / 0.2);
      for (let i = 1; i < n; i++) onRamp(g, 0.035, 0.012, i % 5 ? 0.22 : i % 10 ? 0.36 : 0.5, len / 2 - i * 0.2, W - 0.14 - (i % 5 ? 0.11 : i % 10 ? 0.18 : 0.25), ink, 0.12);
      for (let i = 1; i < 17; i++) onRamp(g, 0.09, 0.06, 1.1, len / 2 - i * (len / 17), -0.32, C.leisteDunkel, 0.12);
      for (const s of [-1, 1]) {
        const top: V3[] = [];
        for (let i = 0; i < 8; i++) { const [px, py] = on(0.02 + i * 0.137); pin(g, px, py, s * (W - 0.06), 0.98, i % 2 ? WARE.band : C.stuck, 0.032); top.push([px, py + 0.86, s * (W - 0.06)]); }
        for (let i = 1; i < top.length; i++) line(g, sag(top[i - 1]!, top[i]!, 0.09, 4), 0.025, WARE.band);
      }
      // Karton: Klebeband, Aufdruck, Guckloch, Kissen, vergessener Schirm
      g.box(w + 0.18, 0.012, 0.22, x, DECK + h + 0.09, z, C.band, DRY);
      for (const s of [-1, 1]) { g.box(0.012, 0.8, 0.22, x + s * (w / 2 + 0.051), DECK + h - 0.8, z, C.band, DRY); g.box(0.012, 0.09, 0.4, x + s * (w / 2 + 0.05), DECK + 1.25, z + 0.3, C.pappeDunkel, DRY); }
      flat(g, [[-0.12, 0], [0.12, 0], [0.12, 0.5], [0.3, 0.5], [0, 0.9], [-0.3, 0.5], [-0.12, 0.5]], x + 0.8, 1, z - d / 2 - 0.05, C.pappeDunkel, { ry: Math.PI });
      flat(g, rect(0, 0, 1, 0.08), x + 0.8, 0.84, z - d / 2 - 0.05, C.pappeDunkel, { ry: Math.PI });
      for (let i = 0; i < 3; i++) g.box(0.6, 0.08, 0.44, x - 0.85 + i * 0.85, DECK + 0.51, z - 0.42, [WARE.band, WARE.glas, WARE.papier][i]!, { ry: r.range(-0.08, 0.08), snow: 0 });
      line(g, [[x + 1.2, DECK, z + 0.25], [x + 1.36, DECK + 1.0, z - 0.1], [x + 1.36, DECK + 1.12, z - 0.02], [x + 1.36, DECK + 1.06, z + 0.06]], 0.024, C.leisteDunkel); g.cone(0.1, 0.75, x + 1.26, DECK + 0.18, z + 0.12, WARE.salz, { rx: Math.PI - 0.32, snow: 0 }, 8);
      g.beam([x, DECK + h, z + 0.1], [x, DECK + h - 0.3, z + 0.1], 0.015, C.dunkel, DRY); g.ball(0.12, x, DECK + h - 0.4, z + 0.1, C.warm, { glow: 2.8, snow: 0 }, 8);
      // Kinderzeichnung an der Rückwand: Boot, Sonne, Meer
      g.box(0.8, 0.56, 0.012, x - 0.75, DECK + 1.25, z - d / 2 + 0.055, C.papier, DRY);
      slab(g, [[-0.2, 0.1], [-0.12, 0], [0.12, 0], [0.2, 0.1]], 0.01, x - 0.78, DECK + 1.38, z - d / 2 + 0.062, 0xa9713f, DRY); slab(g, [[0, 0.12], [0.16, 0.12], [0, 0.32]], 0.01, x - 0.78, DECK + 1.38, z - d / 2 + 0.062, WARE.band, DRY); g.box(0.7, 0.05, 0.012, x - 0.75, DECK + 1.31, z - d / 2 + 0.062, WARE.papier, DRY); g.ball(0.06, x - 0.5, DECK + 1.7, z - d / 2 + 0.065, WARE.holz, { sz: 0.2, snow: 0 }, 8);
      // Glockenpfosten, Schrankenpfosten
      lath(g, [-2.55, DECK, -1.7], [-2.55, 2.756, -1.7], 0.15, 0.15, C.leiste, { snow: 0.3 }); lath(g, [-2.55, 2.7, -1.75], [-2.55, 2.7, -1.0], 0.1, 0.1, C.leisteDunkel, { snow: 0.3 });
      g.box(0.2, 1.0, 0.2, -2.8, DECK, 1.25, C.leisteDunkel, { snow: 0.3 }); g.box(0.16, 0.72, 0.16, -2.8, DECK, -1.15, C.leisteDunkel, { snow: 0.3 });
      // Gepäck und Kisten mit Ziel Später, neben dem Häuschen: Der Weg auf den Steg bleibt frei
      carton(g, 0.8, 0.6, 0.6, 2.7, DECK, -1.4, 0.25); carton(g, 0.55, 0.42, 0.5, 2.65, DECK + 0.62, -1.38, -0.3, C.pappeHell); g.box(0.55, 0.4, 0.22, 2.7, DECK, -2.2, 0x7a4a26, { ry: 0.5, snow: 0.2 }); g.box(0.2, 0.05, 0.05, 2.7, DECK + 0.42, -2.2, C.gold, { ry: 0.5, snow: 0 });
      // Floß: Klebebandwickel, Tauwerk, Radiergummis als Fender, Leiter
      for (const px of [FLOAT[0] + 0.25, FLOAT[1] - 0.35]) g.box(0.4, 0.66, 5.7, px, F - 0.74, 0, C.band, { snow: 0.1 });
      for (let i = 0; i < 4; i++) { const px = FLOAT[0] + 1.5 + i * 1.75; g.box(0.7, 0.42, 0.26, px, F - 0.52, 2.93, WARE.salz, DRY); g.box(0.26, 0.43, 0.27, px + 0.23, F - 0.525, 2.93, WARE.papier, DRY); g.beam([px, F - 0.1, 2.9], [px, F + 0.02, 2.4], 0.02, C.leiste, DRY); }
      for (const [px, pz] of [[mx + 1.5, -1.7]] as const) for (let k = 0; k < 4; k++) g.torus(0.4 - k * 0.06, 0.055, px, F + 0.05 + k * 0.07, pz, 0xcdb084, { rx: Math.PI / 2, snow: 0.2 });
      pin(g, FLOAT[0] + 0.5, F, -2.2, 0.95, WARE.band, 0.04); pin(g, mx, F, -2.2, 0.95, C.stuck, 0.04); pin(g, FLOAT[1] - 0.3, F, -2.2, 0.95, WARE.band, 0.04);
      line(g, [...sag([FLOAT[0] + 0.5, F + 0.8, -2.2], [mx, F + 0.8, -2.2], 0.12, 5), ...sag([mx, F + 0.8, -2.2], [FLOAT[1] - 0.3, F + 0.8, -2.2], 0.12, 5).slice(1)], 0.028, WARE.band);
      for (const px of [FLOAT[0] - 0.1, FLOAT[1] + 0.2]) { for (let k = 0; k < 3; k++) g.torus(0.36, 0.05, px, F - 0.05 + k * 0.09, -3, 0xcdb084, { rx: Math.PI / 2, snow: 0 }); }
      jarLamp(g, FLOAT[0] + 0.6, F, 1.4, 1.1); jarLamp(g, 3, DECK, 2.3, 1.1); jarLamp(g, FLOAT[1] - 0.6, F, -1.8, 1.1);
      cross(g, -2.8, DECK + 0.6, 1.36, 0.36);
      for (const s of [boardTop, timetable, wait]) board(g, s, C.leisteDunkel, 0.05);
      // Im System der Tafel, die schräg steht: So bleiben beide Pfosten hinter der Schrift.
      g.at(timetable.at[0], 0, timetable.at[2], timetable.ry, () => { for (const s of [-1, 1]) lath(g, [s * 0.62, DECK, -0.1], [s * 0.62, 2, -0.1], 0.09, 0.07, C.leisteDunkel, { snow: 0.3 }); });
      tape(g, wait.at[0], wait.at[1] + 0.2, wait.at[2] + 0.015, 0.4, 0.12);
    },
    parts: [
      {
        name: 'schranke', at: [-2.8, 1.02, 1.25],
        draw: (g) => { for (let i = 0; i < 6; i++) rod(g, [0, 0, -i * 0.42], [0, 0, -(i + 1) * 0.42], 0.055, i % 2 ? C.stuck : WARE.band, DRY); g.box(0.24, 0.26, 0.3, 0, -0.13, 0.26, C.eisen, DRY); g.cyl(0.07, 0.07, 0.28, 0, -0.14, 0, C.gold, { rz: Math.PI / 2, snow: 0 }, 9); },
      },
      { name: 'glocke', at: [-2.55, 2.58, -1.08], draw: (g) => { turn(g, [[0, -0.36], [0.2, -0.44], [0.23, -0.45], [0.2, -0.36], [0.13, -0.12], [0.07, -0.03], [0, -0.02]], 0, 0, 0, C.gold, { seg: 12, soft: true, snow: 0 }); g.ball(0.05, 0, -0.46, 0, C.eisen, DRY, 6); line(g, [[0, -0.46, 0], [0.02, -1.15, 0.03]], 0.016, WARE.band); } },
      {
        name: 'fahne', at: [FLOAT[0] - 0.1, F + 2.72, -3],
        draw: (g) => { for (let i = 0; i < 6; i++) { const y = (k: number): number => Math.sin(k * 0.9) * 0.07 * k * 0.3; slab(g, [[i * 0.17, -0.24 + i * 0.02], [i * 0.17 + 0.17, -0.22 + i * 0.02], [i * 0.17 + 0.17, 0.22 - i * 0.02], [i * 0.17, 0.24 - i * 0.02]], 0.02, 0.05, 0, y(i), WARES[i]!, { snow: 0, glow: 0.15 }); } },
      },
    ],
    pose: ({ time, gate, bell }) => ({ schranke: { rx: gate * 1.35 }, glocke: { rx: bell * 0.55 * Math.sin(time * 6) }, fahne: { ry: 2.6 + 0.35 * Math.sin(time * 0.7) } }),
    lamps: [lamp(0.5, 2, -0.6, 5, 0.85), lamp(3, 0.5, 2.3, 3.4, 0.5), lamp(FLOAT[0] + 1.5, 0.5, 0.6, 5, 0.6), lamp(FLOAT[1] - 1, 0.5, -1, 4.4, 0.5)],
    windows: [], smokes: [],
    signs: [
      boardTop, timetable, wait, plate('Alles nach: Später', 2.7, DECK + 0.3, -1.08, 0.25, 0.62, 0.2),
    ],
  };
}
const boardTop = plate('Fähre zum Harzmeer', HUT.x, DECK + HUT.h + 0.5, HUT.z + 0.72, 0, 2.7, 0.42, { bg: '#3f9a62', fg: '#fff3d4', lamp: 2.4 });
const timetable = plate('Abfahrt: wenn sie da ist\nAnkunft: ebenso\nVerspätung: vorläufig keine', 1.6, 1.55, 2.35, 0.12, 1.7, 0.78);
const wait = plate('Hier wartet: man', HUT.x + 0.6, DECK + 1.62, HUT.z - HUT.d / 2 + 0.09, 0, 0.95, 0.24);
export const faehranleger = anleger(STEG.drop);
/** Liegeplatz der Nussschale am Floß, Bug nach −x; Höhe ist der Wasserspiegel */
export const LIEGEPLATZ = { x: -19.3, y: -6, z: 4.95, ry: -Math.PI / 2 } as const;

/* --------------------------------------------------------- Sandhaufen */
/** Sand vom Harzmeer, wartet im Schachteldeckel auf den Zug zum Glutwinkel. `amount` 0…1 ist der Vorrat aus K4. */
export const sandhaufen: Model<{ readonly amount: number }> = {
  name: 'Sandhaufen',
  area: { x0: -2.4, x1: 2.6, z0: -2, z1: 2, top: 2.1 },
  base: (g) => {
    g.box(4.4, 0.08, 3.6, 0, 0, 0, C.pappe, { snow: 0.2 });
    for (const s of [-1, 1]) { g.box(4.4, 0.42, 0.09, 0, 0, s * 1.8, C.pappeHell, { snow: 0.6 }); g.box(0.09, 0.42, 3.6, s * 2.2, 0, 0, C.pappeHell, { snow: 0.6 }); }
  },
  detail: (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const o of [0.12, 0]) g.box(o ? 0.5 : 0.02, 0.3, o ? 0.02 : 0.5, x * (o ? 1.98 : 2.25), 0.06, z * (o ? 1.85 : 1.6), C.band, DRY);
    // Kaffeelöffel als Schaufel
    line(g, [[1.6, 0.4, 1.2], [2.3, 1.7, 1.75]], 0.045, C.stahl); g.ball(0.26, 1.5, 0.3, 1.1, C.stahl, { sy: 0.4, sz: 1.3, ry: 0.6, rx: 0.7, snow: 0 }, 9);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.ball(0.06, Math.cos(a) * 1.9, 0.1, Math.sin(a) * 1.5, 0xe6cf9c, DRY, 5); }
  },
  parts: [{ name: 'sand', at: [0, 0.07, 0], draw: (g) => { turn(g, [[1.72, 0], [1.6, 0.12], [1.15, 0.62], [0.55, 1.3], [0.22, 1.56], [0, 1.6]], 0, 0, 0, 0xe6cf9c, { seg: 20, soft: true, snow: 0, sx: 1.15 }); turn(g, [[0.8, 0], [0.5, 0.36], [0, 0.62]], 1.05, 0, 0.75, 0xdcc48e, { seg: 14, soft: true, snow: 0 }); } }],
  pose: ({ amount }) => ({ sand: { sx: 0.45 + 0.55 * amount, sz: 0.45 + 0.55 * amount, sy: Math.max(0.05, amount) } }),
  lamps: [], windows: [], smokes: [],
  signs: [plate('Sand, geliehen', 0, 0.24, 1.86, 0, 1.4, 0.26)],
};

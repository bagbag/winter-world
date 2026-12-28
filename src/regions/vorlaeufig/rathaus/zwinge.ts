import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE, cross, flat, jarLamp, lamp, lath, lights, line, pencil, pin, plate, rect, sag, sheet, slab, tape, turn, type Model, type P2, type V3 } from './kit.ts';
import { FINGERHUT, SCHNUR } from './lage.ts';

/**
 * Schraubzwinge, Wahrzeichen von Vorläufig. Sie steht auf ihrem festen Backen und hält zwei Bretter,
 * bis der Leim trocken ist. Schiene bei x = −3,6, Arme nach +x, Treppe an der Seite nach −x.
 */
export type ZwingeState = {
  readonly time: number;
  /** Umdrehungen der Spindel; Zirkel zieht jeden Abend eine Achtel nach. Wirkt bis zu zwei Umdrehungen. */ readonly turns: number;
  /** Fingerhut-Aufzug 0 unten … 1 oben */ readonly lift: number;
  /** Trägt den langen Schal aus den Wollweiden */ readonly scarf: boolean;
};

const LACK = 0xd9602a, LACK_DUNKEL = 0xb04a20, RAIL = -3.6, SPIN = 3.2, DECK = 14.9, WOOD = 3.35;
/** Aussichtsplattform: Boden, Fläche und Antritt; Stufen von der ersten Wende bis oben */
export const AUSSICHT = { y: DECK, x0: -6.5, x1: -0.7, z0: -2.5, z1: 2.5, entry: [-8.5, 0, 3.3] as V3 } as const;
const PLATFORM = AUSSICHT, FLIGHTS = 6, LANE = [-8.45, -7.25] as const, RUN = 1.95;

/** Gegossener Arm im Profil */
const lower: readonly P2[] = [[-5, 0], [4.6, 0], [4.6, 1.05], [4.2, 1.3], [2.2, 1.3], [-1.6, 1.75], [-2.4, 2.5], [-2.5, 3], [-4.7, 3], [-5, 2.6]];
const upper: readonly P2[] = [[-4.9, 8.7], [-4.6, 8.5], [-2.6, 8.5], [-2.3, 8.8], [-1.7, 9.4], [2, 10.1], [4.1, 10.1], [4.35, 10.4], [4.35, 11.5], [4.1, 11.8], [2.3, 11.8], [-1.8, 12.05], [-2.4, 12.3], [-4.6, 12.3], [-4.9, 12]];

const base = (g: Geo): void => {
  // Schiene mit Endkappe
  g.box(1.5, 17, 0.62, RAIL, 0.25, 0, C.stahl, { snow: 0.4, glow: 0.1 });
  g.box(1.9, 0.5, 0.95, RAIL, 17.1, 0, LACK, { snow: 0.7, glow: 0.16 });
  // Fester und beweglicher Backen
  for (const [p, z] of [[lower, 0.72], [upper, 0.66]] as const) slab(g, p, z * 2, 0, 0, -z, LACK, { snow: 0.6, glow: 0.16 });
  g.cyl(0.95, 0.95, 1.95, SPIN, 9.98, 0, LACK, { snow: 0.5, glow: 0.16 }, 20);
  g.cyl(0.8, 0.9, 0.34, SPIN, 1.3, 0, C.eisen, DRY, 18);
  // Zwei Bretter, dazwischen der Leim; darauf die Zulage
  g.box(7.6, 0.82, 9.4, 3, 1.64, 0, C.leiste, { snow: 0.3 });
  g.box(7.5, 0.13, 9.29, 3, 2.45, 0, C.leim, DRY);
  g.box(7.6, 0.79, 9.4, 3.06, 2.56, 0.05, 0xcb9a5c, { snow: 0.75 });
  g.box(1.9, 0.4, 1.9, SPIN, WOOD, 0, C.leisteDunkel, { snow: 0.3 });
  // Plattform auf Streben
  const p = PLATFORM, cx = (p.x0 + p.x1) / 2, w = p.x1 - p.x0;
  for (let i = 0; i < 12; i++) { const z = p.z0 + ((i + 0.5) * 5) / 12, split = Math.abs(z) < 0.5; for (const [a, b] of split ? [[p.x0, RAIL - 0.78], [RAIL + 0.78, p.x1]] as const : [[p.x0, p.x1]] as const) g.box(b - a, 0.12, 0.38, (a + b) / 2, DECK - 0.12, z, [C.leiste, 0xcfa56c, 0xe3c08d][i % 3]!, { snow: 0.35 }); }
  for (const z of [-1.9, 1.9]) g.box(w, 0.2, 0.2, cx, DECK - 0.32, z, C.leisteDunkel, { snow: 0.3 });
  for (const x of [p.x0 + 0.5, p.x1 - 0.5]) { g.box(0.2, 0.2, 4.6, x, DECK - 0.5, 0, C.leisteDunkel, { snow: 0.3 }); for (const s of [-1, 1]) lath(g, [x, DECK - 0.45, s * 1.8], [RAIL + Math.sign(x - RAIL) * 0.78, 12.7, s * 0.3], 0.18, 0.16, C.leiste, { snow: 0.3 }); }
  for (const z of [p.z0, p.z1]) g.box(w, 0.1, 0.1, cx, DECK + 0.95, z, C.leiste, { snow: 0.5 });
  g.box(0.1, 0.1, 5, p.x1, DECK + 0.95, 0, C.leiste, { snow: 0.5 });
  g.box(0.1, 0.1, 3.4, p.x0, DECK + 0.95, -0.8, C.leiste, { snow: 0.5 });
  // Treppenturm: sechs Läufe im Wechsel
  const rise = DECK / FLIGHTS;
  for (let f = 0; f < FLIGHTS; f++) {
    const x = LANE[f % 2]!, s = f % 2 ? -1 : 1, y0 = f * rise;
    for (const k of [-0.5, 0.5]) lath(g, [x + k, y0 + 0.1, s * RUN], [x + k, y0 + rise, -s * RUN], 0.09, 0.2, C.leisteDunkel, { snow: 0.3 });
    for (let i = 0; i < 8; i++) g.box(0.98, 0.07, 0.42, x, y0 + ((i + 1) * rise) / 9 - 0.03, s * (RUN - ((i + 0.7) * 2 * RUN) / 8.4), i % 3 ? C.leiste : 0xcfa56c, { snow: 0.4 });
    g.box(2.4, 0.1, 0.95, -7.85, y0 + rise - 0.1, -s * (RUN + 0.45), C.leiste, { snow: 0.4 });
  }
  for (const x of [-9.05, -6.66]) for (const z of [-2.85, 2.85]) lath(g, [x, 0, z], [x, DECK + (x < -7 ? 1 : 0.95), z], 0.17, 0.17, C.leiste, { snow: 0.3 });
  // Fahnenstange
  g.beam([RAIL, 17.5, 0], [RAIL, 19.2, 0], 0.045, C.stahl, DRY);
};

const detail = (g: Geo): void => {
  const r = makeRng(23), p = PLATFORM;
  // Zähne der Schiene und eingeprägtes Maß
  for (const s of [-1, 1]) for (let i = 0; i < 62; i++) { const y = 3.2 + i * 0.22; if (y > 8.3 && y < 12.4) continue; flat(g, rect(0, 0, 0.13, 0.09), RAIL + 0.65, y, s * 0.316, C.eisen, { ry: s > 0 ? 0 : Math.PI }); }
  for (let i = 0; i < 11; i++) if (i < 5 || i > 8) g.box(i % 5 ? 0.35 : 0.6, 0.04, 0.03, RAIL - 0.35, 3.4 + i * 1.02, 0.315, C.eisen, DRY);
  // Vertiefte Felder und Nieten im Guss
  for (const s of [-1, 1]) {
    slab(g, [[-1.4, 9.9], [2, 10.45], [2, 11.45], [-1.4, 11.65]], 0.03, 0, 0, s > 0 ? 0.65 : -0.68, LACK_DUNKEL, { snow: 0, glow: 0.12 });
    slab(g, [[-1.2, 0.3], [2, 0.3], [2, 1], [-1.2, 1.35]], 0.03, 0, 0, s > 0 ? 0.71 : -0.74, LACK_DUNKEL, { snow: 0, glow: 0.12 });
    for (const [x, y] of [[-4.5, 8.9], [-4.5, 11.9], [-2.7, 8.9], [-2.7, 11.9], [-4.6, 0.4], [-4.6, 2.6], [-2.8, 2.6]] as const) g.ball(0.11, x, y, s * (y < 3 ? 0.72 : 0.66), C.stahl, DRY, 7);
  }
  for (const y of [10, 11.75]) turn(g, [[0.95, 0], [1.04, 0.05], [1.04, 0.15], [0.95, 0.2]], SPIN, y, 0, LACK_DUNKEL, { seg: 20, snow: 0.2 });
  // Hervorgequollener Leim, seit Jahren kurz vor dem Trocknen
  for (let i = 0; i < 26; i++) {
    const side = i % 3, t = r.range(-0.46, 0.46), l = r.range(0.15, 0.85), k = r.range(0.07, 0.15);
    const [x, z] = side === 0 ? [3 + t * 7.4, 4.74] : side === 1 ? [6.88, t * 9] : [3 + t * 7.4, -4.68];
    if (side === 0 && x < 1.7) continue;
    g.ball(k * 1.15, x, 2.51, z, C.leim, { snow: 0, sx: 1.5, sy: 0.7 }, 7);
    g.cyl(k * 0.75, k * 0.5, l, x, 2.5 - l, z, C.leim, DRY, 6);
    g.ball(k * 0.72, x, 2.5 - l, z, C.leim, { snow: 0, sy: 1.35 }, 6);
  }
  // Maserung und Hirnholz
  for (let i = 0; i < 9; i++) for (const [y, c] of [[1.75, C.leisteDunkel], [2.68, 0xa87c4a]] as const) g.box(r.range(1, 3.4), 0.03, 0.015, 3 + r.range(-2, 2), y + (i % 5) * 0.13, y < 2 ? 4.705 : 4.755, c, DRY);
  // Geländer: Nadeln und rot-weiße Schnur
  // `von` 1: Der Eckpfosten steht schon vom vorigen Stück da
  const rail = (a: V3, b: V3, n: number, von = 0): void => { for (let i = von; i <= n; i++) pin(g, a[0] + ((b[0] - a[0]) * i) / n, DECK, a[2] + ((b[2] - a[2]) * i) / n, 0.98, i % 2 ? WARE.band : C.stuck, 0.03); for (const y of [0.35, 0.65]) line(g, [[a[0], DECK + y, a[2]], [b[0], DECK + y, b[2]]], 0.022, y > 0.5 ? WARE.band : C.stuck); };
  rail([p.x0, 0, p.z0], [p.x1, 0, p.z0], 7); rail([p.x1, 0, p.z0], [p.x1, 0, p.z1], 6, 1); rail([p.x1, 0, p.z1], [p.x0, 0, p.z1], 7, 1); rail([p.x0, 0, p.z0], [p.x0, 0, 0.9], 4, 1);
  for (let f = 0; f < FLIGHTS; f++) {
    const s = f % 2 ? -1 : 1, x = f % 2 ? -6.72 : -9, y = (f * DECK) / FLIGHTS, up = DECK / FLIGHTS;
    line(g, [[x, y + 0.95, s * RUN], [x, y + up + 0.85, -s * RUN]], 0.035, C.leiste, { snow: 0.3 });
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; g.beam([x, y + t * up + 0.05, s * RUN * (1 - 2 * t)], [x, y + t * up + 0.9, s * RUN * (1 - 2 * t)], 0.02, C.leisteDunkel, DRY); }
    g.box(2.4, 0.07, 0.05, -7.85, y + up + 0.8, -s * (RUN + 0.9), C.leiste, { snow: 0.4 });
    if (f % 2) for (const x2 of [-9.05, -6.66]) for (const z of [-2.85, 2.85]) g.box(0.24, 0.3, 0.24, x2, y + 0.5, z, C.band, DRY);
  }
  // Fernrohr aus Schrauben, Bank, Lichterkette, Laternen
  g.at(-1.35, DECK, 1.7, 0.35, () => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; g.beam([Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [0, 0.82, 0], 0.025, C.leiste, DRY); }
    g.beam([0, 0.86, -0.4], [0, 1, 0.35], 0.085, C.gold, DRY); g.beam([0, 0.98, 0.3], [0, 1.04, 0.62], 0.12, C.eisen, DRY);
  });
  g.box(1.9, 0.07, 0.42, -5.1, DECK + 0.4, -1.95, C.leiste, { snow: 0.3 });
  for (const s of [-1, 1]) g.box(0.12, 0.4, 0.36, -5.1 + s * 0.7, DECK, -1.95, C.leisteDunkel, DRY);
  for (const z of [p.z0, p.z1]) lights(g, sag([p.x0, DECK + 1.02, z], [p.x1, DECK + 1.02, z], 0.18, 13));
  lights(g, sag([p.x1, DECK + 1.02, p.z0], [p.x1, DECK + 1.02, p.z1], 0.18, 11));
  lights(g, sag([-1.6, 12.2, 0.75], [4.2, 11.7, 0.75], 0.45, 14));
  for (const [x, y, z] of [[-9.05, DECK + 1, 2.85], [-9.05, DECK + 1, -2.85]] as const) jarLamp(g, x, y, z);
  for (let f = 1; f < FLIGHTS; f += 1) jarLamp(g, -9.05, (f * DECK) / FLIGHTS, f % 2 ? -2.62 : 2.62, 0.8);
  // Zugschnur: Der Griff sitzt oben, Zirkel steht unten. Sie ist einmal um den Griff gelegt und läuft über die Brettkante.
  line(g, [[SPIN + 0.5, 13.6, 0.35], [SCHNUR.x + 0.1, WOOD + 0.1, 4.95], [SCHNUR.x, 0.95, SCHNUR.z]], 0.028, WARE.band);
  line(g, Array.from({ length: 5 }, (_, i): V3 => [SPIN + 0.68 * Math.cos((i * TAU) / 4), 13.05, 0.68 * Math.sin((i * TAU) / 4)]), 0.035, WARE.band);
  g.box(0.34, 0.09, 0.09, SCHNUR.x, 0.86, SCHNUR.z, C.leiste, DRY);
  // Aufzugsgalgen
  lath(g, [-2.4, DECK + 1.9, 0.4], [-2.4, DECK + 1.9, 3.7], 0.14, 0.16, C.leisteDunkel, { snow: 0.4 });
  lath(g, [-2.4, DECK, 2.3], [-2.4, DECK + 1.9, 2.3], 0.128, 0.128, C.leiste, { snow: 0.3 });
  g.box(1.3, 0.16, 0.14, -2.95, DECK + 1.72, 0.45, C.leisteDunkel, { snow: 0.3 });
  cross(g, -2.4, DECK + 1.7, 2.4, 0.5);
  // Unten: Wartebank, Werkzeug, das niemand mehr wegräumt, und ein Bleistift als offene Schranke
  for (const x of [1, 4]) { g.box(1.8, 0.08, 0.5, x, 0.45, 5.7, C.leiste, { snow: 0.4 }); for (const s of [-1, 1]) g.box(0.12, 0.45, 0.4, x + s * 0.65, 0, 5.7, C.leisteDunkel, { snow: 0.3 }); }
  pencil(g, [-7.05, 0.35, 3.5], [-6.5, 3.4, 3.5], 0.08, WARE.papier, DRY);
  g.box(0.2, 0.8, 0.12, -7, 0, 3.36, C.leisteDunkel, { snow: 0.3 });
  tape(g, -9.05, 1.3, 2.96, 0.8, 0.2, { rz: 1.5 });
  g.cyl(0.62, 0.62, 0.5, -0.2, WOOD, 3.2, C.stahl, { snow: 0.6, ry: 0.3 }, 6);
  g.box(0.75, 0.05, 0.75, -9.7, 0, 3.3, C.sockel, { snow: 0.3 });
};

/** Gewinde als echte Wendel, damit man das Drehen sieht */
const thread = (g: Geo): void => {
  const turns = 30, y0 = 3.9 - 8, len = 8.7;
  sheet(g, turns * 12, 2, (u, v) => { const a = -u * turns * TAU, k = [0.3, 0.42, 0.3][Math.round(v * 2)]!; return [Math.cos(a) * k, y0 + u * len + (v - 0.5) * (len / turns), Math.sin(a) * k]; }, C.stahl, { snow: 0, one: true });
};
const loops: readonly (readonly [y: number, k: number])[] = [[7.15, 1.04], [7.45, 1.12], [7.75, 1.06], [8.02, 1]];

export const schraubzwinge: Model<ZwingeState> = {
  name: 'Schraubzwinge',
  area: { x0: -10.3, x1: 7.1, z0: -4.9, z1: 6, top: 19.2 },
  base, detail,
  parts: [
    {
      name: 'spindel', at: [SPIN, 8, 0],
      draw: (g) => {
        g.cyl(0.33, 0.33, 9.1, 0, -4.1, 0, C.stahl, DRY, 14);
        thread(g);
        turn(g, [[0.62, -4.25], [0.78, -4.1], [0.74, -3.85], [0.42, -3.62], [0.33, -3.6]], 0, 0, 0, C.eisen, { seg: 18, snow: 0.2 });
        // Gedrechselter Griff mit Zwinge aus Messing
        turn(g, [[0.4, 4.75], [0.52, 4.8], [0.52, 5.15], [0.46, 5.2]], 0, 0, 0, C.gold, { seg: 16, snow: 0 });
        turn(g, [[0.46, 5.2], [0.66, 5.5], [0.82, 6.2], [0.86, 7], [0.78, 7.8], [0.6, 8.25], [0.3, 8.45], [0, 8.5]], 0, 0, 0, 0xa4502c, { seg: 18, soft: true, snow: 0.35, glow: 0.14 });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.box(0.08, 1.7, 0.06, Math.sin(a) * 0.835, 6.05, Math.cos(a) * 0.835, 0x7c3a20, { ry: a, snow: 0 }); }
        g.beam([-1.15, 5.65, 0], [1.15, 5.65, 0], 0.09, C.stahl, DRY);
        for (const s of [-1, 1]) g.ball(0.15, s * 1.15, 5.65, 0, C.stahl, DRY, 8);
      },
    },
    {
      name: 'fingerhut', at: [FINGERHUT.x, 0.06, FINGERHUT.z],
      draw: (g) => {
        turn(g, [[0.5, 0], [0.55, 0.06], [0.66, 0.95], [0.72, 1], [0.66, 1.06], [0.6, 0.98], [0.5, 0.12], [0, 0.12]], 0, 0, 0, C.stahl, { seg: 20, snow: 0 });
        for (let q = 0; q < 4; q++) for (let i = 0; i < 16; i++) { const a = ((i + (q % 2) * 0.5) / 16) * TAU, R = 0.572 + q * 0.021; flat(g, rect(0, 0, 0.06, 0.06), Math.sin(a) * (R + 0.012), 0.2 + q * 0.18, Math.cos(a) * (R + 0.012), 0x727d85, { ry: a, snow: 0 }); }
        for (const s of [-1, 1]) g.beam([s * 0.64, 1, 0], [0, 1.6, 0], 0.025, C.eisen, DRY);
        g.torus(0.09, 0.025, 0, 1.68, 0, C.eisen, DRY);
      },
    },
    { name: 'seil', at: [FINGERHUT.x, DECK + 1.76, FINGERHUT.z], draw: (g) => void g.cyl(0.022, 0.022, 1, 0, -1, 0, C.papier, DRY, 5) },
    {
      name: 'wimpel', at: [RAIL, 18.75, 0],
      draw: (g) => {
        const w = (u: number, v: number): V3 => [0.05 + u * 1.9, (v - 0.5) * 0.66 * (1 - u * 0.9), Math.sin(u * 6) * 0.13 * u];
        sheet(g, 8, 2, w, WARE.holz, { snow: 0, glow: 0.2 });
        line(g, [w(0.12, 0.5), w(0.3, 0.5), w(0.5, 0.5)], 0.05, C.blei);
      },
    },
    {
      name: 'schal', at: [RAIL, 0, 0],
      draw: (g) => {
        for (const [y, k] of loops) {
          const n = 16, q = Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), b = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.55; return [b(c) * 0.93 * k, y + 0.04 * Math.sin(a * 3), b(s) * 0.5 * k]; });
          line(g, q, 0.19, y > 7.7 || y < 7.3 ? WARE.band : 0xb02822, { snow: 0.2 });
        }
        for (const [x, z, l] of [[0.5, 0.62, 3.4], [0.95, 0.5, 2.6]] as const) {
          sheet(g, 1, 10, (u, v) => [x + (u - 0.5) * 0.5 + Math.sin(v * 4) * 0.08, 7.4 - v * l, z + 0.2 + Math.sin(v * 5) * 0.07], WARE.band, { snow: 0.1, glow: 0.05 });
          for (let i = 0; i < 5; i++) g.beam([x - 0.2 + i * 0.1 + Math.sin(4) * 0.08, 7.4 - l, z + 0.13], [x - 0.22 + i * 0.11 + Math.sin(4) * 0.08, 7.1 - l, z + 0.15], 0.025, C.stuck, DRY);
        }
      },
    },
  ],
  pose: ({ time, turns, lift, scarf }) => {
    const y = lift * FINGERHUT.hub, t = Math.min(2, Math.max(0, turns));
    return {
      // Rechtsgewinde: Zudrehen senkt die Spindel, sichtbar nur am Griff
      spindel: { ry: -t * TAU, y: -t * 0.012 },
      fingerhut: { y, ry: Math.sin(time * 0.5) * 0.12 * lift, rz: Math.sin(time * 0.9) * 0.02 },
      seil: { sy: DECK + 1.76 - (y + 0.06 + 1.76) },
      wimpel: { ry: 0.4 * Math.sin(time * 0.5) + 0.2 * Math.sin(time * 1.3) },
      schal: { show: scarf },
    };
  },
  lamps: [lamp(-8, 1.2, 3.2, 4.5, 0.7), lamp(2.4, 1.4, 5.7, 5, 0.7), lamp(-2.4, 1.5, 3.4, 3.6, 0.5), lamp(4.5, 2, -4.5, 4, 0.35)],
  windows: [], smokes: [],
  signs: [
    plate('SCHRAUBZWINGE\nHält alles zusammen. Nicht drehen.', 4.7, 3.02 - 0.06, 4.8, 0, 3.8, 0.66, { bg: '#5a4a2a', fg: '#ffe9b8', lamp: 2 }),
    plate('Trocknet noch', 0.6, 2.02, 4.73, 0, 1.6, 0.34), plate('Aussicht\n48 Stufen, vorerst', -8.5, 1.5, 3.62, 0, 1.6, 0.56),
    plate('Von hier sieht man alles,\nwas noch fehlt.', -5.1, DECK + 1.25, -2.42, 0, 1.9, 0.5),
  ],
};

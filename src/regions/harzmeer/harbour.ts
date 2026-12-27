import type * as THREE from 'three';
import type { Geo } from '../../view/geo.ts';
import { KIND } from '../../view/windows.ts';
import { HUE, WARM, dot, digits, lampAt, line, match, model, nothing, patch, pin, prism, ring, seat, sheet, signAt, turn, windowAt, type Model, type Placed, type Seat, type Shape, type V3 } from './kit.ts';
import { anchor, barrel, bollard, chain, chainLamps, coil, crate, handcart, lantern, lifebuoy, netRack, pencil, sack, sittingGull } from './clutter.ts';

/*
 * Hafen Unterkante. Kaifläche bei y = 0, Wasser bei −0,6, Grund bei −1,8; die Kaikante liegt bei z = 0, das Land dahinter bei −z.
 * Steht der Kai in der Welt auf −5,4, stimmt das mit dem Meeresspiegel −6 und dem Werkstattboden überein.
 */
const BED = -1.8;
const both = (...s: Shape[]): ((g: Geo) => void) => (g) => s.forEach((q) => { q.base(g); q.detail(g); });

/* ------------------------------------------------------------- Kaimauer */
export const QUAY = { length: 8, depth: 11 } as const;
/** Ein Feld Kai, 8 lang (x −4…4), 11 tief: Bohlen aus Eisstielen auf den Schichten der Alten Kante, Buntstifte als Reibhölzer */
export const quay: Model = model({
  base: (g) => {
    const { length: L, depth: D } = QUAY;
    const layers = [[0x8d6f52, 0.42, 0], [HUE.cork, 0.5, 0.06], [0x5f7d86, 0.26, -0.03], [HUE.card, 0.42, 0.04]] as const;
    let y = BED;
    for (const [c, h, out] of layers) { g.box(L, h, D - 0.12 + out, 0, y, -D / 2 - 0.06 + out / 2, c, { snow: 0.3 }); y += h; }
    for (let i = 0; i < 16; i++) g.box(0.47, 0.2, D - 0.8, -3.75 + i * 0.5, -0.2, -D / 2 - 0.4, [0xc79a62, 0xb98a54, 0xd2a870][(i * 5) % 3]!, { snow: 0.4 });
    g.box(L, 0.24, 0.76, 0, -0.2, -0.4, HUE.cream, { snow: 0.8 });
    [[-3, HUE.band], [-1, HUE.paper], [1, HUE.glass], [3, HUE.rule]].forEach(([x, c]) => pencil(g, x!, BED, 0.2, 2.1, c!, true, 0.17));
  },
  detail: (g) => {
    for (let i = 0; i < 16; i++) for (const z of [-1.05, -5.6, -10.6]) g.cyl(0.045, 0.045, 0.02, -3.75 + i * 0.5, 0, z, HUE.steel, { snow: 0 }, 6);
    // Wellen im Karton, Körner im Kork, gelbe Warnstriche auf der Kante
    for (let i = 0; i < 40; i++) patch(g, 0.035, 0.24, -3.9 + i * 0.2, -0.41, 0.0, 0x8a5f38);
    for (let i = 0; i < 22; i++) patch(g, 0.12, 0.05, -3.8 + ((i * 1.37) % 7.6), -1.3 + ((i * 0.23) % 0.38), 0.01, 0x94683f);
    for (let i = 0; i < 8; i++) patch(g, 0.34, 0.12, -3.5 + i, 0.045, -0.08, i % 2 ? HUE.band : HUE.rule, { rx: -Math.PI / 2 });
    line(g, [[-3, 0.06, 0.4], [-2, -0.24, 0.36], [-1, 0.06, 0.4]], 0.035, HUE.rope);
    line(g, [[1, 0.06, 0.4], [2, -0.24, 0.36], [3, 0.06, 0.4]], 0.035, HUE.rope);
    // Leiter aus zwei Hölzern ins Wasser
    for (const s of [-1, 1]) g.beam([s * 0.27, BED + 0.4, 0.12], [s * 0.27, 0.5, 0.12], 0.045, HUE.wood);
    for (let y = -1.2; y < 0.3; y += 0.3) g.beam([-0.27, y, 0.12], [0.27, y, 0.12], 0.035, HUE.wood);
  },
});

/* ----------------------------------------------------------------- Kran */
/** Last am Haken: Netz voll Pakete, Aufhängung im Ursprung */
const slungLoad: Shape = {
  base: (g) => {
    g.at(0.02, -1.55, 0.02, 0.2, () => g.box(0.85, 0.7, 0.75, 0, 0, 0, HUE.paper, { snow: 0.3 }));
    for (const [x, z] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]] as const) line(g, [[0, 0, 0], [x * 1.12, -0.85, z * 1.05], [x * 1.08, -1.56, z], [0, -1.6, 0]], 0.03, HUE.rope, { snow: 0 });
  },
  detail: (g) => g.at(0.02, -1.55, 0.02, 0.2, () => { g.box(0.87, 0.72, 0.12, 0, -0.01, 0, HUE.band, { snow: 0.2 }); g.box(0.12, 0.72, 0.77, 0, -0.01, 0, HUE.band, { snow: 0.2 }); for (const s of [-1, 1]) g.torus(0.13, 0.04, s * 0.13, 0.78, 0, HUE.band, { rz: s * 0.5, sy: 0.7, snow: 0 }); }),
};
const PIVOT_Y = 3.3, JIB: V3 = [0, 0.55, 0.95], JIB_L = 8.6, MAST: V3 = [0, 3.7, -0.75];
const jibTip = (tilt: number): V3 => [0, JIB[1] + Math.sin(tilt) * JIB_L, JIB[2] + Math.cos(tilt) * JIB_L];
/** Kran aus Mutter und Schraube, Ausleger aus Streichhölzern, Spielwürfel als Gegengewicht, Büroklammer als Haken */
export const crane: Model = model({
  base: (g) => {
    prism(g, 6, 1.45, 1.55, 0.2, 0, 0, 0, HUE.iron);
    prism(g, 6, 1.55, 1.55, 0.6, 0, 0.2, 0, HUE.iron);
    prism(g, 6, 1.3, 1.55, 0.16, 0, 0.8, 0, HUE.iron);
    g.cyl(0.72, 0.72, PIVOT_Y - 0.9, 0, 0.9, 0, HUE.steel, { snow: 0.3 }, 20);
    turn(g, [[0.72, PIVOT_Y - 0.35], [1.3, PIVOT_Y - 0.3], [1.3, PIVOT_Y - 0.12], [0, PIVOT_Y - 0.12]], 0, 0, 0, HUE.brass, { seg: 24 });
  },
  detail: (g) => {
    const n = 11, p: [number, number][] = [];
    for (let i = 0; i < n; i++) p.push([0.73, 0.96 + i * 0.18], [0.83, 1.05 + i * 0.18]);
    p.push([0.73, 0.96 + n * 0.18]);
    turn(g, p, 0, 0, 0, HUE.steel, { seg: 24, snow: 0.2, tint: (i) => (i % 2 ? 0.75 : 1) });
    for (let i = 0; i < 9; i++) g.beam([-0.22, 0.98 + i * 0.26, 1.02], [0.22, 0.98 + i * 0.26, 1.02], 0.03, HUE.rule);
    for (const s of [-1, 1]) g.beam([s * 0.22, 0.9, 1.02], [s * 0.22, PIVOT_Y - 0.2, 1.02], 0.035, HUE.rule);
  },
  parts: [
    {
      name: 'dreh', at: [0, PIVOT_Y, 0], motion: 'rotation.y, Ausleger zeigt bei 0 nach +z',
      base: (g) => {
        g.cyl(1.25, 1.25, 0.16, 0, -0.1, 0, HUE.iron, {}, 20);
        g.box(1.1, 0.24, 3.4, 0, 0.06, -0.75, HUE.iron);
        // Führerhaus links neben dem Ausleger
        g.box(1.0, 0.5, 1.5, -1.05, 0.06, 0.1, HUE.band, { snow: 0.6 });
        g.box(0.9, 0.9, 1.4, -1.05, 0.56, 0.1, 0xffd9a0, { glow: 0.5, snow: 0 });
        for (const [x, z] of [[-0.6, 0.8], [-1.5, 0.8], [-0.6, -0.6], [-1.5, -0.6]] as const) g.box(0.12, 0.92, 0.12, x, 0.55, z, HUE.band, { snow: 0 });
        g.box(1.14, 0.12, 1.66, -1.05, 1.46, 0.1, HUE.band);
        // Bock
        for (const s of [-1, 1]) {
          match(g, [s * 0.42, 0.2, 0.35], [s * 0.1, MAST[1], MAST[2]], 0.085, HUE.wood, false);
          match(g, [s * 0.42, 0.2, -1.9], [s * 0.1, MAST[1], MAST[2]], 0.085, HUE.wood, false);
          g.box(0.14, 0.6, 0.4, s * 0.36, 0.2, JIB[2], HUE.iron);
        }
        g.ball(0.17, MAST[0], MAST[1], MAST[2], HUE.band, { snow: 0.4 }, 8);
        // Spielwürfel
        g.box(1.35, 1.35, 1.35, 0, 0.12, -2.35, HUE.cream, { snow: 0.7 });
      },
      detail: (g) => {
        const D = 0.685, o = 0.36, y = 0.795, z = -2.35, c = HUE.ink;
        for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 0]] as const) dot(g, 0.12, a * o, y + b * o, z - D, HUE.band, { ry: Math.PI });
        for (const [a, b] of [[-1, 1], [0, 0], [1, -1]] as const) dot(g, 0.12, D, y + b * o, z + a * o, c, { ry: Math.PI / 2 });
        for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) dot(g, 0.12, -D, y + b * o, z + a * o, c, { ry: -Math.PI / 2 });
        for (const a of [-1, 1]) for (const b of [-1, 0, 1]) dot(g, 0.12, a * o, 0.12 + 1.35 + 0.012, z + b * o, c, { rx: -Math.PI / 2 });
        // Winde mit Garn, Hebel, Kranführerstuhl, Hupe
        g.cyl(0.26, 0.26, 0.5, 0, 0.35, -1.25, HUE.rope, { rz: Math.PI / 2, snow: 0 }, 14);
        for (const s of [-1, 1]) turn(g, [[0, -0.04], [0.4, -0.04], [0.4, 0.04], [0, 0.04]], s * 0.29, 0.6, -1.25, HUE.wood, { rz: Math.PI / 2, seg: 16 });
        g.beam([-1.05, 1.5, 0.98], [-1.05, 1.5, 1.24], 0.05, HUE.brass);
        turn(g, [[0.05, 0], [0.16, 0.2], [0.05, 0.05]], -1.05, 1.5, 1.2, HUE.brass, { rx: Math.PI / 2, seg: 10, snow: 0 });
        for (const f of [-1, 1]) g.box(0.03, 0.9, 0.03, -1.05 + f * 0.46, 0.56, 0.1, HUE.band, { snow: 0 });
        g.box(0.94, 0.03, 0.03, -1.05, 0.85, 0.81, HUE.band, { snow: 0 });
      },
    },
    {
      name: 'ausleger', parent: 'dreh', at: JIB, motion: 'über poseCrane: rotation.x = −Neigung, 0,15 bis 1,2',
      base: (g) => {
        const r = (t: number) => 0.42 - 0.27 * t;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.beam([a * r(0), b * r(0) * 0.9, 0.1], [a * r(1), b * r(1), JIB_L - 0.15], 0.075, HUE.wood, { snow: 0.5 });
        g.beam([-0.45, 0, 0], [0.45, 0, 0], 0.13, HUE.brass);
        for (let i = 0; i < 7; i++) {
          const p = i / 7, q = (i + 1) / 7, z = (t: number) => 0.2 + t * (JIB_L - 0.5), f = i % 2 ? 1 : -1;
          for (const s of [-1, 1]) {
            g.beam([s * r(p), -f * r(p) * 0.9, z(p)], [s * r(q), f * r(q) * 0.9, z(q)], 0.05, HUE.wood, { snow: 0.4 });
            g.beam([-f * r(p), s * r(p) * 0.9, z(p)], [f * r(q), s * r(q) * 0.9, z(q)], 0.05, HUE.wood, { snow: 0.4 });
          }
        }
        turn(g, [[0, -0.09], [0.24, -0.09], [0.16, 0], [0.24, 0.09], [0, 0.09]], 0, 0, JIB_L, HUE.band, { rz: Math.PI / 2, seg: 14 });
      },
      detail: (g) => {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.ball(0.12, a * 0.15, b * 0.15, JIB_L - 0.1, HUE.band, { snow: 0, sz: 1.3 }, 7);
        g.ball(0.1, 0, 0.36, JIB_L - 0.2, 0xff6a4a, { glow: 3, snow: 0 }, 7);
        for (const s of [-1, 1]) g.beam([s * 0.16, 0, JIB_L - 0.4], [s * 0.13, 0, JIB_L + 0.05], 0.04, HUE.iron, { snow: 0 });
      },
    },
    { name: 'halteseil', parent: 'dreh', at: MAST, motion: 'über poseCrane: vom Bock zur Auslegerspitze', base: (g) => { for (const s of [-1, 1]) g.box(0.03, 0.03, 1, s * 0.06, -0.015, 0.5, HUE.iron, { snow: 0 }); }, detail: nothing },
    { name: 'hubseil', parent: 'dreh', at: jibTip(0.7), motion: 'über poseCrane: scale.y ist die Seillänge', base: (g) => { for (const s of [-1, 1]) g.box(0.03, 1, 0.03, s * 0.05, -1, 0, HUE.iron, { snow: 0 }); }, detail: nothing },
    {
      name: 'haken', parent: 'dreh', at: [0, 0, 0], motion: 'über poseCrane',
      base: (g) => {
        turn(g, [[0, -0.09], [0.2, -0.09], [0.2, 0.09], [0, 0.09]], 0, -0.1, 0, HUE.band, { rz: Math.PI / 2, seg: 12, snow: 0 });
        const clip: V3[] = [[0.13, -0.35, 0], [0.13, -0.95, 0], [0.06, -1.07, 0], [-0.06, -1.07, 0], [-0.13, -0.95, 0], [-0.13, -0.3, 0], [-0.06, -0.2, 0], [0.12, -0.2, 0], [0.2, -0.3, 0], [0.2, -1.05, 0], [0.09, -1.22, 0], [-0.09, -1.22, 0], [-0.2, -1.08, 0], [-0.2, -0.8, 0]];
        line(g, clip, 0.032, HUE.steel, { snow: 0 });
      },
      detail: nothing,
    },
    { name: 'last', parent: 'haken', at: [0, -1.2, 0], motion: 'visible, wenn etwas am Haken hängt', ...slungLoad },
  ],
  lamps: [lampAt(0, 3, 1.6, 6, 0.5)],
});
/** Stellt den Kran: Drehung, Neigung des Auslegers über der Waagerechten, Seillänge ab Spitze. Haken und Seile folgen. */
export function poseCrane(p: Readonly<Record<string, THREE.Object3D>>, slew: number, tilt: number, drop: number): void {
  const [x, y, z] = jibTip(tilt), dy = y - MAST[1], dz = z - MAST[2];
  p.dreh!.rotation.y = slew;
  p.ausleger!.rotation.x = -tilt;
  p.halteseil!.rotation.x = -Math.atan2(dy, dz);
  p.halteseil!.scale.z = Math.hypot(dy, dz);
  p.hubseil!.position.set(x, y, z);
  p.hubseil!.scale.y = drop;
  p.haken!.position.set(x, y - drop, z);
}
/* --------------------------------------------------------- Kaischuppen */
const SW = 8.4, SD = 4.8, SH = 2.7, GABLE = 1.75, GATE = 2.8;
const SIGN_Y = 3.42;
const BOARDS = [0x3f7480, 0x4c828c, 0x386873, 0x5a8f96] as const;
/** Wellpappe: u quer zu den Wellen, v von der Traufe zum First */
const flute = (s: 1 | -1, lift: number) => (u: number, v: number): V3 => [(u - 0.5) * (SW + 1.1), SH - 0.18 + v * (GABLE + 0.2) + lift + 0.06 * Math.sin(u * 150), s * (SD / 2 + 0.5) * (1 - v)];
export const shed: Model = model({
  base: (g) => {
    g.box(SW + 0.3, 0.12, SD + 0.3, 0, 0, 0, 0x7c6a5a);
    g.box(SW - 0.3, 0.06, SD - 0.3, 0, 0.12, 0, 0x9b7650, { snow: 0 });
    // Eisstiele als Wand, Lücke für das Tor
    const n = 20, w = SW / n;
    for (let i = 0; i < n; i++) {
      const x = -SW / 2 + (i + 0.5) * w, c = BOARDS[(i * 7) % 4]!;
      g.box(w - 0.02, SH, 0.12, x, 0.1, -SD / 2, c, { snow: 0.3 });
      if (Math.abs(x) > GATE / 2) g.box(w - 0.02, SH, 0.12, x, 0.1, SD / 2, c, { snow: 0.3 });
      else g.box(w - 0.02, SH - 2.2, 0.12, x, 2.3, SD / 2, c, { snow: 0.3 });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
      const z = -SD / 2 + ((i + 0.5) * SD) / 12, h = SH + GABLE * (1 - Math.abs(z) / (SD / 2)) - 0.12;
      g.box(0.12, h, SD / 12 - 0.02, s * (SW / 2), 0.1, z, BOARDS[(i * 5 + 1) % 4]!, { snow: 0.3 });
    }
    for (const s of [1, -1] as const) sheet(g, 'welle' + s, 150, 1, flute(s, 0.1), HUE.card, { both: true, flip: s < 0, snow: 0.95 });
    g.box(SW + 1.2, 0.12, 0.5, 0, SH + GABLE + 0.1, 0, HUE.paper);
    // Schild auf der Traufe
    g.box(5.2, 0.82, 0.08, 0, SIGN_Y - 0.41, SD / 2 + 0.38, HUE.woodDark);
    for (const s of [-1, 1]) { g.beam([s * 2, SH - 0.05, SD / 2 + 0.3], [s * 2, SIGN_Y + 0.3, SD / 2 + 0.3], 0.05, HUE.iron); g.beam([s * 2, SIGN_Y + 0.1, SD / 2 + 0.3], [s * 2, SIGN_Y + 0.1, SD / 2 - 0.55], 0.04, HUE.iron); }
    // Schreibstube des Hafenmeisters
    g.box(2.3, 2.3, 3, SW / 2 + 1.2, 0.06, -0.7, HUE.cream);
    g.box(2.7, 0.14, 3.5, SW / 2 + 1.22, 2.42, -0.7, HUE.band, { rz: -0.1 });
    g.box(0.9, 1.7, 0.08, SW / 2 + 0.75, 0.1, 0.83, HUE.glass, { snow: 0 });
    g.cyl(0.13, 0.13, 1.5, SW / 2 + 1.9, 2.3, -1.6, HUE.iron, {}, 8);
    g.cone(0.26, 0.2, SW / 2 + 1.9, 3.8, -1.6, HUE.iron, {}, 8);
    // Vorrat im offenen Tor: jede Ware in ihrer Farbe
    seat(g, sack().base, [[-0.9, 0.18, 1.2, 0.1], [-0.9, 0.18, 0.55, -0.1], [-0.85, 0.58, 0.9, 0.05], [-2.1, 0.18, 0.9, 0.2]]);
    seat(g, crate(HUE.glass).base, [[0.55, 0.18, 0.7, 0.05, 1.1], [0.6, 0.93, 0.65, 0.25, 0.9]]);
    for (let i = 0; i < 5; i++) g.cyl(0.13, 0.13, 1.5, 1.35 + (i % 3) * 0.28 - (i > 2 ? 0.14 : 0), 0.18 + (i > 2 ? 0.24 : 0), 0.4, HUE.paper, { rx: Math.PI / 2, snow: 0 }, 9);
  },
  detail: (g) => {
    for (const s of [-1, 1]) {
      g.box(SW + 0.1, 0.14, 0.06, 0, 0.75, s * (SD / 2 + 0.08) * (s > 0 ? 0 : 1), 0x2f565f, { snow: 0.4 });
      g.box((SW - GATE) / 2 + 0.05, 0.14, 0.06, s * (SW / 4 + GATE / 4), 0.62, SD / 2 + 0.09, 0x2f565f, { snow: 0.4 });
      g.box(0.16, 2.3, 0.18, s * (GATE / 2 + 0.06), 0.06, SD / 2, HUE.woodDark, { snow: 0.3 });
      // Runde Stielenden über dem Giebel, Windfeder
      line(g, [[s * (SW / 2 + 0.56), SH - 0.08, SD / 2 + 0.5], [s * (SW / 2 + 0.56), SH + GABLE + 0.12, 0], [s * (SW / 2 + 0.56), SH - 0.08, -SD / 2 - 0.5]], 0.09, HUE.wood);
    }
    g.box(5.9, 0.1, 0.1, -1.4, 2.42, SD / 2 + 0.2, HUE.iron);
    // Büroklammern halten den First
    for (const x of [-3.6, -1.2, 1.2, 3.6]) line(g, [[x, SH + GABLE - 0.05, 0.42], [x, SH + GABLE + 0.24, 0.1], [x, SH + GABLE + 0.24, -0.1], [x, SH + GABLE - 0.05, -0.42]], 0.035, HUE.steel, { snow: 0 });
    // Hängelampe im Schuppen
    g.beam([0, SH + 1, 0.8], [0, 2.32, 0.8], 0.02, HUE.iron);
    g.ball(0.15, 0, 2.2, 0.8, WARM, { glow: 4, snow: 0 }, 8);
    turn(g, [[0.34, 2.24], [0.1, 2.46], [0, 2.47]], 0, 0, 0.8, HUE.glass, { seg: 12, snow: 0 });
    // Stube: Rahmen, Knauf, Briefkasten, Uhr mit einem Zeiger
    g.box(1.06, 0.12, 0.14, SW / 2 + 0.75, 1.8, 0.84, HUE.wood);
    g.ball(0.05, SW / 2 + 1.05, 0.95, 0.9, HUE.brass, { snow: 0 }, 6);
    g.box(0.86, 0.1, 0.2, SW / 2 + 1.8, 0.95, 0.88, HUE.wood);
    turn(g, [[0.3, 0], [0.3, 0.06], [0.26, 0.08], [0, 0.07]], SW / 2 - 0.55, 1.75, SD / 2 + 0.06, HUE.cream, { rx: Math.PI / 2, seg: 18, snow: 0 });
    for (const [x, y] of ring(12, 0.21)) dot(g, 0.018, SW / 2 - 0.55 + x, 1.75 + y, SD / 2 + 0.15, HUE.ink);
    g.box(0.03, 0.18, 0.02, SW / 2 - 0.55, 1.75, SD / 2 + 0.15, HUE.band, { snow: 0 });
    // Fensterbild an der Schmalseite: Anker und Ring, Leiter, lehnender Schieber
    g.at(-SW / 2 + 0.75, 0.85, SD / 2 + 0.14, 0, () => { anchor.base(g); anchor.detail(g); }, 0.85);
    g.at(SW / 2 - 1.15, 0.75, SD / 2 + 0.14, 0, () => { lifebuoy.base(g); lifebuoy.detail(g); }, 0.9);
    for (const z of [-0.3, 0.3]) g.beam([-SW / 2 - 0.85, 0, z - 0.4], [-SW / 2 - 0.12, 2.6, z - 0.4], 0.045, HUE.wood);
    for (let i = 1; i < 9; i++) g.beam([-SW / 2 - 0.85 + 0.081 * i, i * 0.289, -0.7], [-SW / 2 - 0.85 + 0.081 * i, i * 0.289, -0.1], 0.035, HUE.wood);
    seat(g, sack().detail, [[-0.9, 0.18, 1.2, 0.1], [-0.9, 0.18, 0.55, -0.1], [-0.85, 0.58, 0.9, 0.05], [-2.1, 0.18, 0.9, 0.2]]);
    seat(g, crate(HUE.glass).detail, [[0.55, 0.18, 0.7, 0.05, 1.1], [0.6, 0.93, 0.65, 0.25, 0.9]]);
    seat(g, sittingGull, [[1.7, SH + GABLE + 0.21, 0, 0.5], [2.4, SH + GABLE + 0.21, 0, -0.4]]);
  },
  parts: [
    {
      name: 'tor', at: [-GATE + 0.35, 0.16, SD / 2 + 0.2], motion: 'position.x von 0 (zu) bis −2,45 (offen)',
      base: (g) => { for (let i = 0; i < 7; i++) g.box(GATE / 7 - 0.02, 2.2, 0.08, -GATE / 2 + ((i + 0.5) * GATE) / 7, 0, 0, i % 2 ? HUE.band : 0xc9473c, { snow: 0.2 }); },
      detail: (g) => {
        for (const y of [0.15, 1.9]) g.box(GATE, 0.16, 0.06, 0, y, 0.07, HUE.cream, { snow: 0.4 });
        g.beam([-1.3, 0.25, 0.08], [1.3, 1.95, 0.08], 0.06, HUE.cream, { snow: 0 });
        for (const s of [-1, 1]) turn(g, [[0, -0.03], [0.13, -0.03], [0.13, 0.03], [0, 0.03]], s * 0.95, 2.28, 0.05, HUE.brass, { rx: Math.PI / 2, seg: 10, snow: 0 });
        g.torus(0.1, 0.025, 1.05, 1.05, 0.08, HUE.iron, { snow: 0 });
      },
    },
    {
      name: 'wetterboot', at: [-3.2, SH + GABLE + 0.2, 0], motion: 'rotation.y in Windrichtung, Bug zeigt nach +z',
      base: (g) => {
        g.beam([0, 0, 0], [0, 0.85, 0], 0.035, HUE.iron, { snow: 0 });
        // Papierboot
        for (const s of [-1, 1]) sheet(g, 'papierboot' + s, 1, 1, (u, v) => [s * (0.02 + v * 0.24), 0.82 + v * 0.3, (u - 0.5) * (0.6 + v * 0.75)], HUE.flour, { both: true, snow: 0 });
        for (const s of [-1, 1]) sheet(g, 'papiersegel' + s, 1, 1, (u, v) => [s * 0.13 * (1 - v), 0.98 + v * 0.62, (u - 0.5) * 0.8 * (1 - v)], HUE.paper, { both: true, snow: 0 });
      },
      detail: nothing,
    },
  ],
  windows: [windowAt(SW / 2 + 1.8, 1.45, 0.825, 0, 0.8, 0.85, KIND.leser), windowAt(SW / 2 + 2.375, 1.4, -0.7, Math.PI / 2, 1.1, 0.95, KIND.regal), windowAt(-2.9, 1.7, SD / 2 + 0.09, 0, 1, 0.9, KIND.regal)],
  smokes: [[SW / 2 + 1.9, 4.1, -1.6]],
  lamps: [lampAt(0, 2.2, 0.8, 4.5, 0.8), lampAt(SW / 2 + 1.3, 2, 2, 4, 0.45)],
  signs: [
    signAt('Hafen Unterkante', 0, SIGN_Y, SD / 2 + 0.44, 0, 5, 0.66, { bg: '#f0e3c6', fg: '#23415c', px: 128 }),
    signAt('Ankunft: heute.\nAbfahrt: auch.', SW / 2 + 1.8, 0.62, 0.815, 0, 0.85, 0.42, { bg: '#23415c', fg: '#ffe08a', px: 200 }),
  ],
});

/* --------------------------------------------------------------- Treppe */
/** Dominotreppe zur Stadt, steigt von x = 0 nach +x, Wand hinter z = −0,8. Tritte 1,4 breit, Podest auf halber Höhe. */
export const STAIR_RUN = 0.36;
const LANDING = 1.5;
export function stairs(rise = 5.4): Model {
  const n = Math.round(rise / 0.225), h = rise / n, half = Math.floor(n / 2);
  const x = (i: number) => (i + 0.5) * STAIR_RUN + (i >= half ? LANDING : 0), y = (i: number) => (i + 1) * h;
  const total = n * STAIR_RUN + LANDING, yl = half * h, xl = half * STAIR_RUN;
  // Laufrichtung einer Holmseite: Anfang, Podest, Ende
  const run = (z: number, up: number): V3[] => [[0, up, z], [xl, yl + up, z], [xl + LANDING, yl + up, z], [total, rise + up, z]];
  return model({
    lamps: [lampAt(xl + LANDING / 2, yl + 1.6, 0.3, 5, 0.6)],
    base: (g) => {
      g.beam([xl + LANDING - 0.05, yl, -0.62], [xl + LANDING - 0.05, yl + 2, -0.62], 0.05, HUE.iron);
      g.beam([xl + LANDING - 0.05, yl + 2, -0.62], [xl + LANDING - 0.05, yl + 1.95, -0.1], 0.035, HUE.iron);
      g.ball(0.17, xl + LANDING - 0.05, yl + 1.76, -0.1, 0xffd08a, { glow: 4, snow: 0 }, 8);
      g.cone(0.27, 0.16, xl + LANDING - 0.05, yl + 1.84, -0.1, HUE.brass, {}, 10);
      for (let i = 0; i < n; i++) g.box(STAIR_RUN + 0.03, 0.11, 1.4, x(i), y(i) - 0.11, 0, HUE.cream, { snow: 0.45 });
      g.box(LANDING, 0.12, 1.5, xl + LANDING / 2, yl - 0.11, 0, HUE.wood, { snow: 0.6 });
      for (const z of [-0.62, 0.62]) line(g, run(z, -0.2), 0.09, HUE.woodDark);
      for (const [px, py] of [[xl * 0.55, yl * 0.55], [xl + 0.12, yl], [xl + LANDING - 0.12, yl], [xl + LANDING + (total - xl - LANDING) * 0.5, (yl + rise) / 2], [total - 0.15, rise]] as const) for (const z of [-0.62, 0.62]) g.beam([px, 0, z], [px, py - 0.22, z], 0.085, HUE.wood);
      line(g, run(0.66, 0.85), 0.045, HUE.band);
      for (const [px, py] of [[0.1, h], [xl, yl], [xl + LANDING, yl], [total - 0.1, rise]] as const) pin(g, px, py - 0.1, 0.66, 1, HUE.band, 0.05);
    },
    detail: (g) => {
      for (let i = 0; i < n; i++) {
        // Dominoaugen: links und rechts der Mittelfuge
        g.box(0.3, 0.012, 0.025, x(i), y(i), 0, HUE.ink, { snow: 0 });
        for (const s of [-1, 1]) {
          const k = ((i * 5 + (s > 0 ? 3 : 0)) % 6) + 1;
          const eyes: readonly (readonly [number, number])[] = [...(k % 2 ? [[0, 0]] as const : []), ...(k > 1 ? [[-1, -1], [1, 1]] as const : []), ...(k > 3 ? [[-1, 1], [1, -1]] as const : []), ...(k > 5 ? [[0, 1], [0, -1]] as const : [])];
          for (const [a, b] of eyes) dot(g, 0.034, x(i) + a * 0.1, y(i) + 0.014, s * 0.35 + b * 0.2, HUE.ink, { rx: -Math.PI / 2 });
        }
        if (i % 2) pin(g, x(i), y(i) - 0.05, 0.66, 0.9, i % 4 > 1 ? HUE.flour : HUE.rule, 0.028);
      }
      line(g, run(0.66, 0.45), 0.02, HUE.band);
      g.beam([xl + LANDING - 0.12, 0.2, -0.62], [xl + 0.12, yl - 0.4, -0.62], 0.05, HUE.wood);
      g.beam([xl + 0.12, 0.2, 0.62], [xl + LANDING - 0.12, yl - 0.4, 0.62], 0.05, HUE.wood);
      // Vergessener Becher auf dem Podest, Abstellkammer darunter
      g.cyl(0.09, 0.075, 0.17, xl + 1.3, yl + 0.01, -0.5, HUE.band, { snow: 0 }, 9);
      seat(g, both(barrel), [[xl + LANDING + 0.75, 0, -0.1], [xl + LANDING + 1.65, 0, 0.1, 1]]);
      seat(g, both(sack(HUE.sand, HUE.glass)), [[xl + LANDING + 2.7, 0, 0, 1.4], [xl + LANDING + 2.75, 0.4, 0, 1.6]]);
    },
  });
}

/* -------------------------------------------------- Kaigut und Aufbau */
const GOODS: readonly (readonly [number, Seat])[] = [
  [HUE.flour, [-1.6, 0, -4.9, 0.1]], [HUE.flour, [-1.6, 0.72, -4.95, 0.3]], [HUE.paper, [-2.7, 0, -4.7, -0.15]], [HUE.wood, [-2.15, 0, -5.8, 0.05]], [HUE.glass, [15.6, 0, -1.9, 0.2]], [HUE.salt, [16.7, 0, -2.2, -0.1]], [HUE.band, [16.1, 0.72, -2.0, 0.35]], [HUE.paper, [-12.4, 0, -1.5, 0.5]],
];
const HOOKS: readonly Seat[] = [[-17, 0, -0.95], [-10.5, 0, -0.95], [-1.6, 0, -0.95], [5.2, 0, -0.95], [12, 0, -0.95], [18.6, 0, -0.95]];
/** Alles Lose auf 40 Einheiten Kai: Poller, Kisten, Fässer, Leinen, Lichterkette */
const CHAIN: readonly [V3, V3][] = [[[-9.6, 3.1, -7.2], [1.6, 3.2, -5.2]], [[10.4, 3.2, -4.8], [15.2, 3, -5.2]]];
export const quayGoods: Model = model({
  base: (g) => {
    seat(g, bollard.base, HOOKS);
    for (const [c, s] of GOODS) seat(g, crate(c).base, [s]);
    seat(g, barrel.base, [[-3.6, 0, -5.6], [-3.3, 0, -4.7], [17.9, 0, -2.6]]);
    seat(g, netRack.base, [[15.2, 0, -7.6, -0.25]]);
    pencil(g, -9.6, 0, -7.2, 3.3, HUE.paper);
    pencil(g, 15.2, 0, -5.2, 3.2, HUE.glass);
  },
  detail: (g) => {
    seat(g, bollard.detail, HOOKS);
    for (const [c, s] of GOODS) seat(g, crate(c).detail, [s]);
    seat(g, barrel.detail, [[-3.6, 0, -5.6], [-3.3, 0, -4.7], [17.9, 0, -2.6]]);
    seat(g, netRack.detail, [[15.2, 0, -7.6, -0.25]]);
    seat(g, both(coil), [[-15.9, 0.02, -1.6], [6.3, 0.02, -1.3, 1.2], [11, 0.02, -1.7, 0.4]]);
    seat(g, both(handcart), [[-0.2, 0, -4.9, 2.6]]);
    seat(g, both(anchor), [[14.2, 0, -8.6, 0.3, 1.2]]);
    seat(g, sittingGull, [[-17, 0.95, -0.95, 0.6], [12, 0.95, -0.95, -0.5], [16.2, 1.42, -2, 2.2]]);
    for (const [a, b] of CHAIN) chain(g, a, b, 0.5, 12);
    // Hinkelkästchen aus Kreide zwischen Kran und Treppe
    [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4]].forEach(([x, z], i) => {
      const X = -13.2 + x! * 0.7, Z = -3.4 - z! * 0.7;
      for (const s of [-1, 1]) { patch(g, 0.68, 0.035, X, 0.03, Z + s * 0.33, HUE.paper, { rx: -Math.PI / 2 }); patch(g, 0.035, 0.68, X + s * 0.33, 0.03, Z, HUE.paper, { rx: -Math.PI / 2 }); }
      digits(g, i + 1, X, 0.03, Z, 0.36, HUE.paper, 'liegend');
    });
  },
  lamps: CHAIN.flatMap(([a, b]) => chainLamps(a, b)),
});
/** Fertiger Hafen: 40 lang, 11 tief, Mitte der Kaikante im Ursprung. Der Imbiss liegt daneben auf seinem Floß. */
export const harbour: readonly Placed[] = [
  ...[-16, -8, 0, 8, 16].map((x) => ({ name: 'kai', model: quay, at: [x, 0, 0] as const, ry: 0 })),
  { name: 'kran', model: crane, at: [-6.4, 0, -2.7], ry: 0 },
  { name: 'schuppen', model: shed, at: [6, 0, -7.4], ry: 0 },
  { name: 'treppe', model: stairs(), at: [-19.6, 0, -10.1], ry: 0 },
  { name: 'kaigut', model: quayGoods, at: [0, 0, 0], ry: 0 },
  ...([[-15, -2.4], [1.2, -2.2], [13.4, -2.4]] as const).map(([x, z]) => ({ name: 'laterne', model: lantern, at: [x, 0, z] as const, ry: 0 })),
];

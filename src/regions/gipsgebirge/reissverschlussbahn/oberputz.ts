import type { Geo } from '../../../view/geo.ts';
import { TAU } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, dreh, eckig, knopf, kreis, lagen, laterne, loft, nase, nasen, platte, put, rohr, schicht, windowAt, type Model, type V3 } from './kit.ts';
import { reibebank, sack } from './stationen.ts';

/** Einzelstücke für den Ortskern Oberputz. Häuser, Leute und den Halt der Ringbahn liefern andere. */

/* -------------------------------------------------------- Quirlbrunnen */
/** Der Anrührbecher auf dem Dorfplatz. Jemand hat kurz nicht aufgepasst, da war der Gips fest. */
export const quirlbrunnen: Model<{ /** Weg des Quirls in rad; er rührt trotzdem weiter */ readonly dreh?: number }> = {
  name: 'Quirlbrunnen',
  area: { x0: -3.4, x1: 3.4, z0: -3.4, z1: 3.4, top: 8.4 },
  base: (g) => {
    for (const [r, y] of [[3.3, -0.3], [2.75, 0]] as const) dreh(g, [[0, 0], [r - 0.12, 0], [r, 0.1], [r, 0.22], [r - 0.12, 0.3], [0, 0.3]], 0, y, 0, y ? C.gipsWarm : C.gips, { snow: 0.3, seg: 26 });
    dreh(g, [[1.35, 0.3], [1.5, 0.36], [1.55, 0.55], [2.05, 1.55], [2.2, 1.62], [2.2, 1.76], [2.05, 1.82], [1.95, 1.76], [1.86, 1.4]], 0, 0, 0, C.bandHell, { snow: 0.15, seg: 28 });
    // Erstarrte Wirbel
    dreh(g, [[1.9, 1.42], [1.6, 1.52], [1.35, 1.44], [1.05, 1.62], [0.75, 1.52], [0.45, 1.78], [0.12, 1.82]].reverse().map(([r, y]) => [r!, y!] as const).reverse(), 0, 0, 0, C.gips, { snow: 0.6, seg: 28 });
    for (let i = 0; i < 7; i++) nase(g, Math.sin(i * 0.9 + 0.45) * 2.18, 1.72, Math.cos(i * 0.9 + 0.45) * 2.18, 0.35 + ((i * 3) % 4) * 0.22, 0.15, C.gips);
  },
  detail: (g) => {
    for (let k = 0; k < 2; k++) {
      const p: V3[] = Array.from({ length: 12 }, (_, i) => { const a = i * 0.5 + k * Math.PI, r = 1.75 - i * 0.13; return [Math.sin(a) * r, 1.5 + i * 0.024, Math.cos(a) * r]; });
      rohr(g, p, 0.09, C.schnee, { n: 22, seg: 5 });
    }
    // Strichskala am Becher: bis hierher Wasser
    for (let i = 0; i < 5; i++) g.box(i % 2 ? 0.25 : 0.42, 0.04, 0.03, 0, 0.72 + i * 0.17, 1.66 + i * 0.077, WARE.mehl, { snow: 0, rx: 0.46 });
    for (const a of [0.8, 2.36, 3.93, 5.5]) reibebank(g, Math.sin(a) * 2.95, 0, Math.cos(a) * 2.95, a, { snow: 0.3 });
    sack(g, 2.2, 0.3, -0.6, 0.8, 1.4);
  },
  parts: [{
    name: 'quirl', at: [0, 1.6, 0],
    draw: (g) => {
      const s = { snow: 0.1 };
      g.cyl(0.13, 0.13, 5.2, 0, 0.1, 0, C.stahl, s, 10);
      g.cyl(0.3, 0.22, 0.6, 0, 5.2, 0, C.eisen, s, 10);
      g.cyl(0.42, 0.34, 0.8, 0, 5.75, 0, C.rost, { snow: 0.5 }, 12);
      // Zwei Wendel, oben Lichter
      for (let k = 0; k < 2; k++) {
        const p: V3[] = Array.from({ length: 11 }, (_, i) => { const a = i * 0.42 + k * Math.PI, r = 0.98 - Math.abs(i - 5) * 0.03; return [Math.sin(a) * r, 0.5 + i * 0.3, Math.cos(a) * r]; });
        rohr(g, p, 0.1, C.stahl, { snow: 0.2, n: 26, seg: 6 });
        for (const i of [0, 10]) g.beam([0, 0.5 + i * 0.3, 0], p[i]!, 0.08, C.stahl, s);
        p.forEach((q, i) => { if (i % 2) g.ball(0.11, q[0] * 1.13, q[1], q[2] * 1.13, C.warm, { snow: 0, glow: 2.2 }, 7); });
      }
    },
  }],
  pose: ({ dreh: d = 0 }) => ({ quirl: { ry: d } }),
  lamps: [{ x: 0, y: 1.5, z: 0, r: 7.5, color: C.warm, power: 0.75 }],
  windows: [], signs: [], smokes: [],
};

/* -------------------------------------------------------- Spachtelturm */
/** Uhrturm: ein Spachtel, der im frischen Gips stecken blieb. Zifferblatt bei y = 6,4. */
export const spachtelturm: Model<{ readonly hour?: number; /** Ausschlag der Glocke, rad */ readonly glocke?: number }> = {
  name: 'Spachtelturm',
  area: { x0: -3, x1: 3, z0: -2.6, z1: 2.8, top: 14.2 },
  base: (g) => {
    lagen(g, 5.2, 1.4, 4.4, 0, -0.3, 0, 3, { r: 1.2, quell: 0.14, n: 5 });
    lagen(g, 3.9, 0.9, 2.9, 0, 1.1, 0, 2, { r: 1, quell: 0.14, n: 5, from: 1 });
    const b = platte([[-1.95, 1.6], [1.95, 1.6], [1.95, 5.4], [1.72, 6.6], [0.72, 8.3], [0.62, 9], [-0.62, 9], [-0.72, 8.3], [-1.72, 6.6], [-1.95, 5.4]], 0.34, [], 0.06);
    put(g, b, C.stahl, { snow: 0.1, glow: 0.05 });
    // Stiel mit Glockenfenster
    const p: [number, number][] = [[-0.62, 8.9], [0.62, 8.9], [0.86, 9.6], [0.92, 11.4], [0.8, 12.9], [0.45, 13.7], [-0.45, 13.7], [-0.8, 12.9], [-0.92, 11.4], [-0.86, 9.6]];
    put(g, platte(p, 1.1, [[[-0.48, 10.3], [0.48, 10.3], [0.48, 11.5], [0.3, 11.9], [-0.3, 11.9], [-0.48, 11.5]]], 0.14), C.rost, { snow: 0.6 });
    g.cyl(0.74, 0.74, 0.4, 0, 8.75, 0, C.messing, { snow: 0.3, sz: 0.85 }, 16);
    for (const s of [-1, 1]) g.cyl(1.28, 1.28, 0.12, 0, 6.34, s * 0.2, C.messing, { rx: Math.PI / 2, snow: 0 }, 28);
  },
  detail: (g) => {
    for (const s of [-1, 1]) g.at(0, 6.4, s * 0.27, s > 0 ? 0 : Math.PI, () => {
      g.cyl(1.12, 1.12, 0.04, 0, -0.02, 0, C.papier, { rx: Math.PI / 2, snow: 0, glow: 0.75 }, 28);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.box(i % 3 ? 0.06 : 0.11, i % 3 ? 0.16 : 0.26, 0.03, Math.sin(a) * 0.92, Math.cos(a) * 0.92 - (i % 3 ? 0.08 : 0.13), 0.03, C.dunkel, { snow: 0, rz: -a }); }
    });
    // Nieten, Gipsreste auf dem Blatt
    for (const s of [-1, 1]) {
      for (const y of [9.35, 12.7]) g.cyl(0.13, 0.13, 0.1, 0, y - 0.05, s * 0.55, C.messing, { rx: Math.PI / 2, snow: 0 }, 10);
      for (let i = 0; i < 6; i++) g.ball(0.42 + ((i * 3) % 4) * 0.08, -1.45 + i * 0.58, 2 + ((i * 5) % 4) * 0.24, s * 0.16, i % 2 ? C.gips : C.gipsWarm, { snow: 0.4, sz: 0.32, sy: 1.3 }, 9);
    }
    // Tür in den Sockel und drei Stufen
    g.box(1.05, 1.3, 0.2, 0, 0.12, 2.18, C.gipsGrau, DRY);
    put(g, platte([[-0.36, 0], [0.36, 0], [0.36, 0.8], [0.2, 1.06], [-0.2, 1.06], [-0.36, 0.8]], 0.1), C.bandHell, DRY, [0, 0.14, 2.3]);
    g.ball(0.045, 0.22, 0.62, 2.37, C.messing, DRY, 6);
    schicht(g, 1.6, 0.3, 0.6, 0, -0.16, 2.45, C.gips, { r: 0.1 });
    for (const s of [-1, 1]) laterne(g, s * 0.78, 1, 2.34, 0.9);
  },
  parts: [
    { name: 'stunde', at: [0, 6.4, 0.36], draw: (g) => { g.box(0.12, 0.72, 0.03, 0, -0.12, 0, C.dunkel, DRY); } },
    { name: 'minute', at: [0, 6.4, 0.4], draw: (g) => { g.box(0.075, 1.02, 0.03, 0, -0.14, 0, C.dunkel, DRY); g.cyl(0.09, 0.09, 0.05, 0, -0.025, 0.01, C.messing, { rx: Math.PI / 2, snow: 0 }, 8); } },
    {
      name: 'glocke', at: [0, 11.75, 0],
      draw: (g) => { dreh(g, [[0, -0.16], [0.1, -0.16], [0.2, -0.3], [0.25, -0.75], [0.38, -1.02], [0.33, -1.02], [0, -0.7]].reverse() as [number, number][], 0, 0, 0, C.messing, { snow: 0, glow: 0.06, seg: 14 }); g.ball(0.09, 0, -1.02, 0, C.messingDunkel, DRY, 7); },
    },
  ],
  pose: ({ hour = 10.2, glocke = 0 }) => ({ stunde: { rz: (-hour / 12) * TAU }, minute: { rz: -(hour % 1) * TAU }, glocke: { rx: glocke } }),
  lamps: [{ x: 0, y: 1.4, z: 3.2, r: 5, color: C.warm, power: 0.65 }],
  windows: [], signs: [], smokes: [],
};

/* ----------------------------------------------------------- Sackladen */
/** Kaufladen in einem Gipssack, 25 kg. Oben zugeknickt, damit nichts herausstaubt. */
export const sackladen: Model = {
  name: 'Kaufladen Zum Sack',
  area: { x0: -3.6, x1: 3.9, z0: -2.6, z1: 4, top: 8.4 },
  base: (g) => {
    schicht(g, 6.8, 0.45, 5.2, 0, -0.3, 0.2, C.gips, { r: 0.5, n: 4 });
    const r = (w: number, d: number, y: number, x = 0, z = 0): V3[] => eckig(w, d, Math.min(0.6, d * 0.45), 4).map(([a, b], i) => [a + x + Math.sin(i * 2.3) * 0.06, y, b + z + Math.cos(i * 1.7) * 0.05]);
    put(g, loft([r(5.3, 3.5, 0.1), r(5.9, 4.1, 0.6), r(5.85, 4.1, 1.8), r(5.6, 3.9, 3.2), r(5.5, 3.5, 4.5, 0.05), r(5.45, 2.1, 5.7, 0.1), r(5.4, 0.5, 6.7, 0.12), r(5.35, 0.42, 7, 0.12)], true), 0xd9c190, { snow: 0.3 });
    // Umgeschlagener Falz mit Naht
    g.box(5.5, 0.95, 0.3, 0.12, 6.25, 0.34, 0xc9ac76, { rx: -0.12, snow: 0.4 });
    g.box(5.45, 0.16, 0.5, 0.12, 7, 0.18, C.schnee, {});
    // Aufdruck: blauer Balken wie auf jedem anständigen Sack
    g.box(5.62, 0.28, 0.1, 0.02, 3.72, 1.86, C.bandHell, { snow: 0, rx: -0.12 });
    // Markise
    g.box(4.9, 0.1, 1.3, 0, 2.62, 2.5, WARE.mehl, { rx: 0.32, snow: 0.5 });
  },
  detail: (g) => {
    for (let i = 0; i < 5; i++) g.box(0.5, 0.03, 1.32, -2 + i * 1, 2.685, 2.5, C.rost, { rx: 0.32, snow: 0.25 });
    for (let i = 0; i < 10; i++) g.cyl(0.24, 0.24, 0.05, -2.22 + i * 0.49, 2.38, 3.12, i % 2 ? C.rost : WARE.mehl, { rx: Math.PI / 2, snow: 0 }, 9);
    for (let i = 0; i < 14; i++) g.box(0.24, 0.05, 0.05, -2.45 + i * 0.4, 6.62, 0.52, C.rost, { rx: -0.12, snow: 0 });
    // Tür, Schaufensterrahmen, Auslage
    g.box(1.25, 2.1, 0.22, 1.35, 0.14, 2, C.holzDunkel, DRY);
    g.box(1, 1.86, 0.1, 1.35, 0.16, 2.1, C.bandHell, DRY);
    g.box(0.66, 0.7, 0.06, 1.35, 1.1, 2.15, C.warm, { snow: 0, glow: 0.8 });
    for (const [w, h, x, y] of [[0.05, 0.7, 1.35, 1.1], [0.66, 0.05, 1.35, 1.43]] as const) g.box(w, h, 0.08, x, y, 2.16, C.bandHell, DRY);
    g.ball(0.05, 1.7, 0.95, 2.2, C.messing, DRY, 6);
    g.box(2.7, 1.62, 0.2, -1.05, 0.72, 2, C.holzDunkel, DRY);
    g.box(2.9, 0.12, 0.7, -1.05, 0.68, 2.36, C.holz, { snow: 0.1 });
    // Eimerchen mit Farbe: sechs Sorten Weiß
    for (let i = 0; i < 6; i++) {
      const x = -2.2 + i * 0.45, c = [0xffffff, 0xf6f0e0, 0xf0e8ee, 0xe8eef2, 0xf3ead2, 0xeeeeee][i]!;
      g.cyl(0.15, 0.12, 0.26, x, 0.8, 2.5, C.stahl, DRY, 9);
      g.cyl(0.13, 0.13, 0.02, x, 1.06, 2.5, c, DRY, 9);
    }
    // Pinsel im Fass, Leiter, Ware auf der Stufe
    g.cyl(0.36, 0.3, 0.62, 2.75, 0.12, 2.35, C.holz, { snow: 0.2 }, 11);
    for (const y of [0.24, 0.56]) g.cyl(0.365, 0.355, 0.06, 2.75, y, 2.35, C.eisen, DRY, 11);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26, x = 2.75 + Math.sin(a) * 0.17, z = 2.35 + Math.cos(a) * 0.17, X = 2.75 + Math.sin(a) * 0.42, Z = 2.35 + Math.cos(a) * 0.42;
      g.beam([x, 0.7, z], [X, 1.45, Z], 0.03, [C.rost, WARE.papier, C.garn, C.holzHell, C.bandHell][i]!, DRY);
      g.box(0.17, 0.24, 0.07, X, 1.42, Z, C.papier, { ry: a, snow: 0 });
    }
    sack(g, -3, 0.1, 2.6, 0.9, 0.35);
    sack(g, -2.85, 0.1, 3.2, 0.7, -0.2);
    laterne(g, 2.1, 2, 2.35, 1);
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 2, z: 3.4, r: 6, color: C.warm, power: 0.85 }],
  windows: [windowAt(-1.05, 1.53, 2.12, 0, 2.4, 1.35, KIND.regal), windowAt(-1.3, 4.95, 1.72, 0, 0.9, 0.85, KIND.leser), windowAt(1.4, 4.95, 1.72, 0, 0.9, 0.85, KIND.pflanze)],
  signs: [{ text: 'GIPS · 25 kg', w: 3.7, h: 0.72, o: { bg: '#d9c190', fg: '#1f4f58', border: '', px: 90 }, at: [0, 3.24, 2.04], ry: 0 }],
  smokes: [],
};

/* ---------------------------------------------------------- Stuckbogen */
/** Ortstor vom Halt der Ringbahn zum Platz. Durchfahrt 4,4 breit und 3,9 hoch. */
export const stuckbogen: Model = {
  name: 'Stuckbogen Oberputz',
  area: { x0: -3.9, x1: 3.9, z0: -1, z1: 1, top: 7.9 },
  base: (g) => {
    for (const s of [-1, 1]) {
      schicht(g, 1.7, 0.6, 1.7, s * 3, -0.25, 0, C.gipsWarm, { r: 0.16 });
      g.box(1.15, 3.1, 1.1, s * 3, 0.3, 0, C.gips, { snow: 0.2 });
      schicht(g, 1.6, 0.24, 1.5, s * 3, 3.35, 0, C.gipsWarm, { r: 0.1 });
    }
    const n = 16, arc = (r: number, k = 1): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * r, 3.55 + Math.sin(a) * r * k]; });
    put(g, platte([...arc(3.55, 0.86), ...arc(2.42, 0.78).reverse()], 1.05, [], 0.06), C.gips, { snow: 0.35 });
    put(g, platte([...arc(2.72, 0.8), ...arc(2.36, 0.77).reverse()], 1.3, [], 0.05), C.gipsWarm, { snow: 0.2 });
    schicht(g, 5.2, 0.3, 1.5, 0, 6.52, 0, C.gipsWarm, { r: 0.14 });
  },
  detail: (g) => {
    const stuck = { snow: 0.1, glow: 0.04 };
    for (const f of [-1, 1]) g.at(0, 0, 0, f > 0 ? 0 : Math.PI, () => {
      // Kanneluren, Rosetten, Perlstab
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) g.box(0.13, 2.5, 0.06, s * 3 + (i - 1) * 0.3, 0.6, 0.57, C.gipsGrau, DRY);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; knopf(g, 0.15, s * 3 + Math.cos(a) * 0.24, 4.05 + Math.sin(a) * 0.24, 0.58, C.gipsRosa, { ...stuck, sz: 0.5 }); }
        g.ball(0.13, s * 3, 4.05, 0.66, C.messing, stuck, 8);
      }
      for (let i = 1; i < 14; i++) { const a = (i / 14) * Math.PI; if (Math.abs(Math.cos(a)) > 0.45) knopf(g, 0.12, Math.cos(a) * 3.1, 3.55 + Math.sin(a) * 2.57, 0.55, i % 2 ? C.gipsWarm : C.schnee, stuck); }
    });
    // Oben: gekreuzte Kellen im Kranz
    g.torus(0.52, 0.12, 0, 7.15, 0, 0x4d7a56, { snow: 0.6 });
    for (const s of [-1, 1]) {
      put(g, platte([[0, 0.1], [0.24, 0.45], [0.16, 0.82], [-0.16, 0.82], [-0.24, 0.45]], 0.05), C.stahl, { snow: 0.1, rz: s * 0.7 }, [0, 6.95, s * 0.05]);
      g.beam([0, 6.98, s * 0.05], [s * 0.34, 6.6, s * 0.05], 0.05, C.rost, DRY);
      laterne(g, s * 2.2, 3.1, 0, 1.2);
      g.beam([s * 2.2, 3.4, 0], [s * 2.35, 3.75, 0], 0.025, C.eisen, DRY);
    }
    nasen(g, [-2.5, 6.56, 0.74], [2.5, 6.56, 0.74], 9, 0.12, 0.08, C.gips, { snow: 0.4 });
    g.box(2.7, 0.75, 0.08, 0, 5.62, 0.55, C.gipsWarm, DRY);
  },
  parts: [], pose: () => ({}),
  lamps: [{ x: 0, y: 2.8, z: 0, r: 5.5, color: C.warm, power: 0.75 }],
  windows: [], smokes: [],
  signs: [{ text: 'OBERPUTZ', w: 2.5, h: 0.58, o: { bg: '#e9dfca', fg: '#57382a', border: '', font: '"Old Standard TT", serif', px: 110 }, at: [0, 5.98, 0.62], ry: 0 }],
};

/* --------------------------------------------------------- Kleckswiese */
/** Verschütteter Gips, von Kindern sofort als Rutsche erkannt. Oben bei (0, 2,3, −1), unten bei z = 4. */
export const RUTSCHE = { treppe: [1.9, 0, -1.4] as V3, oben: [0, 2.3, -1.1] as V3, unten: [0, 0.18, 3.9] as V3 };
export const klecks: Model = {
  name: 'Klecksrutsche',
  area: { x0: -3.2, x1: 3.4, z0: -3.8, z1: 5, top: 5 },
  base: (g) => {
    const e = (r: number, y: number, x: number, z: number, sz = 1): V3[] => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU, q = r * (1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5)); return [x + Math.sin(a) * q, y, z + Math.cos(a) * q * sz]; });
    put(g, loft([e(2.7, -0.3, 0, -0.8), e(2.75, 0.1, 0, -0.8), e(2.3, 0.45, 0, -0.9), e(1.65, 1.1, 0, -1), e(1.3, 1.8, 0, -1.1), e(1.15, 2.2, 0, -1.15), e(0.9, 2.3, 0, -1.15)], true), C.gips, { snow: 0.6 });
    // Rutschbahn mit Rand
    const bahn: [number, number][] = [[-1.1, 2.32], [-0.3, 2.2], [0.5, 1.62], [1.4, 0.92], [2.3, 0.42], [3.2, 0.2], [4.2, 0.14]];
    put(g, loft(bahn.map(([z, y]): V3[] => [[-0.75, y - 0.7, z], [-0.75, y + 0.22, z], [-0.55, y + 0.26, z], [-0.42, y, z], [0.42, y, z], [0.55, y + 0.26, z], [0.75, y + 0.22, z], [0.75, y - 0.7, z]])), C.gipsRosa, { snow: 0.15 });
    // Der Eimer, aus dem alles kam
    put(g, loft([[0, 0.75], [1.5, 0.98], [1.5, 0.86], [0.3, 0.7]].map(([q, r]): V3[] => kreis(r!, 0, 0, 16).map(([x, y]) => [x, y, q!])), true), WARE.holz, { snow: 0.4, rx: 0.55 }, [-0.9, 3.05, -2.3]);
  },
  detail: (g) => {
    rohr(g, [[-1.75, 2.75, -1.5], [-1.7, 2.1, -1.3], [-0.9, 1.95, -0.95], [-0.1, 2.35, -1.2], [0, 2.8, -1.5]], 0.04, C.eisen, { snow: 0, n: 12, seg: 5 });
    // Tritte, die ein Kind in den weichen Gips gedrückt haben muss
    [2.45, 2.25, 1.98, 1.74, 1.56, 1.4, 1.26].forEach((x, i) => schicht(g, 0.62, 0.7, 0.86, x, i * 0.32 - 0.4, -1.1, i % 2 ? C.gipsWarm : C.gipsGrau, { r: 0.12, snow: 0.4, quell: 0.03 }));
    for (let i = 0; i < 9; i++) { const a = i * 2.1; g.ball(0.2 + (i % 3) * 0.12, Math.sin(a) * (2.75 + (i % 2) * 0.3), 0, -0.8 + Math.cos(a) * 2.5 + (Math.cos(a) > 0.8 ? 0 : 0), i % 2 ? C.gips : C.gipsWarm, { snow: 0.7, sy: 0.55 }, 9); }
    g.box(0.9, 0.06, 0.42, 1.6, 0.03, 3.4, WARE.band, { ry: 0.6, snow: 0.2 });
  },
  parts: [], pose: () => ({}), lamps: [], windows: [], signs: [], smokes: [],
};

/* ---------------------------------------------------------- Stuckleuchte */
/** Straßenlaterne aus gedrechseltem Stuck. Zeichnen, so oft man sie braucht. */
export function stuckleuchte(g: Geo): void {
  dreh(g, [[0, 0], [0.32, 0], [0.32, 0.18], [0.16, 0.34], [0.22, 0.8], [0.1, 1.15], [0.09, 2.1], [0.2, 2.25], [0.2, 2.35], [0, 2.35]], 0, 0, 0, C.gipsWarm, { snow: 0.2, seg: 10 });
  g.ball(0.27, 0, 2.58, 0, C.warm, { snow: 0, glow: 2.2 }, 9);
  g.cyl(0.05, 0.2, 0.16, 0, 2.78, 0, C.gips, {}, 9);
}

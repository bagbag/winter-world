import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model, V3 } from '../../model.ts';
import { flieger } from './flieger.ts';
import { C, DRY, EINBAND, bleistift, blockY, buch, buchdach, dachY, falten, platte, stiftBalken, strich, sternchen, windowAt, type Buchdach, type P2 } from './kit.ts';
import { SCHAUKEL, WIPPE, WIPPWINKEL } from './masse.ts';

/** Dorfschule Eselsohr: Wände aus Linienpapier, ein Schreibheft als Dach, ein Bleistift als Glockenturm. */
const W = 7.6, T = 5.2, B = 0.24;
/** Läuft im gedrehten Bauwerk entlang x: First quer zur Schauseite. */
const HEFT: Buchdach = { halb: 3.75, first: 5.5, fall: 2.75, z0: -4.55, z1: 4.55, dick: 0.3, deckel: C.heft, ruecken: C.heftTief, schnee: 0.25 };
const TURM = { x: -4.75, z: 1.2, h: 10.4, r: 0.72 } as const, GLOCKE: V3 = [TURM.x, 7.15, TURM.z + 1.18];
const HOF = { x0: -7.4, x1: 7.4, z0: 2.9, z1: 11.6 } as const;
export const STIFTE = [0xc8302a, 0xf0b93a, 0x3f9a62, 0x3f78b8, 0x8a5aa8, 0xe07a2a, 0xef9fb0, 0x7a4c2c] as const;

export type SchulState = {
  /** Ausschlag der Glocke, rad */ readonly glocke?: number;
  /** Ausschlag der Schaukel, rad */ readonly schaukel?: number;
  /** −1 links unten … 1 rechts unten */ readonly wippe?: number;
};

export const schule: Model<SchulState> = {
  name: 'Dorfschule Eselsohr',
  area: { x0: -7.7, x1: 7.7, z0: -4.3, z1: 11.9, top: 10.6 },
  base: (g) => {
    buch(g, W + 1, B, T + 0.9, 0, 0, 0, 0x4a6f78, { snow: 0.6 });
    g.box(W, 2.6, T, 0, B, 0, 0xf4eedc, DRY);
    // Giebel unter dem Heft
    for (const s of [-1, 1]) g.at(s * (W / 2 - 0.05), 0, 0, (s * Math.PI) / 2, () => {
      const k: P2[] = Array.from({ length: 9 }, (_, i): P2 => { const x = T / 2 - (i / 8) * T; return [x, blockY(HEFT, x) + 0.1]; });
      platte(g, [[-T / 2, 2.6], [T / 2, 2.6], ...k], -0.06, 0.11, 0xf4eedc, DRY);
    });
    g.at(0, 0, 0, Math.PI / 2, () => buchdach(g, HEFT, 3));
    // Umgeknickte Ecke: Daher hat der Ort seinen Namen.
    const x = 4.55, z = HEFT.halb, y = (q: number) => dachY(HEFT, q) + 0.03;
    falten(g, [[[x - 1.9, y(z) + 0.02, z + 0.02], [x + 0.02, y(z - 1.9) + 0.02, z - 1.9], [x - 1.45, y(z - 1.5) + 0.42, z - 1.5], 0xf7f1df]], 0xf7f1df, { snow: 0.1 });
    bleistift(g, TURM.r, TURM.h, TURM.x, 0, TURM.z, C.lineal, { mine: C.tinte, snow: 0.35 });
    g.cyl(TURM.r * 1.06, TURM.r * 1.06, 0.34, TURM.x, 0.62, TURM.z, 0xb9c2c8, DRY, 12).cyl(TURM.r * 1.04, TURM.r * 1.04, 0.62, TURM.x, 0, TURM.z, 0xe08a86, DRY, 12);
    // Vorbau
    g.box(2.5, B, 0.95, 0.4, 0, T / 2 + 0.74, 0x4a6f78, { snow: 0.6 }).box(2.3, 2.15, 1.1, 0.4, B, T / 2 + 0.5, 0xf4eedc, DRY);
    g.roof(1.6, 0.95, 2.9, 0.4, B + 2.15, T / 2 + 0.5, C.rotstift, { ry: Math.PI / 2, snow: 0.5 });
  },
  detail: (g) => {
    const r = makeRng(606), vorn = T / 2 + 0.006;
    // Linien und roter Rand laufen einmal um das Haus
    for (let i = 1; i < 8; i++) {
      const y = B + i * 0.32;
      g.box(W + 0.012, 0.022, T + 0.012, 0, y, 0, 0x8fb0d6, DRY);
    }
    for (const z of [1, -1]) g.box(0.035, 2.6, 0.014, -W / 2 + 0.72, B, z * vorn, C.rotstift, DRY);
    // Lineal als Traufe, mit Strichen
    const ty = blockY(HEFT, T / 2) - 0.03;
    for (const s of [-1, 1]) {
      g.box(W + 0.5, 0.2, 0.07, 0, ty, s * (T / 2 + 0.06), C.lineal, DRY);
      for (let i = 0; i <= 40; i++) g.box(0.016, i % 5 ? 0.06 : 0.12, 0.012, -W / 2 + (i / 40) * W, ty, s * (T / 2 + 0.1), C.tinte, DRY);
    }
    // Heftschild auf dem Dach: Name, Klasse, Fach
    const f = (u: number, v: number): V3 => { const q = HEFT.halb - v; return [u, dachY(HEFT, q) + 0.03, q]; };
    strich(g, f, [-1.9, 1.17], [-1.9, 2.33], 3, 0xf8f3e4, { snow: 0.1 }, 6);
    for (const [v, a, b, c] of [[2.05, -3.15, -0.7, C.tinte], [1.75, -3.15, -1.3, C.tinte], [1.45, -3.15, -0.9, 0x8fb0d6]] as const) strich(g, (u, q) => { const p = f(u, q); return [p[0], p[1] + 0.012, p[2]]; }, [a, v], [b, v], 0.09, c);
    // Fensterläden als Radiergummis, Simse
    for (const x of [-2.75, -1.45, 2.65]) {
      g.box(1.1, 0.08, 0.2, x, B + 0.86, vorn + 0.06, C.holzHell, { snow: 0.6 }).box(1.02, 0.08, 0.1, x, B + 1.94, vorn + 0.04, C.holzHell, { snow: 0.3 });
    }
    for (const s of [-1, 1]) g.box(0.2, 0.98, 0.07, 2.65 + s * 0.6, B + 0.93, vorn + 0.03, 0xe08a86, DRY).box(0.21, 0.335, 0.078, 2.65 + s * 0.6, B + 0.935, vorn + 0.03, C.heft, DRY);
    // Papiersterne in den Fenstern
    for (const x of [-2.75, -1.45]) sternchen(g, (u, v) => [u, v, vorn + 0.05], x, B + 1.6, 0.15, 0.04, C.gold, { glow: 0.8 });
    // Tür, Stufen, Kleiderhaken
    const tz = T / 2 + 1.06;
    g.box(1.06, 1.72, 0.06, 0.4, B, tz, C.holzTief, DRY).box(0.9, 1.6, 0.07, 0.4, B + 0.03, tz + 0.01, C.leseglas, DRY).box(0.5, 0.5, 0.03, 0.4, B + 0.95, tz + 0.045, 0xffd38a, { snow: 0, glow: 1.6 }).box(0.04, 0.49, 0.04, 0.4, B + 0.955, tz + 0.05, C.leseglas, DRY).ball(0.04, 0.72, B + 0.76, tz + 0.08, C.messing, DRY, 6);
    buch(g, 1.7, 0.12, 0.6, 0.4, 0, tz + 0.46, C.deckel, { snow: 0.5 });
    g.ball(0.1, 0.4, B + 2.08, tz + 0.16, C.warm, { glow: 2.6, snow: 0 }, 8).cone(0.16, 0.1, 0.4, B + 2.155, tz + 0.16, C.eisen, { snow: 0.4 }, 8);
    // Ranzen an der Wand, einer ist noch nicht angekommen
    [[2.05, 0], [2.5, 0.2], [2.95, -0.1], [3.4, 0.15]].forEach(([x, a], i) => ranzen(g, x!, B + 0.02 - B, T / 2 + 0.62, a!, STIFTE[(i * 3) % 8]!));
    ranzen(g, -0.4, 0, 7.6, 1.2, C.rotstift);
    // Glockenarm
    g.beam([TURM.x, 7.85, TURM.z + 0.55], [TURM.x, 7.85, TURM.z + 1.5], 0.07, C.eisen, { snow: 0.3 }).beam([TURM.x, 7.2, TURM.z + 0.6], [TURM.x, 7.82, TURM.z + 1.2], 0.045, C.eisen, DRY);
    g.beam([TURM.x, 7.85, TURM.z + 1.18], [TURM.x, 7.12, TURM.z + 1.18], 0.02, C.eisen, DRY);
    for (let i = 0; i < 6; i++) g.torus(0.045, 0.012, TURM.x - 0.18, 6.6 - i * 0.9, TURM.z + 0.85, C.seite, { ry: i, snow: 0 }).beam([TURM.x - 0.18, 6.95 - i * 0.9, TURM.z + 0.85], [TURM.x - 0.18, 6.05 - i * 0.9, TURM.z + 0.85], 0.012, C.seite, DRY);
    // Prägung am Bleistift: HB steht hier für Hausaufgaben, bitte
    for (const [a, b] of [[[-0.2, 5.6], [-0.2, 5.1]], [[0, 5.6], [0, 5.1]], [[-0.2, 5.35], [0, 5.35]], [[-0.2, 4.95], [-0.2, 4.45]], [[-0.2, 4.95], [0, 4.83]], [[0, 4.83], [-0.2, 4.7]], [[-0.2, 4.7], [0.02, 4.58]], [[0.02, 4.58], [-0.2, 4.45]]] as const) strich(g, (u, v) => [TURM.x + 0.1 + u, v, TURM.z + TURM.r * 0.875 + 0.02], a, b, 0.05, C.gold);

    // Zaun aus Buntstiften, Tor bleibt offen
    const zaun = (x0: number, z0: number, x1: number, z1: number, von = 0, ab = 0) => {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.42);
      for (let i = von; i <= n - ab; i++) { const t = i / n; bleistift(g, 0.095, 0.92 + ((i * 5) % 4) * 0.055, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, STIFTE[(i * 3 + 1) % 8]!, { snow: 0.3 }); }
      for (const y of [0.28, 0.66]) g.box(Math.abs(x1 - x0) + 0.05 || 0.05, 0.05, Math.abs(z1 - z0) || 0.05, (x0 + x1) / 2, y, (z0 + z1) / 2, C.holzHell, { snow: 0.4 });
    };
    zaun(HOF.x0, HOF.z0, HOF.x0, HOF.z1); zaun(HOF.x1, HOF.z0, HOF.x1, HOF.z1); zaun(HOF.x0, HOF.z1, -1.1, HOF.z1, 1); zaun(1.9, HOF.z1, HOF.x1, HOF.z1, 0, 1);
    for (const x of [-1.1, 1.9]) { bleistift(g, 0.17, 2.7, x, 0, HOF.z1, C.rotstift, { snow: 0.3 }); }
    g.box(3.3, 0.3, 0.06, 0.4, 2.02, HOF.z1, C.lineal, { snow: 0.4 });
    for (let i = 0; i <= 30; i++) g.box(0.018, i % 5 ? 0.08 : 0.15, 0.07, -1.046 + i * 0.097, 2.023, HOF.z1, C.tinte, DRY);
    // Hüpfkästchen, das letzte Feld ist ein Sternchen
    const hz = 5.6;
    [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]].forEach(([a, b], i) => {
      const cx = 0.6 + a! * 0.78, cz = hz + b! * 0.78, h = 0.36;
      for (const s of [-1, 1]) { g.box(0.76, 0.02, 0.045, cx, 0.03, cz + s * h, STIFTE[i]!, DRY).box(0.045, 0.02, 0.76, cx + s * h, 0.03, cz, STIFTE[i]!, DRY); }
      if (i === 7) sternchen(g, (u, v) => [u, 0.055, -v], cx, -cz, 0.24, 0.06, C.gold);
      else for (let q = 0; q <= i; q++) g.cyl(0.045, 0.045, 0.02, cx + ((q % 3) - 1) * 0.17, 0.035, cz + (Math.floor(q / 3) - (i > 2 ? 0.8 : 0)) * 0.17, STIFTE[i]!, DRY, 6);
    });
    // Außentafel
    g.at(-3.3, 0, 4.35, 0.35, () => {
      for (const s of [-1, 1]) stiftBalken(g, [s * 0.8, 0, 0.25], [s * 0.62, 2, -0.02], 0.05, C.holzHell, { snow: 0.2 });
      g.box(1.7, 1.05, 0.06, 0, 0.7, 0.2, C.holzHell, { snow: 0.4 });
    });
    // Schaukel am Buntstiftbock
    const [sx, sy, sz] = SCHAUKEL;
    for (const s of [-1, 1]) for (const q of [-1, 1]) stiftBalken(g, [sx + s * 1.25, 0, sz + q * 0.85], [sx + s * 1.1, sy + 0.42, sz - q * 0.12], 0.07, STIFTE[(s + 1) + (q + 1) / 2]!, { snow: 0.2 });
    g.beam([sx - 1.35, sy + 0.06, sz], [sx + 1.35, sy + 0.06, sz], 0.065, C.lineal, { snow: 0.5 });
    // Rutsche: ein Lesezeichen
    g.at(4.7, 0, 5.2, -0.25, () => {
      const kurve: P2[] = [[-1.1, 1.62], [-0.75, 1.55], [-0.3, 1.15], [0.35, 0.55], [0.95, 0.2], [1.6, 0.13]];
      for (let i = 1; i < kurve.length; i++) {
        const [a, b] = kurve[i - 1]!, [c, d] = kurve[i]!, l = Math.hypot(c - a, d - b), rz = Math.atan2(d - b, c - a);
        g.box(l + 0.03, 0.05, 0.62, (a + c) / 2, (b + d) / 2 - 0.025, 0, C.heft, { rz, snow: 0 });
        for (const s of [-1, 1]) g.box(l + 0.03, 0.15, 0.04, (a + c) / 2, (b + d) / 2, s * 0.31, C.lineal, { rz, snow: 0.2 });
      }
      for (let i = 0; i < 9; i++) buch(g, 0.72, 0.17, 0.7, -1.35 + (i % 2) * 0.03, i * 0.172, 0, EINBAND[(i * 3) % 10]!, { ry: Math.PI / 2, snow: i > 7 ? 0.4 : 0.1 });
      for (let i = 0; i < 5; i++) g.box(0.24, 0.24 + i * 0.27, 0.6, -1.85 - (4 - i) * 0.19, 0, 0, C.holzHell, { snow: 0.3 });
      for (let i = 0; i < 4; i++) g.box(0.012, 0.16, 0.04, 1.63, -0.02, -0.22 + i * 0.15, C.rotstift, { rz: 0.5, snow: 0 });
    });
    // Radiergummi unter der Wippe
    g.box(0.5, 0.42, 0.7, WIPPE[0], 0, WIPPE[2], 0xe08a86, { snow: 0.2 }).box(0.51, 0.426, 0.28, WIPPE[0], 0, WIPPE[2] - 0.215, C.heft, { snow: 0.2 });
    // Schneeballfestung mit Vorrat
    g.at(-5.4, 0, 5.4, 0.3, () => {
      for (let i = 0; i < 13; i++) { const a = -1.5 + i * 0.25; for (let k = 0; k < (i % 3 === 1 ? 1 : 2); k++) g.box(0.36, 0.27, 0.26, Math.sin(a) * 1.25, k * 0.26, Math.cos(a) * 1.25, 0xdfe8f4, { ry: a + r.range(-0.08, 0.08) }); }
      for (const [x, y, z] of [[0, 0.09, 0], [0.18, 0.09, 0.05], [0.07, 0.09, 0.18], [0.08, 0.24, 0.07], [-0.4, 0.09, 0.4]] as const) g.ball(0.1, x, y, z, 0xf0f5fb, {}, 7);
    });
    // Pausenbank mit Brotdose und vergessenem Becher
    g.at(6.55, 0, 7, -Math.PI / 2, () => { buch(g, 1.7, 0.13, 0.5, 0, 0.32, 0, EINBAND[1], { snow: 0.3 }); for (const s of [-1, 1]) g.box(0.2, 0.32, 0.42, s * 0.6, 0, 0, 0xe08a86, DRY); g.box(0.28, 0.12, 0.2, -0.35, 0.46, 0.02, C.leseglas, DRY).box(0.22, 0.05, 0.14, -0.35, 0.58, 0.02, 0xd9a860, DRY).cyl(0.06, 0.05, 0.13, 0.4, 0.46, 0, C.rotstift, DRY, 8); });
    // Ein Flieger in der Dachkehle, zwei am Zaun
    g.at(1.9, dachY(HEFT, 1.4) + 0.2, 1.4, 2.6, () => flieger(g, 'segler', 0.95));
    g.at(5.6, 0.1, 10.9, 0.8, () => flieger(g, 'pfeil', 0.8, 0xdce8f6, C.rotstift));
    // Laternen am Tor
    for (const x of [-1.1, 1.9]) g.ball(0.13, x, 2.88, HOF.z1, C.warm, { glow: 2.6, snow: 0 }, 9);
  },
  parts: [
    { name: 'glocke', at: GLOCKE, draw: (g) => { g.cyl(0.1, 0.28, 0.32, 0, -0.42, 0, C.messing, DRY, 14).cyl(0.29, 0.35, 0.12, 0, -0.52, 0, C.messing, DRY, 14).ball(0.11, 0, -0.1, 0, C.messing, DRY, 9).ball(0.075, 0, -0.56, 0, C.eisen, DRY, 7); } },
    { name: 'schaukel', at: SCHAUKEL, draw: (g) => { for (const s of [-1, 1]) g.beam([s * 0.34, 0.06, 0], [s * 0.34, -1.92, 0], 0.016, C.seite, DRY); g.box(0.86, 0.09, 0.34, 0, -2, 0, 0xe08a86, DRY).box(0.3, 0.095, 0.345, 0.285, -2, 0, C.heft, DRY); } },
    {
      name: 'wippe', at: WIPPE,
      draw: (g) => {
        g.box(3.6, 0.07, 0.42, 0, 0, 0, C.lineal, { snow: 0 });
        for (let i = 0; i <= 36; i++) g.box(0.016, 0.072, i % 5 ? 0.09 : 0.17, -1.75 + i * 0.0972, 0.003, i % 5 ? 0.166 : 0.126, C.tinte, DRY);
        for (const s of [-1, 1]) { g.box(0.36, 0.05, 0.4, s * 1.5, 0.07, 0, s > 0 ? C.rotstift : C.leseglas, DRY); g.beam([s * 1.14, 0.07, 0], [s * 1.14, 0.34, 0], 0.025, C.eisen, DRY).beam([s * 1.14, 0.34, -0.17], [s * 1.14, 0.34, 0.17], 0.025, C.eisen, DRY); }
      },
    },
  ],
  pose: ({ glocke = 0, schaukel = 0, wippe = 1 }) => ({ glocke: { rz: glocke }, schaukel: { rx: schaukel }, wippe: { rz: -wippe * WIPPWINKEL } }),
  lamps: [
    { x: 0.4, y: 2.2, z: 4.4, r: 5, color: C.warm, power: 0.8 },
    { x: -2, y: 1.6, z: 3.4, r: 4, color: C.warm, power: 0.45 },
    { x: 0.4, y: 2.8, z: 11.6, r: 5, color: C.warm, power: 0.6 },
  ],
  windows: [
    ...[-2.75, -1.45, 2.65].map((x, i) => windowAt(x, B + 1.42, T / 2 + 0.03, 0, 0.92, 0.98, [KIND.regal, KIND.pflanze, KIND.familie][i]!)),
    ...[-2.6, -0.9, 0.9, 2.6].map((x, i) => windowAt(x, B + 1.42, -T / 2 - 0.03, Math.PI, 0.92, 0.98, i % 2 ? KIND.pflanze : KIND.regal)),
    ...[-1.2, 1.2].map((z) => windowAt(W / 2 + 0.03, B + 1.42, z, Math.PI / 2, 0.92, 0.98, KIND.regal)),
    windowAt(W / 2 + 0.03, 3.5, 0, Math.PI / 2, 0.8, 0.8, KIND.katze),
    windowAt(-W / 2 - 0.03, 3.5, 0, -Math.PI / 2, 0.8, 0.8, KIND.bogen),
  ],
  signs: [
    { text: 'Dorfschule Eselsohr', w: 1.9, h: 0.3, o: { bg: '#f8f3e4', fg: '#2f5b8d', border: '#c8302a', px: 170 }, at: [0.4, B + 1.8, T / 2 + 1.12], ry: 0 },
    { text: '1 + 1 = 2\nungefähr\ngeprüft: Br. F. *', w: 1.5, h: 0.88, o: { bg: '#2c4a40', fg: '#f5f0e4', border: '', px: 140 }, at: [-3.3 + Math.sin(0.35) * 0.27, 1.24, 4.35 + Math.cos(0.35) * 0.27], ry: 0.35 },
    { text: 'Pausenhof', w: 1.5, h: 0.26, o: { bg: '#f8f3e4', fg: '#c8302a', px: 160 }, at: [0.4, 2.46, HOF.z1 + 0.02], ry: 0 },
  ],
  smokes: [],
};

function ranzen(g: Geo, x: number, y: number, z: number, ry: number, c: number): void {
  g.at(x, y, z, ry, () => {
    g.box(0.34, 0.36, 0.18, 0, 0, 0, c, DRY).box(0.36, 0.2, 0.2, 0, 0.18, 0.005, c, DRY).box(0.26, 0.12, 0.05, 0, 0.04, 0.1, c, DRY);
    for (const s of [-1, 1]) g.box(0.035, 0.1, 0.012, s * 0.09, 0.14, 0.13, C.messing, DRY);
    g.torus(0.06, 0.014, 0, 0.39, 0, C.holzTief, DRY);
    g.box(0.035, 0.16, 0.035, 0.11, 0.32, 0, C.lineal, { rz: 0.15, snow: 0 });
  });
}

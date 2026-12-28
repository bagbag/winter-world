import { clamp, lerp, makeRng, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { FALTUNGEN, TEMPO, flieger, type Faltung } from './flieger.ts';
import { C, DRY, EINBAND, blick, bleistift, buch, falten, stiftBalken, strich, sternchen, type P2 } from './kit.ts';
import { leiter } from './lesesaal.ts';
import { SPANNEN, STARTHEBEL } from './masse.ts';

/** Fliegerrampe von Falz: ein gebogenes Lineal mit Gummiband-Katapult, daneben die Falterei unter einem haushohen Flieger. */
const B = 0.3, BZ = 2.4, START = -4.7, STOPP = 2.2, LIPPE = 8.1, KNICK = 2, K = 0.037;
const bahnY = (x: number): number => B + 0.75 + (x > KNICK ? (x - KNICK) ** 2 * K : 0);
const steigung = (x: number): number => (x > KNICK ? 2 * K * (x - KNICK) : 0);
const PFOSTEN: readonly [V3, V3] = [[2.45, B + 1.32, BZ - 0.78], [2.45, B + 1.32, BZ + 0.78]];
const WINDE: V3 = [-5.75, B + 0.62, BZ];
const MAST: V3 = [5.4, 7.6, -3.4];

/** Schlitten erreicht am Gummi das Reisetempo, danach gleitet der Flieger bis zur Lippe. */
const T1 = (2 * (STOPP - START)) / TEMPO;
const BAHN = Array.from({ length: 41 }, (_, i) => STOPP + ((LIPPE - STOPP) * i) / 40);
const WEG = BAHN.reduce<number[]>((l, x, i) => [...l, i ? l[i - 1]! + Math.hypot(x - BAHN[i - 1]!, bahnY(x) - bahnY(BAHN[i - 1]!)) : 0], []);
const T2 = T1 + WEG[40]! / TEMPO;
/** Loslassen: Sekunden nach dem Auslösen, Ort und Richtung im Bauwerk. Hier übernimmt `planeFlug`. */
export const ABWURF = { nach: T2, ort: [LIPPE, bahnY(LIPPE) + 0.2, BZ] as V3, kurs: [1, steigung(LIPPE), 0] as V3, bereit: SPANNEN[1] + 0.5 } as const;

export type RampenState = {
  /** Sekunden seit dem Auslösen. Ohne Angabe ist das Gummi gespannt und wartet. */ readonly seit?: number;
  /** Faltung auf dem Schlitten; null: noch keiner aufgelegt */ readonly geladen?: Faltung | null;
  /** Richtung, in die der Wind weht, im Bauwerk (0 = +z), rad */ readonly windrichtung?: number;
  /** Wind 0…1 */ readonly wind?: number;
  /** Weltzeit in Sekunden */ readonly zeit?: number;
};
const schlittenX = (t: number | undefined): number => {
  if (t === undefined || t < 0) return START;
  if (t < T1) return START + (TEMPO / (2 * T1)) * t * t;
  return lerp(STOPP, START, smooth(SPANNEN[0], SPANNEN[1], t));
};
const fliegerX = (t: number): number => {
  if (t < T1) return schlittenX(t);
  const s = (t - T1) * TEMPO, i = Math.max(1, WEG.findIndex((w) => w >= s));
  return lerp(BAHN[i - 1]!, BAHN[i]!, clamp((s - WEG[i - 1]!) / (WEG[i]! - WEG[i - 1]!)));
};
/** Gummi oder Seil: gezeichnet als Einheit entlang +z, gestreckt von a nach b */
const spanne = (a: V3, b: V3): Pose => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-3;
  return { ...blick(Math.atan2(dx, dz), -Math.asin(dy / l)), sz: l };
};

/** Dachflieger: Neigung und Auflagepunkte */
const DK = 8.6, NEIG = 0.1, DACH: V3 = [-2.3, 2.95, -1.75];
const auflage = (lx: number, lz: number): V3 => {
  const y = 0.0173 + 0.2184 * Math.abs(lx) - 0.0075 * lz;
  return [DACH[0] + DK * (lz * Math.cos(NEIG) - y * Math.sin(NEIG)), DACH[1] + DK * (y * Math.cos(NEIG) + lz * Math.sin(NEIG)), DACH[2] - DK * lx];
};

export const fliegerrampe: Model<RampenState> = {
  name: 'Fliegerrampe',
  area: { x0: -7, x1: 8.6, z0: -5.4, z1: 6, top: 8.2 },
  base: (g) => {
    buch(g, 13.6, B, 9.8, 0, 0, -0.1, 0x3c6b52, { snow: 0.35, gold: true });
    buch(g, 2.2, 0.15, 0.8, -4.2, 0, 5.2, 0xb98a3a, { snow: 0.4 });
    // Lineal
    const n = 26, xs = Array.from({ length: n + 1 }, (_, i) => -5.2 + ((LIPPE + 5.2) * i) / n);
    for (let i = 0; i < n; i++) {
      const a = xs[i]!, b = xs[i + 1]!, l = Math.hypot(b - a, bahnY(b) - bahnY(a)), rz = Math.atan2(bahnY(b) - bahnY(a), b - a);
      g.box(l + 0.02, 0.07, 1.1, (a + b) / 2, (bahnY(a) + bahnY(b)) / 2 - 0.07, BZ, C.lineal, { rz, snow: 0.15 });
      for (const s of [-1, 1]) g.box(l + 0.03, 0.12, 0.05, (a + b) / 2, (bahnY(a) + bahnY(b)) / 2 - 0.05, BZ + s * 0.55, C.holzHell, { rz, snow: 0.4 });
    }
    for (const x of [-4.8, -2.4, 0, 2.4, 4.4, 6.2]) for (const s of [-1, 1]) stiftBalken(g, [x + 0.35, B, BZ + s * 0.75], [x, bahnY(x) - 0.03, BZ + s * 0.42], 0.075, EINBAND[Math.abs(Math.round(x * 3)) % 10]!, { snow: 0.2 });
    for (const s of [-1, 1]) stiftBalken(g, [6.25, B, BZ + s * 0.5], [7.6, bahnY(7.6) - 0.08, BZ + s * 0.4], 0.07, C.rotstift, { snow: 0.2 });
    for (const p of PFOSTEN) { g.beam([p[0], B, p[2]], [p[0], p[1] - 0.1, p[2]], 0.11, C.heft, { snow: 0.2 }); g.ball(0.15, p[0], p[1], p[2], 0xe08a86, { snow: 0.5, sy: 0.8 }, 9); }
    // Starthebel: Sockel aus Eisen, der Griff aus Messing ist ein eigenes Teil.
    g.box(1, 0.22, 0.7, STARTHEBEL.x, STARTHEBEL.y, STARTHEBEL.z, C.eisen, DRY);
    for (const s of [-1, 1]) g.box(0.55, 0.4, 0.08, STARTHEBEL.x, STARTHEBEL.y + 0.2, STARTHEBEL.z + s * 0.2, C.eisen, DRY);
    // Falterei: vier Bleistifte tragen den Flieger
    g.at(DACH[0], DACH[1], DACH[2], Math.PI / 2, () => flieger(g, 'gleiter', DK, 0xf6f1e4, C.heft, { rx: -NEIG, snow: 0.3 }));
    for (const [lx, lz, i] of [[0.29, -0.27, 0], [-0.29, -0.27, 1], [0.15, 0.2, 2], [-0.15, 0.2, 3]] as const) { const p = auflage(lx, lz); bleistift(g, 0.13, p[1] - B + 0.02, p[0], B, p[2], [C.lineal, C.rotstift, C.leseglas, 0x8a5aa8][i]!, { snow: 0.2 }); }
    // Regal der fertigen Flieger
    g.box(4.3, 1.75, 0.08, -2.4, B, -4.5, C.holzTief, DRY).box(4.5, 0.09, 0.85, -2.4, B + 1.72, -4.15, C.holz, { snow: 0.6 });
    for (let i = 0; i < 3; i++) g.box(4.3, 0.05, 0.7, -2.4, B + 0.05 + i * 0.56, -4.15, C.holzHell, DRY);
    for (let i = 0; i < 7; i++) g.box(0.05, 1.7, 0.7, -4.53 + i * 0.71, B + 0.03, -4.15, C.holzHell, DRY);
    g.cyl(0.055, 0.075, MAST[1] - B + 0.1, MAST[0], B, MAST[2], 0xb9c2c8, DRY, 9).ball(0.17, MAST[0], MAST[1] + 0.25, MAST[2], C.rotstift, { snow: 0.4 }, 10);
  },
  detail: (g) => {
    const r = makeRng(88);
    // Zentimeterstriche, Laufrille, Startbefeuerung
    for (let i = 0; i <= 88; i++) {
      const x = -5.1 + i * 0.149, h = i % 10 === 0 ? 0.34 : i % 5 === 0 ? 0.24 : 0.14;
      if (x < LIPPE) g.box(0.02, 0.012, h, x, bahnY(x) - 0.002, BZ + 0.5 - h / 2, C.tinte, { rz: Math.atan(steigung(x)), snow: 0 });
    }
    for (let i = 0; i < 24; i++) { const x = -5 + i * 0.54; if (x < LIPPE - 0.2) g.box(0.5, 0.008, 0.05, x, bahnY(x) + 0.002, BZ, C.dunkel, { rz: Math.atan(steigung(x)), snow: 0 }); }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -4.4 + i * 1.52; g.ball(0.055, x, bahnY(x) + 0.1, BZ + s * 0.55, i > 6 ? 0xff5a48 : 0x9fd0ff, { glow: 2.4, snow: 0 }, 6); }
    // Pfeile auf dem Einband
    for (const x of [-3.2, -1.4, 0.4]) for (const s of [-1, 1]) g.box(0.8, 0.012, 0.1, x, B + 0.004, 0.72 + s * 0.26, C.gold, { ry: s * 0.7, snow: 0 });
    // Winde
    g.box(0.7, 0.5, 0.9, WINDE[0], B, BZ, C.holzTief, { snow: 0.3 }).cyl(0.17, 0.17, 0.62, WINDE[0], B + 0.31, BZ, C.seite, { rx: Math.PI / 2, snow: 0 }, 12);
    for (const s of [-1, 1]) g.box(0.12, 0.5, 0.08, WINDE[0], B + 0.4, BZ + s * 0.36, C.holz, DRY).cyl(0.21, 0.21, 0.05, WINDE[0], WINDE[1] - 0.025, BZ + s * 0.3, C.messing, { rx: Math.PI / 2, snow: 0 }, 12);

    // Falttisch: links der Bogen, rechts der Flieger, dazwischen drei Schritte
    const tx = -2.4, tz = -1.75, ty = B + 0.68;
    g.box(3.2, 0.08, 1.25, tx, ty - 0.08, tz, C.holzHell, DRY);
    for (const s of [-1, 1]) { g.beam([tx + s * 1.3, B, tz - 0.5], [tx + s * 1.3, ty - 0.06, tz + 0.5], 0.045, C.holz, DRY).beam([tx + s * 1.3, B, tz + 0.5], [tx + s * 1.3, ty - 0.06, tz - 0.5], 0.045, C.holz, DRY); }
    g.beam([tx - 1.3, B + 0.3, tz], [tx + 1.3, B + 0.3, tz], 0.035, C.holz, DRY);
    for (let i = 0; i < 9; i++) g.box(0.42, 0.022, 0.56, tx - 1.3 + r.range(-0.02, 0.02), ty + i * 0.023, tz - 0.12, i % 3 ? 0xf6f3ea : C.heft, { ry: r.range(-0.08, 0.08), snow: 0 });
    const Y = ty + 0.012, q = (x: number, z: number, h = 0): V3 => [tx + x, Y + h, tz + 0.2 + z];
    falten(g, [[q(-0.95, 0.26), q(-0.55, 0.26), q(-0.55, -0.12)], [q(-0.95, 0.26), q(-0.55, -0.12), q(-0.75, -0.3)], [q(-0.95, 0.26), q(-0.75, -0.3), q(-0.95, -0.12)], [q(-0.75, -0.3, 0.01), q(-0.75, -0.08, 0.02), q(-0.95, -0.12, 0.01), 0xdfe6ee], [q(-0.75, -0.3, 0.01), q(-0.55, -0.12, 0.01), q(-0.75, -0.08, 0.02), 0xdfe6ee]], 0xf6f3ea);
    falten(g, [[q(-0.38, 0.26), q(0.0, 0.26), q(-0.19, -0.32)], [q(-0.38, 0.26, 0.01), q(-0.19, -0.32, 0.02), q(-0.19, 0.26, 0.03), 0xdfe6ee], [q(0, 0.26, 0.01), q(-0.19, 0.26, 0.03), q(-0.19, -0.32, 0.02), 0xdfe6ee]], 0xf6f3ea);
    falten(g, [[q(0.18, 0.28, 0.02), q(0.28, 0.28, 0.24), q(0.24, -0.32, 0.03)], [q(0.18, 0.28, 0.02), q(0.24, -0.32, 0.03), q(0.24, 0.28, 0.0), 0xdfe6ee]], 0xf6f3ea);
    g.at(tx + 0.72, ty + 0.11, tz + 0.15, Math.PI - 0.2, () => flieger(g, 'pfeil', 0.7, 0xf6f3ea, C.rotstift));
    // Schere, Rotstift, Falzbein, Kakao, Laterne
    for (const s of [-1, 1]) { g.torus(0.055, 0.014, tx + 1.2 + s * 0.06, ty + 0.012, tz + 0.38, C.rotstift, { rx: Math.PI / 2, snow: 0 }); g.beam([tx + 1.2 + s * 0.05, ty + 0.012, tz + 0.33], [tx + 1.2 - s * 0.03, ty + 0.012, tz + 0.06], 0.014, 0xc5ccd2, DRY); }
    g.beam([tx + 0.35, ty + 0.02, tz - 0.42], [tx + 0.72, ty + 0.02, tz - 0.36], 0.018, C.rotstift, DRY);
    g.cyl(0.06, 0.05, 0.12, tx + 0.1, ty, tz - 0.42, C.heft, DRY, 9).cyl(0.05, 0.05, 0.01, tx + 0.1, ty + 0.105, tz - 0.42, 0x5a3320, DRY, 9);
    g.box(0.2, 0.26, 0.2, tx + 1.25, ty + 0.03, tz - 0.35, C.warm, { glow: 2.4, snow: 0 }).box(0.24, 0.035, 0.24, tx + 1.25, ty, tz - 0.35, C.eisen, DRY).cone(0.19, 0.13, tx + 1.25, ty + 0.29, tz - 0.35, C.eisen, { ry: Math.PI / 4, snow: 0 }, 4);
    // Kinderhocker und ein zweiter für den, der wissen will, wie es geht
    for (const [x, z, c] of [[tx - 0.3, tz + 1.05, C.rotstift], [tx + 0.75, tz - 1, C.leseglas]] as const) { g.cyl(0.22, 0.22, 0.07, x, B + 0.36, z, c, DRY, 12); for (let i = 0; i < 3; i++) g.beam([x, B + 0.38, z], [x + Math.sin(i * 2.1) * 0.2, B, z + Math.cos(i * 2.1) * 0.2], 0.026, C.holz, DRY); }
    // Papierkorb mit den Vorgängern
    g.cyl(0.28, 0.2, 0.44, tx + 2.05, B, tz + 0.3, 0xb98a4c, DRY, 10);
    for (let i = 0; i < 9; i++) g.ball(0.1, tx + 2.05 + r.range(-0.17, 0.17) + (i > 6 ? 0.42 : 0), B + (i > 6 ? 0.08 : 0.42 + r() * 0.12), tz + 0.3 + r.range(-0.17, 0.17), 0xf6f3ea, DRY, 5);
    // Fächer: je Ziel eine Farbe
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) {
      const x = -4.175 + i * 0.71, y = B + 0.1 + k * 0.56, m = (i * 5 + k * 3) % 7;
      g.box(0.3, 0.1, 0.012, x, y - 0.075, -3.79, EINBAND[(i + k * 4) % 10]!, DRY);
      if (m === 5) continue;
      for (let j = 0; j <= m % 3; j++) g.at(x + (j - 0.5) * 0.12, y + 0.11 + j * 0.1, -4.05, r.range(-0.15, 0.15), () => flieger(g, FALTUNGEN[(m + j) % 4]!, m === 2 ? 0.5 : 0.62, j % 2 ? 0xdce8f6 : 0xf6f3ea, [C.rotstift, C.heft, C.leseglas, C.lineal][(i + k + j) % 4]!));
    }
    // Faltanleitung: vier Bilder, Pfeile, Sternchen
    g.at(-5.75, B, -1.7, 0.75, () => {
      for (const s of [-1, 1]) g.beam([s * 0.75, 0, 0], [s * 0.75, 2.1, 0], 0.05, C.holz, { snow: 0.2 });
      g.box(1.9, 1.35, 0.06, 0, 0.72, 0.05, 0xf8f3e4, DRY).box(2, 0.08, 0.14, 0, 2.05, 0.05, C.holz, { snow: 0.8 });
      const L = 0.09, w = (x: number, y: number, h = 0): V3 => [x, y, L + h];
      const bild = (cx: number, cy: number, l: readonly (readonly [P2, P2, P2, number])[]) => falten(g, l.map(([a, b, c, t], i) => [w(cx + a[0], cy + a[1], i * 0.003), w(cx + b[0], cy + b[1], i * 0.003), w(cx + c[0], cy + c[1], i * 0.003), t] as const), C.heft);
      bild(-0.48, 1.73, [[[-0.2, -0.25], [0.2, -0.25], [0.2, 0.25], C.heft], [[-0.2, -0.25], [0.2, 0.25], [-0.2, 0.25], C.heft]]);
      bild(0.48, 1.73, [[[-0.2, -0.25], [0.2, -0.25], [0.2, 0.05], C.heft], [[-0.2, -0.25], [0.2, 0.05], [-0.2, 0.05], C.heft], [[-0.2, 0.05], [0.2, 0.05], [0, 0.25], C.heft], [[-0.2, 0.05], [0, 0.25], [0, 0.05], 0x9dbbe0], [[0.2, 0.05], [0, 0.25], [0, 0.05], 0x9dbbe0]]);
      bild(-0.48, 1.06, [[[-0.22, -0.25], [0.22, -0.25], [0, 0.27], C.heft], [[-0.22, -0.25], [-0.02, -0.25], [0, 0.27], 0x9dbbe0], [[0.22, -0.25], [0.02, -0.25], [0, 0.27], 0x9dbbe0]]);
      bild(0.48, 1.06, [[[-0.3, -0.05], [-0.04, -0.2], [0.3, 0.2], C.heft], [[-0.04, -0.2], [0.02, -0.28], [0.3, 0.2], 0x2f5b8d], [[-0.04, -0.2], [0.14, -0.2], [0.3, 0.2], 0x9dbbe0]]);
      const f = (u: number, v: number): V3 => [u, v, L + 0.012];
      for (const [a, b] of [[[-0.12, 1.73], [0.12, 1.73]], [[0.04, 1.8], [0.12, 1.73]], [[0.04, 1.66], [0.12, 1.73]], [[0.12, 1.45], [-0.12, 1.33]], [[-0.12, 1.33], [-0.02, 1.32]], [[-0.12, 1.33], [-0.07, 1.42]], [[-0.12, 1.06], [0.12, 1.06]], [[0.04, 1.13], [0.12, 1.06]], [[0.04, 0.99], [0.12, 1.06]]] as const) strich(g, f, a, b, 0.028, C.rotstift);
      sternchen(g, f, 0.86, 0.82, 0.045, 0.016, C.rotstift);
    });
    // Fernrohr: Man will ja wissen, wen man getroffen hat.
    g.at(5.2, B, 0.1, 0.9, () => {
      for (let i = 0; i < 3; i++) g.beam([0, 0.95, 0], [Math.sin(i * 2.09) * 0.36, 0, Math.cos(i * 2.09) * 0.36], 0.025, C.holz, DRY);
      g.beam([0, 0.93, -0.38], [0, 1.06, 0.15], 0.06, C.messing, DRY).beam([0, 1.05, 0.12], [0, 1.17, 0.6], 0.085, C.heft, DRY).beam([0, 1.165, 0.57], [0, 1.18, 0.63], 0.1, C.messing, DRY);
      buch(g, 0.6, 0.18, 0.45, 0, 0, -0.75, EINBAND[7], DRY);
    });
    // Interviewbank: zwei Plätze, ein Notizblock, eine Kanne
    g.at(3.1, B, -3.1, 0.15, () => {
      buch(g, 2, 0.13, 0.52, 0, 0.34, 0, EINBAND[1], { snow: 0.35 });
      for (const s of [-1, 1]) buch(g, 0.42, 0.34, 0.46, s * 0.7, 0, 0, EINBAND[s + 4]!, DRY);
      g.box(0.24, 0.02, 0.3, -0.1, 0.48, 0.03, 0xf6f3ea, { ry: 0.2, snow: 0 }).beam([-0.12, 0.51, -0.05], [0.02, 0.51, 0.12], 0.013, C.rotstift, DRY).cyl(0.06, 0.09, 0.26, 0.9, 0.47, 0, C.heft, DRY, 10).cyl(0.05, 0.06, 0.05, 0.9, 0.73, 0, C.seite, DRY, 8);
    });
    // Tafelpfosten, Leiter am Mast, Seil ringsum
    for (const s of [-1, 1]) g.beam([1.35 + s * 0.68, B, -4.4], [1.35 + s * 0.68, B + 1.95, -4.4], 0.05, C.holz, { snow: 0.3 });
    g.box(1.6, 0.95, 0.06, 1.35, B + 0.98, -4.36, C.holzTief, { snow: 0.6 });
    g.at(MAST[0], B, MAST[2] + 0.12, 0, () => leiter(g, 3.4, 0.7));
    const ecke: readonly V3[] = [[-6.72, B, 3.6], [-6.72, B, -4.7], [6.4, B, -4.7], [6.4, B, 1.4]];
    for (let e = 1; e < ecke.length; e++) {
      const a = ecke[e - 1]!, b = ecke[e]!, n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.65), at = (t: number): V3 => [lerp(a[0], b[0], t), B + 0.8, lerp(a[2], b[2], t)];
      for (let i = e > 1 ? 1 : 0; i <= n; i++) { const p = at(i / n); bleistift(g, 0.07, 0.95, p[0], B, p[2], [C.rotstift, C.lineal, C.heft, C.leseglas][(i + e) % 4]!, { snow: 0.3 }); }
      for (let i = 0; i < n * 3; i++) { const h = (k: number): V3 => { const p = at(k / (n * 3)); return [p[0], p[1] - (k % 3 ? 0.13 : 0), p[2]]; }; g.beam(h(i), h(i + 1), 0.022, 0xd9c08a, { snow: 0.1 }); }
    }
    // Missglückte Starts liegen herum, einer hängt im Mast.
    for (const [x, y, z, ry, a] of [[4.1, B + 0.1, 0.9, 0.7, 'pfeil'], [-0.6, B + 0.1, 3.75, 2.4, 'segler'], [6, B + 0.1, 3.9, -1.1, 'gleiter'], [1.2, B + 0.1, -2, 4, 'brief'], [MAST[0] - 0.12, 5.2, MAST[2] - 0.1, 1.9, 'pfeil']] as const) g.at(x, y, z, ry, () => flieger(g, a, 0.85, 0xf6f3ea, a === 'brief' ? C.rotstift : C.leseglas));
    // Positionslichter am Dach
    for (const [lx, lz, c] of [[0.44, -0.3, 0x5fd98a], [-0.44, -0.3, 0xff5a48], [0, 0.4, 0xfff0c8]] as const) { const p = auflage(lx, lz); g.ball(0.1, p[0], p[1] + 0.1, p[2], c, { glow: 2.8, snow: 0 }, 8); }
  },
  parts: [
    { name: 'starthebel', at: [STARTHEBEL.x, STARTHEBEL.y + 0.42, STARTHEBEL.z], draw: (g) => void g.cyl(0.09, 0.09, 0.4, 0, 0, -0.2, C.eisen, { ...DRY, rx: Math.PI / 2 }, 10).beam([0, 0, 0], [0, 1.15, 0], 0.075, C.messing, DRY).ball(0.2, 0, 1.25, 0, C.messing, DRY, 12) },
    {
      name: 'schlitten', at: [0, 0, BZ],
      draw: (g) => {
        g.box(0.62, 0.07, 0.36, 0, 0.03, 0, C.holz, DRY).box(0.09, 0.22, 0.3, -0.27, 0.08, 0, C.rotstift, DRY).box(0.4, 0.07, 0.07, 0, 0.08, 0, C.holzHell, DRY);
        for (const s of [-1, 1]) for (const q of [-1, 1]) g.cyl(0.045, 0.045, 0.05, q * 0.2, 0.012, s * 0.2, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
        for (const s of [-1, 1]) g.ball(0.05, -0.18, 0.13, s * 0.2, C.messing, DRY, 6);
      },
    },
    ...['gummi-l', 'gummi-r'].map((name, i) => ({ name, at: PFOSTEN[i]!, draw: (g: Geo) => void g.beam([0, 0, 0], [0, 0, 1], 0.032, C.gummi, DRY) })),
    { name: 'seil', at: [WINDE[0], WINDE[1] + 0.17, BZ], draw: (g) => void g.beam([0, 0, 0], [0, 0, 1], 0.018, 0xd9c08a, DRY) },
    { name: 'kurbel', at: [WINDE[0], WINDE[1], BZ + 0.5], draw: (g) => void g.cyl(0.04, 0.04, 0.2, 0, -0.1, -0.05, C.eisen, { rx: Math.PI / 2, snow: 0 }, 7).box(0.07, 0.4, 0.05, 0, 0, 0.04, C.eisen, DRY).cyl(0.035, 0.035, 0.2, 0, 0.27, 0.14, C.holzHell, { rx: Math.PI / 2, snow: 0 }, 7) },
    ...FALTUNGEN.map((f) => ({ name: `flieger-${f}`, at: [0, 0, BZ] as V3, draw: (g: Geo) => g.at(0, 0, 0, Math.PI / 2, () => flieger(g, f, 1, 0xf6f3ea, f === 'brief' ? C.rotstift : C.heft)) })),
    {
      name: 'windsack', at: MAST,
      draw: (g) => {
        for (let i = 0; i < 6; i++) { const a = 0.4 - i * 0.045, b = a - 0.045; g.cyl(b, a, 0.42, 0, -0.21, 0.42 + i * 0.41, i % 2 ? 0xf6f3ea : C.rotstift, { rx: Math.PI / 2, snow: 0 }, 12); }
        g.torus(0.4, 0.025, 0, 0, 0.2, C.eisen, DRY);
        for (const [x, y] of [[0.39, 0], [-0.39, 0], [0, 0.39], [0, -0.39]] as const) g.beam([x, y, 0.2], [0, 0, 0], 0.012, C.eisen, DRY);
      },
    },
  ],
  pose: ({ seit, geladen = 'pfeil', windrichtung = 1.2, wind = 0.4, zeit = 0 }) => {
    const x = schlittenX(seit), y = bahnY(x), haken = (s: number): V3 => [x - 0.18, y + 0.13, BZ + s * 0.2];
    const los = seit !== undefined && seit >= 0, fx = los ? fliegerX(seit) : START, da = los ? seit < T2 || seit >= ABWURF.bereit : true;
    const px = los && seit >= T2 ? START : fx, art = da ? geladen : null;
    const auf: Pose = { x: px, y: bahnY(px) + 0.2, rz: Math.atan(steigung(px)) };
    return {
      // Beim Auslösen kippt er nach vorn, mit dem Schlitten kommt er zurück.
      starthebel: { rz: los ? lerp(0.55, -0.6, smooth(0, 0.25, seit)) + 1.15 * smooth(SPANNEN[0], SPANNEN[1], seit) : 0.55 },
      schlitten: { x, y, rz: Math.atan(steigung(x)) },
      'gummi-l': spanne(PFOSTEN[0], haken(-1)), 'gummi-r': spanne(PFOSTEN[1], haken(1)),
      seil: { ...spanne([WINDE[0], WINDE[1] + 0.17, BZ], [x - 0.32, y + 0.08, BZ]), show: !los || seit > SPANNEN[0] - 0.4 },
      kurbel: { rz: ((x - START) / 0.17) * (los && seit < SPANNEN[0] ? 0 : 1) },
      ...Object.fromEntries(FALTUNGEN.map((f) => [`flieger-${f}`, { ...auf, show: f === art }])),
      windsack: blick(windrichtung + Math.sin(zeit * 0.9) * 0.12 * wind, 1.35 * (1 - smooth(0, 0.75, wind)) + Math.sin(zeit * 3.1) * 0.06 * wind),
    };
  },
  lamps: [
    { x: -1.3, y: 1.2, z: -1.6, r: 5, color: C.warm, power: 1 },
    { x: 2, y: 1.2, z: BZ, r: 4, color: 0x9fc4ff, power: 0.35 },
    { x: -3.6, y: 1.2, z: BZ, r: 3.5, color: 0x9fc4ff, power: 0.3 },
  ],
  windows: [],
  signs: [
    { text: 'Richtiges Dach: 3\nBekanntschaften: 41', w: 1.5, h: 0.84, o: { bg: '#2c4a40', fg: '#f5f0e4', border: '', px: 150 }, at: [1.35, B + 1.455, -4.32], ry: 0 },
    { text: 'Nur Fehldrucke falten!\nBitte. Bütten', w: 1.3, h: 0.34, o: { bg: '#f8f3e4', fg: '#c8302a', border: '', px: 170 }, at: [-2.4, B + 1.99, -3.86], ry: 0 },
  ],
  smokes: [],
};

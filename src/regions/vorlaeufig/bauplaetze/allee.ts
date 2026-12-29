import { ROAD_HALF, landRoads } from '../../../world/table/network.ts';
import { pose } from '../../../core/path.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { C, DRY, hoop, PLATE, measure, pencil, pin, ring, slab, stroke, tube, write, type P2 } from './kit.ts';
import { ACHSE, MITTE } from './lage.ts';

/** Bleistiftallee: eine Straße, die nur aufgezeichnet ist. Ursprung in der Mitte, sie läuft entlang x. Der Boden darunter gehört der Region. */
export const ALLEE = { half: 46, kerb: 4.2, rail: 1.1, walk: 5.8 } as const;
const { half: H, kerb: K, rail: R, walk: W } = ALLEE;
const HALF = Math.PI / 2;
/** Gepflanzte Bäume gibt es noch keine. Vorgesehen sind sie. */
const TREES: readonly P2[] = [[-29.4, -8.6], [-25.2, -8.9], [-5, -8.7], [2.6, -9]];
// Die dritte steht links neben der Bank, die nicht passt (land/bank.ts), sonst verdeckte sie ein Kind darauf.
const PINS: readonly P2[] = [[-39, -W], [-24, W], [-15.8, -W], [5, W], [19.5, -W], [34.2, W]];

/** Die Landstraße kommt vom Bahnübergang herunter und mündet schräg ein. Ihr Verlauf steht im gemeinsamen Netz. */
const road = landRoads.find((r) => r.id === 'allee')!.path;
/** Nordrand des Grundstücks, dahinter gehört der Boden dem Bahnübergang */
const TOP = -18;
/** Linie neben der Straßenmitte vom Bahnübergang bis zur Höhe `to`; `off` > 0 ist die Westseite */
const side = (off: number, to: number): P2[] => {
  const o = pose(), out: P2[] = [];
  for (let s = 0; s < road.len; s += 0.25) {
    road.at(s, o, off);
    const p: P2 = [o.x - MITTE, o.z - ACHSE], last = out.at(-1);
    if (p[1] > to) return [...out, p];
    if (p[1] > TOP && (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 3)) out.push(p);
  }
  return out;
};
/** Wo der Fahrbahnrand die Linie z = `at` schneidet */
const mouth = (s: 1 | -1, at: number): number => side(s * ROAD_HALF, at).at(-1)![0];

export const allee: Model = {
  name: 'Bleistiftallee', area: { x0: -47, x1: 47, z0: -11, z1: 7, top: 3.6 },
  schrift: (g) => {
    write(g, 'BLEISTIFTALLEE', -31, 5.55, 0.95, { w: 0.13 });
    write(g, 'BLEISTIFTALLEE', 27, 5.55, 0.95, { w: 0.13 });
    TREES.forEach(([x, z], n) => write(g, n === 2 ? 'BAUM (ODER?)' : 'BAUM', x, z + 2.5, 0.5, { w: 0.075 }));
    write(g, 'PFÜTZE', 13, -4.75, 0.36, { w: 0.055 });
    write(g, 'BANK', -18.2, -7.15, 0.42, { w: 0.065 });
  },
  base: (g) => {
    // Bordstein und Gehweg, nach Norden mit Lücke für die Zufahrt
    for (const [at, w, double, seed] of [[K, 0.24, 0.2, 11], [W, 0.12, 0, 21]] as const) {
      pencil(g, [[-H, at], [H, at]], { w, seed: seed + 1, double });
      pencil(g, [[-H, -at], [mouth(1, -at), -at]], { w, seed: seed - 1, double });
      pencil(g, [[mouth(-1, -at), -at], [H, -at]], { w, seed: seed - 2, double });
    }
    for (const s of [-1, 1] as const) pencil(g, side(s * ROAD_HALF, -K), { w: 0.24, seed: 13 + s, over: 0.05 });
    pencil(g, side(0, -K), { w: 0.14, seed: 15, dash: 1.3, over: 0 });
    for (const s of [-1, 1]) {
      pencil(g, [[-H, s * R], [H - 3, s * R]], { w: 0.13, seed: 31 + s });
      pencil(g, [[-H + 1, s * 2.65], [H - 1, s * 2.65]], { w: 0.14, seed: 36 + s, dash: 1.3, over: 0 });
    }
    for (let x = -H + 1; x < H - 3; x += 2.6) stroke(g, [x, -R - 0.35], [x + ((x * 7) % 3) * 0.05, R + 0.35], 0.08, { lying: true, level: 0.018 }, C.graphitHell);
    pencil(g, [[H - 3, -R - 0.6], [H - 3, R + 0.6]], { w: 0.3, seed: 5 });
    pencil(g, [[-H, -W], [-H, W]], { w: 0.14, seed: 6 });
    // Zebrastreifen, sorgfältig schraffiert
    for (const x of [-15.4, 20.4]) for (let i = 0; i < 8; i++) {
      const z = -3.65 + i * 1.04;
      if (Math.abs(z) < R + 0.2) continue;
      for (let k = 0; k < 6; k++) stroke(g, [x - 1.1 + k * 0.4, z - 0.26], [x - 0.8 + k * 0.4, z + 0.26], 0.09);
      pencil(g, [[x - 1.2, z - 0.28], [x + 1.5, z - 0.28], [x + 1.5, z + 0.28], [x - 1.2, z + 0.28], [x - 1.2, z - 0.28]], { w: 0.07, seed: 80 + i });
    }
    TREES.forEach(([x, z], n) => {
      ring(g, x, z, 1.7, { w: 0.12, n: 20 });
      for (let i = 0; i < 9; i++) stroke(g, [x + Math.cos(i * 0.7 + n) * 0.25, z + Math.sin(i * 0.7 + n) * 0.25], [x + Math.cos(i * 0.7 + n) * (1.1 + (i % 3) * 0.2), z + Math.sin(i * 0.7 + n) * (1.1 + (i % 3) * 0.2)], 0.09);
    });
    // Stecknadeln als Laternen
    PINS.forEach(([x, z]) => {
      g.cyl(0.07, 0.09, 3, x, 0, z, C.stahl, DRY, 7);
      g.ball(0.34, x, 3.2, z, 0xffe0a8, { snow: 0.6, glow: 1.9 }, 11);
    });
  },
  detail: (g) => {
    // Fahrtrichtung
    for (const [x, z, d] of [[-24, 3.45, 1], [8, 3.45, 1], [-8, -3.4, -1], [28, -3.4, -1]] as const) {
      pencil(g, [[x - d * 1.4, z], [x + d * 1.3, z]], { w: 0.13, seed: 90 });
      for (const s of [-1, 1]) stroke(g, [x + d * 1.4, z], [x + d * 0.8, z + s * 0.42], 0.13);
    }
    // Gullydeckel, Pfütze und Parkplatz, alles vorläufig
    ring(g, -2.5, 3.4, 0.55, { w: 0.09, n: 16 });
    for (let i = -2; i <= 2; i++) stroke(g, [-2.5 + i * 0.2, 3.4 - Math.sqrt(0.28 - (i * 0.2) ** 2)], [-2.5 + i * 0.2, 3.4 + Math.sqrt(0.28 - (i * 0.2) ** 2)], 0.06);
    const pf = (r: number) => Array.from({ length: 17 }, (_, i): P2 => { const a = (i / 16) * Math.PI * 2; return [13 + Math.cos(a) * r * (1.5 + 0.2 * Math.sin(a * 3)), -3.4 + Math.sin(a) * r * 0.75]; });
    for (const r of [0.85, 0.55]) pf(r).forEach((p, i, l) => i && stroke(g, l[i - 1]!, p, 0.07));
    // Bank im Grundriss. Jemand hat schon ein Kissen hingelegt.
    pencil(g, [[-19.8, -8.9], [-16.6, -8.9], [-16.6, -7.9], [-19.8, -7.9], [-19.8, -8.9]], { w: 0.1, seed: 44 });
    pencil(g, [[-19.8, -8.6], [-16.6, -8.6]], { w: 0.07, seed: 45 });
    g.box(0.62, 0.13, 0.56, -17.4, 0.02, -8.25, WARE.band, { snow: 0.2, ry: 0.2 });
    g.ball(0.05, -17.4, 0.16, -8.25, WARE.mehl, DRY, 6);
    g.box(0.36, 0.05, 0.28, -18.7, 0.02, -8.2, WARE.papier, { snow: 0.2, ry: -0.3 });
    // Verrechnet, durchgestrichen, wegradiert
    const smudge: P2[] = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * (2.6 + Math.sin(a * 2) * 0.5), Math.sin(a) * (0.8 + Math.cos(a * 3) * 0.14)]; });
    g.add(slab(smudge, 0.006), -10.8, 0.012, -8.3, 1, 1, 1, 0xd9bd8e, { snow: 0, rx: -HALF, rz: 0.08 });
    pencil(g, [[-12.6, -8.6], [-9, -8.1]], { w: 0.09, seed: 51, color: 0xa99c86 });
    pencil(g, [[-12.4, -8], [-9.6, -8.7]], { w: 0.09, seed: 52, color: 0xa99c86 });
    for (let i = 0; i < 26; i++) g.box(0.1 + (i % 4) * 0.05, 0.07, 0.07, -9.3 + ((i * 29) % 17) * 0.13, i % 3 ? 0.015 : 0.013, -7.5 + ((i * 13) % 9) * 0.1, i % 3 ? C.gummi : 0xb88f8a, { snow: 0, ry: i * 1.9 });
    g.box(1.15, 0.5, 0.7, -11.9, 0.02, -6.9, C.gummi, { snow: 0.4, ry: 0.5 });
    g.box(0.5, 0.52, 0.72, -12.18, 0.015, -6.75, C.gummiBlau, { snow: 0.4, ry: 0.5 });
    // Das Maßband: neunzig, wie gestern
    g.box(18, 0.02, 0.24, 36 - 9.4, 0.02, -5, WARE.holz, DRY);
    for (let i = 0; i <= 60; i++) g.box(0.03, 0.028, i % 5 ? 0.1 : 0.22, 18 + i * 0.29, 0.02, i % 5 ? -4.94 : -5, C.graphit, DRY);
    write(g, '90', 34.6, -5.32, 0.6, { w: 0.09, color: WARE.band, sheet: { lying: true, level: 0.034 } });
    measure(g, [-W - 38.6, -W], [-W - 38.6, W], 0.07);
    // Büroklammern sperren den Teil, der noch schlechter gezeichnet ist
    for (let i = 0; i < 3; i++) g.at(H - 1.3, 0, (i - 1) * 2.6, HALF, () => {
      const c = [WARE.band, 0xe9edf0, WARE.band][i]!;
      g.add(tube([[-1, 0, 0], [-1, 0.95, 0], [-0.8, 1.1, 0], [0.8, 1.1, 0], [1, 0.95, 0], [1, 0.45, 0], [0.8, 0.32, 0], [-0.5, 0.32, 0], [-0.66, 0.45, 0], [-0.66, 0.7, 0], [-0.5, 0.82, 0], [0.55, 0.82, 0]], 0.055, 44, 6), 0, 0, 0, 1, 1, 1, c, DRY);
      for (const s of [-1, 1]) g.box(0.16, 0.1, 0.7, s * 0.85, 0, 0, C.gummi, { snow: 0.4 });
    });
    PINS.forEach(([x, z], i) => {
      ring(g, x, z, 0.42, { w: 0.07, n: 10 });
      if (i === 1) { hoop(g, 0.42, 0.05, x, 2.55, z, 0x2f6a48, { snow: 0.2, rx: 0 }); g.ball(0.07, x, 2.13, z, WARE.band, DRY, 6); }
      g.cyl(0.12, 0.12, 0.06, x, 2.86, z, C.messing, DRY, 9);
    });
    pin(g, -H - 0.3, -W, 1.4, WARE.band, 0.2);
    pin(g, -H - 0.3, W, 1.4, WARE.band, 0.2);
    stroke(g, [40, 5.1], [41.5, 5.3], 0.1, PLATE);
  },
  parts: [], pose: () => ({}),
  lamps: PINS.map(([x, z]) => ({ x, y: 3, z, r: 8, color: C.warm, power: 0.75 })),
  windows: [], signs: [], smokes: [],
};

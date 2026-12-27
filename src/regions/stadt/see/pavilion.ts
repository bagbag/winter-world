import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE, type V3 } from '../../model.ts';
import { DRY, HUE, SEAT, WARM, bulb, line, model, pillow, sag, sheet, slab, turn, type P2 } from './kit.ts';

/*
 * Musikpavillon: Achteck mit geschwungenem Dach, vorn offen (+z). Mittags genügt das Grammophon,
 * sonst haben drei Musiker Platz. Bodenhöhe `DECK`.
 */
export type PavilionState = { /** Weltzeit in Sekunden */ readonly time: number; /** Läuft die Platte? */ readonly playing: boolean };

export const DECK = 0.4;
const R = 2.25, N = 8, EAVE = 2.55, POST = 2.02;
const corner = (i: number, r: number): P2 => { const a = ((i + 0.5) / N) * TAU; return [Math.sin(a) * r, Math.cos(a) * r]; };
/** Dachprofil: Glockenschwung von der Traufe zur Spitze */
const PROFILE: readonly P2[] = [[R + 0.5, EAVE - 0.06], [R + 0.12, EAVE + 0.17], [1.75, EAVE + 0.5], [1.15, EAVE + 1.02], [0.62, EAVE + 1.62], [0.3, EAVE + 1.98]];
/** Punkt auf Dachfeld i: q quer −1…1, h von der Traufe zur Spitze 0…1 */
const roofAt = (i: number, q: number, h: number, lift = 0): V3 => {
  const t = h * (PROFILE.length - 1), k = Math.min(PROFILE.length - 2, Math.floor(t)), f = t - k, r = PROFILE[k]![0] + (PROFILE[k + 1]![0] - PROFILE[k]![0]) * f, y = PROFILE[k]![1] + (PROFILE[k + 1]![1] - PROFILE[k]![1]) * f;
  const a = corner(i - 1, r + lift), b = corner(i, r + lift), u = (q + 1) / 2;
  return [a[0] + (b[0] - a[0]) * u, y + lift, a[1] + (b[1] - a[1]) * u];
};
const STAR: P2[] = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.13 : 0.32, a = (i / 10) * TAU; return [Math.sin(a) * r, Math.cos(a) * r]; });

function stool(g: Geo, x: number, z: number): void {
  g.cyl(0.19, 0.19, 0.05, x, DECK + SEAT - 0.05, z, HUE.brettHell, DRY, 12);
  for (let i = 0; i < 3; i++) g.beam([x + Math.sin(i * 2.1) * 0.17, DECK, z + Math.cos(i * 2.1) * 0.17], [x + Math.sin(i * 2.1) * 0.08, DECK + SEAT - 0.04, z + Math.cos(i * 2.1) * 0.08], 0.02, HUE.balken, DRY);
}
function musicStand(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, DECK, z, ry, () => {
    for (let i = 0; i < 3; i++) g.beam([Math.sin(i * 2.1) * 0.15, 0, Math.cos(i * 2.1) * 0.15], [0, 0.18, 0], 0.012, HUE.eisen, DRY);
    g.cyl(0.012, 0.012, 0.6, 0, 0.15, 0, HUE.eisen, DRY, 5);
    g.box(0.36, 0.26, 0.015, 0, 0.72, 0.02, HUE.eisen, { rx: 0.4, snow: 0 });
    for (const s of [-1, 1]) {
      g.box(0.15, 0.21, 0.006, s * 0.08, 0.75, 0.0, HUE.creme, { rx: 0.4, snow: 0 });
      for (let i = 0; i < 4; i++) g.box(0.12, 0.007, 0.004, s * 0.08, 0.79 + i * 0.035, -0.034 + i * 0.015, HUE.nacht, { rx: 0.4, snow: 0 });
    }
  });
}
/** Standort des Grammophons, dreht sich als Teil */
const DISC: V3 = [0, DECK + 0.87, -1.15];

export const pavilion = model<PavilionState>({
  name: 'musikpavillon', area: { x0: -3.1, x1: 3, z0: -2.9, z1: 2.9, top: 5.9 },
  base: (g) => {
    turn(g, [[R + 0.2, -0.15], [R + 0.2, DECK - 0.09], [R + 0.28, DECK - 0.09], [R + 0.28, DECK], [0, DECK]], 0, 0, 0, 0x9b9389, { ry: Math.PI / N, snow: 0.25 }, N);
    turn(g, [[R + 0.05, 0], [0, 0]], 0, DECK + 0.012, 0, HUE.brett, { ry: Math.PI / N, snow: 0.06 }, N);
    for (const [k, w] of [[0, 1.7], [1, 1.9]] as const) g.box(w, 0.2 - k * 0.07, 0.34, 0, k ? -0.05 : 0.05, R + 0.05 + k * 0.32, 0x8d857b, { snow: 0.2 });
    for (let i = 0; i < N; i++) {
      const [x, z] = corner(i, POST), [x2, z2] = corner(i + 1, POST), [cx, cz] = [(x + x2) / 2, (z + z2) / 2], ry = Math.atan2(cx, cz), l = Math.hypot(x2 - x, z2 - z);
      g.cyl(0.065, 0.08, EAVE - DECK, x, DECK, z, HUE.creme, DRY, 8);
      g.box(l, 0.2, 0.09, cx, EAVE - 0.22, cz, HUE.creme, { ry, snow: 0 });
      if (i !== N - 1) for (const [y, h] of [[0.72, 0.07], [0.16, 0.05]] as const) g.box(l, h, 0.07, cx, DECK + y, cz, HUE.tanne, { ry, snow: y > 0.5 ? 0.7 : 0 });
      sheet(g, 1, 10, (u, v) => roofAt(i, u * 2 - 1, v), i % 2 ? HUE.creme : HUE.rot, DRY);
      sheet(g, 1, 1, (u, v) => { const [X, Y, Z] = roofAt(i, u * 2 - 1, 0); return [X * (1 - v * 0.2), Y + v * 0.06, Z * (1 - v * 0.2)]; }, 0x8a6a4a, { flip: true, snow: 0 });
      // Schneeplatte, die ein Stück gerutscht ist
      const slip = 0.05 + ((i * 5) % 7) * 0.02;
      sheet(g, 6, 6, (u, v) => { const e = Math.min(1, u * 5, (1 - u) * 5, v * 5, (1 - v) * 4); return roofAt(i, (u * 2 - 1) * 0.93, slip + v * 0.52, 0.015 + 0.1 * Math.sqrt(e)); }, HUE.schnee, { snow: 1 });
    }
    turn(g, [[0.36, 0], [0.34, 0.1], [0.12, 0.2], [0.05, 0.34], [0.035, 0.7]], 0, EAVE + 1.94, 0, HUE.messing, { snow: 0.3 }, 12);
    slab(g, STAR, 0.09, 0, EAVE + 2.9, 0, 0xffd27a, { bevel: 0.03, glow: 2.6, snow: 0 });
    g.ball(0.13, 0, EAVE - 0.42, 0, 0xffd9a0, { glow: 3.2, snow: 0 }, 10);
    g.cone(0.3, 0.16, 0, EAVE - 0.33, 0, HUE.tanne, DRY, 12);
    // Tisch für das Grammophon
    g.box(0.72, 0.05, 0.56, 0, DECK + 0.62, -1.15, HUE.brettHell, DRY);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.05, 0.62, 0.05, a * 0.3, DECK, -1.15 + b * 0.22, HUE.balken, DRY);
  },
  detail: (g) => {
    for (let i = 0; i < 15; i++) { const x = (i - 7) * 0.3, z = Math.sqrt(Math.max(0, (R - 0.12) ** 2 - x * x)); g.box(0.014, 0.008, z * 1.86, x, DECK + 0.013, 0, 0x6b4527, DRY); }
    for (let i = 0; i < N; i++) {
      const [x, z] = corner(i, POST), [x2, z2] = corner(i + 1, POST), ry = Math.atan2(x + x2, z + z2), l = Math.hypot(x2 - x, z2 - z);
      if (i !== N - 1) for (let k = 1; k < 7; k++) { const t = k / 7; g.box(0.045, 0.52, 0.045, x + (x2 - x) * t, DECK + 0.2, z + (z2 - z) * t, HUE.creme, { ry, snow: 0 }); }
      g.at((x + x2) / 2, EAVE - 0.22, (z + z2) / 2, ry, () => {
        // Geschnitzte Bögen: viertelrunde Streben mit Knopf
        for (const s of [-1, 1]) {
          const p: V3[] = Array.from({ length: 6 }, (_, k) => { const a = (k / 5) * (Math.PI / 2); return [s * (l / 2 - 0.06 - 0.5 + Math.cos(a) * 0.5), -0.5 + Math.sin(a) * 0.5, 0] as const; });
          for (let k = 1; k < p.length; k++) g.beam(p[k - 1]!, p[k]!, 0.024, HUE.creme, DRY);
          g.ball(0.05, s * (l / 2 - 0.25), -0.18, 0, HUE.rot, DRY, 7);
        }
      });
      const e = sag([...cornerAt(i)], [...cornerAt(i + 1)], 0.1, 6);
      line(g, e, 0.01, HUE.dunkel);
      e.slice(1).forEach(([a, b, c], k) => bulb(g, a, b - 0.07, c, 0.048, k % 2 ? 0xffd9a0 : WARM));
      line(g, [roofAt(i, 1, 0, 0.01), roofAt(i, 1, 0.2, 0.01), roofAt(i, 1, 0.4, 0.01), roofAt(i, 1, 0.6, 0.01), roofAt(i, 1, 0.8, 0.01), roofAt(i, 1, 1, 0.01)], 0.035, HUE.messing, { snow: 0.3 });
    }
    // Drei Plätze im Halbkreis, Noten aufgeschlagen
    for (const [x, z, r] of [[-1.05, -0.35, 0.45], [0, 0.05, 0], [1.05, -0.35, -0.45]] as const) { stool(g, x, z); musicStand(g, x + Math.sin(r) * 0.55, z + Math.cos(r) * 0.55, r + Math.PI); }
    g.at(1.32, DECK, -1.05, -0.5, () => { // Basstrommel mit Schneeflocke
      g.cyl(0.4, 0.4, 0.3, 0, 0.26, 0, HUE.rot, { rx: Math.PI / 2, snow: 0 }, 18);
      for (const s of [-1, 1]) { g.torus(0.4, 0.025, 0, 0.41, s * 0.15, HUE.messing, DRY); g.cyl(0.385, 0.385, 0.012, 0, 0.404, s * 0.155, HUE.creme, { rx: Math.PI / 2, snow: 0 }, 18); }
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.beam([Math.cos(a) * 0.24, 0.41 + Math.sin(a) * 0.24, 0.172], [-Math.cos(a) * 0.24, 0.41 - Math.sin(a) * 0.24, 0.172], 0.012, WARE.papier, DRY); }
      for (const s of [-1, 1]) g.beam([s * 0.3, 0, 0.12], [s * 0.18, 0.12, 0], 0.03, HUE.balken, DRY);
    });
    // Grammophon: Kasten, Kurbel, Tonarm, Blütentrichter
    g.box(0.5, 0.2, 0.44, 0, DECK + 0.67, -1.15, 0x7a4a28, DRY);
    g.box(0.54, 0.03, 0.48, 0, DECK + 0.66, -1.15, HUE.balken, DRY);
    g.beam([0.25, DECK + 0.77, -1.1], [0.38, DECK + 0.77, -1.1], 0.014, HUE.messing, DRY);
    g.beam([0.38, DECK + 0.77, -1.1], [0.38, DECK + 0.65, -1.02], 0.014, HUE.messing, DRY);
    g.beam([0.05, DECK + 0.93, -1.09], [0.02, DECK + 0.98, -1.34], 0.016, HUE.messing, DRY);
    g.beam([0.02, DECK + 0.98, -1.34], [0, DECK + 1.2, -1.3], 0.028, HUE.messing, DRY);
    sheet(g, 16, 6, (u, v) => {
      const a = u * TAU, r = 0.03 + v ** 2.2 * 0.36 * (1 + 0.07 * Math.cos(a * 8) * v), t = v * 1.05;
      return [Math.cos(a) * r, DECK + 1.18 + Math.sin(t) * 0.42 + Math.sin(a) * r * Math.cos(t * 0.6), -1.3 + (1 - Math.cos(t)) * 0.75 - Math.sin(a) * r * Math.sin(t * 0.6) * 0.8];
    }, HUE.messing, { both: true, snow: 0 });
    pillow(g, 1.5, 0.26, 0.7, -2.6, -0.05, 0.6, { ry: 1.2 });
    pillow(g, 1.2, 0.2, 0.7, 2.5, -0.05, -0.9, { ry: 1.9 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + (i % 3) * 0.07, k = Math.floor((a / TAU) * N), [ax, ay, az] = roofAt(k, ((a / TAU) * N - k) * 1.8 - 0.9, 0); g.cone(0.025, -(0.12 + ((i * 7) % 5) * 0.05), ax * 0.985, ay + 0.01, az * 0.985, 0xc4e2f0, DRY, 5); }
  },
  parts: [{ name: 'platte', at: DISC, draw: (g) => {
    g.cyl(0.19, 0.19, 0.014, 0, 0.006, 0, 0x1d1a1e, DRY, 20);
    g.cyl(0.065, 0.065, 0.004, 0, 0.02, 0, WARE.band, DRY, 12);
    g.box(0.05, 0.003, 0.02, 0.035, 0.024, 0, HUE.creme, DRY);
  } }],
  pose: (s) => ({ platte: { ry: s.playing ? -s.time * 3.4 : 0 } }),
  lamps: [{ x: 0, y: 2.1, z: 0.4, r: 6.4, color: WARM, power: 0.95 }],
});
function cornerAt(i: number): V3 { const [x, z] = corner(i, R + 0.42); return [x, EAVE - 0.1, z]; }

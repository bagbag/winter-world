import { makeRng } from '../../../core/math.ts';
import { WARE, type V3 } from '../../model.ts';
import { DRY, HUE, WARM, lantern, line, model, pillow, sag, sheet, skate, slab } from './kit.ts';

/* ------------------------------------------------------------ Bootssteg */
/** Steg vom Ufer (z = 0) aufs Eis (+z). y = 0 ist das Eis, das Brett liegt auf 0,55. */
export const LENGTH = 5, DECK = 0.55;
const W = 1.15;
export const dock = model({
  name: 'steg', area: { x0: -1.1, x1: 0.9, z0: -1.1, z1: LENGTH + 0.6, top: 2.3 },
  base: (g) => {
    const rng = makeRng(610);
    for (let i = 0, n = 20; i < n; i++) g.box(W + rng.range(-0.04, 0.05), 0.06, LENGTH / n + 0.23 / n, rng.range(-0.02, 0.02), DECK - 0.06, -0.4 + (i + 0.5) * ((LENGTH + 0.4) / n), rng.pick([HUE.brettAlt, HUE.brett, 0x7a5a3e]), { ry: rng.range(-0.012, 0.012), snow: 0.55 });
    for (const s of [-1, 1]) {
      g.box(0.09, 0.12, LENGTH + 0.3, s * 0.42, DECK - 0.18, LENGTH / 2 - 0.2, HUE.balken, DRY);
      for (const [i, z] of [0.4, 1.95, 3.5, 4.9].entries()) {
        const h = i === 3 ? 1.2 : 0.72;
        g.cyl(0.085, 0.095, h + 0.5, s * (W / 2 + 0.05), -0.5, z, HUE.balken, {}, 8);
        g.cyl(0.085, 0.105, 0.05, s * (W / 2 + 0.05), h - 0.03, z, HUE.schnee, {}, 8);
      }
    }
    // Laterne am Ende
    g.beam([W / 2 + 0.05, 0.5, 4.9], [W / 2 + 0.05, 2.15, 4.9], 0.05, HUE.balken);
    g.beam([W / 2 + 0.05, 2.05, 4.9], [W / 2 - 0.42, 2.1, 4.9], 0.032, HUE.balken);
    g.cyl(0.09, 0.09, 0.2, W / 2 - 0.4, 1.68, 4.9, WARM, { glow: 3.6, snow: 0 }, 8);
    g.cone(0.17, 0.14, W / 2 - 0.4, 1.88, 4.9, HUE.eisen, {}, 8);
    pillow(g, 1.7, 0.34, 0.9, -0.2, DECK - 0.24, -0.55);
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (const z of [0.4, 1.95, 3.5, 4.9]) {
      g.cyl(0.13, 0.2, 0.07, s * (W / 2 + 0.05), -0.02, z, HUE.schnee, {}, 9);
      for (let k = 0; k < 3; k++) g.cone(0.025, -(0.12 + k * 0.05), s * 0.55, DECK - 0.05, z + 0.25 + k * 0.17, 0xc4e2f0, DRY, 5);
    }
    // Badeleiter, im Eis festgefroren
    for (const s of [-1, 1]) g.beam([s * 0.19, -0.15, LENGTH + 0.12], [s * 0.19, DECK + 0.42, LENGTH + 0.04], 0.02, HUE.stahl, DRY);
    for (const y of [0.05, 0.25, 0.45]) g.beam([-0.19, y, LENGTH + 0.1], [0.19, y, LENGTH + 0.1], 0.016, HUE.stahl, DRY);
    // Seit August hängt hier eine Badehose. Sie steht inzwischen von allein.
    const p = sag([-W / 2 - 0.05, 0.98, 3.5], [-W / 2 - 0.05, 1.12, 4.9], 0.05, 6);
    g.beam([-W / 2 - 0.05, 0.6, 3.5], [-W / 2 - 0.05, 1.05, 3.5], 0.03, HUE.balken, DRY);
    line(g, p, 0.01, HUE.leine);
    g.at(-W / 2 - 0.05, 0.99, 4.2, -Math.PI / 2, () => {
      slab(g, [[-0.2, 0], [0.2, 0], [0.25, -0.34], [0.05, -0.36], [0, -0.17], [-0.05, -0.36], [-0.25, -0.34]], 0.05, 0, 0, 0, WARE.papier, { bevel: 0.012, snow: 0.6 });
      for (const [x, y] of [[-0.13, -0.12], [0.1, -0.1], [-0.14, -0.27], [0.15, -0.26], [0.01, -0.06]] as const) for (const s of [-1, 1]) g.cyl(0.026, 0.026, 0.006, x, y, s * 0.028, HUE.creme, { rx: Math.PI / 2, snow: 0 }, 7);
      for (const s of [-1, 1]) g.box(0.03, 0.07, 0.03, s * 0.15, -0.02, 0, HUE.brettHell, DRY);
      for (let i = 0; i < 4; i++) g.cone(0.014, -0.12, -0.2 + i * 0.13, -0.33, 0, 0xc4e2f0, DRY, 4);
    });
    // Rettungsring und aufgeschossenes Tau
    g.torus(0.25, 0.075, W / 2 + 0.17, 1.15, 4.9, WARE.band, { ry: Math.PI / 2, snow: 0.3 });
    for (let i = 0; i < 4; i++) g.at(W / 2 + 0.17, 1.15, 4.9, 0, () => g.box(0.17, 0.15, 0.08, 0, Math.sin(i * 1.571 + 0.78) * 0.25 - 0.075, Math.cos(i * 1.571 + 0.78) * 0.25, HUE.creme, { rx: -(i * 1.571 + 0.78), snow: 0 }));
    for (let i = 0; i < 3; i++) g.torus(0.17 - i * 0.03, 0.026, 0.28, DECK + 0.03 + i * 0.045, 2.4, HUE.leine, { rx: Math.PI / 2, snow: 0.3 });
    skate(g, -0.3, DECK, 1.3, 2.2, WARE.glas, 0.8);
    skate(g, -0.12, DECK + 0.02, 1.42, 1.2, WARE.glas, 0.8);
  },
  lamps: [{ x: 0, y: 1.8, z: 4.9, r: 4.6, color: WARM, power: 0.75 }],
  signs: [{ text: 'Baden ab Juni', w: 0.92, h: 0.26, at: [W / 2 + 0.105, 1.6, 4.9], ry: Math.PI / 2, o: { bg: '#efe4c8', fg: '#27465f', px: 220 } }],
});

/* ------------------------------------------------ Eingefrorener Kahn */
const L = 1.75, B = 0.62;
/** Rumpf: u von Heck (0) nach Bug (1), v vom Kiel (0) zur Bordwand (1), s = Seite */
const hull = (s: number, k = 1) => (u: number, v: number): V3 => {
  const z = -L + u * L * 2, plan = u < 0.5 ? 0.74 + 0.26 * Math.sin(u * Math.PI) : Math.cos(((u - 0.5) * Math.PI) / 1.02) ** 0.72, w = B * plan * (0.35 + 0.65 * Math.sin((v * Math.PI) / 2) ** 0.7);
  return [s * w * k, -0.2 + v * (0.52 + 0.24 * Math.abs(u - 0.42) ** 1.6 * 2.6) + (1 - k) * 0.2, z * (1 - (1 - k) * 0.4) * (0.93 + v * 0.07)];
};
/** Ruderkahn, vom Eis angehoben und schräg festgefroren. y = 0 ist das Eis, Bug nach +z. */
export const frozenBoat = model({
  name: 'kahn', area: { x0: -1.5, x1: 1.1, z0: -2.1, z1: 2.4, top: 1.6 },
  base: (g) => {
    for (const s of [-1, 1]) {
      // Klinker: fünf Planken, jede steht etwas über
      for (let k = 0; k < 5; k++) sheet(g, 18, 1, (u, v) => { const [x, y, z] = hull(s)(u, (k + v) / 5); return [x + s * (0.03 * (1 - v)), y, z]; }, k === 4 ? HUE.rot : k % 2 ? 0xd8c9a6 : 0xe6d8b6, { flip: s > 0, snow: 0 });
      sheet(g, 18, 4, hull(s, 0.93), 0x9a7148, { flip: s < 0, snow: 0 });
      sheet(g, 18, 1, (u, v) => { const [x, y, z] = hull(s)(u, 1); return [x * (1.05 - v * 0.17), y + 0.015, z]; }, HUE.balken, { flip: s > 0, snow: 0.5 });
    }
    // Spiegel
    sheet(g, 6, 4, (u, v) => { const [x, y, z] = hull(1)(0, v); return [x * (u * 2 - 1), y, z]; }, 0xd8c9a6, { flip: true, both: true, snow: 0 });
    // Schnee im Boot bis unter die Bänke, dadurch bleibt der Eisspiegel verdeckt
    sheet(g, 8, 14, (u, v) => { const q = 0.05 + v * 0.9, [x, , z] = hull(1, 0.93)(q, 0.72); return [x * (u * 2 - 1), 0.17 + 0.07 * Math.sin(v * 8) * Math.sin(u * Math.PI) + 0.03 * Math.cos(u * 6), z]; }, HUE.schnee, { flip: true, snow: 1 });
    for (const [z, w] of [[-0.95, 1.0], [0.15, 1.12], [1.0, 0.78]] as const) g.box(w, 0.05, 0.26, 0, 0.3, z, HUE.brettHell, { snow: 0.7 });
    // Eis hat sich am Rumpf hochgeschoben
    sheet(g, 34, 3, (u, v) => { const a = u * Math.PI * 2, t = v * Math.PI, j = 1 + 0.1 * Math.sin(a * 7) + 0.07 * Math.sin(a * 13), w = 0.14 * j, x = Math.cos(a) * (B * 1.02), z = Math.sin(a) * L * 1.01; return [x + Math.cos(a) * (0.05 - Math.cos(t) * w), Math.sin(t) * 0.13 * j - 0.01, z + Math.sin(a) * (0.05 - Math.cos(t) * w)]; }, 0xcfe4ee, { snow: 0.8 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const [x, y, z] = hull(s, 0.92)(0.1 + i * 0.095, 0.98); g.beam([x, y, z], [x * 0.96, y - 0.28, z], 0.02, HUE.balken, DRY); }
    // Ein Riemen liegt quer, der andere steckt im Schnee und trägt einen Handschuh
    g.beam([-1.05, 0.5, 0.5], [0.95, 0.46, -0.35], 0.026, HUE.brettHell, { snow: 0.6 });
    g.box(0.44, 0.02, 0.15, -1.12, 0.49, 0.53, HUE.brettHell, { ry: 0.4, snow: 0.7 });
    g.beam([0.2, 0.15, -1.35], [0.32, 1.42, -1.42], 0.026, HUE.brettHell, DRY);
    g.at(0.32, 1.38, -1.42, 0.5, () => { g.box(0.12, 0.17, 0.07, 0, 0, 0, WARE.band, { snow: 0.4 }); g.box(0.05, 0.1, 0.06, 0.085, 0.03, 0, WARE.band, { rz: -0.5, snow: 0.3 }); g.box(0.14, 0.05, 0.09, 0, -0.03, 0, HUE.creme, DRY); });
    for (const s of [-1, 1]) g.torus(0.045, 0.014, s * 0.6, 0.4, 0.42, HUE.stahl, { ry: Math.PI / 2, snow: 0 });
    line(g, sag([0, 0.5, 1.72], [-0.75, 0.68, 2.3], 0.12, 8), 0.018, HUE.leine);
    // Gießkanne statt Schöpfkelle, eingeschneit
    g.cyl(0.1, 0.11, 0.18, 0.18, 0.2, 0.6, WARE.glas, { snow: 0.5 }, 9);
    g.beam([0.25, 0.26, 0.62], [0.42, 0.42, 0.68], 0.016, WARE.glas, DRY);
    // Quietscheente. Friert nicht, sie kennt das.
    g.at(-0.95, 0, -0.6, 0.7, () => {
      g.ball(0.13, 0, 0.07, 0, 0xf4c63a, { sz: 1.35, sy: 0.8, snow: 0.2 }, 10);
      g.ball(0.08, 0, 0.21, 0.1, 0xf4c63a, { snow: 0.5 }, 9);
      g.box(0.055, 0.02, 0.07, 0, 0.19, 0.19, 0xe07a2a, DRY);
      for (const s of [-1, 1]) g.ball(0.012, s * 0.045, 0.235, 0.16, HUE.dunkel, DRY, 5);
      g.cyl(0.2, 0.26, 0.05, 0, -0.02, 0, 0xcfe4ee, { snow: 0.6 }, 10);
    });
    lantern(g, -0.12, 0.35, 1.02, 0.6);
  },
  signs: [{ text: 'GEDULD', w: 0.62, h: 0.15, at: [0, 0.2, -L * 0.985 - 0.012], ry: Math.PI, o: { bg: '#d8c9a6', fg: '#27465f', border: '', px: 260 } }],
});

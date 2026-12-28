import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { WARE, type V3 } from '../../model.ts';
import { DRY, HUE, line, model, pillow, sheet } from './kit.ts';
import { RINK } from './masse.ts';

/* Spielfeld der Kinder. Ursprung ist die Feldmitte auf dem Eis, das Tor steht bei -z und schaut nach +z. */
const HX = RINK.w / 2, HZ = RINK.d / 2, GOAL = -HZ + 0.95, GW = 0.78, GH = 0.98, GD = 0.62;
const post = (g: Geo, a: V3, b: V3): void => void g.beam(a, b, 0.045, WARE.band, { snow: 0.2 });
function stick(g: Geo, x: number, y: number, z: number, ry: number, rx: number, c: number, k = 1): void {
  g.at(x, y, z, ry, () => {
    const up = [0, Math.cos(rx) * 1.05, Math.sin(rx) * 1.05] as const;
    g.beam([0, 0.03, 0], up, 0.02, HUE.brettHell, DRY);
    g.box(0.03, 0.07, 0.26, 0, 0, 0.12, HUE.brettHell, DRY);
    g.box(0.044, 0.05, 0.1, 0, 0.01, 0.16, c, DRY);
    g.beam([0, up[1] * 0.84, up[2] * 0.84], [0, up[1] * 1.02, up[2] * 1.02], 0.03, c, DRY);
  }, k);
}

export const hockey = model({
  name: 'eishockey', area: { x0: -HX - 0.4, x1: HX + 0.4, z0: -HZ - 0.4, z1: HZ + 0.4, top: 1.3 },
  base: (g) => {
    const rng = makeRng(311), P = [rng() * 6, rng() * 6];
    // Bande aus Schnee an drei Seiten. Im Westen schließt der Wall der Läuferbahn ab, mit einem Durchgang
    const R = 0.9, arc = (R * Math.PI) / 2, L1 = HX * 2 - R, L2 = HZ * 2 - R * 2, len = L1 * 2 + L2 + arc * 2;
    sheet(g, 70, 4, (u, v) => {
      const s = u * len, far = s > len / 2, q = far ? len - s : s, side = far ? 1 : -1;
      // Eine Hälfte gerechnet, die andere gespiegelt; q läuft vom offenen Ende zur Mitte der Ostseite
      const k = Math.min(1, Math.max(0, (q - L1) / arc)) * (Math.PI / 2), nx = Math.sin(k), nz = side * Math.cos(k);
      const x = q < L1 ? -HX + q : HX - R + R * nx, z = side * (HZ - R) + R * nz - side * Math.max(0, q - L1 - arc);
      const e = Math.min(1, u * 14, (1 - u) * 14), t = v * Math.PI, h = (0.24 + 0.09 * Math.sin(u * 41 + P[0]!) + 0.06 * Math.sin(u * 97 + P[1]!)) * e, w = 0.24 + 0.05 * Math.sin(u * 63);
      return [x + nx * -Math.cos(t) * w, Math.sin(t) * h - 0.02, z + nz * -Math.cos(t) * w];
    }, HUE.schnee, { snow: 1 });
    // Das Tor
    g.at(0, 0, GOAL, 0, () => {
      for (const s of [-1, 1]) {
        post(g, [s * GW, 0, 0], [s * GW, GH, 0]);
        post(g, [s * GW, GH, 0], [s * GW * 0.9, GH, -GD * 0.4]);
        post(g, [s * GW * 0.9, GH, -GD * 0.4], [s * GW * 0.95, 0.04, -GD]);
        post(g, [s * GW, 0.04, 0], [s * GW * 0.95, 0.04, -GD]);
        g.ball(0.05, s * GW, GH, 0, WARE.band, DRY, 7);
      }
      post(g, [-GW, GH, 0], [GW, GH, 0]);
      post(g, [-GW * 0.9, GH, -GD * 0.4], [GW * 0.9, GH, -GD * 0.4]);
      post(g, [-GW * 0.95, 0.04, -GD], [GW * 0.95, 0.04, -GD]);
      // Der Torwart: hält am liebsten die Mitte
      g.ball(0.3, 0.04, 0.23, -0.12, HUE.schnee, { snow: 0.5 }, 14);
      g.ball(0.21, 0.03, 0.62, -0.12, HUE.schnee, { snow: 0.5 }, 12);
      g.ball(0.15, 0.03, 0.9, -0.12, HUE.schnee, { snow: 0.5 }, 12);
    });
    // Gegenüber genügen zwei Schulranzen
    for (const [x, c, r] of [[-0.7, WARE.papier, 0.2], [0.75, WARE.glas, -0.35]] as const) g.at(x, 0, HZ - 0.95, r, () => { g.box(0.42, 0.4, 0.2, 0, 0, 0, c, { rx: -0.12, snow: 0.5 }); g.box(0.44, 0.2, 0.03, 0, 0.2, 0.13, c, { rx: -0.12, snow: 0.2 }); });
  },
  detail: (g) => {
    g.at(0, 0, GOAL, 0, () => {
      // Netz
      const N = 9;
      for (let i = 1; i < N; i++) { const x = (i / N) * 2 - 1; line(g, [[x * GW * 0.9, GH, -GD * 0.4], [x * GW * 0.95, 0.04, -GD]], 0.007, HUE.creme); line(g, [[x * GW, GH, 0], [x * GW * 0.9, GH, -GD * 0.4]], 0.007, HUE.creme); }
      for (let i = 1; i < 7; i++) { const t = i / 7, y = GH + (0.04 - GH) * t, z = -GD * (0.4 + 0.6 * t); line(g, [[-GW * 0.93, y, z], [GW * 0.93, y, z]], 0.007, HUE.creme); for (const s of [-1, 1]) line(g, [[s * GW, y, 0], [s * GW * 0.93, y, z]], 0.007, HUE.creme); }
      for (const s of [-1, 1]) for (let i = 1; i < 4; i++) { const t = i / 4; line(g, [[s * GW, GH, -GD * 0.4 * t], [s * GW * (1 - 0.05 * t), 0.04, -GD * t]], 0.007, HUE.creme); }
      // Gesicht, Eimer, Handschuhe, Schläger des Torwarts
      g.cone(0.028, 0.18, 0.03, 0.8, 0.1, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 7);
      for (const s of [-1, 1]) { g.ball(0.02, 0.03 + s * 0.055, 0.945, 0.012, HUE.dunkel, DRY, 6); g.beam([0.03 + s * 0.17, 0.68, -0.08], [0.03 + s * 0.42, 0.62, 0.12], 0.018, HUE.balken, DRY); g.ball(0.075, 0.03 + s * 0.43, 0.61, 0.13, WARE.band, DRY, 8); }
      for (let i = 0; i < 5; i++) g.ball(0.011, 0.03 + (i - 2) * 0.028, 0.865 + Math.abs(i - 2) * 0.01, 0.023, HUE.dunkel, DRY, 4);
      g.cyl(0.15, 0.115, 0.17, 0.03, 0.99, -0.13, WARE.papier, { rz: 0.12, snow: 0.6 }, 12);
      g.torus(0.14, 0.035, 0.03, 0.77, -0.12, WARE.holz, { rx: Math.PI / 2, snow: 0 });
      for (let i = 0; i < 2; i++) g.ball(0.022, 0.04, 0.56 + i * 0.12, 0.09 - i * 0.005, HUE.dunkel, DRY, 5);
      stick(g, 0.47, 0, 0.2, -1.2, -0.12, WARE.band);
    });
    // Schläger in der Bande, Jacke darüber, Puck unterwegs ins Tor
    stick(g, HX - 0.05, 0.12, -0.6, 1.4, -0.3, WARE.papier);
    stick(g, HX - 0.02, 0.12, -0.25, 1.9, -0.2, WARE.glas, 0.85);
    stick(g, -0.9, 0.02, 2.0, 0.6, 1.53, WARE.holz, 0.9);
    g.cyl(0.075, 0.075, 0.035, 0.42, 0.005, GOAL + 0.75, HUE.dunkel, DRY, 12);
    g.at(HX - 0.02, 0.24, 1.2, -Math.PI / 2, () => { // weich über den Wall geworfen
      const fold = (u: number, v: number): V3 => { const t = (v - 0.45) * 2.1, w = 0.23; return [(u * 2 - 1) * w + 0.03 * Math.sin(v * 9), 0.13 - 0.2 * t * t + 0.02 * Math.sin(u * 11), 0.02 - t * 0.33]; };
      sheet(g, 6, 8, fold, WARE.band, { both: true, snow: 0.1 });
      line(g, [fold(0.5, 0), fold(0.5, 0.2), fold(0.5, 0.42)].map(([x, y, z]) => [x, y + 0.015, z + 0.012] as const), 0.012, HUE.creme);
      for (const s of [-1, 1]) { g.beam([s * 0.2, 0.02, 0.24], [s * 0.45, 0, 0.12], 0.06, WARE.band, DRY); g.ball(0.055, s * 0.46, 0, 0.115, HUE.creme, DRY, 7); }
      g.torus(0.09, 0.035, 0, 0, 0.32, HUE.creme, { rx: 0.7, snow: 0 }); });
    for (const [x, r] of [[-0.7, 0.2], [0.75, -0.35]] as const) g.at(x, 0, HZ - 0.95, r, () => { for (const s of [-1, 1]) { g.box(0.05, 0.06, 0.02, s * 0.12, 0.2, 0.155, HUE.messing, DRY); g.box(0.05, 0.34, 0.03, s * 0.13, 0.02, -0.12, HUE.balken, DRY); } line(g, [[-0.07, 0.4, -0.04], [0, 0.47, -0.04], [0.07, 0.4, -0.04]], 0.014, HUE.balken); });
    // Spielstand in Strichen an einem Brett: hier 4, dort 11
    g.at(HX + 0.02, 0.1, -2.4, -1.2, () => {
      g.box(0.06, 0.95, 0.05, 0, 0, -0.04, HUE.balken);
      g.box(0.92, 0.495, 0.04, 0, 0.45, 0, 0x2b332e, { snow: 0.4 });
      const tally = (x0: number, n: number): void => { for (let i = 0; i < n; i++) { const k = Math.floor(i / 5), q = i % 5, x = x0 + (k % 2) * 0.2, y = 0.75 - Math.floor(k / 2) * 0.17; if (q < 4) g.box(0.014, 0.11, 0.006, x + q * 0.035, y, 0.022, HUE.creme, DRY); else g.beam([x - 0.02, y + 0.015, 0.026], [x + 0.125, y + 0.095, 0.026], 0.007, HUE.creme, DRY); } };
      g.box(0.012, 0.4, 0.006, -0.05, 0.5, 0.022, HUE.creme, DRY);
      tally(-0.36, 4);
      tally(0.03, 11);
    });
    for (const [x, z] of [[-1.7, 3.6], [1.9, 3.7], [-1.95, -3.9]] as const) pillow(g, 0.9, 0.2, 0.6, x, 0.02, z, { ry: x });
  },
});

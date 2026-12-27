import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, hoop, lathe, line, onRing, pen, polar, slab, tube, type P2 } from './kit.ts';
import type { WetteramtState } from './zustand.ts';

/** Siebecks Schreibstube: ein Messbecher aus Emaille unter einem Muffinförmchen, obenauf der Wetterhahn. */
const H = 3.3, R0 = 2.4, R1 = 2.75, D = 0.12;
const rad = (y: number): number => R0 + ((R1 - R0) * y) / H;
const FRONT = 52, TUER = 15, BRUST = 0.95, STURZ = 2.72;
const INNEN = 0xe9cfa0;
const SPITZE = 6.35, OFEN = [1.3, -1.35] as const;

/** Gefaltetes Papier: unten weit, oben eng */
function falten(g: Geo, r0: number, y0: number, r1: number, y1: number, n: number, colors: readonly number[], snow: number, glow = 0): void {
  colors.forEach((c, k) => {
    const v: number[] = [], pt = (i: number, r: number, y: number, tief: number): V3 => { const a = (i / (2 * n)) * TAU, q = r + (i % 2 ? -tief : tief); return [Math.sin(a) * q, y, Math.cos(a) * q]; };
    for (let i = 0; i < 2 * n; i++) {
      if (Math.floor(i / 2) % colors.length !== k) continue;
      const a = pt(i, r0, y0, 0.11), b = pt(i + 1, r0, y0, 0.11), d = pt(i, r1, y1, 0.05), e = pt(i + 1, r1, y1, 0.05);
      v.push(...a, ...b, ...e, ...a, ...e, ...d, ...a, ...e, ...b, ...a, ...d, ...e);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    q.computeVertexNormals();
    g.add(q, 0, 0, 0, 1, 1, 1, c, { snow, glow });
    q.dispose();
  });
}

const HAHN: readonly P2[] = [[0.2, 0.3], [0.6, 0.5], [0.84, 0.9], [0.86, 1.3], [0.92, 1.52], [1.24, 1.56], [0.94, 1.74], [0.92, 1.96], [0.78, 1.86], [0.68, 2.1], [0.57, 1.9], [0.42, 2.02], [0.42, 1.76], [0.34, 1.42], [0.08, 1.12], [-0.28, 1.1], [-0.5, 1.5], [-0.74, 1.98], [-1.04, 1.9], [-0.98, 1.6], [-1.3, 1.6], [-1.22, 1.3], [-1.42, 1.06], [-1.14, 0.94], [-0.9, 0.66], [-0.5, 0.38], [-0.12, 0.28]];

export const stube: Model<WetteramtState> = {
  name: 'Schreibstube',
  area: { x0: -3.3, x1: 4.2, z0: -3.3, z1: 3.5, top: 8.6 },
  base: (g) => {
    const wand = { snow: 0.1, glow: 0.03, inner: INNEN, innerGlow: 0.3 };
    hoop(g, R0, rad(H), D, 0, H, C.emaille, { ...wand, from: FRONT, to: 360 - FRONT, seg: 30 });
    for (const [a, b] of [[TUER, FRONT], [360 - FRONT, 360 - TUER]] as const) hoop(g, R0, rad(BRUST), D, 0, BRUST, C.emaille, { ...wand, from: a, to: b, seg: 5 });
    hoop(g, rad(STURZ), R1, D, STURZ, H, C.emaille, { ...wand, from: -FRONT, to: FRONT, seg: 14 });
    for (const [y, h] of [[0, 0.2], [H - 0.16, 0.2]] as const) for (const [a, b, s] of y ? [[0, 360, 40]] as const : [[TUER, 360 - TUER, 36]] as const) hoop(g, rad(y) + 0.05, rad(y + h) + 0.05, 0.06, y, y + h, C.petrol, { snow: 0.2, from: a, to: b, seg: s });
    g.cyl(R0 - 0.05, R0 - 0.05, 0.06, 0, -0.02, 0, C.brett, { snow: 0, glow: 0.22 }, 30);
    // Pfosten der offenen Front
    for (const a of [-FRONT, -34, -TUER, TUER, 34, FRONT]) { const y0 = Math.abs(a) === TUER ? 0 : BRUST; g.beam(polar(a, rad(y0) - 0.06, y0), polar(a, rad(STURZ) - 0.06, STURZ + 0.05), 0.07, C.petrol, DRY); }
    // Henkel
    onRing(g, 98, 0, 0, () => tube(g, [[0, 2.75, rad(2.75) - 0.05], [0, 2.85, 3.4], [0, 2.3, 4], [0, 1.4, 3.85], [0, 0.75, 3.1], [0, 0.6, rad(0.6) - 0.05]], 0.17, 18, C.petrol, { snow: 0.4 }, 8));
    // Dach
    falten(g, 3.2, 3.1, 1.95, 4.75, 30, [C.rot, C.emaille], 0.22, 0.05);
    g.cyl(2.72, 2.72, 0.05, 0, H - 0.02, 0, INNEN, { snow: 0, glow: 0.12 }, 30);
    lathe(g, [[2, 4.7], [1.88, 4.86], [1.3, 5], [0, 5.06]], 24, C.schnee);
    // Mast und Ofenrohr
    g.cyl(0.07, 0.09, SPITZE - 4.8, 0, 4.8, 0, C.eisen, DRY, 8);
    g.cyl(0.17, 0.17, 1.9, OFEN[0], 4.2, OFEN[1], C.eisen, DRY, 10);
    g.cone(0.36, 0.26, OFEN[0], 6.2, OFEN[1], C.eisen, { snow: 0.8 }, 10);
  },
  detail: (g) => {
    // Messstriche: jede Füllhöhe zählt Tropfen
    for (const a of [-76, 74]) for (let i = 0; i < 11; i++) {
      const y = 0.55 + i * 0.22, big = i % 5 === 0;
      onRing(g, a, rad(y) + 0.012, y, () => g.box(big ? 0.62 : 0.3, 0.05, 0.03, big ? 0 : -0.16, 0, 0, C.rot, { rx: 0.1, snow: 0 }));
      if (big) for (let k = 0; k <= i / 5; k++) onRing(g, a + 11 + k * 4.4, rad(y) + 0.02, y + 0.02, () => pen(g, 0).poly([[0, 0.17], [0.06, 0.03], [0.07, -0.03], [0, -0.09], [-0.07, -0.03], [-0.06, 0.03]], C.petrol, 0));
    }
    // Schutzblech und Abzug am Dach, Zapfen am Rand
    for (let i = 0; i < 24; i++) if (i % 3) { const p = polar(i * 15, 3.15, 3.12); g.cone(0.055, -0.18 - ((i * 7) % 5) * 0.07, p[0], p[1], p[2], C.eis, DRY, 5); }
    for (const y of [4.95, 5.7]) g.cyl(0.2, 0.2, 0.08, OFEN[0], y, OFEN[1], C.messing, DRY, 10);
    for (let i = 0; i < 4; i++) { const a = i * 90; g.beam([0, 5.75, 0], polar(a, 0.8, 5.75), 0.03, C.messing, DRY); const p = polar(a, 0.86, 5.75); g.ball(0.09, p[0], p[1], p[2], i === 2 ? C.rot : C.messing, DRY, 7); }
    // Türlampe und Fußmatte
    g.beam([0, 2.95, 2.75], [0, 2.95, 3.1], 0.03, C.eisen, DRY);
    g.cone(0.24, 0.17, 0, 2.74, 3.1, C.petrol, DRY, 10);
    g.ball(0.1, 0, 2.72, 3.1, C.warm, { snow: 0, glow: 2.6 }, 8);
    g.box(1, 0.05, 0.6, 0, 0.01, 2.95, 0x8a6a3a, { snow: 0.15 });
    // Tür steht offen
    onRing(g, TUER, rad(1) - 0.05, 0, () => g.at(0, 0, 0, 1.05, () => {
      g.box(0.07, 2.6, 1.15, 0, 0.05, 0.62, C.petrolHell, DRY);
      for (const y of [0.3, 1.55]) g.box(0.1, 0.9, 0.8, 0, y, 0.62, C.petrol, DRY);
      for (const s of [-1, 1]) g.ball(0.05, s * 0.08, 1.35, 1.08, C.messing, DRY, 7);
    }));

    // Innen. Warm, damit man abends von der Stadt aus sieht, ob sie da ist.
    const W = { snow: 0, glow: 0.3 };
    for (let i = -5; i <= 5; i++) g.box(0.025, 0.02, 2 * Math.sqrt(2.2 ** 2 - (i * 0.4) ** 2), i * 0.4, 0.035, 0, C.brettDunkel, W);
    lathe(g, [[0.95, 0.045], [0, 0.05]], 20, C.rot, W);
    lathe(g, [[0.7, 0.055], [0, 0.06]], 20, C.emaille, W);
    // Bett mit Wolkenkissen
    g.at(-1.02, 0, -0.72, 0.62, () => {
      g.box(0.86, 0.3, 1.8, 0, 0.12, 0, C.brett, W);
      for (const [z, h] of [[-0.93, 0.95], [0.93, 0.62]] as const) g.box(0.94, h, 0.08, 0, 0, z, C.brettDunkel, W);
      g.box(0.8, 0.14, 1.72, 0, 0.42, 0, C.emaille, W);
      g.box(0.9, 0.13, 1.18, 0, 0.5, 0.3, 0x4f7fae, W);
      g.at(0, 0.64, 0.3, 0, () => { for (let i = 0; i < 6; i++) g.ball(0.09, -0.26 + (i % 2) * 0.52 + (i % 3) * 0.05, 0, -0.4 + Math.floor(i / 2) * 0.4, C.papier, { ...W, sy: 0.18, sx: 1.6 }, 7); });
      for (const [r, x, z] of [[0.17, -0.2, -0.62], [0.22, 0, -0.66], [0.17, 0.2, -0.62]] as const) g.ball(r, x, 0.62, z, 0xffffff, { ...W, sy: 0.55 }, 9);
      // Bettvorleger: Pantoffeln, sauber ausgerichtet nach Norden
      for (const s of [-1, 1]) g.ball(0.09, 0.62 + s * 0.09, 0.07, 0.35, C.rot, { ...W, sz: 1.6, sy: 0.6 }, 7);
    });
    // Ofen
    g.at(OFEN[0], 0, OFEN[1], -0.7, () => { // eine Konservendose
      g.cyl(0.42, 0.42, 0.95, 0, 0.14, 0, C.eisen, W, 16);
      for (const y of [0.3, 0.45, 0.8, 0.95]) g.cyl(0.445, 0.445, 0.05, 0, y, 0, C.zinn, W, 16);
      g.box(0.36, 0.28, 0.05, 0, 0.5, 0.41, 0xff8a3a, { snow: 0, glow: 1.5 });
      for (const x of [-0.09, 0, 0.09]) g.box(0.025, 0.3, 0.03, x, 0.49, 0.445, C.eisen, DRY);
      for (let i = 0; i < 3; i++) { const p = polar(i * 120, 0.32, 0); g.box(0.08, 0.15, 0.08, p[0], 0, p[2], C.eisen, DRY); }
      g.cyl(0.13, 0.13, 2.3, 0, 1.05, 0, C.eisen, DRY, 9);
      g.at(0.2, 1.09, 0.17, 0, () => { lathe(g, [[0.13, 0], [0.15, 0.08], [0.06, 0.2], [0, 0.22]], 10, C.rot, W); g.beam([0.1, 0.07, 0], [0.24, 0.17, 0], 0.022, C.rot, W); });
    });
    // Schreibtisch vor dem rechten Fenster
    g.at(1.22, 0, 0.72, 0.75, () => {
      g.box(1.35, 0.07, 0.72, 0, 0.72, 0, C.span, W);
      for (const x of [-0.6, 0.6]) for (const z of [-0.28, 0.28]) g.box(0.08, 0.72, 0.08, x, 0, z, C.brettDunkel, W);
      g.box(0.4, 0.34, 0.6, 0.4, 0.38, 0, C.brett, W);
      g.at(-0.25, 0.79, 0.02, 0, () => { // Schreibmaschine
        g.box(0.44, 0.1, 0.36, 0, 0, 0, C.tinte, W);
        g.box(0.4, 0.13, 0.14, 0, 0.1, 0.1, C.tinte, W);
        g.cyl(0.05, 0.05, 0.52, 0, 0.0, 0.12, C.eisen, { ...W, rz: Math.PI / 2 }, 8);
        g.box(0.28, 0.3, 0.015, 0, 0.2, 0.14, C.papier, { ...W, rx: 0.2 });
        for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) g.box(0.035, 0.03, 0.035, -0.14 + i * 0.056, 0.1, -0.13 + k * 0.055, C.papier, W);
      });
      for (let i = 0; i < 7; i++) g.box(0.3, 0.02, 0.4, 0.42, 0.79 + i * 0.022, 0, i % 2 ? C.papier : C.emaille, { ...W, ry: (i % 3) * 0.12 - 0.1 });
      g.box(0.03, 0.012, 0.42, 0.42, 0.948, 0, C.rot, { ...W, ry: 0.7 });
      g.box(0.03, 0.014, 0.42, 0.42, 0.948, 0, C.rot, { ...W, ry: -0.7 });
      lathe(g, [[0.05, 0.79], [0.08, 0.93]], 9, C.petrolHell, W);
      g.cyl(0.07, 0.07, 0.01, 0, 0.9, 0, 0x7a4320, W, 9);
    });
    g.at(0.72, 0, 0.12, 0.75, () => { g.cyl(0.24, 0.24, 0.07, 0, 0.42, 0, C.rot, W, 12); g.cyl(0.05, 0.05, 0.42, 0, 0, 0, C.eisen, W, 7); for (let i = 0; i < 3; i++) g.beam([0, 0.08, 0], polar(i * 120, 0.24, 0.02), 0.03, C.eisen, W); });
    // Wetterkarte an der Rückwand, daneben die Tafel mit dem Verdacht
    onRing(g, 172, rad(1.7) - D - 0.16, 1.75, () => g.at(0, 0, -0.03, Math.PI, () => {
      g.box(1.35, 0.95, 0.03, 0, -0.475, 0, C.papier, W);
      const p = pen(g, 0.02, 1, W);
      p.poly([[-0.45, -0.3], [-0.5, 0.05], [-0.2, 0.3], [0.25, 0.26], [0.5, 0], [0.38, -0.3], [0, -0.36]], 0xb9d0b0, 1);
      for (const k of [0.16, 0.27, 0.38]) p.path(Array.from({ length: 13 }, (_, i): P2 => [0.12 + Math.cos((i / 12) * TAU) * k * 1.3, Math.sin((i / 12) * TAU) * k]), 0.016, C.tinte, 2);
      p.disc(0.05, 0.12, 0, C.rot, 3, 10);
    }));
    onRing(g, 243, rad(1.7) - D - 0.05, 1.75, () => g.at(0, 0, -0.03, Math.PI, () => {
      g.box(0.95, 0.75, 0.04, 0, -0.375, 0, C.tinte, W);
      const p = pen(g, 0.025, 1, W); // Das Große Auge, unter Beobachtung
      p.poly([[-0.33, 0.02], [-0.16, 0.18], [0.08, 0.18], [0.26, 0.02], [0.08, -0.14], [-0.16, -0.14]], C.papier, 1);
      p.disc(0.11, -0.03, 0.02, C.petrolHell, 2, 12);
      p.disc(0.05, -0.03, 0.02, 0x16202a, 3, 10);
      p.path([[-0.22, 0.27], [-0.03, 0.31], [0.16, 0.27]], 0.03, C.papier, 1);
      p.path([[0.3, 0.2], [0.36, 0.26], [0.41, 0.19], [0.36, 0.1], [0.36, 0.03]], 0.03, C.gold, 1);
      p.disc(0.022, 0.36, -0.06, C.gold, 1, 8);
    }));
    // Bord mit Messgläsern
    onRing(g, 212, rad(1.5) - D, 1.5, () => {
      g.box(1.1, 0.05, 0.26, 0, 0, -0.16, C.brett, W);
      [C.rot, 0x3f78b8, C.gold, C.petrolHell, 0xef9fb0].forEach((c, i) => { g.cyl(0.07, 0.07, 0.24, -0.4 + i * 0.2, 0.05, -0.16, c, W, 8); g.cyl(0.05, 0.05, 0.05, -0.4 + i * 0.2, 0.29, -0.16, C.kork, W, 7); });
    });
    // Hängelampe
    g.beam([0.1, H, 0.2], [0.1, 2.5, 0.2], 0.018, C.eisen, DRY);
    g.cone(0.34, 0.24, 0.1, 2.32, 0.2, C.petrol, DRY, 14);
    g.ball(0.12, 0.1, 2.3, 0.2, C.warm, { snow: 0, glow: 2.6 }, 9);
  },
  parts: [
    {
      name: 'hahn', at: [0, SPITZE, 0],
      draw: (g) => {
        g.cyl(0.09, 0.12, 0.34, 0, 0, 0, C.messing, DRY, 9);
        slab(g, HAHN, 0.18, 0, 0, -0.09, C.lebkuchen, { snow: 0.3, glow: -0.14 });
        // Die Ausstechform bleibt dran, das gibt Halt.
        HAHN.forEach((a, i) => { const b = HAHN[(i + 1) % HAHN.length]!; g.box(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.03, 0.035, 0.42, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.018, 0, C.zinn, { rz: Math.atan2(b[1] - a[1], b[0] - a[0]), snow: 0, glow: -0.05 }); });
        for (const s of [1, -1]) g.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => {
          const p = pen(g, 0.1, 1, { snow: 0, glow: -0.2 }), m = (q: readonly P2[]): P2[] => q.map(([x, y]) => [x * s, y]);
          p.path(m([[-0.2, 0.86], [0.05, 0.66], [0.38, 0.72], [0.46, 0.98]]), 0.07, C.emaille, 1);
          p.path(m([[-0.62, 0.86], [-0.8, 1.2], [-0.82, 1.68]]), 0.07, C.emaille, 1);
          p.path(m([[-0.76, 0.8], [-1.02, 1.05], [-1.08, 1.4]]), 0.07, C.emaille, 1);
          p.disc(0.065, 0.7 * s, 1.6, C.emaille, 1, 10);
          p.poly(m([[0.52, 1.8], [0.88, 1.78], [0.86, 1.88], [0.78, 1.8], [0.68, 2], [0.58, 1.84], [0.46, 1.93]]), C.rot, 1);
          for (const [x, y] of [[0.68, 1.2], [0.64, 0.98], [0.5, 0.62]] as const) p.disc(0.05, x * s, y, C.gold, 1, 8);
        });
      },
    },
    {
      // In G8 geht sie nicht ohne ihn.
      name: 'koffer', at: [-0.42, 0.05, 0.75],
      draw: (g) => g.at(0, 0, 0, 0.5, () => {
        const o = { snow: 0, glow: 0.3 };
        g.box(0.6, 0.42, 0.22, 0, 0, 0, C.lebkuchen, o);
        for (const x of [-0.18, 0.18]) g.box(0.06, 0.44, 0.24, x, -0.005, 0, C.brettDunkel, o);
        line(g, [[-0.1, 0.42, 0], [-0.08, 0.5, 0], [0.08, 0.5, 0], [0.1, 0.42, 0]], 0.02, C.brettDunkel, o);
        g.at(0, 0.2, 0.11, 0, () => pen(g, 0.004, 1, o).disc(0.08, 0, 0, C.gold, 1, 10));
      }),
    },
  ],
  pose: (s) => ({ hahn: { ry: s.hahn }, koffer: { show: s.koffer } }),
  lamps: [{ x: 0, y: 2.7, z: 3.2, r: 4.5, color: C.warm, power: 0.8 }, { x: 0.1, y: 2.3, z: 0.6, r: 5, color: C.warm, power: 0.8 }],
  windows: [],
  signs: [],
  smokes: [[OFEN[0], 6.5, OFEN[1]]],
};

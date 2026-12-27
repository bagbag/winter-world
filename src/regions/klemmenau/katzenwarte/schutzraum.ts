import { TAU } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bild, dreh, pfötchen, windowAt, zug, type P2 } from './kit.ts';

/** Schutzraum in einer Flachbatterie. Drinnen brennen Kerzen, die keinen Strom brauchen. Seit Jahren kommt man vor allem wegen des Tees. */
export type SchutzraumState = { /** 0 zu … 1 offen */ readonly tür: number; /** Drehung des Ausgucks aus Trinkhalm */ readonly ausguck: number };
const B = 7.6, T = 6.4, H = 2.9, W = 0.22, TÜR = 1.35, SCHEITEL = 2.25, V = T / 2;
/** Plätze auf den Bänken: x, z, Blickrichtung */
export const BÄNKE = [[-2.95, 0.9, Math.PI / 2], [-2.95, -0.3, Math.PI / 2], [-2.95, -1.5, Math.PI / 2], [2.95, 0.9, -Math.PI / 2], [2.95, -0.3, -Math.PI / 2], [-0.9, -2.5, 0], [0.4, -2.5, 0]] as const;
const HALM = [2.6, H, -1.6] as const;

export const schutzraum: Model<SchutzraumState> = {
  name: 'Schutzraum Flachbatterie',
  area: { x0: -5, x1: 5, z0: -4.2, z1: 5, top: 5.6 },
  base: (g) => {
    const blau = 0x2d5f8f, gelb = 0xe6b63c;
    // Wände einzeln: Man sieht durch die Tür hinein
    const wand = (w: number, d: number, x: number, z: number) => {
      g.box(w, 0.75, d, x, 0, z, gelb, DRY);
      g.box(w, H - 0.75, d, x, 0.75, z, blau, DRY);
    };
    wand(B, W, 0, -V + W / 2);
    for (const s of [-1, 1]) {
      wand(W, T - 2 * W, s * (B / 2 - W / 2), 0);
      wand(B / 2 - TÜR, W, s * (B / 4 + TÜR / 2), V - W / 2);
    }
    g.box(2 * TÜR, H - SCHEITEL, W, 0, SCHEITEL, V - W / 2, blau, DRY);
    g.box(B, 0.24, T, 0, H, 0, 0x2a2622, DRY);
    g.box(B - 0.5, 0.2, T - 0.5, 0, H + 0.22, 0, C.schnee);
    g.box(B - 0.3, 0.08, T - 0.3, 0, 0, 0, 0x8a6242, DRY);
    // Kontaktzungen: die lange beschirmt den Eingang, die kurze trägt das Schild
    for (const [x, w, p] of [[-0.3, 2.9, [[H + 0.24, V - 1.4], [H + 0.5, V - 0.7], [H + 0.62, V + 0.2], [H + 0.42, V + 1.2], [H - 0.1, V + 1.9]]], [2.65, 1.25, [[H + 0.24, V - 1], [H + 0.55, V - 0.5], [H + 1.25, V - 0.25], [H + 1.75, V - 0.2]]]] as const)
      for (let i = 1; i < p.length; i++) {
        const [ay, az] = p[i - 1]!, [by, bz] = p[i]!, l = Math.hypot(by - ay, bz - az);
        g.box(w, 0.09, l + 0.05, x, (ay + by) / 2 - 0.045, (az + bz) / 2, C.messing, { rx: -Math.atan2(by - ay, bz - az), snow: i > 1 && by < ay + 0.2 ? 0.75 : 0.2 });
      }
    // Schneewehen
    for (const [x, z, r, sx, sz] of [[-B / 2 - 0.55, -1.2, 1, 0.68, 2.3], [B / 2 + 0.5, -0.6, 1, 0.62, 2.6], [0, -V - 0.45, 1, 3.6, 0.58]] as const) g.ball(r, x, 0, z, C.schnee, { sx, sz, sy: 0.95 }, 14);
  },
  detail: (g) => {
    const L = -0.16; // Kerzenschein, hängt nicht am Netz
    // Innen: Tapete, Decke, Bänke, Tisch
    const iw = B / 2 - W - 0.02, id = V - W - 0.02;
    g.box(2 * iw, H - 0.1, 0.03, 0, 0.06, -id, 0xe9c79a, { snow: 0, glow: L });
    for (const s of [-1, 1]) g.box(0.03, H - 0.1, 2 * id, s * iw, 0.06, 0, 0xe2ba8a, { snow: 0, glow: L });
    g.box(2 * iw, 0.03, 2 * id, 0, H - 0.05, 0, 0xb98f62, { snow: 0, glow: L * 0.7 });
    for (let i = -4; i <= 4; i++) g.box(0.05, H - 0.2, 0.02, i * 0.78, 0.06, -id + 0.02, 0xcf9a62, { snow: 0, glow: L });
    const kissen = [C.rot, 0x3f9a62, C.blau, 0xf0b93a];
    for (const s of [-1, 1]) {
      g.box(0.62, 0.1, 3.7, s * (iw - 0.36), 0.44, -0.3, C.holz, { snow: 0, glow: L * 0.6 });
      for (const z of [-1.9, 1.3]) g.box(0.5, 0.42, 0.12, s * (iw - 0.36), 0.05, z, C.holzDunkel, { snow: 0, glow: L * 0.4 });
      for (let i = 0; i < 4; i++) g.ball(0.26, s * (iw - 0.36), 0.58, -1.6 + i * 0.95, kissen[(i + (s > 0 ? 1 : 0)) % 4]!, { sy: 0.35, sz: 1.35, snow: 0, glow: L * 0.7 }, 10);
    }
    g.box(2.9, 0.1, 0.6, -0.3, 0.44, -id + 0.38, C.holz, { snow: 0, glow: L * 0.6 });
    g.cyl(0.92, 0.92, 0.09, 0, 0.8, -0.35, C.holz, { snow: 0, glow: L }, 20);
    g.cyl(0.13, 0.2, 0.76, 0, 0.05, -0.35, C.holzDunkel, DRY, 10);
    // Auf dem Tisch: Kerze, Becher, Kanne, Karten
    g.cyl(0.1, 0.11, 0.42, 0, 0.89, -0.35, C.creme, { snow: 0, glow: -0.5 }, 10);
    g.ball(0.07, 0, 1.42, -0.35, 0xffc46a, { sy: 1.9, snow: 0, glow: -3 }, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.5;
      g.cyl(0.095, 0.075, 0.17, Math.cos(a) * 0.62, 0.89, -0.35 + Math.sin(a) * 0.62, [C.rot, C.creme, C.blau, 0x3f9a62, 0xf0b93a][i]!, { snow: 0, glow: L }, 9);
      g.cyl(0.07, 0.07, 0.01, Math.cos(a) * 0.62, 1.055, -0.35 + Math.sin(a) * 0.62, 0x5a3018, DRY, 8);
      g.box(0.13, 0.008, 0.19, Math.cos(a + 0.6) * 0.36, 0.892, -0.35 + Math.sin(a + 0.6) * 0.36, C.papier, { ry: -a, snow: 0, glow: L });
    }
    g.add(dreh([[0.13, 0], [0.24, 0.08], [0.26, 0.22], [0.17, 0.38], [0.08, 0.41], [0, 0.44]], 14), 0.42, 0.89, -0.72, 1, 1, 1, 0xb5506a, { snow: 0, glow: L });
    // Regal: Fischdosen, Kerzenvorrat, Wolle
    for (const y of [1.45, 2.05]) g.box(2.7, 0.07, 0.36, 1.6, y, -id + 0.2, C.holzDunkel, { snow: 0, glow: L * 0.5 });
    for (let i = 0; i < 6; i++) g.box(0.34, 0.12, 0.24, 0.5 + (i % 3) * 0.42, 1.52 + (i > 2 ? 0.125 : 0), -id + 0.2, [C.blau, C.rot, C.blau][i % 3]!, { snow: 0, glow: L });
    for (let i = 0; i < 6; i++) g.cyl(0.05, 0.05, 0.34, 1.9 + i * 0.15, 1.52, -id + 0.2, i % 2 ? C.creme : C.rot, { snow: 0, glow: L }, 7);
    for (let i = 0; i < 5; i++) g.ball(0.17, 0.5 + i * 0.42, 2.28, -id + 0.22, [C.rot, C.creme, 0x3f9a62, 0xb5506a, C.blau][i]!, { snow: 0, glow: L }, 10);
    // Wandbild: das Dorf aus Sicht der Kinder. Die Pfote ist größer als die Häuser und trägt eine Schleife.
    g.at(-1.9, 1.75, -id + 0.03, 0, () => {
      g.box(1.5, 1.05, 0.05, 0, -0.52, 0, C.holzDunkel, { snow: 0, glow: L * 0.5 });
      g.box(1.36, 0.91, 0.02, 0, -0.455, 0.03, 0xcfe2ee, { snow: 0, glow: L });
      const o = { glow: L };
      bild(g, [[-0.68, -0.45], [0.68, -0.45], [0.68, -0.22], [-0.68, -0.18]], 0, 0, 0.045, C.creme, o);
      for (const x of [-0.5, -0.22]) {
        bild(g, [[x - 0.09, -0.22], [x + 0.09, -0.22], [x + 0.09, -0.06], [x - 0.09, -0.06]], 0, 0, 0.05, C.rot, o);
        bild(g, [[x - 0.13, -0.06], [x + 0.13, -0.06], [x, 0.06]], 0, 0, 0.05, C.holzDunkel, o);
      }
      pfötchen(g, 0.3, 0.0, 0.05, 0.27, C.fell, o);
      const s: P2[] = [[0.3, -0.3], [0.13, -0.21], [0.13, -0.39]];
      bild(g, s, 0, 0, 0.055, C.rot, o);
      bild(g, [[0.3, -0.3], [0.47, -0.39], [0.47, -0.21]], 0, 0, 0.055, C.rot, o);
    });
    // Außen: Zuckerwürfelmauer, Bohlen vor der Tür, Laterne, Holzstapel, Becherbrett
    for (let y = 0; y < 3; y++) for (let i = 0; i < 6 - y; i++) for (const s of [-1, 1]) {
      const n = (i + y * 0.5) * 0.52;
      if (s > 0 && y === 2 && i > 1) continue;
      g.box(0.47, 0.47, 0.47, s * (1.75 + n), y * 0.475, V + 1.75 - n * 0.22, 0xfbfaf6, { ry: s * 0.21 + ((i * 7 + y * 3) % 5 - 2) * 0.03, snow: 0.5 });
    }
    for (let i = 0; i < 6; i++) g.box(2.3, 0.06, 0.28, 0, 0.01, V + 0.2 + i * 0.33, i % 2 ? C.holz : 0x9a6d42, { snow: 0.25, ry: (i % 3 - 1) * 0.015 });
    g.beam([-1.55, SCHEITEL + 0.35, V + 0.02], [-1.55, SCHEITEL + 0.35, V + 0.5], 0.03, C.eisen, DRY);
    g.cyl(0.13, 0.16, 0.08, -1.55, SCHEITEL + 0.2, V + 0.5, C.eisen, DRY, 10);
    g.ball(0.13, -1.55, SCHEITEL + 0.12, V + 0.5, C.warm, { snow: 0, glow: -1.8 }, 10);
    // Pfoten im Schild auf der Seitenwand, Blitz auf der Rückseite, Plus und Minus
    for (const s of [-1, 1]) g.at(s * (B / 2 + 0.01), 1.75, 0.2, (s * Math.PI) / 2, () => {
      bild(g, [[-0.8, 0.8], [-0.8, -0.1], [-0.45, -0.68], [0, -0.95], [0.45, -0.68], [0.8, -0.1], [0.8, 0.8]], 0, 0, 0.01, C.creme);
      pfötchen(g, 0, -0.05, 0.02, 0.42, C.fell);
    });
    bild(g, [[0.35, 0.95], [-0.45, -0.1], [-0.02, -0.1], [-0.3, -0.95], [0.5, 0.18], [0.06, 0.18]].map(([x, y]): P2 => [x!, y!]), 0, 1.8, -V - 0.01, 0xe6b63c, { ry: Math.PI });
    g.box(0.5, 0.1, 0.03, 3.25, H - 0.42, V, C.creme, DRY);
    g.box(0.5, 0.1, 0.03, -3.25, H - 0.42, V, C.creme, DRY);
    g.box(0.1, 0.5, 0.03, -3.25, H - 0.62, V, C.creme, DRY);
    // Fensterrahmen
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        g.box(0.07, 0.8, 0.1, s * 2.62 + k * 0.52, 1.2, V + 0.02, C.creme, DRY);
        g.box(1.12, 0.07, 0.12, s * 2.62, 1.58 + k * 0.4, V + 0.03, C.creme, { snow: k < 0 ? 1 : 0 });
      }
    }
    // Eiszapfen an der Zunge
    for (let i = 0; i < 9; i++) g.cone(0.045, -0.16 - ((i * 5) % 4) * 0.08, -1.55 + i * 0.31, H - 0.12, V + 1.88, 0xcfe3f2, DRY, 5);
    // Schlittschuhe und ein vergessener Schal am Haken
    zug(g, [[2.0, 1.15, V + 0.05], [2.0, 1.12, V + 0.16]], 0.03, C.eisen);
    g.box(0.16, 0.75, 0.05, 2.02, 0.4, V + 0.12, 0xb5506a, { rz: 0.06, snow: 0 });
    g.cyl(0.24, 0.24, 0.12, HALM[0], H + 0.34, HALM[2], C.schwarz, { snow: 0.2 }, 12);
  },
  parts: [
    ...([-1, 1] as const).map((s) => ({
      name: s < 0 ? 'türL' : 'türR', at: [s * TÜR, 0.06, V - 0.05] as const,
      draw: (g: Parameters<Model['base']>[0]) => {
        g.box(TÜR - 0.02, SCHEITEL - 0.08, 0.1, (-s * TÜR) / 2, 0, 0, 0x8a2f28, DRY);
        for (const y of [0.35, 1.65]) g.box(TÜR - 0.1, 0.12, 0.05, (-s * TÜR) / 2, y, 0.06, C.messing, DRY);
        g.torus(0.13, 0.03, -s * (TÜR - 0.25), 1.05, 0.09, C.messing, DRY);
        pfötchen(g, (-s * TÜR) / 2, 1.2, 0.056, 0.2, C.creme);
      },
    })),
    {
      name: 'ausguck', at: HALM,
      draw: (g) => {
        // Trinkhalm mit Knick und Spiegel
        const p = [[0, -0.2, 0], [0, 1.6, 0], [0, 1.82, 0.12], [0, 1.94, 0.34], [0, 2.0, 0.85]] as const;
        zug(g, p, 0.17, C.creme);
        for (let i = 0; i < 6; i++) g.torus(0.175, 0.04, 0, 0.2 + i * 0.25, 0, C.rot, { rx: Math.PI / 2 + 0.3, snow: 0 });
        for (let i = 0; i < 4; i++) g.torus(0.185, 0.025, 0, 1.62 + i * 0.09, 0.03 + i * 0.09, C.creme, { rx: Math.PI / 2 - i * 0.35, snow: 0 });
        g.cyl(0.21, 0.21, 0.1, 0, 1.96, 0.88, C.eisen, { rx: Math.PI / 2, snow: 0 }, 12);
        g.cyl(0.15, 0.15, 0.02, 0, 2.0, 0.945, 0x9fc4d8, { rx: Math.PI / 2, snow: 0, glow: 0.3 }, 12);
      },
    },
  ],
  pose: (s) => ({ türL: { ry: -1.75 * s.tür }, türR: { ry: 1.75 * s.tür }, ausguck: { ry: s.ausguck } }),
  lamps: [
    { x: 0, y: 1.4, z: -0.3, r: 4.2, color: 0xffa04a, power: 0.42 },
    { x: -1.2, y: 2, z: V + 1.2, r: 4.6, color: 0xffb765, power: 0.7 },
  ],
  windows: [-2.62, 2.62].map((x, i) => windowAt(x, 1.58, V + 0.012, 0, 1, 0.76, [KIND.familie, KIND.leser][i]!)),
  signs: [{ text: 'SCHUTZRAUM\nTee ab fünf', w: 2.3, h: 0.62, o: { bg: '#f3e9d3', fg: '#2d5f8f', px: 128 }, at: [2.62, H - 0.42 + 0.02 - 0.05, V + 0.03], ry: 0 }],
  smokes: [],
};

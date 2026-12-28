import * as THREE from 'three';
import { KIND } from '../../../view/windows.ts';
import { WARE, type Model, type WindowSpot } from '../../model.ts';
import { C, DRY, hoop, board, button, circle, lathe, peg, pencil, rect, ring, slab, stroke, tube, write, type P2 } from './kit.ts';
import { TRITT } from './lage.ts';

/** Der Bauhof am Anfang der Allee: Bauwagen, Leim, Lieferplatz, Zirkels Tisch und der Rahmen mit den Kleinteilen. */
const HALF = Math.PI / 2;
const still = (): Record<string, never> => ({});
const win = (x: number, y: number, z: number, ry: number, w: number, h: number, kind: number): WindowSpot => ({ m: new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), w, h, kind });

/* ---------------------------------------------------------------- Bauwagen */
/** Getränkekarton auf Knöpfen, Strohhalm als Ofenrohr */
export const bauwagen: Model = {
  name: 'Bauwagen', area: { x0: -4.6, x1: 5.6, z0: -2.2, z1: 3.6, top: 6.4 },
  base: (g) => {
    g.box(7, 2.7, 3, 0, 0.75, 0, 0xf4f1ea, DRY);
    g.box(7.03, 0.75, 3.03, 0, 0.95, 0, WARE.papier, DRY);
    g.roof(7.02, 1.25, 3.02, 0, 3.45, 0, 0xf4f1ea, DRY);
    // Zusammengeklebter Falz über dem Giebel
    g.box(7.08, 0.7, 0.14, 0, 4.6, 0, WARE.papier, { snow: 0.7 });
    g.box(7.3, 0.14, 3.2, 0, 0.62, 0, C.holzDunkel, DRY);
  },
  detail: (g) => {
    for (const x of [-2.4, 2.92]) for (const s of [-1, 1]) {
      button(g, 0.58, x, 0.6, s * 1.68, x < 0 ? WARE.band : WARE.glas);
      g.beam([x, 0.6, s * 1.606], [x, 0.6, s * 1.2], 0.07, C.stahl, DRY);
    }
    // Kartonkanten, Falze, aufgedruckte Kuh-Flecken
    for (const x of [-3.5, 3.5]) for (const s of [-1, 1]) g.box(0.05, 2.7, 0.05, x, 0.75, s * 1.5, 0xd8d3c8, DRY);
    for (const [x, y, r] of [[-2.9, 3.05, 0.28], [0.15, 3.05, 0.2], [3, 2.95, 0.3], [-1.55, 1.95, 0.16]] as const) g.cyl(r, r, 0.02, x, y, 1.51, 0x3a3a40, { snow: 0, rx: HALF, sx: 1.35 }, 11);
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) g.box(0.06, 0.5, 0.02, -3.2 + i * 0.58, 4.7, s * 0.08, 0x2d5c90, DRY);
    // Tür mit Treppe aus Würfelzucker
    g.box(1.15, 2, 0.1, 1.7, 0.9, 1.52, WARE.band, DRY);
    g.box(0.95, 1.8, 0.06, 1.7, 1, 1.58, 0xd9483a, DRY);
    g.box(0.5, 0.42, 0.04, 1.7, 2, 1.62, 0xffd694, { snow: 0, glow: 1.3 });
    g.ball(0.06, 2.05, 1.75, 1.65, C.messing, DRY, 7);
    [[1.35, 1.95], [2.02, 1.95], [1.4, 2.62]].forEach(([x, z]) => g.box(0.62, 0.32, 0.62, x!, 0, z!, 0xfbfaf6, { snow: 0.4, ry: x! * 0.1 }));
    for (const x of [1.35, 2.02]) g.box(0.6, 0.3, 0.6, x, 0.33, 1.9, 0xfbfaf6, { snow: 0.4 });
    // Drehverschluss
    g.at(-1.3, 3.98, 0.86, 0, () => g.add(lathe([[0.5, 0], [0.5, 0.35], [0.44, 0.42], [0, 0.42]], 16), 0, 0, 0, 1, 1, 1, WARE.band, { rx: 0.69, snow: 0.5 }));
    // Fensterläden aus Kartonklappen, Blumenkasten mit Schrauben
    for (const x of [-2.1, -0.4]) {
      g.box(1.12, 0.62, 0.05, x, 2.78, 1.76, 0xf4f1ea, { rx: -1.05, snow: 0.5 });
      g.beam([x - 0.5, 2.2, 1.5], [x - 0.5, 2.78, 1.95], 0.02, C.holzDunkel, DRY);
      g.box(1.1, 0.24, 0.3, x, 1.52, 1.68, C.holz, DRY);
      for (let i = 0; i < 4; i++) {
        g.cyl(0.03, 0.03, 0.28, x - 0.36 + i * 0.24, 1.74, 1.68, C.stahl, DRY, 6);
        g.cyl(0.09, 0.05, 0.06, x - 0.36 + i * 0.24, 2.02, 1.68, i % 2 ? C.messing : C.stahl, DRY, 8);
      }
    }
    // Strohhalm-Ofenrohr mit Knick
    g.add(tube([[2.7, 3.6, -0.7], [2.7, 5.2, -0.7], [2.74, 5.55, -0.7], [3.05, 5.85, -0.7], [3.6, 6.05, -0.7]], 0.17, 16, 9), 0, 0, 0, 1, 1, 1, WARE.mehl, DRY);
    for (let i = 0; i < 6; i++) g.cyl(0.185, 0.185, 0.1, 2.7, 4.1 + i * 0.2, -0.7, WARE.band, DRY, 9);
    for (let i = 0; i < 4; i++) hoop(g, 0.17, 0.035, 2.72 + i * 0.09, 5.45 + i * 0.12, -0.7, WARE.mehl, { snow: 0, rx: HALF, rz: 0 });
    // Deichsel: aufgebogene Büroklammer
    g.add(tube([[-3.6, 0.7, 0.4], [-4.3, 0.6, 0.25], [-4.5, 0.5, 0], [-4.3, 0.6, -0.25], [-3.6, 0.7, -0.4]], 0.05, 14, 6), 0, 0, 0, 1, 1, 1, C.stahl, DRY);
    // Anschlagbrett: Zirkels Messungen
    g.box(1.5, 1.2, 0.08, 4.55, 0.75, 1.1, C.papier, { snow: 0, ry: -0.35 });
    g.at(4.55, 0, 1.1, -0.35, () => {
      g.box(1.66, 0.09, 0.14, 0, 1.94, 0, C.holz, { snow: 1 });
      for (const s of [-1, 1]) g.box(0.1, 2, 0.1, s * 0.78, 0, -0.02, C.holz, DRY);
      for (let i = 0; i < 4; i++) write(g, '90', -0.36, 1.66 - i * 0.24, 0.16, { sheet: board(0.05), w: 0.026 });
      write(g, '90 ?', 0.36, 1.3, 0.22, { sheet: board(0.05), w: 0.034, color: WARE.band });
      ring(g, 0.36, 1.4, 0.32, { sheet: board(0.048), w: 0.02, n: 14, color: WARE.band });
    });
    // Bank aus einem Eisstiel, zwei Becher, Schutzhelme aus Nussschalen
    g.at(-1.2, 0, 2.5, 0.05, () => {
      for (const s of [-1, 1]) g.cyl(0.26, 0.26, 0.42, s * 0.9, 0, 0, C.holz, DRY, 10);
      g.box(2.5, 0.08, 0.5, 0, 0.42, 0, 0xe9d2a4, { snow: 0.3 });
      for (const x of [-0.2, 0.15]) g.cyl(0.07, 0.055, 0.13, x, 0.5, 0.05, x < 0 ? WARE.band : WARE.papier, DRY, 8);
      for (let i = 0; i < 3; i++) g.add(lathe([[0.2, 0], [0.19, 0.1], [0.12, 0.19], [0, 0.22]], 12), 0.62 + i * 0.03, 0.5 + i * 0.09, 0, 1, 1, 1, [WARE.holz, 0xe9e4d8, WARE.holz][i]!, DRY);
    });
    g.ball(0.12, 2.55, 2.75, 1.66, C.warm, { snow: 0, glow: 2.8 }, 8);
    g.box(0.12, 0.08, 0.2, 2.55, 2.86, 1.6, C.eisen, DRY);
    // Lichterkette am Dachrand
    for (let i = 0; i < 13; i++) g.ball(0.055, -3.4 + i * 0.567, 3.38 - Math.sin((i % 4) * 0.785) * 0.12, 1.56, [C.warm, 0xff8a6a, 0x9fd0ff][i % 3]!, { snow: 0, glow: 2.4 }, 6);
  },
  parts: [], pose: still,
  lamps: [{ x: 1.8, y: 2, z: 2.8, r: 6, color: C.warm, power: 1 }, { x: -1.4, y: 2, z: 2.6, r: 5, color: C.warm, power: 0.5 }],
  windows: [win(-2.1, 2.26, 1.53, 0, 1, 0.95, KIND.leser), win(-0.4, 2.26, 1.53, 0, 1, 0.95, KIND.pflanze), win(-1.6, 2.26, -1.53, Math.PI, 1, 0.95, KIND.regal), win(1.2, 2.26, -1.53, Math.PI, 1, 0.95, KIND.leser), win(3.53, 2.4, 0, HALF, 1, 0.95, KIND.bogen)],
  signs: [{ text: 'Bauleitung', w: 1.6, h: 0.36, o: { bg: '#f3ead6', fg: '#3b3e46', px: 110 }, at: [1.7, 3.13, 1.535], ry: 0 }],
  smokes: [[3.7, 6.2, -0.7]],
};

/* -------------------------------------------------------------- Zeichentisch */
export type TischState = { /** Stellung des Zeichenarms, 0…1 */ readonly arm?: number };
export const zeichentisch: Model<TischState> = {
  name: 'Zirkels Zeichentisch', area: { x0: -2.6, x1: 4.4, z0: -1.8, z1: 2, top: 5.4 },
  base: (g) => {
    // Geodreieck als Tischplatte auf zwei Garnrollen, der große Zirkel steht Wache
    g.box(3, 0.12, 1.9, 0, 1.02, 0, 0xe6cfa0, { snow: 0, rx: 0.32 });
    for (const x of [-1, 1]) g.cyl(0.3, 0.3, 0.95, x, 0, 0, x < 0 ? WARE.papier : WARE.glas, DRY, 14);
    const leg = (x: number, c: number) => g.beam([2.95, 4.5, -0.6], [2.95 + x, 0.35, -0.6 + x * 0.12], 0.13, c, DRY);
    leg(-1.05, C.stahl);
    leg(1.05, C.stahl);
    g.cyl(0.32, 0.32, 0.4, 2.95, 4.42, -0.6, C.messing, { snow: 0 }, 14);
    g.cyl(0.1, 0.1, 0.55, 2.95, 4.8, -0.6, C.stahl, DRY, 9);
  },
  detail: (g) => {
    for (const x of [-1, 1]) for (const y of [0, 0.86]) g.cyl(0.42, 0.42, 0.12, x, y, 0, C.holz, DRY, 16);
    for (const x of [-1, 1]) for (let i = 0; i < 6; i++) hoop(g, 0.3, 0.025, x, 0.2 + i * 0.12, 0, x < 0 ? 0x5a90c8 : 0x58b87a, { snow: 0, rx: HALF });
    // Blatt mit dem Plan der Allee, stehend gezeichnet und dann in die Schräge gelegt
    g.at(0, 1.08, 0, 0, () => {
      const s = Math.sin(0.32), c = Math.cos(0.32);
      const p = (u: number, v: number, l: number) => [u, (l + 0.06) * c - v * s, v * c + (l + 0.06) * s] as const;
      const q = (u: number, v: number, w: number, h: number, l: number, color: number) => { const [x, y, z] = p(u, v, l); g.box(w, 0.012, h, x, y, z, color, { snow: 0, rx: 0.32 }); };
      q(0, 0, 2.6, 1.55, 0.02, C.papier);
      q(0, 0.02, 2.35, 0.035, 0.032, C.graphit);
      q(0, -0.12, 2.35, 0.035, 0.032, C.graphit);
      for (let i = 0; i < 6; i++) for (const [w, h, du, dv] of [[0.26, 0.025, 0, -0.1], [0.26, 0.025, 0, 0.1], [0.025, 0.2, -0.13, 0], [0.025, 0.2, 0.13, 0]] as const) q(-1 + i * 0.36 + du, 0.3 + dv, w, h, 0.032, C.graphit);
      for (let i = 0; i < 2; i++) q(0.45 + i * 0.36, -0.36, 0.26, 0.2, 0.032, i ? 0xe8b0a0 : 0xa8c4da);
      q(1.12, -0.05, 0.07, 0.07, 0.034, WARE.band);
      q(-0.95, -0.5, 0.42, 0.24, 0.036, C.gummi);
    });
    // Geodreieck, Dosenlampe, Becher mit Stiften
    g.at(-0.55, 1.219, -0.42, 0, () => g.add(slab([[-0.6, 0], [0.6, 0], [0, 0.6]], 0.02, [[[-0.28, 0.12], [0.28, 0.12], [0, 0.4]]]), 0, 0.03, 0.2, 1, 1, 1, 0x9fd8c4, { snow: 0, rx: -HALF + 0.32 }));
    g.cyl(0.14, 0.12, 0.34, 1.62, 1.18, -0.62, C.messing, DRY, 10);
    g.box(0.5, 0.06, 0.4, 1.6, 1.12, -0.62, C.holz, DRY);
    for (let i = 0; i < 5; i++) g.beam([1.62 + (i - 2) * 0.02, 1.3, -0.62], [1.62 + (i - 2) * 0.08, 1.85 + (i % 2) * 0.12, -0.62 + (i % 3 - 1) * 0.06], 0.025, [WARE.band, C.lack, WARE.papier, WARE.glas, C.graphit][i]!, DRY);
    g.beam([-1.35, 1.2, -0.75], [-1.5, 2.3, -0.7], 0.03, C.eisen, DRY);
    g.beam([-1.5, 2.3, -0.7], [-0.75, 2.75, -0.2], 0.03, C.eisen, DRY);
    g.cyl(0.08, 0.27, 0.26, -0.7, 2.56, -0.15, WARE.band, { snow: 0.3, rz: 0.35 }, 12);
    g.ball(0.11, -0.66, 2.54, -0.13, C.warm, { snow: 0, glow: 3 }, 8);
    g.ball(0.07, -1.5, 2.3, -0.7, C.messing, DRY, 7);
    // Hocker: Kronkorken auf Korken
    g.cyl(0.24, 0.27, 0.5, 0.1, 0, 1.35, 0xc08a52, DRY, 11);
    g.cyl(0.3, 0.33, 0.1, 0.1, 0.5, 1.35, WARE.glas, DRY, 14);
    // Großer Zirkel: Nadel, Mine, Gelenkschraube, daran das Lot
    g.cone(0.06, -0.36, 1.9, 0.36, -0.73, C.stahl, DRY, 7);
    g.cyl(0.09, 0.03, 0.36, 4, 0, -0.47, C.graphit, DRY, 8);
    for (const x of [-1, 1]) g.cyl(0.17, 0.17, 0.3, 2.95 + x * 0.92, 0.75, -0.6 + x * 0.11, C.messing, { snow: 0, rz: x * 0.25 }, 10);
    g.beam([2.55, 2.9, -0.65], [3.35, 2.9, -0.55], 0.035, C.stahl, DRY);
    g.cyl(0.15, 0.15, 0.1, 2.95, 2.85, -0.6, C.messing, { snow: 0, rz: HALF }, 12);
    g.beam([2.95, 2.8, -0.6], [2.95, 0.55, -0.6], 0.012, C.faden, DRY);
    g.cone(0.12, -0.32, 2.95, 0.55, -0.6, C.messing, DRY, 9);
    for (const x of [-1, 1]) stroke(g, [2.95 + x * 0.22, -0.6], [2.95 - x * 0.22, -0.6 + 0.01], 0.05);
    stroke(g, [2.95, -0.82], [2.95, -0.38], 0.05);
    ring(g, 1.9, -0.73, 2.12, { from: -0.5, to: 1.25, n: 9, w: 0.07 });
    // Maßband, das auf der Allee weiterläuft
    g.cyl(0.3, 0.3, 0.2, -1.9, 0.02, 1.2, WARE.holz, DRY, 14);
    g.cyl(0.12, 0.12, 0.22, -1.9, 0.02, 1.2, C.papier, DRY, 9);
    g.box(1.1, 0.015, 0.16, -1.35, 0.03, 1.48, WARE.holz, DRY);
    for (let i = 0; i < 9; i++) g.box(0.015, 0.02, i % 4 ? 0.07 : 0.14, -1.8 + i * 0.115, 0.03, 1.473, C.graphit, DRY);
  },
  parts: [{
    name: 'arm', at: [1.2, 1.38, -0.7],
    draw: (g) => {
      g.box(1.89, 0.03, 0.12, -0.855, 0.02, 0, 0xe9dcae, DRY);
      for (let i = 0; i < 16; i++) g.box(0.012, 0.035, i % 5 ? 0.05 : 0.09, -1.7 + i * 0.11, 0.02, 0.02, C.graphit, DRY);
      g.ball(0.07, 0, 0.04, 0, C.messing, DRY, 7);
    },
  }],
  // Das Lineal gleitet auf der Schräge auf und ab.
  pose: ({ arm = 0.5 }) => ({ arm: { rx: 0.32, y: -arm * 0.36, z: arm * 1.08 } }),
  lamps: [{ x: -0.3, y: 1.6, z: 0.6, r: 4.5, color: C.warm, power: 0.9 }], windows: [], signs: [], smokes: [],
};

/* ----------------------------------------------------------------- Leimtopf */
export type LeimState = { /** 0…1 Drehung beim Umrühren */ readonly ruehren?: number };
export const leimtopf: Model<LeimState> = {
  name: 'Leimtopf', area: { x0: -3.4, x1: 3.6, z0: -3.6, z1: 3.4, top: 5.4 },
  schrift: (g) => {
    write(g, 'LEIM', 0, 1.62, 0.36, { sheet: board(1.562), w: 0.06 });
    write(g, 'HÄLT MEISTENS', 0, 1.4, 0.1, { sheet: board(1.562), w: 0.018 });
  },
  base: (g) => {
    g.add(lathe([[0, 0.7], [1.45, 0.7], [1.55, 0.8], [1.55, 2.6], [1.66, 2.68], [1.66, 2.8], [1.5, 2.8], [1.44, 2.5], [0, 2.5]], 26), 0, 0, 0, 1, 1, 1, 0x8f5a48, { snow: 0 });
    g.cyl(1.45, 1.45, 0.04, 0, 2.5, 0, C.leim, DRY, 24);
    // Stövchen: Teelicht im Blechnapf zwischen drei Muttern
    for (let i = 0; i < 3; i++) g.cyl(0.36, 0.36, 0.7, Math.cos(i * 2.09 + 0.5) * 1.1, 0, Math.sin(i * 2.09 + 0.5) * 1.1, C.stahl, DRY, 6);
  },
  detail: (g) => {
    for (const y of [1.05, 2.25]) g.torus(1.555, 0.055, 0, y, 0, C.messing, { snow: 0, rx: HALF });
    g.cyl(0.42, 0.42, 0.26, 0, 0, 0, C.stahl, DRY, 14);
    g.ball(0.09, 0, 0.38, 0, 0xffb347, { snow: 0, glow: -2.2, sy: 1.8 }, 7);
    // Etikett
    g.at(0, 0, 0, 0, () => {
      g.box(1.5, 0.9, 0.05, 0, 1.3, 1.53, C.papier, DRY);
    });
    // Nasen und Pfütze
    for (const [a, l] of [[0.75, 1.1], [1.15, 0.55], [2.5, 0.8], [2.8, 1.5], [4.2, 0.7], [5.3, 1.2]] as const) {
      const x = Math.sin(a) * 1.63, z = Math.cos(a) * 1.63;
      g.cyl(0.09, 0.11, l, x, 2.72 - l, z, C.leim, DRY, 7);
      g.ball(0.14, x, 2.72 - l, z, C.leim, { snow: 0, sy: 1.3 }, 8);
      g.ball(0.15, x * 0.98, 2.78, z * 0.98, C.leim, { snow: 0, sy: 0.6 }, 7);
    }
    const blob: P2[] = Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * Math.PI * 2, r = 1.2 + 0.3 * Math.sin(t * 3 + 1) + 0.16 * Math.sin(t * 5); return [2.1 + Math.cos(t) * r * 1.05, -1.6 + Math.sin(t) * r * 0.9]; });
    g.add(slab(blob, 0.05), 0, 0, 0, 1, 1, 1, C.leim, { rx: -HALF, snow: 0 });
    // Fußspuren führen hinein. Hinaus ging es ohne die Socken.
    for (let i = 0; i < 4; i++) g.box(0.13, 0.012, 0.26, 3.4 - i * 0.05 + (i % 2) * 0.24, 0.03, 3.3 - i * 0.36 + 0.02, C.leim, { snow: 0, ry: 0.1 });
    for (const q of [0, 1]) g.at(1.9 + q * 0.42, 0.05, 1.65 + q * 0.14, 0.3 - q * 0.8, () => {
      g.box(0.15, 0.06, 0.32, 0, 0, 0.06, WARE.band, DRY);
      g.box(0.17, 0.07, 0.09, 0, 0, 0.18, WARE.mehl, DRY);
      g.box(0.15, 0.1, 0.12, 0, 0.03, -0.09, WARE.band, { snow: 0, rx: -0.5 });
    });
    // Klebestreifen-Schild: betreten auf eigene Gefahr der Schuhe
    g.box(0.07, 1.2, 0.07, 3.3, 0, 0.6, C.holz, DRY);
    g.box(0.9, 0.55, 0.06, 3.3, 1.05, 0.6, C.papier, { snow: 0.3 });
    for (const s of [0, 1]) {
      g.box(0.13, 0.26, 0.02, 3.16 + s * 0.26, 1.24, 0.64, C.graphit, DRY);
      g.box(0.2, 0.09, 0.02, 3.19 + s * 0.26, 1.18, 0.64, C.graphit, DRY);
    }
    g.box(0.08, 0.72, 0.02, 3.3, 0.96, 0.656, WARE.band, { snow: 0, rz: -0.9 });
    // Tritt aus Streichholzschachteln, damit man an den Pinsel kommt
    TRITT.forEach(([z, y], i) => g.box(0.9, y, i ? 0.35 : 0.7, 0, 0, z, [WARE.papier, C.pappe, WARE.holz, C.pappe][i]!, { snow: 0.2 }));
    // Ein Reststück hängt schon am Rand
    g.at(-1.75, 2.4, 0.5, 0.6, () => { g.box(0.06, 0.8, 0.5, 0, -0.35, 0, C.pappe, { snow: 0, rx: 0.3 }); });
    g.at(-2.4, 0, 1.6, 0.8, () => { g.box(0.9, 0.42, 0.6, 0, 0, 0, C.holz, { snow: 0.6 }); for (let i = 0; i < 4; i++) g.beam([-0.3 + i * 0.2, 0.4, 0], [-0.38 + i * 0.26, 1.15 + (i % 2) * 0.15, 0.05], 0.035, [C.lack, WARE.papier, C.holzDunkel, WARE.glas][i]!, DRY); });
  },
  parts: [{
    name: 'pinsel', at: [0, 2.5, 0],
    draw: (g) => {
      g.beam([0.45, -0.3, 0], [0.75, 0.55, 0], 0.26, 0xe8d9b4, DRY);
      g.beam([0.7, 0.42, 0], [0.92, 1.05, 0], 0.27, C.stahl, DRY);
      g.beam([0.9, 1, 0], [1.3, 2.15, 0], 0.15, WARE.glas, DRY);
      g.beam([1.27, 2.05, 0], [1.5, 2.72, 0], 0.1, WARE.glas, DRY);
      g.ball(0.11, 1.5, 2.74, 0, WARE.glas, DRY, 7);
      hoop(g, 0.42, 0.03, 0.5, 0.045, 0, 0xfffdf4, { snow: 0, rx: HALF });
    },
  }],
  pose: ({ ruehren = 0.1 }) => ({ pinsel: { ry: ruehren * Math.PI * 2 } }),
  lamps: [{ x: 0, y: 0.8, z: 0.4, r: 3.5, color: 0xffa552, power: 0.5 }], windows: [], signs: [], smokes: [[0, 3, 0]],
};

/* -------------------------------------------------------------- Lieferplatz */
export type LagerState = { /** Vorrat, je 0…1 */ readonly holz: number; readonly papier: number; readonly glas: number };
const stack = { holz: 1.9, papier: 1.35, glas: 1.5 };
export const lieferplatz: Model<LagerState> = {
  name: 'Lieferplatz', area: { x0: -6.4, x1: 6.2, z0: -2.6, z1: 2.8, top: 2.6 },
  schrift: (g) => {
    write(g, 'HOLZ', -3.8, 2.75, 0.4, { w: 0.06 });
    write(g, 'PAPPE', 0.7, 2.75, 0.4, { w: 0.06 });
    write(g, 'GLAS', 4.3, 2.75, 0.4, { w: 0.06 });
  },
  base: (g) => {
    for (const [x, w] of [[-3.8, 4.6], [0.7, 3], [4.3, 2.8]] as const) pencil(g, [[x - w / 2, 2.2], [x - w / 2, -2.2], [x + w / 2, -2.2], [x + w / 2, 2.2], [x - w / 2, 2.2]], { w: 0.12, seed: 70 + Math.round(x), double: 0.1 });
    for (const [x, w] of [[-3.8, 4], [0.7, 2.4]] as const) for (const z of [-1, 1]) g.box(w, 0.16, 0.22, x, 0, z, C.holzDunkel, { snow: 0.3 });
  },
  detail: (g) => {
    // Gestell für die Scheiben, Handkarren aus einer halben Schachtel
    for (const s of [-1, 1]) {
      g.beam([4.3 + s * 1.1, 0, -0.8], [4.3 + s * 1.1, 1.9, 0], 0.06, C.holz, DRY);
      g.beam([4.3 + s * 1.1, 0, 0.8], [4.3 + s * 1.1, 1.9, 0], 0.06, C.holz, DRY);
      g.beam([4.3 + s * 1.1, 0.14, -0.75], [4.3 + s * 1.1, 0.14, 0.75], 0.06, C.holz, DRY);
    }
    g.beam([3.1, 1.9, 0], [5.5, 1.9, 0], 0.06, C.holz, { snow: 0.6 });
    // Säge aus einem Stück Sägeblatt auf dem Bock, daneben Sägemehl
    g.at(-3.2, 0, -3.1, 0.2, () => {
      for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) g.beam([x, 0, s * 0.3], [x, 0.85, -s * 0.12], 0.05, C.holz, DRY);
      g.box(1.9, 0.15, 0.15, 0, 0.74, 0, C.leiste, DRY);
      g.box(0.05, 0.3, 1, 0.3, 0.72, 0.1, C.stahl, { snow: 0, rx: -0.25 });
      g.box(0.09, 0.24, 0.26, 0.3, 0.62, 0.66, C.lack, { snow: 0, rx: -0.25 });
      g.cone(0.5, 0.16, 0.35, 0, 0.05, 0xf2dfae, DRY, 11);
    });
  },
  parts: [
    { name: 'holz', at: [-3.8, 0.16, 0], draw: (g) => { for (let r = 0; r < 6; r++) for (let i = 0; i < 8 - r; i++) g.box(4.1 - ((i * 7 + r * 3) % 5) * 0.07, 0.29, 0.29, ((i * 5 + r) % 3 - 1) * 0.06, stack.holz - 0.31 * (6 - r), (i - (7 - r) / 2) * 0.32, (i + r) % 3 ? C.leiste : C.leisteDunkel, { snow: r > 4 ? 0.8 : 0.1 }); } },
    { name: 'papier', at: [0.7, 0.16, 0], draw: (g) => { for (let i = 0; i < 17; i++) g.box(2.5, 0.07, 3.1, ((i * 7) % 5 - 2) * 0.025, i * 0.079, ((i * 3) % 7 - 3) * 0.02, i % 6 === 5 ? WARE.papier : i % 2 ? C.pappe : 0xb9b5ab, { snow: 0.15, ry: ((i * 11) % 7 - 3) * 0.006 }); } },
    { name: 'glas', at: [4.3, 0.18, 0], draw: (g) => { for (let i = 0; i < 8; i++) g.box(1.75, stack.glas - 0.12 * (i % 2), 0.05, (i % 3 - 1) * 0.07, 0, (i - 3.5) * 0.13, i % 2 ? WARE.glas : 0x7cc99a, { snow: 0, rx: -(i - 3.5) * 0.045, glow: 0.05 }); } },
  ],
  // Was fehlt, ist unter der Platte verschwunden.
  pose: (s) => Object.fromEntries((['holz', 'papier', 'glas'] as const).map((k) => [k, { y: -(1 - s[k]) * (stack[k] + 0.3), show: s[k] > 0.01 }])),
  lamps: [], windows: [], signs: [], smokes: [],
};

/* ------------------------------------------------- Rahmen mit den Kleinteilen */
/** Alles, was ein Ort braucht, noch am Anguss. Einer hat sich selbst herausgetrennt. */
export const kleinteile: Model = {
  name: 'Rahmen Kleinteile', area: { x0: -4.6, x1: 4.6, z0: -1.6, z1: 1.4, top: 5.7 },
  base: (g) => {
    const b = (w: number, h: number, x: number, y: number) => g.box(w, h, 0.17, x, y, 0, C.rahmen, { snow: 0.6 });
    b(8.6, 0.2, 0, 0.2);
    b(8.6, 0.2, 0, 5.2);
    for (const x of [-4.2, -1.4, 1.35, 4.2]) b(0.2, 5.2, x, 0.2);
    for (const x of [-2.8, 0, 2.8]) b(2.8, 0.16, x, 2.75);
    for (const s of [-1, 1]) {
      g.beam([s * 3.6, 4.6, -0.05], [s * 3.6, 0, -1.5], 0.09, C.holz, DRY);
      g.box(0.5, 0.35, 0.7, s * 3.6, 0, 0, C.holz, DRY);
    }
  },
  detail: (g) => {
    const d = 0.11, c = 0xa9b2b6;
    const flat = (p: readonly P2[], x: number, y: number, holes?: readonly (readonly P2[])[], k = 1) => g.add(slab(p, d, holes), x, y, -d / 2, k, k, 1, c, DRY);
    const gate = (x0: number, y0: number, x1: number, y1: number) => g.box(Math.abs(x1 - x0) + 0.07, Math.abs(y1 - y0) + 0.07, 0.07, (x0 + x1) / 2, Math.min(y0, y1) - 0.035, 0, C.rahmen, DRY);
    // Tanne
    flat([[-0.12, 0], [0.12, 0], [0.12, 0.25], [0.75, 0.25], [0.35, 0.8], [0.58, 0.8], [0.25, 1.3], [0.4, 1.3], [0, 1.95], [-0.4, 1.3], [-0.25, 1.3], [-0.58, 0.8], [-0.35, 0.8], [-0.75, 0.25], [-0.12, 0.25]], -2.8, 3.02);
    gate(-2.8, 4.95, -2.8, 5.2);
    gate(-3.55, 3.27, -4.15, 3.27);
    gate(-2.05, 3.27, -1.45, 3.27);
    // Laterne und Hund
    flat([[-0.2, 0], [0.2, 0], [0.05, 0.12], [0.05, 1.3], [0.2, 1.4], [0.16, 1.75], [0, 1.88], [-0.16, 1.75], [-0.2, 1.4], [-0.05, 1.3], [-0.05, 0.12]], -0.75, 3.05);
    gate(-0.75, 4.9, -0.75, 5.2);
    gate(-0.8, 4, -1.4, 4);
    flat([[-0.42, 0], [-0.3, 0], [-0.26, 0.28], [0.2, 0.28], [0.24, 0], [0.36, 0], [0.38, 0.5], [0.62, 0.55], [0.62, 0.72], [0.42, 0.88], [0.34, 0.98], [0.28, 0.84], [0.22, 0.6], [-0.36, 0.6], [-0.58, 0.86], [-0.62, 0.8], [-0.44, 0.5]], 0.45, 3.35);
    gate(0.2, 3.62, 0.2, 2.9);
    gate(1.05, 4, 1.35, 4);
    gate(0.5, 4.35, 0.5, 5.2);
    // Fahrrad: zwei Räder, ein Rahmen, der Lenker fehlt
    for (const x of [2.05, 3.45]) {
      hoop(g, 0.42, 0.05, x, 3.42, 0, c, DRY);
      for (let i = 0; i < 3; i++) g.box(0.035, 0.8, 0.03, x, 3.02, 0, c, { snow: 0, rz: i * 1.047 });
    }
    for (const [a, q] of [[[2.05, 3.42], [2.5, 3.95]], [[2.5, 3.95], [3.2, 3.95]], [[3.2, 3.95], [2.7, 3.38]], [[2.7, 3.38], [2.05, 3.42]], [[2.7, 3.38], [2.45, 4.1]], [[3.45, 3.42], [3.15, 4.12]]] as const) g.beam([...a, 0], [...q, 0], 0.045, c, DRY);
    gate(2.05, 3, 2.05, 2.9);
    gate(3.45, 3, 3.45, 2.9);
    gate(3.15, 4.15, 3.15, 5.2);
    // Leere Form in Gestalt eines Landvermessers: Mütze, Mantel, Stiefel. Nur die Angüsse stehen noch.
    g.add(slab(rect(-2.8, 1.52, 2.5, 2.2), 0.07, [[
      [-3.12, 0.6], [-2.86, 0.6], [-2.84, 0.9], [-2.76, 0.9], [-2.74, 0.6], [-2.48, 0.6], [-2.52, 0.95], [-2.4, 1.0], [-2.5, 1.45], [-2.18, 1.2], [-2.08, 1.32], [-2.5, 1.78], [-2.62, 1.84], [-2.54, 2.0], [-2.58, 2.16], [-2.46, 2.18], [-2.48, 2.26], [-2.62, 2.28], [-2.66, 2.44], [-2.94, 2.44], [-2.98, 2.28], [-3.12, 2.26], [-3.14, 2.18], [-3.02, 2.16], [-3.06, 2.0], [-2.98, 1.84], [-3.1, 1.78], [-3.52, 1.32], [-3.42, 1.2], [-3.1, 1.45], [-3.2, 1.0], [-3.08, 0.95],
    ]]), 0, 0, -0.035, 1, 1, 1, C.rahmen, DRY);
    // Bank und Kaffeekanne
    flat([[-0.8, 0], [-0.68, 0], [-0.66, 0.36], [0.66, 0.36], [0.68, 0], [0.8, 0], [0.8, 0.5], [0.76, 0.98], [-0.76, 0.98], [-0.8, 0.5]], 0, 0.75, [[[-0.62, 0.6], [0.62, 0.6], [0.62, 0.7], [-0.62, 0.7]]]);
    gate(0, 1.73, 0, 2.75);
    gate(-0.8, 1.2, -1.4, 1.2);
    gate(0.8, 1.2, 1.35, 1.2);
    // Tür, Schornstein und ein Fenster, das hier niemandem fehlt
    flat(rect(0, 0.75, 0.75, 1.5), 2, 0.85, [circle(0.13, 0.05, 1.1, 10)]);
    gate(2, 2.35, 2, 2.75);
    gate(1.35, 1.4, 1.65, 1.4);
    flat(rect(0, 0.5, 0.9, 1), 3.35, 1.1, [rect(-0.2, 0.26, 0.3, 0.34), rect(0.2, 0.26, 0.3, 0.34), rect(-0.2, 0.72, 0.3, 0.34), rect(0.2, 0.72, 0.3, 0.34)]);
    gate(3.35, 2.1, 3.35, 2.75);
    gate(3.8, 1.6, 4.2, 1.6);
    // Teilenummern auf Fähnchen
    [[-3.75, 4.75, '1'], [-0.2, 4.75, '2'], [3.8, 4.75, '3'], [-3.95, 2.55, '4'], [0.95, 2.45, '5'], [2.65, 1.95, '6']].forEach(([x, y, t]) => {
      const X = x as number, Y = y as number;
      g.box(0.36, 0.34, 0.06, X, Y - 0.12, 0, C.rahmen, DRY);
      write(g, t as string, X, Y - 0.05, 0.2, { sheet: board(0.046), w: 0.032 });
    });
    // Abgezwickte Reste und der Seitenschneider
    for (let i = 0; i < 9; i++) g.box(0.07, 0.06, 0.18 + (i % 3) * 0.06, -3.6 + ((i * 37) % 23) * 0.09, 0.01, 0.5 + ((i * 17) % 11) * 0.07, C.rahmen, { snow: 0, ry: i * 1.3 });
    g.at(0.9, 0.06, 1, 0.5, () => {
      for (const s of [-1, 1]) {
        g.beam([s * 0.06, 0.05, 0], [s * 0.3, 0.05, 0.62], 0.06, WARE.band, DRY);
        g.beam([s * 0.3, 0.05, 0.6], [s * 0.24, 0.05, 1.05], 0.055, WARE.band, DRY);
        g.cone(0.1, 0.42, s * 0.05, 0.05, -0.02, C.stahl, { snow: 0, rx: -HALF, sx: 0.8 }, 6);
      }
      g.cyl(0.1, 0.1, 0.1, 0, 0.02, 0, C.eisen, DRY, 9);
    });
    for (const x of [-4.2, 4.2]) g.at(x * 0.86, 5.05, 0.02, HALF, () => peg(g, 0.7));
  },
  parts: [], pose: still, lamps: [], windows: [], signs: [], smokes: [],
};

import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import { RAND } from '../../../sim/loeschen/kerzenloescher.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, lathe, matchstick, pen, windowAt, type Model, type P2, type V3 } from '../kit.ts';

/** Feuerwache Schwefelhöhe: Wachturm unter einem Kerzenlöscher, eine Glocke, ein Eimer. */
const DECK = 10, FOOT = 2.75, HEAD = 1.95, CAB = 1.45;
const RED = 0xb52c25, BLANK = { snow: 0.12, glow: 0.09 };
/** Oben am Mast sitzt die Schere, am Stiel des Kerzenlöschers hört sie auf. */
export const MAST: V3 = [2.25, 18.5, 2.25];
/** Glieder der Schere und wie lang ihre Stäbe sind */
export const GLIEDER = 9, STAB = 1.95;
/** Ein Stab der Schere, um seine Mitte gezeichnet */
export const stab = (g: Geo): void => void g.box(STAB, 0.13, 0.05, 0, -0.065, 0, C.messing, { snow: 0, glow: 0.06 }).cyl(0.07, 0.07, 0.14, 0, -0.07, 0, C.eisen, { snow: 0, rx: Math.PI / 2 }, 7);
const BELL: V3 = [4.35, 15.55, 0];
/** Vom Lager der Glocke bis unter den Klöppel, und von dort bis kniehoch über den Boden */
const KLÖPPEL = 1.6, SEIL = 13.6;
export const EIMER: V3 = [6.55, 1.62, 1.86];
const leg = (y: number): number => FOOT + ((HEAD - FOOT) * y) / DECK;

export type FeuerwacheState = { /** Ausschlag der Glocke in rad */ readonly bell?: number; /** false: Löschke hat ihn dabei */ readonly bucket?: boolean; readonly sway?: number; /** Um so viel ist das Seil gerade heruntergezogen */ readonly zug?: number; /** So weit ist der Kerzenlöscher von seinem Platz fort, und wie er pendelt */ readonly fort?: { readonly x: number; readonly y: number; readonly z: number; readonly rx?: number; readonly rz?: number } };

export const feuerwache: Model<FeuerwacheState> = {
  name: 'Feuerwache Schwefelhöhe',
  area: { x0: -8.6, x1: 9.2, z0: -3.2, z1: 4.4, top: 20 },
  base: (g) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      matchstick(g, [x * leg(-0.2), -0.2, z * leg(-0.2)], [x * leg(DECK + 1.15), DECK + 1.15, z * leg(DECK + 1.15)], 0.4, { snow: 0.1, glow: 0.05, fine: 9 });
      g.box(0.95, 0.5, 0.95, x * FOOT, -0.15, z * FOOT, C.stein);
    }
    for (let k = 0; k < 4; k++) {
      const y0 = 0.4 + k * 2.4, y1 = y0 + 2.4, a = leg(y0), b = leg(y1);
      for (const s of [-1, 1]) {
        g.beam([-a, y0, s * a], [b, y1, s * b], 0.075, C.brett, DRY);
        g.beam([a, y0, s * a], [-b, y1, s * b], 0.075, C.brett, DRY);
        g.beam([s * a, y0, -a], [s * b, y1, b], 0.075, C.brett, DRY);
        g.beam([s * a, y0, a], [s * b, y1, -b], 0.075, C.brett, DRY);
        g.box(2 * b, 0.16, 0.16, 0, y1 - 0.08, s * b, C.brett, { snow: 0.6 });
        g.box(0.16, 0.16, 2 * b, s * b, y1 - 0.08, 0, C.brett, { snow: 0.6 });
      }
    }
    // Kanzel
    g.box(5, 0.24, 5, 0, DECK, 0, C.brettDunkel);
    g.box(2 * CAB, 2.5, 2 * CAB, 0, DECK + 0.24, 0, RED, { snow: 0, glow: 0.1 });
    g.box(2 * CAB + 0.1, 0.3, 2 * CAB + 0.1, 0, DECK + 0.5, 0, WARE.mehl, { snow: 0, glow: 0.1 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.2, 2.5, 0.2, x * CAB, DECK + 0.24, z * CAB, WARE.mehl, { snow: 0, glow: 0.08 });
    for (const s of [-1, 1]) {
      g.box(4.9, 0.1, 0.1, 0, DECK + 1.1, s * 2.4, C.span);
      g.box(0.1, 0.1, 4.9, s * 2.4, DECK + 1.1, 0, C.span);
    }
    // Unter dem Dach ist nur ein Deckel: Der Kerzenlöscher liegt lose darauf. Man kann nie wissen.
    g.cyl(2.2, 2.2, 0.1, 0, RAND + 0.25, 0, 0x7c5a26, DRY, 24);
    // Der Mast für die Schere, an der er hinausfährt
    g.cyl(0.13, 0.17, MAST[1] + 1 - DECK, MAST[0], DECK + 0.2, MAST[2], RED, { snow: 0, glow: 0.1 }, 9).ball(0.24, MAST[0], MAST[1] + 1.25, MAST[2], C.messing, BLANK, 10);
    // Der Arm der Glocke steht neben dem Dach.
    const c = new THREE.CatmullRomCurve3([[2.4, 10.1, 0], [2.95, 11.6, 0], [3.05, 14.4, 0], [3.4, 16.1, 0], [3.95, 16.6, 0], [4.35, 16.35, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    g.add(new THREE.TubeGeometry(c, 18, 0.13, 7).toNonIndexed(), 0, 0, 0, 1, 1, 1, C.messing, BLANK);
    g.torus(0.4, 0.1, BELL[0], 15.95, 0, C.messing, BLANK);

    // Wachhäuschen
    g.at(-6, 0, 0, 0, () => {
      g.box(4.7, 0.4, 5, 0, -0.18, 0, C.stein);
      g.box(4.4, 2.7, 4.6, 0, 0.1, 0, RED, DRY);
      for (const y of [1.9, 2.66]) g.box(4.5, 0.16, 4.7, 0, y, 0, WARE.mehl, DRY);
      g.roof(5.4, 1.9, 5.2, 0, 2.8, 0, 0x4c5560, { ry: Math.PI / 2, snow: 0 });
      g.roof(5.2, 1.88, 4.9, 0, 2.98, 0, C.schnee, { ry: Math.PI / 2 });
      g.roof(5.5, 1.66, 4.55, 0, 2.78, 0, RED, { ry: Math.PI / 2, snow: 0 });
      g.box(2.6, 1.8, 0.1, 0, 0.1, 2.31, WARE.mehl, DRY);
      g.box(1.1, 1.62, 0.1, -0.58, 0.12, 2.35, 0x7a1f1b, DRY);
      g.box(1.1, 1.62, 0.1, 0.58, 0.12, 2.35, 0x7a1f1b, DRY);
    });
    // Hakenwand mit Schutzdach
    g.box(3.9, 2.1, 0.14, 6.4, 0, 1.4, C.brett, DRY);
    for (const s of [-1, 1]) g.box(0.2, 2.5, 0.2, 6.4 + s * 1.95, -0.1, 1.4, C.balken, DRY);
    g.box(4.5, 0.12, 1.5, 6.4, 2.42, 1.75, RED, { rx: 0.24, snow: 0 });
    g.box(4.4, 0.14, 1.4, 6.4, 2.54, 1.72, C.schnee, { rx: 0.24 });
  },
  detail: (g) => {
    // Treppen im Turm, abwechselnd hinten und vorn
    for (let k = 0; k < 4; k++) {
      const y0 = 0.1 + k * 2.4, s = k % 2 ? 1 : -1, w = leg(y0 + 2.4) - 0.45, z = s * (leg(y0 + 1.2) - 0.75), dir = k % 2 ? -1 : 1;
      for (let i = 0; i < 9; i++) g.box(0.34, 0.06, 0.7, dir * (-w + (i / 8) * 2 * w), y0 + 0.2 + i * 0.27, z, C.span, { snow: 0.4 });
      for (const q of [-0.36, 0.36]) g.beam([-dir * w, y0 + 0.1, z + q], [dir * w, y0 + 2.34, z + q], 0.05, C.balken, DRY);
      if (k < 3) g.box(0.6, 0.08, 2 * leg(y0 + 2.4) - 1, dir * (w - 0.05), y0 + 2.355, 0, C.brettDunkel, { snow: 0.4 });
    }
    // Rutschstange mit Matte
    g.cyl(0.06, 0.06, DECK, 0, 0, 0, C.messing, DRY, 8);
    g.cyl(0.9, 0.9, 0.22, 0, 0, 0, WARE.papier, { snow: 0.1 }, 16);
    // Geländer, Fensterrahmen, Tür
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
      g.box(0.07, 0.99, 0.07, i * 0.8, DECK + 0.2, s * 2.4, C.spanDunkel, { snow: 0.3 });
      if (Math.abs(i) < 3) g.box(0.07, 0.99, 0.07, s * 2.4, DECK + 0.2, i * 0.8, C.spanDunkel, { snow: 0.3 });
    }
    for (let k = 0; k < 4; k++)
      g.at(0, 0, 0, (k * Math.PI) / 2, () => {
        for (const y of [DECK + 1.17, DECK + 2.36]) g.box(2.3, 0.1, 0.12, 0, y, CAB + 0.05, WARE.mehl, DRY);
        for (const s of [-1, 1]) g.box(0.1, 1.2, 0.12, s * 1.12, DECK + 1.2, CAB + 0.05, WARE.mehl, DRY);
      });
    // Fernrohr, Fähnchen, Nachtlicht (Glühbirne unter Glas unter Gitter)
    g.beam([-1.9, DECK + 0.2, 1.9], [-1.9, DECK + 1.5, 1.9], 0.05, C.eisen, DRY);
    g.beam([-1.7, DECK + 1.45, 1.6], [-2.15, DECK + 1.62, 2.4], 0.11, C.messing, DRY);
    g.cyl(0.2, 0.2, 0.34, 1.95, DECK + 0.24, 1.95, C.eisen, DRY, 8);
    g.ball(0.17, 1.95, DECK + 0.72, 1.95, C.warm, { glow: 2.4, snow: 0 }, 9);
    for (let i = 0; i < 6; i++) g.box(0.02, 0.42, 0.02, 1.95 + Math.cos((i / 6) * TAU) * 0.2, DECK + 0.55, 1.95 + Math.sin((i / 6) * TAU) * 0.2, C.eisen, DRY);
    // Sicherungskasten am anderen Turmbein, dort steht Löschke bei Stromausfall (life.ts der Region)
    g.at(-FOOT, 0, FOOT + 0.27, 0, () => {
      g.box(0.44, 0.6, 0.16, 0, 0.95, 0, C.eisen, { snow: 0.5 });
      g.box(0.36, 0.5, 0.03, 0, 1, 0.09, WARE.papier, DRY);
      g.box(0.09, 0.2, 0.02, 0.03, 1.22, 0.11, C.kopf, { rz: -0.5, snow: 0 });
      g.box(0.09, 0.2, 0.02, -0.03, 1.08, 0.11, C.kopf, { rz: -0.5, snow: 0 });
      g.box(0.04, 1, 0.04, 0, 1.5, -0.03, C.eisen, DRY);
    });
    // Thermometer am Turmbein: vier Striche sind schon Alarm
    g.at(FOOT - 0.32, 0, FOOT + 0.32, 0, () => {
      g.box(0.5, 2.2, 0.06, 0, 1.2, 0, C.papier, { snow: 0.3 });
      g.box(0.09, 1.35, 0.03, 0, 1.75, 0.04, 0xd4dde2, DRY);
      g.box(0.1, 0.42, 0.04, 0, 1.6, 0.045, C.kopf, DRY);
      g.ball(0.14, 0, 1.5, 0.05, C.kopf, { snow: 0, sz: 0.5 }, 9);
      for (let i = 0; i < 6; i++) g.box(0.12, 0.025, 0.02, 0.16, 2 + i * 0.19, 0.04, i < 1 ? WARE.papier : C.kopf, DRY);
    });

    // Haken: sieben leer, einer beschäftigt
    for (let i = 0; i < 8; i++) {
      const x = 4.85 + i * 0.44 + (i > 3 ? 0.02 : 0);
      g.beam([x, 1.66, 1.46], [x, 1.62, 1.84], 0.025, C.eisen, DRY);
      g.beam([x, 1.62, 1.84], [x, 1.72, 1.9], 0.025, C.eisen, DRY);
      g.at(x, 1.92, 1.48, 0, () => {
        g.box(0.3, 0.3, 0.02, 0, -0.15, 0, C.papier, DRY);
        const p = pen(g, { snow: 0, step: 0.01 }), on = Math.abs(x - EIMER[0]) < 0.1, c = on ? WARE.band : 0xc9bda4;
        p.poly([[-0.08, -0.1], [0.08, -0.1], [0.11, 0.05], [-0.11, 0.05]], c, 2);
        p.ring(0.1, 0.08, 0, 0.05, c, 1.5);
      });
    }
    g.ball(0.09, 6.4, 2.3, 2.2, C.warm, { glow: 2.6, snow: 0 }, 7);
    g.beam([6.4, 2.45, 1.8], [6.4, 2.36, 2.2], 0.02, C.eisen, DRY);
    for (const s of [-1, 1]) g.box(0.1, 0.8, 0.1, EIMER[0] + s * 0.62, 0, 2.7, C.messing);
    g.beam([EIMER[0] - 0.62, 0.74, 2.7], [EIMER[0] + 0.62, 0.74, 2.7], 0.03, WARE.band, DRY);

    // Schneebälle, griffbereit gestapelt; Sandkiste mit Pfötchen
    for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let k = 0; k < 4 - l; k++) g.ball(0.2, -1.6 + (i - (3 - l) / 2) * 0.38, 0.16 + l * 0.29, 3.6 + (k - (3 - l) / 2) * 0.38, 0xf2f6fb, {}, 7);
    g.box(1.7, 0.5, 1.2, 8.3, 0, 3.5, RED, { snow: 0 });
    g.box(1.5, 0.04, 1, 8.3, 0.48, 3.5, 0xd9b36c, { snow: 0.1 });
    for (let i = 0; i < 4; i++) g.at(7.8 + i * 0.3, 0.525, 3.35 + (i % 2) * 0.2, 0.4, () => {
      g.cyl(0.05, 0.05, 0.01, 0, 0, 0, 0x8a6a34, DRY, 7);
      for (const s of [-0.05, 0, 0.05]) g.cyl(0.02, 0.02, 0.01, s, 0, -0.08 + Math.abs(s) * 0.5, 0x8a6a34, DRY, 5);
    });
    // Häuschen: Torbild Tropfen, Klinken, Fensterbretter, Lampe, Stiefel
    g.at(-6, 0, 0, 0, () => {
      for (const s of [-1, 1]) g.box(0.06, 0.3, 0.06, s * 0.13, 0.85, 2.44, C.messing, DRY);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.box(0.95, 0.06, 0.03, s * 0.58, 0.4 + i * 0.95, 2.41, 0x5a1512, DRY);
      g.at(0, 3.5, 2.755, 0, () => {
        const p = pen(g, DRY);
        p.disc(0.6, 0, 0, C.papier, 1, 24);
        p.poly([[0, 0.5], ...Array.from({ length: 13 }, (_, i): P2 => [Math.cos(0.35 - (i / 12) * 3.84) * 0.3, -0.1 + Math.sin(0.35 - (i / 12) * 3.84) * 0.3])], WARE.papier, 2);
      });
      for (const x of [-1.75, 1.75]) {
        g.beam([x, 1.78, 2.33], [x, 1.74, 2.6], 0.025, C.eisen, DRY);
        g.cone(0.22, 0.16, x, 1.6, 2.6, C.eisen, DRY, 10);
        g.ball(0.09, x, 1.6, 2.6, C.warm, { glow: 2.6, snow: 0 }, 7);
      }
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) g.cone(0.045, -0.15 - ((i * 5) % 4) * 0.07, s * 2.5, 2.84, -2.3 + i * 0.57, 0xcfe3f2, DRY, 5);
      g.box(1.1, 0.35, 0.4, 1.6, 0.05, 2.6, C.span);
      for (const x of [1.35, 1.6]) g.box(0.16, 0.34, 0.2, x, 0.4, 2.6, 0x2a2f33, { snow: 0.2 });
      // Briefkasten: jede Woche ein Brief an den Glutwinkel
      g.box(0.1, 1, 0.1, -1.9, 0, 3.2, C.balken);
      g.box(0.5, 0.34, 0.34, -1.9, 0.95, 3.2, WARE.holz);
      g.box(0.3, 0.2, 0.02, -1.86, 1.12, 3.38, WARE.mehl, { rz: 0.15, snow: 0 });
    });
  },
  parts: [
    {
      name: 'löscher', at: [0, RAND, 0],
      draw: (g) => {
        g.add(lathe([[2.4, 0.06], [2.5, 0], [2.62, 0.08], [2.42, 0.45], [1.95, 1.25], [1.35, 2.25], [0.72, 3.05], [0, 3.45]], 24), 0, 0, 0, 1, 1, 1, C.messing, BLANK);
        // Innen ist er schwarz vom vielen Üben.
        g.add(lathe([[0, 3.3], [0.66, 2.95], [1.29, 2.15], [1.88, 1.18], [2.4, 0.06]], 24), 0, 0, 0, 1, 1, 1, 0x3a2a1c, DRY);
        g.cyl(0.1, 0.16, 3.65, 0, 3.35, 0, C.messing, BLANK, 9).ball(0.2, 0, 7.1, 0, C.messing, BLANK, 10);
        for (let i = 0; i < 24; i++) g.cone(0.05, -0.2 - ((i * 7) % 4) * 0.09, Math.sin((i / 24) * TAU) * 2.5, 0.04, Math.cos((i / 24) * TAU) * 2.5, 0xcfe3f2, DRY, 5);
      },
    },
    {
      name: 'glocke', at: BELL,
      draw: (g) => {
        const o = { snow: 0, glow: -0.07 };
        g.torus(0.13, 0.04, 0, -0.08, 0, C.eisen, { snow: 0, ry: Math.PI / 2 });
        g.add(lathe([[0.62, -1.32], [0.74, -1.36], [0.6, -1.1], [0.44, -0.7], [0.36, -0.42], [0.2, -0.24], [0, -0.2]], 16), 0, 0, 0, 1, 1, 1, 0xe2b64c, o);
        g.add(lathe([[0, -0.3], [0.3, -0.45], [0.38, -0.72], [0.66, -1.34]], 16), 0, 0, 0, 1, 1, 1, 0x6a4c1c, o);
        g.beam([0, -0.4, 0], [0, -1.35, 0], 0.03, C.eisen, DRY);
        // Der Klöppel trägt Wolle, damit es keine Funken gibt.
        g.ball(0.2, 0, -1.42, 0, WARE.papier, { snow: 0, glow: -0.04 }, 9);
        g.torus(0.19, 0.03, 0, -1.42, 0, WARE.mehl, { rx: 1.2, snow: 0 });
      },
    },
    {
      // Hängt am Klöppel und reicht bis in Löschkes Hände. Eigenes Teil: Mit der Glocke gedreht, schlüge das Ende meterweit aus.
      name: 'seil', at: [BELL[0], BELL[1] - KLÖPPEL, 0],
      draw: (g) => {
        g.beam([0, 0, 0], [0, -SEIL, 0], 0.022, C.papier, DRY);
        g.cyl(0.05, 0.05, 0.5, 0, 0.55 - SEIL, 0, WARE.band, DRY, 8);
        // Die Quaste schaut über die Hakenwand. Messing heißt: Zieh mich.
        g.ball(0.3, 0, 3.8 - SEIL, 0, WARE.band, DRY, 12).cone(0.3, 0.75, 0, 2.9 - SEIL, 0, WARE.mehl, DRY, 12).torus(0.27, 0.06, 0, 3.61 - SEIL, 0, C.messing, { rx: Math.PI / 2, snow: 0 });
        g.cyl(0.085, 0.085, 0.07, 0, 0.5 - SEIL, 0, C.eisen, DRY, 10);
        g.ball(0.12, 0, -SEIL, 0, C.messing, DRY, 9);
      },
    },
    {
      name: 'eimer', at: EIMER,
      draw: (g) => {
        for (let i = 0; i < 6; i++) {
          const p = (t: number): V3 => [Math.cos((t / 6) * Math.PI) * 0.23, -0.27 + Math.sin((t / 6) * Math.PI) * 0.27, 0];
          g.beam(p(i), p(i + 1), 0.016, C.eisen, DRY);
        }
        g.add(lathe([[0, -0.72], [0.18, -0.72], [0.25, -0.24], [0.27, -0.22], [0.25, -0.2]], 14), 0, 0, 0, 1, 1, 1, WARE.band, { snow: 0, glow: -0.05 });
        g.cyl(0.226, 0.226, 0.02, 0, -0.35, 0, 0xd8ecf6, DRY, 14);
        g.add(lathe([[0.213, -0.54], [0.24, -0.4]], 14), 0, 0, 0, 1.03, 1, 1.03, WARE.mehl, DRY);
      },
    },
  ],
  pose: ({ bell = 0, bucket = true, sway = 0, zug = 0, fort }) => ({ ...(fort && { löscher: fort }), glocke: { rz: bell },
    // Oben folgt es dem Klöppel, unten bleibt es über seinem Platz und geht auf und ab.
    seil: { x: KLÖPPEL * Math.sin(bell), y: KLÖPPEL * (1 - Math.cos(bell)) - zug, rz: -Math.asin((KLÖPPEL * Math.sin(bell)) / SEIL) },
    eimer: { rz: sway, show: bucket } }),
  lamps: [{ x: 6.4, y: 2.3, z: 2.8, r: 4.5, color: C.warm, power: 0.9 }, { x: -6, y: 1.6, z: 4, r: 5, color: C.warm, power: 0.8 }, { x: 0, y: 10.7, z: 0, r: 5, color: C.warm, power: 0.5 }],
  windows: [
    ...[0, 1, 2, 3].map((k) => windowAt(Math.sin((k * Math.PI) / 2) * (CAB + 0.06), DECK + 1.77, Math.cos((k * Math.PI) / 2) * (CAB + 0.06), (k * Math.PI) / 2, 2.1, 1.1, k ? KIND.pflanze : KIND.leser)),
    ...[-1.1, 1.1].map((z) => windowAt(-8.24, 1.25, z, -Math.PI / 2, 0.9, 0.9, KIND.regal)),
    windowAt(-6, 1.25, -2.34, Math.PI, 1.2, 0.9, KIND.katze),
  ],
  signs: [{ text: 'Schwefelhöhe', w: 2.5, h: 0.36, o: { bg: '#7a1f1b', px: 120 }, at: [-6, 2.28, 2.4], ry: 0 }],
  smokes: [],
};

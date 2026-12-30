import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bild, dreh, kreis, kronkorken, leuchtdiode, pfötchen, windowAt, zug, type P2 } from './kit.ts';
import { AUSGUCK, KORB as BODEN, ROHR as OKULAR, stufe } from './lage.ts';

/**
 * Schnurrs Ausguck: Ein Phasenprüfer steckt in einem Flaschenkorken, auf halber Höhe sitzt ein Kronkorken als Mastkorb.
 * Der Griff leuchtet, solange Strom da ist. Nach einem Katzenbesuch sieht man also von überall, wie es ausging.
 * Schauseite ist die Katzenseite.
 */
const KORK = { r: 2.25, h: 3.5 }, KORB = BODEN - 0.12, KR = 3.1, GRIFF = 11.6, SPITZE = 17.6;
const ROHR = [OKULAR[0], BODEN + 0.92, OKULAR[1]] as const, GLOCKE = [2.95, BODEN + 2.02, -1.5] as const, FAHNE = [-2.55, BODEN + 0.35, 1.5] as const;

/** Ohren und Augen schauen dorthin, von wo man die Warte bei der Ankunft sieht, nicht zur Katzenseite. */
const NACH_VORN = -AUSGUCK.ry;

export type AusguckState = { /** false: Die Katze hat es ausgeschaltet. */ readonly licht: boolean; /** Drehung und Neigung des Fernrohrs */ readonly blick: readonly [ry: number, rx: number]; /** Ausschlag der Glocke −1…1 */ readonly läuten: number; /** 0 eingerollt … 1 oben */ readonly fahne: number; /** Schwenk −1…1 */ readonly winken: number; /** Katzenalarm: Der Turm bekommt Ohren und macht große Augen, 0…1 */ readonly alarm: number };

const sechseck = (r: number, k = 0.13): P2[] => Array.from({ length: 12 }, (_, i) => {
  const a = (Math.floor(i / 2) / 6) * TAU + (i % 2 ? 1 : -1) * k;
  return [Math.cos(a) * r, Math.sin(a) * r];
});
function griff(g: Geo, r: number, y0: number, y1: number, farbe: number, glow: number): void {
  const p = sechseck(r), n = p.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = p[i]!, [bx, bz] = p[(i + 1) % n]!, l = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    g.box(l + 0.02, y1 - y0, 0.1, mx * 0.96, y0, mz * 0.96, farbe, { ry: Math.atan2(mx, mz), snow: 0.05, glow });
  }
}

export const ausguck: Model<AusguckState> = {
  name: 'Ausguck der Katzenwarte',
  area: { x0: -3.6, x1: 3.9, z0: -3.6, z1: 4.6, top: SPITZE + 0.9 },
  base: (g) => {
    // Korken
    g.add(dreh([[KORK.r - 0.16, -0.3], [KORK.r, 0.12], [KORK.r + 0.05, KORK.h * 0.5], [KORK.r, KORK.h - 0.12], [KORK.r - 0.14, KORK.h], [0, KORK.h]], 26), 0, 0, 0, 1, 1, 1, C.kork, { snow: 0.8 });
    // Klinge, Schaft, Isolierung
    g.add(dreh([[0.62, 0], [0.62, 0.5], [0.3, 1.7]], 4), 0, KORK.h - 0.05, 0, 1.15, 1, 0.3, C.stahl, DRY);
    g.cyl(0.24, 0.24, 1.6, 0, KORK.h + 1.4, 0, C.stahl, DRY, 12);
    g.cyl(0.36, 0.36, KORB - KORK.h - 2.2, 0, KORK.h + 2.2, 0, C.rot, DRY, 14);
    g.cyl(0.36, 0.36, GRIFF - KORB, 0, KORB, 0, C.rot, DRY, 14);
    kronkorken(g, KR, 1.02, 0, KORB, 0, 0xc23a30, 0xe9dcc0);
    // Griff
    g.add(dreh([[0.4, 0], [0.78, 0.1], [0.84, 0.35], [1.12, 0.6], [1.12, 0.66]], 18), 0, GRIFF - 0.62, 0, 1, 1, 1, 0x23292e, DRY);
    griff(g, 1.12, GRIFF, SPITZE - 1.1, 0xe08a2c, 0.42);
    g.cyl(0.5, 0.5, SPITZE - GRIFF - 1.3, 0, GRIFF + 0.1, 0, 0xffa24a, { snow: 0, glow: 1.4 }, 10);
    g.add(dreh([[1.14, 0], [1.14, 0.3], [0.98, 0.62], [0.62, 0.86], [0.62, 1.05], [0, 1.1]], 18), 0, SPITZE - 1.1, 0, 1, 1, 1, C.stahl, { snow: 0.9 });
    // Klemmbügel am Griff
    zug(g, [[0, SPITZE - 0.7, -0.7], [0, SPITZE - 0.75, -1.5], [0, SPITZE - 1.2, -1.62], [0, GRIFF + 1.6, -1.42], [0, GRIFF + 1.3, -1.55]], 0.13, C.stahl);
    // Vordach der Wachstube
    g.box(1.7, 0.12, 0.8, 0, 2.28, KORK.r + 0.28, C.rot, { rx: 0.22, snow: 1 });
  },
  detail: (g) => {
    const rng = makeRng(71);
    // Korkporen
    for (let i = 0; i < 46; i++) {
      const a = rng() * TAU, y = 0.25 + rng() * 3, r = KORK.r + 0.035;
      if (Math.abs(Math.sin(a) - 1) < 0.12 && y < 2.4) continue;
      g.ball(0.05 + rng() * 0.08, Math.cos(a) * r, y, Math.sin(a) * r, C.korkDunkel, { sx: 1 + rng(), sy: 0.6, ry: -a + Math.PI / 2, sz: 0.35, snow: 0 }, 5);
    }
    // Tür, Fensterrahmen, Klinke, Fußmatte mit Pfote
    const F = KORK.r + 0.02;
    g.box(1.24, 2.02, 0.16, 0, 0, F - 0.06, C.holzDunkel, DRY);
    g.box(1.02, 1.88, 0.1, 0, 0.02, F + 0.04, 0x2f5a6b, DRY);
    for (const s of [-1, 1]) g.box(0.06, 1.7, 0.04, s * 0.24, 0.1, F + 0.09, 0x24485a, DRY);
    g.ball(0.055, 0.38, 0.92, F + 0.13, C.messing, DRY, 7);
    pfötchen(g, 0, 1.45, F + 0.125, 0.17, C.creme);
    g.box(1.3, 0.05, 0.8, 0, 0, F + 0.75, 0x8a6b48, { snow: 0.1 });
    for (const a of [0.72, Math.PI - 0.72]) g.at(Math.cos(a) * F, 1.4, Math.sin(a) * F, Math.PI / 2 - a, () => {
      for (const s of [-1, 1]) {
        g.box(0.08, 0.86, 0.12, s * 0.38, -0.43, 0, C.holzDunkel, DRY);
        g.box(0.84, 0.08, 0.16, 0, s * 0.4 - 0.04, 0.02, C.holzDunkel, { snow: s < 0 ? 1 : 0 });
      }
    });
    // Ofenrohr: Trinkhalm mit Knick
    const halm: [number, number, number][] = [[-1.25, KORK.h - 0.1, -1.05], [-1.25, KORK.h + 1.15, -1.05], [-1.5, KORK.h + 1.4, -1.2], [-1.85, KORK.h + 1.62, -1.4]];
    zug(g, halm, 0.17, C.creme);
    for (let i = 0; i < 5; i++) g.torus(0.17, 0.035, -1.25, KORK.h + 0.1 + i * 0.24, -1.05, C.rot, { rx: Math.PI / 2 + 0.25, snow: 0 });
    // Treppe: Stecknadeln, in einer Schraube in den Kork gesteckt
    const köpfe = [C.rot, C.blau, 0xf0b93a, 0x3f9a62, C.creme, 0xef9fb0];
    for (let i = 0; i < 15; i++) {
      const [a, y] = stufe(i), r1 = KORK.r + 0.95;
      g.beam([Math.cos(a) * (KORK.r - 0.1), y, Math.sin(a) * (KORK.r - 0.1)], [Math.cos(a) * r1, y, Math.sin(a) * r1], 0.05, C.stahl, { snow: 0.2 });
      g.ball(0.13, Math.cos(a) * r1, y, Math.sin(a) * r1, köpfe[i % 6]!, { snow: 0.2 }, 9);
    }
    // Leiter: Heftklammern hintereinander am Schaft
    for (let i = 0; i < 17; i++) {
      const y = KORK.h + 0.35 + i * 0.3;
      zug(g, [[-0.27, y, -0.12], [-0.27, y, -0.66], [0.27, y, -0.66], [0.27, y, -0.12]], 0.028, C.stahl);
    }
    g.box(0.8, 0.03, 0.62, 0, BODEN - 0.005, -0.72, C.schwarz, DRY);
    g.box(0.82, 0.06, 0.64, 0, BODEN + 0.3, -1.12, C.holz, { rx: -1.35, snow: 0.2 });
    // Geländer: ein roter Faden durch die Zacken, Pfosten aus Stiften
    const pf = 14, um = (i: number, y: number): [number, number, number] => [Math.cos((i / pf) * TAU) * (KR + 0.05), BODEN + y, Math.sin((i / pf) * TAU) * (KR + 0.05)];
    for (let i = 0; i < pf; i++) {
      g.beam(um(i, 0.6), um(i, 1.42), 0.045, C.stahl, { snow: 0.2 });
      g.ball(0.075, ...um(i, 1.45), C.messing, { snow: 0.3 }, 7);
      g.beam(um(i, 1.36), um(i + 1, 1.36), 0.035, C.rot, { snow: 0.2 });
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      g.cone(0.055, -0.16 - ((i * 7) % 5) * 0.08, Math.cos(a) * (KR - 0.42), KORB - 0.05, Math.sin(a) * (KR - 0.42), 0xcfe3f2, DRY, 5);
    }
    // Papierschirmchen über dem Stuhl
    g.beam([-2.2, BODEN, -1.05], [-2.05, BODEN + 2.75, -0.95], 0.045, 0xd9b77a, DRY);
    g.at(-2.05, BODEN + 2.2, -0.95, 0, () => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, c = [C.rot, C.creme][i % 2]!;
        g.add(keil(a, b), 0, 0, 0, 1.5, 0.55, 1.5, c, { snow: 0.35 });
        g.beam([0, 0.5, 0], [Math.cos(a) * 1.47, 0.0, Math.sin(a) * 1.47], 0.018, 0xb98a4c, DRY);
      }
    });
    // Stuhl: Garnrolle mit Kissen; daneben Kanne, Becher, Decke
    g.cyl(0.36, 0.36, 0.08, -1.95, BODEN, -0.35, C.holz, DRY, 12);
    g.cyl(0.22, 0.22, 0.34, -1.95, BODEN + 0.06, -0.35, C.blau, DRY, 12);
    g.cyl(0.36, 0.36, 0.08, -1.95, BODEN + 0.38, -0.35, C.holz, DRY, 12);
    g.ball(0.36, -1.95, BODEN + 0.5, -0.35, 0xb5506a, { sy: 0.32, snow: 0 }, 12);
    g.cyl(0.2, 0.2, 0.44, -1.35, BODEN, -1.55, 0x3f9a62, DRY, 12);
    g.cyl(0.13, 0.17, 0.12, -1.35, BODEN + 0.44, -1.55, C.stahl, DRY, 12);
    g.cyl(0.1, 0.08, 0.17, -1.0, BODEN, -1.75, C.creme, DRY, 10);
    // Kiste mit Reservefisch
    g.box(0.9, 0.42, 0.6, 1.6, BODEN, -1.35, C.holz, { ry: 0.6, snow: 0.2 });
    for (let i = 0; i < 3; i++) g.box(0.5, 0.13, 0.32, 1.6 + i * 0.02, BODEN + 0.42 + i * 0.135, -1.35, [C.blau, 0xf0b93a, C.blau][i]!, { ry: 0.5 + i * 0.25, snow: 0.1 });
    // Das Bild am Schaft: nur zu sehen, wenn man nah genug herangeht. Eine Katze mit Krone, daneben ein Herz.
    g.at(0, BODEN + 1.35, 0.38, 0, () => {
      g.box(0.62, 0.74, 0.05, 0, -0.37, 0, C.messing, DRY);
      g.box(0.52, 0.64, 0.02, 0, -0.32, 0.03, C.papier, DRY);
      bild(g, kreis(0.15, 0, -0.08, 16, 0.13), 0, 0, 0.045, C.fell);
      for (const s of [-1, 1]) {
        bild(g, [[s * 0.14, 0], [s * 0.13, 0.12], [s * 0.03, 0.03]].slice().sort((a, b) => s * (b[0]! - a[0]!)) as unknown as P2[], 0, 0, 0.044, C.fell);
        bild(g, kreis(0.02, s * 0.055, -0.06, 7), 0, 0, 0.05, C.schwarz);
        bild(g, kreis(0.036, s * 0.028 + 0.17, 0.2, 8), 0, 0, 0.05, C.rot);
      }
      bild(g, [[0.17, 0.12], [0.23, 0.2], [0.11, 0.2]], 0, 0, 0.049, C.rot);
      bild(g, [[-0.08, 0.05], [0.08, 0.05], [0.1, 0.15], [0.045, 0.1], [0, 0.17], [-0.045, 0.1], [-0.1, 0.15]], 0, 0.02, 0.05, C.messing);
    });
    // Dienstbuch am Haken
    g.box(0.34, 0.44, 0.09, 0.62, BODEN + 0.7, 0.42, 0x35506b, { ry: 0.9, snow: 0 });
    // Leuchtschlitze im Griff
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + TAU / 12;
      for (const y of [GRIFF + 0.7, GRIFF + 2.6]) g.box(0.2, 1.45, 0.05, Math.cos(a) * 1.13, y, Math.sin(a) * 1.13, 0xffc27a, { ry: Math.PI / 2 - a, snow: 0, glow: 1.9 });
      g.box(0.09, 4.3, 0.09, Math.cos(a + TAU / 12) * 1.12, GRIFF + 0.2, Math.sin(a + TAU / 12) * 1.12, 0xb8641c, { ry: Math.PI / 2 - a, snow: 0, glow: 0.2 });
    }
    // Halter: Fernrohr, Glocke, Fahne
    g.beam([0, BODEN + 0.5, 2.85], [0, ROHR[1] - 0.12, 2.72], 0.06, C.eisen, DRY);
    zug(g, [[2.4, BODEN + 0.7, -1.95], [2.55, BODEN + 2.3, -2.0], [2.75, BODEN + 2.42, -1.75], [2.95, BODEN + 2.32, -1.5], [2.95, GLOCKE[1], -1.5]], 0.055, C.eisen);
    g.cyl(0.1, 0.1, 0.6, FAHNE[0], FAHNE[1] - 0.3, FAHNE[2], C.eisen, DRY, 8);
    // Laterne vor der Tür
    leuchtdiode(g, 1.75, 2.75, 1.7, 0xffb040, 0.8);
  },
  parts: [
    {
      name: 'fernrohr', at: ROHR,
      draw: (g) => {
        const o = { rx: Math.PI / 2, snow: 0 };
        g.add(dreh([[0.12, -1.1], [0.2, -1.1], [0.2, -0.98], [0.14, -0.94], [0.15, -0.2], [0.21, -0.18], [0.21, 0.62], [0.27, 0.66], [0.29, 1.35], [0.34, 1.4], [0.34, 1.52], [0.27, 1.52]], 16), 0, 0.12, 0, 1, 1, 1, C.messing, o);
        g.cyl(0.22, 0.22, 0.6, 0, -0.18, 0.2, C.rot, o, 16);
        g.cyl(0.27, 0.27, 0.02, 0, 0.11, 1.44, 0x9fc4d8, { ...o, glow: 0.25 }, 16);
        g.cyl(0.12, 0.12, 0.02, 0, 0.11, -1.09, 0x20262a, o, 12);
        g.cyl(0.07, 0.07, 0.3, 0, -0.2, 0, C.eisen, DRY, 8);
      },
    },
    {
      name: 'glocke', at: GLOCKE,
      draw: (g) => {
        // Ein Glöckchen, wie es Katzen am Halsband tragen
        g.torus(0.12, 0.035, 0, -0.1, 0, C.messing, DRY);
        g.ball(0.52, 0, -0.66, 0, 0xe2b64c, { snow: 0, glow: -0.05 }, 20);
        g.torus(0.525, 0.045, 0, -0.62, 0, 0xc08a2c, { rx: Math.PI / 2, snow: 0 });
        g.box(0.07, 0.3, 0.98, 0, -1.17, 0, C.schwarz, DRY);
        // Zugband in den Mastkorb
        g.beam([0, -1.12, 0], [-0.3, -1.0, 0.5], 0.018, C.rot, DRY);
        g.ball(0.05, -0.3, -1.0, 0.5, C.messing, DRY, 7);
        for (const s of [-1, 1]) g.ball(0.09, 0, -1.02, s * 0.35, C.schwarz, DRY, 8);
        for (const s of [-1, 1]) {
          g.box(0.34, 0.2, 0.05, s * 0.2, -0.22, 0.12, C.rot, { rz: s * 0.4, snow: 0 });
          g.box(0.1, 0.34, 0.03, s * 0.1, -0.5, 0.16, C.rot, { rz: s * 0.25, snow: 0 });
        }
      },
    },
    // Ohne Licht ist der Griff nur noch dunkles Glas. Die Hülle liegt über dem leuchtenden, der zum festen Bau gehört.
    { name: 'finster', at: [0, GRIFF, 0], draw: (g) => { griff(g, 1.3, 0, SPITZE - GRIFF - 1.1, 0x4a3a30, 0); g.cyl(1.23, 1.23, SPITZE - GRIFF - 1.15, 0, 0.02, 0, 0x2b2622, DRY, 18); } },
    { name: 'ohren', at: [0, SPITZE - 0.8, 0], draw: (g) => {
      g.at(0, 0, 0, NACH_VORN, () => { for (const s of [-1, 1]) for (const [k, z, farbe] of [[1, 0, 0x2b2622], [0.58, 0.14, 0xe88a9a]] as const) g.at(s * 0.86, 0, z, 0, () => g.add(dreh([[0.78 * k, 0], [0.4 * k, 1.05 * k], [0, 1.9 * k]], 9), 0, 0, 0, 1, 1, 0.4, farbe, DRY)); });
    } },
    { name: 'augen', at: [0, GRIFF + 3.1, 0], draw: (g) => g.at(0, 0, 0, NACH_VORN, () => {
      for (const s of [-1, 1]) {
        g.ball(0.72, s * 0.8, 0, 1.12, 0xd8f25a, { snow: 0, glow: 1.1, sy: 1.15, sz: 0.55 }, 12);
        g.ball(0.3, s * 0.74, 0, 1.42, 0x16130f, { snow: 0, sx: 0.55, sy: 1.9, sz: 0.5 }, 8);
      }
    }) },
    {
      name: 'fahne', at: FAHNE,
      draw: (g) => {
        g.cyl(0.035, 0.045, 2.9, 0, 0, 0, 0xd9b77a, DRY, 7);
        g.ball(0.08, 0, 2.94, 0, C.messing, DRY, 8);
        for (let i = 0; i < 9; i++) g.box(0.2, 1.15, 0.03, -0.12 - i * 0.185, 1.68 - i * 0.012, Math.sin(i * 0.8) * 0.09, C.creme, { ry: -Math.cos(i * 0.8) * 0.36, snow: 0 });
        for (const s of [0, Math.PI]) g.at(-0.88, 2.24, 0, s, () => pfötchen(g, 0, 0, 0.16, 0.3, C.rot));
      },
    },
  ],
  pose: (s) => ({
    ohren: { sy: Math.max(0.01, s.alarm), show: s.alarm > 0.02 },
    augen: { sy: Math.max(0.01, s.alarm), show: s.alarm > 0.02 },
    fernrohr: { ry: s.blick[0], rx: s.blick[1] },
    finster: { show: !s.licht },
    glocke: { rz: s.läuten * 0.6 },
    fahne: { rz: (1 - s.fahne) * 1.1 + s.winken * 0.5, rx: s.winken * 0.12 },
  }),
  lamps: [
    { x: 0, y: 15, z: 0, r: 7, color: 0xff9a3c, power: 0.45 },
    { x: 1.75, y: 2, z: 2.9, r: 4.5, color: 0xffb765, power: 0.7 },
  ],
  windows: [0.72, Math.PI - 0.72].map((a, i) => windowAt(Math.cos(a) * (KORK.r + 0.04), 1.4, Math.sin(a) * (KORK.r + 0.04), Math.PI / 2 - a, 0.7, 0.74, [KIND.katze, KIND.leser][i]!)),
  signs: [{ text: 'KATZENWARTE', w: 1.9, h: 0.36, o: { bg: '#f3e9d3', fg: '#a5281f', px: 128 }, at: [0, 2.72, KORK.r + 0.16], ry: 0 }],
  smokes: [[-1.9, KORK.h + 1.7, -1.42]],
};
function keil(a: number, b: number): THREE.BufferGeometry {
  const q = new THREE.BufferGeometry(), A = [Math.cos(a), 0, Math.sin(a)], B = [Math.cos(b), 0, Math.sin(b)], S = [0, 1, 0], U = [0, 0.9, 0];
  q.setAttribute('position', new THREE.Float32BufferAttribute([...S, ...B, ...A, ...U, ...A, ...B], 3));
  q.computeVertexNormals();
  return q;
}

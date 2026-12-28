import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bare, disc, lit, solder, threadEnd, turn, windowAt, wire, type P2 } from './kit.ts';

/** Farbcode der Widerstände, Ziffer 0 bis 9. Die Ringe eines Hauses sind seine Hausnummer. */
export const FARBCODE = [0x1a1718, 0x6b3b1e, 0xc8302a, 0xe5762a, 0xf0c437, 0x3f8f4e, 0x3466a8, 0x7d4d96, 0x8b8f93, 0xf2efe8] as const;
export type Ringel = {
  /** 10 bis 99: zwei Ziffernringe, dahinter der schwarze Ring für „mal eins“ */
  readonly nr: number;
  readonly seed: number;
  /** Beige Kohleschicht oder blaue Metallschicht */
  readonly art: 'kohle' | 'metall';
  /** Ohmkes Haus und das Haus mit dem Fadenende */
  readonly besonders?: 'ohmke' | 'faden';
};
/** Achse entlang x. Die Haustür liegt auf +z bei DOOR. */
export const RINGELHAUS = { w: 9.2, d: 4.2, door: [0.35, 2.55] } as const;
const R = 1.62, CY = 1.75, L = 3.3, DOOR = 0.35;
const bone: P2[] = [[0, -L], [0.5, -L], [1.1, -L + 0.08], [1.5, -L + 0.24], [R + 0.13, -L + 0.52], [R + 0.22, -L + 1], [R + 0.1, -L + 1.4], [R, -L + 1.65], [R, L - 1.65], [R + 0.1, L - 1.4], [R + 0.22, L - 1], [R + 0.13, L - 0.52], [1.5, L - 0.24], [1.1, L - 0.08], [0.5, L], [0, L]];
const skin = { kohle: 0xdcb98a, metall: 0x6c9cb4 } as const;
/** Ring um den Körper: Mitte, halbe Breite, Radius */
const BANDS = [[-2.35, 0.27, R + 0.235], [-1.35, 0.2, R + 0.03], [1.45, 0.2, R + 0.03]] as const;
const colors = (nr: number): number[] => [FARBCODE[Math.floor(nr / 10)]!, FARBCODE[nr % 10]!, FARBCODE[0]];
const lying = { rz: -Math.PI / 2 };

const base = (h: Ringel) => (g: Geo): void => {
  const c = skin[h.art];
  turn(g, bone, 20, 0, CY, 0, c, { ...lying, snow: 0.75, glow: 0.03 });
  colors(h.nr).forEach((k, i) => {
    const [x, w, r] = BANDS[i]!;
    turn(g, [[r - 0.1, x - w], [r, x - w], [r, x + w], [r - 0.1, x + w]], 20, 0, CY, 0, k, { ...lying, snow: 0.45 });
  });
  // Sockel, in dem der Körper liegt
  g.box(5.6, 0.75, 2.5, 0, -0.25, 0, 0x8c9196, { snow: 0.8 });
  // Anschlussdraht rechts in die Erde, links als Schornstein in die Höhe
  solder(g, L + 0.95, 0, 0.3, 12);
  wire(g, [[L - 0.1, CY, 0], [L + 0.5, CY, 0], [L + 0.92, CY - 0.4, 0], [L + 0.95, 0.1, 0]], 0.13, C.zinn, 10, 7);
  wire(g, [[-L + 0.1, CY, 0], [-L - 0.5, CY, 0], [-L - 0.92, CY + 0.42, 0], [-L - 0.95, 4.35, 0]], 0.17, C.zinn, 10, 7);
  // Vorbau mit Tür, Gaube
  g.box(1.35, 2.02, 1.3, DOOR, 0, 1.4, C.creme, { snow: 0.5 });
  g.roof(1.75, 0.55, 1.65, DOOR, 2.02, 1.32, h.art === 'kohle' ? 0x8e3a2a : 0x35506b, { ry: Math.PI / 2 });
  g.box(0.9, 1.6, 0.06, DOOR, 0.12, 2.06, FARBCODE[h.nr % 10] === FARBCODE[0] ? 0x4a5a50 : FARBCODE[h.nr % 10]!, DRY);
};
/** Fenster: Lage auf der Achse, Vorderkante des Rahmens, Bild */
const FENSTER = [[-0.62, 1.69], [2.2, 1.93]] as const;
const detail = (h: Ringel) => (g: Geo): void => {
  const rng = makeRng(h.seed);
  // Türrahmen, Klinke, Stufe, Laterne
  for (const s of [-1, 1]) g.box(0.1, 1.7, 0.1, DOOR + s * 0.5, 0.1, 2.08, 0xffffff, DRY);
  g.box(1.1, 0.1, 0.1, DOOR, 1.76, 2.08, 0xffffff, DRY);
  g.ball(0.05, DOOR + 0.3, 0.9, 2.12, C.zinn, DRY, 6);
  g.box(1.3, 0.12, 0.5, DOOR, 0, 2.3, 0x8c9196);
  g.ball(0.1, DOOR, 2.0, 2.16, C.warm, lit(3), 8);
  disc(g, 0.15, DOOR, 1.35, 2.095, C.warm, lit(1.3), 12);
  // Fensterkästen vorn
  for (const [x, f] of FENSTER) {
    g.box(0.98, 1.02, 0.34, x, 1.4, f - 0.17, C.creme, { snow: 0.6 });
    g.box(1.1, 0.09, 0.22, x, 1.33, f + 0.09, 0xffffff);
    g.box(1.1, 0.08, 0.5, x, 2.42, f - 0.14, h.art === 'kohle' ? 0x8e3a2a : 0x35506b);
    if (rng() > 0.35) for (let i = 0; i < 4; i++) {
      g.ball(0.11, x - 0.33 + i * 0.22, 1.47, f + 0.17, 0x2f5d3a, { snow: 0.6 }, 5);
      g.ball(0.04, x - 0.3 + i * 0.22, 1.52, f + 0.26, C.rot, DRY, 5);
    }
  }
  // Lackspritzer und Fugen neben den Ringen, Naht am Bauch
  for (const [x, w, r] of BANDS) for (const s of [-1, 1]) turn(g, [[r - 0.02, x + s * w - 0.02], [r + 0.012, x + s * w], [r - 0.02, x + s * w + 0.02]], 20, 0, CY, 0, 0x3a2a20, { ...lying, snow: 0 });
  // Schornsteinkragen und Tülle: dort steckt der Draht im Lack
  const collar: P2[] = [[0.55, L - 0.05], [0.3, L + 0.22], [0.15, L + 0.24]];
  for (const rz of [-1, 1]) turn(g, collar, 12, 0, CY, 0, skin[h.art], { rz: rz * Math.PI / 2, snow: 0.4 });
  turn(g, [[0.17, 4.2], [0.27, 4.25], [0.27, 4.42], [0.1, 4.42]], 9, -L - 0.95, 0, 0, C.eisen, DRY);
  // Vor der Tür: Schaufel, Holz oder Schlitten
  const pick = rng();
  if (pick < 0.4) {
    g.beam([1.3, 0, 2.3], [1.22, 1.15, 2.0], 0.03, 0xa8713c, DRY);
    g.box(0.36, 0.42, 0.05, 1.3, 0, 2.32, C.zinnDunkel, { rx: -0.25, snow: 0 });
  } else if (pick < 0.75) {
    for (let y = 0; y < 3; y++) for (let i = 0; i < 5 - y; i++) g.cyl(0.09, 0.09, 0.7, 2 + (i + y / 2) * 0.19, 0.0 + y * 0.165 - 0.26, 2.0, i % 2 ? 0xb98a4c : 0xa8713c, { rx: Math.PI / 2, snow: 0.3 }, 6);
  } else {
    for (const s of [-1, 1]) wire(g, [[1.9, 0.32, 2.2 + s * 0.17], [1.75, 0.1, 2.2 + s * 0.17], [1.95, 0.04, 2.2 + s * 0.17], [2.9, 0.04, 2.2 + s * 0.17]], 0.03, C.rot, 7, 5);
    for (let i = 0; i < 3; i++) g.box(0.95, 0.04, 0.11, 2.4, 0.24, 2.2 + (i - 1) * 0.14, 0xc99a4c, { snow: 0.3 });
    for (const x of [2.05, 2.75]) g.box(0.05, 0.2, 0.36, x, 0.04, 2.2, 0xa8713c, DRY);
  }
  // Kleine Lämpchen den First entlang
  for (let i = 0; i < 9; i++) g.ball(0.06, -2.4 + i * 0.6, CY + (Math.abs(i - 4) > 2 ? R + 0.24 : R + 0.04), 0.02, [C.warm, C.rot, 0x57b57c][i % 3]!, lit(2.6), 5);
  if (h.besonders === 'faden') threadEnd(g, -1.35, 1.5, 1.7, 0.1);
  if (h.besonders === 'ohmke') {
    // Alles festgeschraubt, damit sich nichts verändert
    for (const x of [-1.86, 2.75]) {
      turn(g, [[R + 0.27, x - 0.09], [R + 0.27, x + 0.09]], 14, 0, CY, 0, C.zinn, { ...lying, snow: 0.3, from: Math.PI, arc: Math.PI });
      turn(g, [[R + 0.27, x - 0.09], [R + 0.27, x + 0.09]], 14, 0, CY, 0, C.zinn, { ...lying, snow: 0.3, from: 0, arc: Math.PI });
      for (const z of [-1, 1]) { g.box(0.36, 0.106, 1.1, x, 0.4, z * 1.77, C.zinn); g.cyl(0.11, 0.11, 0.1, x, 0.5, z * 2.08, C.zinnDunkel, DRY, 6); g.box(0.3, 0.42, 0.4, x, 0, z * 2.08, 0x8c9196); }
    }
    g.box(1.38, 0.42, 0.05, -1.15, 0.57, 2.4, C.eisen, DRY);
    for (const s of [-1, 1]) g.box(0.07, 0.62, 0.05, -1.15 + s * 0.5, 0, 2.38, C.eisen, DRY);
    g.cyl(0.16, 0.12, 0.26, DOOR + 0.55, 0.12, 2.42, 0x9a5a34, {}, 9);
    g.ball(0.2, DOOR + 0.55, 0.5, 2.42, 0x2f5d3a, { snow: 0.5 }, 7);
  }
};
/** Haus aus einem Widerstand; Hausnummer in Farbringen. */
export const ringelhaus = (h: Ringel): Model => ({
  ...bare, name: h.besonders === 'ohmke' ? 'Haus Ohmke' : `Ringelhaus ${h.nr}`,
  area: { x0: -4.6, x1: 4.8, z0: h.besonders === 'ohmke' ? -2.35 : -2.1, z1: 2.65, top: 4.5 },
  base: base(h), detail: detail(h),
  lamps: [{ x: DOOR, y: 1.9, z: 2.9, r: 4.6, color: C.warm, power: 0.6 }],
  windows: FENSTER.map(([x, f], i) => windowAt(x, 1.92, f + 0.01, 0, 0.78, 0.8, h.besonders === 'ohmke' ? [KIND.leser, KIND.regal][i]! : KIND.zufall)),
  signs: h.besonders === 'ohmke' ? [{ text: 'Bitte nichts verändern', w: 1.3, h: 0.34, o: { bg: '#f0e6cc', fg: '#2a2320', px: 150 }, at: [-1.15, 0.78, 2.44], ry: 0 }] : [],
  smokes: [[-L - 0.95, 4.5, 0]],
});
/** Die Ziffernringe als Licht, knapp über dem Lack. Wer daheim ist, hat die Ringe an. Der dritte Ring ist immer schwarz und bleibt es. */
export const ringlicht = (nr: number) => (g: Geo): void => {
  colors(nr).slice(0, 2).forEach((k, i) => {
    const [x, w, r] = BANDS[i]!, c = new THREE.Color(k), { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
    // Braun, Schwarz und Grau leuchten sonst nicht: heller, aber im selben Ton
    c.setHSL(h, Math.min(1, s * 1.15), Math.max(l, 0.5));
    turn(g, [[r - 0.02, x - w - 0.03], [r + 0.05, x - w], [r + 0.05, x + w], [r - 0.02, x + w + 0.03]], 20, 0, CY, 0, c.getHex(), { ...lying, ...lit(1.05) });
  });
};
/** Fernfassung für viele Häuser: rund 150 Dreiecke statt der Grundform */
export const ringelhausFern = (h: Ringel) => (g: Geo): void => {
  turn(g, [[0, -L], [R + 0.2, -L + 0.5], [R, -L + 1.65], [R, L - 1.65], [R + 0.2, L - 0.5], [0, L]], 8, 0, CY, 0, skin[h.art], { ...lying, snow: 0.75 });
  colors(h.nr).forEach((k, i) => turn(g, [[BANDS[i]![2] + 0.03, BANDS[i]![0] - 0.25], [BANDS[i]![2] + 0.03, BANDS[i]![0] + 0.25]], 8, 0, CY, 0, k, { ...lying, snow: 0.45 }));
  g.box(1.35, 2.4, 1.3, DOOR, 0, 1.4, C.creme, { snow: 0.5 });
  g.box(0.3, 2.6, 0.3, -L - 0.9, 1.75, 0, C.zinn);
  g.box(0.3, 1.7, 0.3, L + 0.9, 0, 0, C.zinn);
};

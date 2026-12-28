import type { Geo } from '../../../view/geo.ts';
import { TAU, smooth } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { kerze } from '../../einrichtung.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import type { Raum } from '../raum.ts';
import { knit } from '../spinnerei/kit.ts';
import { C, DRY, circle, cog, disc, dust, lantern, pinwheel, sackDown, sackUp, sheet, stitch, stone, tube, turn, windowAt } from './kit.ts';
import { level, type MuehlenState } from './zustand.ts';

/** Ratsch, die Kaffeemühle: viereckig, gründlich, rastet hörbar ein. Hier mahlt Wanda das feine Mehl; bei Flaute schiebt sie die Kurbel auf dem Dach selbst. */
const W = 2.6, D = 2.3, FLOOR = 2.35, TOP = 5.7, AXIS = 10.6, FRONT = 2.85;
/** Lichte Öffnung der Front */
const OX = 2.1, OY = 5.2;
const TEETH = 12;
/** Dreht wie eine Ratsche: kurz halten, weiterspringen. Stetig und im Mittel gleich `a`. */
export const click = (a: number): number => {
  const p = (a / TAU) * TEETH, i = Math.floor(p);
  return ((i + 0.35 * (p - i) + 0.65 * smooth(0.45, 0.95, p - i)) / TEETH) * TAU;
};
/** Kurbelgang auf dem Dach: Hier geht Wanda, wenn sie von Hand dreht (Höhe `KURBEL.y`, Abstand `KURBEL.r`, hinter dem Griff). */
export const KURBEL = { y: TOP + 0.12, r: 2.0, /** Winkel des Griffs, 0 zeigt nach +z, positiv nach +x */ angle: (s: MuehlenState): number => click(s.turn[1]) } as const;

const enamel = 0x3d7a74, enamelDark = 0x2b5a58;
/** Gemalte Ranke mit Herz auf der Seitenwand */
const ornament = (g: Geo, x: number, y: number, z: number, ry: number, k: number): void => g.at(x, y, z, ry, () => {
  for (const s of [-1, 1]) {
    disc(g, 0.17, s * 0.12, 0.1, 0.012, C.rot, { rx: Math.PI / 2, seg: 10, snow: 0 });
    g.box(0.24, 0.24, 0.012, s * 0.001, -0.14, 0.004, C.rot, { rz: Math.PI / 4, snow: 0 });
    tube(g, [[s * 0.3, -0.1, 0.01], [s * 0.6, 0.12, 0.01], [s * 0.9, 0.02, 0.01], [s * 1.02, -0.25, 0.01], [s * 0.86, -0.36, 0.01]], 0.03, C.creme, { sides: 4, snow: 0 });
    for (const [a, b, r] of [[0.62, 0.32, 0.5], [0.85, -0.14, -0.6], [1.16, -0.02, 0.9]] as const) g.ball(0.1, s * a, b, -0.006, C.senf, { sx: 1.4, sy: 0.7, sz: 0.2, rz: s * r, snow: 0 }, 6);
  }
}, k);

export const ratsch: Model<MuehlenState> = {
  name: 'Ratsch',
  area: { x0: -4.4, x1: 4.05, z0: -4.25, z1: 5.75, top: 14.4 },
  base: (g) => {
    // Gestrickter Topflappen als Fundament
    for (let i = 0; i < 9; i++) g.box(7.6, 0.5, 0.86, 0, -0.32, -3.05 + i * 0.86, i % 2 ? C.creme : C.garnrot, { snow: 0.45 });
    // Sockel, Kasten mit offener Front, Gesims
    g.box(2 * W + 0.7, 0.3, 2 * D + 0.7, 0, 0.18, 0, C.holzDunkel, { snow: 0.7 });
    g.box(2 * W + 0.36, 0.22, 2 * D + 0.36, 0, 0.48, 0, C.holz, { snow: 0.7 });
    g.box(2 * W, TOP - 0.6, 0.24, 0, 0.6, -D + 0.12, enamel, DRY);
    for (const s of [-1, 1]) {
      g.box(0.24, TOP - 0.6, 2 * D - 0.24, s * (W - 0.12), 0.6, 0.12, enamel, DRY);
      g.box(W - OX - 0.24, OY - 0.6, 0.24, s * (W + OX - 0.24) / 2, 0.6, D - 0.12, enamel, DRY);
    }
    g.box(2 * W - 0.48, TOP - OY, 0.24, 0, OY, D - 0.12, enamel, DRY);
    // Stirnseite des Mahlbodens
    g.box(2 * W - 0.48, 0.2, 0.12, 0, FLOOR - 0.2, D - 0.02, C.holz, DRY);
    g.box(2 * W + 0.4, 0.2, 2 * D + 0.4, 0, TOP - 0.1, 0, C.holz, { snow: 0.9 });
    g.box(2 * W + 0.7, 0.14, 2 * D + 0.7, 0, TOP + 0.02 - 0.04, 0, C.holzDunkel, { snow: 0.95 });
    // Front unter dem Mahlboden: links die Treppe, rechts die Schublade
    g.box(1.95, FLOOR - 0.75, 0.2, -1.36, 0.6, D - 0.24, enamelDark, DRY);
    for (let i = 0; i < 7; i++) g.box(1.3, 0.12, 0.44, -1.36, 0.5 + i * 0.265, D + 2.5 - i * 0.38, C.holzHell, { snow: 0.8 });
    for (const s of [-1, 1]) g.beam([-1.36 + s * 0.68, 0.24, D + 2.72], [-1.36 + s * 0.68, FLOOR - 0.12, D - 0.02], 0.1, C.holzDunkel, { snow: 0.4 });
    // Schublade, weit herausgezogen und voll
    const x = 1.02, z0 = D - 0.5, z1 = D + 2.2, w = 2.3, h = 1.18, y = 0.72;
    g.box(w, 0.1, z1 - z0, x, y, (z0 + z1) / 2, C.holz, DRY);
    for (const s of [-1, 1]) g.box(0.12, h, z1 - z0, x + s * (w / 2 - 0.06), y, (z0 + z1) / 2, C.holz, { snow: 0.8 });
    g.box(w + 0.24, h + 0.12, 0.18, x, y - 0.06, z1, enamel, { snow: 0.8 });
    sheet(g, 10, 10, (u, v) => {
      const px = (u - 0.5) * (w - 0.26), pz = (0.5 - v) * (z1 - z0 - 0.1), q = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return [x + px, y + 0.66 + q * 0.62 + Math.sin(u * 9 + v * 5) * 0.05 * q, (z0 + z1) / 2 + pz];
    }, C.mehl, { snow: 0, glow: 0.04 });
    // Füße der Schublade: zwei Holzperlen
    for (const s of [-1, 1]) g.ball(0.3, x + s * 0.8, 0.42, z1 - 0.3, C.senf, { snow: 0.3 }, 10);
    // Messingtrichter auf dem Dach, Mast und Getriebe
    turn(g, [[1.45, TOP + 0.1], [1.42, TOP + 0.24], [1.3, TOP + 0.36], [1.24, TOP + 0.8], [0.98, TOP + 1.25], [0.5, TOP + 1.5], [0.34, TOP + 1.56]], 0, 0, 0, C.messing, { seg: 24, soft: true, snow: 0.5 });
    turn(g, [[0.34, TOP + 1.5], [0.27, TOP + 2.2], [0.24, AXIS - 0.5]], 0, 0, 0, C.eisen, { seg: 10, snow: 0 });
    turn(g, [[0, -1.1], [0.3, -1.06], [0.62, -0.72], [0.72, 0], [0.62, 0.7], [0.4, 0.95], [0.2, 1]], 0, AXIS, 0, C.holz, { rx: Math.PI / 2, seg: 16, soft: true, snow: 0.8 });
    g.cyl(0.14, 0.14, 1.95, 0, AXIS - 0.975, 1.85, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
    // Windfahne hinten: ein Papierwimpel
    g.beam([0, AXIS, -0.9], [0, AXIS + 0.1, -2.5], 0.07, C.holzDunkel, { snow: 0.6 });
    g.box(0.05, 1.05, 1.1, 0, AXIS - 0.42, -2.5, WARE.papier, { snow: 0.2 });
    lantern(g, 2.95, 0.36, 1.75, false);
    g.box(2.5, 0.62, 0.1, 0, OY - 0.06, D + 0.05, C.holzDunkel, { snow: 0.6 });
  },
  detail: (g) => {
    // Maschen des Topflappens, Aufhänger
    for (let i = 0; i < 9; i++) for (let k = 0; k < 17; k++) for (const s of [-1, 1]) if (Math.abs(-3.72 + k * 0.465) > 2.95 || i > 6 || i < 1) stitch(g, [-3.72 + k * 0.465 + s * 0.1, 0.225, -3.05 + i * 0.86], [s * 0.3, -0.95], 0.8, 0.105, i % 2 ? 0xe2d3b4 : 0xa32f28, { snow: 0.3 });
    tube(g, [[-3.6, 0, -3.3], [-4.1, 0.1, -3.55], [-4.3, 0.1, -4.0], [-3.95, 0.1, -4.15], [-3.7, 0.05, -3.7], [-3.5, 0, -3.35]], 0.1, C.garnrot, { sides: 5, ply: 0.25, snow: 0.4 });
    // Kastenrahmen, Bemalung, Nägel
    for (const s of [-1, 1]) {
      for (const z of [-D + 0.1, D - 0.1]) g.box(0.07, TOP - 0.7, 0.24, s * (W + 0.03), 0.7, z, C.holz, DRY);
      ornament(g, s * (W + 0.005), 4.0, 0, s * Math.PI / 2, 1.15);
      ornament(g, s * (W + 0.005), 1.7, 0, s * Math.PI / 2, 0.8);
      g.box(0.07, OY - FLOOR, 0.08, s * (OX + 0.02), FLOOR, D + 0.03, C.holzHell, DRY);
      for (let k = 0; k < 9; k++) g.ball(0.045, s * (W + 0.36), TOP + 0.05, -2.4 + k * 0.6, C.messing, { snow: 0 }, 5);
    }
    ornament(g, 0, 4.2, -D - 0.005, Math.PI, 1.5);
    // Geländer: Nadeln mit Glaskopf, Garn dazwischen
    const px = W + 0.12, pz = D + 0.12, post: V3[] = [];
    for (const [x, z] of [[-px, pz], [-0.9, pz], [0.9, pz], [px, pz], [px, 0.8], [px, -0.8], [px, -pz], [0.9, -pz], [-0.9, -pz], [-px, -pz], [-px, -0.8], [-px, 0.8]] as const) {
      g.cyl(0.03, 0.03, 0.72, x, TOP + 0.1, z, C.stahl, DRY, 5);
      g.ball(0.09, x, TOP + 0.85, z, post.length % 2 ? C.senf : C.garnrot, { snow: 0.4 }, 7);
      post.push([x, TOP + 0.7, z]);
    }
    tube(g, [...post, post[0]!], 0.03, C.garnrot, { sides: 4, snow: 0.2 });
    tube(g, [...post, post[0]!].map(([x, y, z]) => [x, y - 0.3, z] as const), 0.022, C.garnrot, { sides: 3, snow: 0 });
    // Leiter zum Dach
    for (const s of [-1, 1]) g.beam([s * 0.25 + 1.2, 0.3, -D - 0.95], [s * 0.25 + 1.2, TOP + 0.75, -D - 0.42], 0.045, C.holzHell, DRY);
    for (let i = 1; i < 14; i++) g.box(0.5, 0.05, 0.05, 1.2, 0.3 + i * 0.42, -D - 0.95 + i * 0.037, C.holzHell, DRY);
    // Schubladenknopf, Mehlschaufel, Namensplättchen am Trichter
    g.ball(0.26, 1.02, 1.3, D + 2.44, C.messing, { snow: 0.4, sz: 0.8 }, 12);
    g.beam([0.75, 1.85, D + 0.75], [0.45, 2.75, D + 1.2], 0.035, C.holz, DRY);
    g.box(0.4, 0.42, 0.05, 0.82, 1.55, D + 0.65, C.stahl, { rx: 0.45, ry: -0.6, snow: 0 });
    dust(g, 0.8, 1.05, 0.21, D + 2.85, { seed: 4 });
    dust(g, 0.45, -0.35, 0.2, D + 1.2, { seed: 7 });
    for (let i = 0; i < 4; i++) dust(g, 0.3, -1.3 + (i % 2) * 0.15, 0.63 + i * 0.53, D + 2.52 - i * 0.76, { seed: i });
    tube(g, circle(24, 1.29).map(([x, z]) => [x, TOP + 0.58, z] as const), 0.05, 0xb8862f, { sides: 4, closed: true, snow: 0 });
    // Handlauf der Treppe
    for (const [y, z] of [[0.6, D + 2.6], [2.3, D + 0.2]] as const) { g.cyl(0.03, 0.03, 0.85, -2.08, y, z, C.stahl, DRY, 5); g.ball(0.08, -2.08, y + 0.86, z, C.garnrot, { snow: 0.4 }, 7); }
    tube(g, [[-2.08, 1.4, D + 2.6], [-2.08, 2.1, D + 1.4], [-2.08, 3.1, D + 0.2]], 0.03, C.garnrot, { sides: 4, snow: 0 });
    lantern(g, 2.95, 0.36, 1.75, true);
    // Fensterrahmen in den Seiten
    for (const s of [-1, 1]) for (const z of [-1.35, 1.35]) { g.box(0.12, 0.09, 0.86, s * (W + 0.04), 3.12, z, C.creme, { snow: 0.8 }); g.box(0.1, 0.09, 0.86, s * (W + 0.03), 4.02, z, C.creme, { snow: 0.8 }); for (const q of [-1, 1]) g.box(0.09, 0.84, 0.08, s * (W + 0.03), 3.2, z + q * 0.39, C.creme, DRY); }
  },
  parts: [
    { name: 'ratsch-rad', at: [0, AXIS, FRONT], draw: (g) => {
      pinwheel(g, { r: 3.75, blades: 6, front: (i, j) => ((i >> 1) + j) % 2 ? C.creme : WARE.papier, back: 0x5f97cf, knopf: C.senf, kopf: C.garnrot });
      // Sperrrad
      for (const [x, y, a] of circle(TEETH, 0.62)) g.box(0.26, 0.2, 0.12, x, y - 0.1, -0.62, C.messing, { rz: -a + 0.5, snow: 0 });
      turn(g, [[0.6, 0], [0.6, 0.12], [0, 0.12]], 0, 0, -0.68, C.messing, { rx: Math.PI / 2, seg: 16, snow: 0 });
    } },
    { name: 'ratsch-kurbel', at: [0, TOP + 1.75, 0], draw: (g) => {
      turn(g, [[0.46, -0.12], [0.5, 0], [0.46, 0.14], [0.34, 0.2]], 0, 0, 0, C.eisen, { seg: 12, soft: true, snow: 0.5 });
      tube(g, [[0, 0.06, 0.4], [0, 0.16, 1], [0, 0.1, 1.6], [0, -0.12, 1.92], [0, -0.42, 2]], 0.1, C.eisen, { sides: 6, snow: 0.6 });
      turn(g, [[0, -1.02], [0.17, -0.96], [0.22, -0.76], [0.13, -0.5], [0.1, -0.42]], 0, 0, 2, C.garnrot, { seg: 10, soft: true, snow: 0.2 });
    } },
    { name: 'ratsch-welle', at: [0, FLOOR + 0.76, 0], draw: (g) => {
      turn(g, [[0.98, 0], [0.98, 0.28], [0.92, 0.34], [0.28, 0.34], [0.15, 0.2], [0, 0.2]], 0, 0, 0, C.stein, { seg: 18, stuff: 'stein' });
      for (const [x, z, a] of circle(4, 0.62)) g.box(0.12, 0.03, 0.42, x, 0.33, z, C.eisen, { ry: a, stuff: 'metall' });
      g.cyl(0.08, 0.08, OY - FLOOR - 0.7, 0, 0.2, 0, C.eisen, { stuff: 'metall' }, 6);
      cog(g, 0.55, 12, 0.14, 0, OY - FLOOR - 1.0, 0, C.holz);
    } },
    ...[1, 2, 3].map((n) => ({ name: `ratsch-vorrat${n}`, at: [0, 0.18, 0] as const, draw: (g: Geo) => { for (const [x, y, z, r] of ([[3.15, 0, 0.55, 0], [3.2, 0, -0.35, 0.15], [3.15, 0, -1.3, -0.1], [3.2, 0.43, 0.1, 0.1], [3.15, 0.43, -0.85, -0.15], [3.18, 0.86, -0.35, 0.3]] as const).slice(0, n * 2)) sackDown(g, x, y, z, r, true); } })),
    { name: 'ratsch-antwort', at: [-1.86, FLOOR + 0.731, -0.02], draw: (g) => answer(g) },
  ],
  pose: (s) => {
    const n = level(s.stock, 3), a = click(s.turn[1]);
    return {
      'ratsch-rad': { rz: -a },
      'ratsch-kurbel': { ry: a },
      'ratsch-welle': { ry: a * 2 },
      ...Object.fromEntries([1, 2, 3].map((k) => [`ratsch-vorrat${k}`, { show: k === n }])),
      'ratsch-antwort': { show: s.answer },
    };
  },
  lamps: [{ x: -0.4, y: 4.5, z: 4.4, r: 5.6, color: C.warm, power: 0.75 }, { x: 2.95, y: 0.7, z: 1.95, r: 3.6, color: C.warm, power: 0.5 }],
  windows: [-1, 1].flatMap((s) => [-1.35, 1.35].map((z) => windowAt(s * (W + 0.025), 3.62, z, s * Math.PI / 2, 0.72, 0.82, z < 0 ? KIND.regal : KIND.zufall))),
  signs: [{ text: 'Ratsch', w: 2.3, h: 0.5, o: { bg: '#f1e4c8', fg: '#2b4f6b', font: '"Old Standard TT", serif' }, at: [0, OY + 0.25, D + 0.115], ry: 0 }],
  smokes: [],
};

/* ---------------------------------------------------------------- Mahlboden */
const SÄCKE = [[1.85, -1.45, 0.4], [1.3, -1.75, -0.3], [1.92, -0.7, 1.4]] as const, LICHT: V3 = [-1.5, OY - 0.72, 1.3], KERZE: V3 = [-1.68, FLOOR + 0.71, -0.66];
/** Läufer vor dem Werktisch, wo Wanda steht: Topflappenmuster, selbst gestrickt */
const läufer = (g: Geo, layer: 'grund' | 'maschen'): void => knit(g, 15, 9, (u, v) => [-1.95 + u * 1.6, FLOOR + 0.05, 2.0 - v * 1.05], (c, r) => (r === 0 || r === 8 || c === 0 || c === 14 ? C.creme : (c + r) % 4 < 2 ? C.petrolHell : C.garnrot), layer, { stuff: 'stoff', lift: 0.013 });

export const ratschRaum: Raum = {
  plan: [{
    box: { x0: -W + 0.28, x1: W - 0.28, y0: FLOOR + 0.04, y1: TOP - 0.16, z0: -D + 0.28, z1: D },
    lights: [
      { kind: 'fenster', at: [0, (FLOOR + OY) / 2, D], size: [2 * OX, OY - FLOOR], ry: Math.PI, power: 0.8 },
      { kind: 'lampe', at: [LICHT[0], LICHT[1] + 0.2, LICHT[2]] },
      { kind: 'kerze', at: [KERZE[0], KERZE[1] + 0.3, KERZE[2]] },
    ],
  }],
  bewegt: ['ratsch-welle', 'ratsch-antwort'],
  fest: (g) => {
    g.box(2 * W - 0.5, 0.2, 2 * D - 0.24, 0, FLOOR - 0.16, 0.1, C.holzHell, { stuff: 'bretter' });
    g.box(2 * W - 0.5, 0.04, 2 * D - 0.5, 0, TOP - 0.16, 0, C.holz, { stuff: 'bretter' });
    // Verputzt, unten verbrettert wie ein Kaffeekasten
    const h = TOP - 0.16 - FLOOR;
    g.box(2 * W - 0.5, h, 0.04, 0, FLOOR, -D + 0.26, C.creme, { stuff: 'putz' });
    for (const s of [-1, 1]) g.box(0.04, h, 2 * D - 0.5, s * (W - 0.26), FLOOR, 0, C.creme, { stuff: 'putz' });
    g.box(2 * W - 0.56, 1.1, 0.03, 0, FLOOR, -D + 0.295, 0x7fa39a, { stuff: 'latten' });
    for (const s of [-1, 1]) g.box(0.03, 1.1, 2 * D - 0.56, s * (W - 0.295), FLOOR, 0, 0x7fa39a, { stuff: 'latten' });
    g.box(2 * W - 0.6, 0.06, 0.07, 0, FLOOR + 1.1, -D + 0.31, C.holz, { stuff: 'holz' });
    for (const s of [-1, 1]) g.box(0.07, 0.06, 2 * D - 0.6, s * (W - 0.31), FLOOR + 1.1, 0, C.holz, { stuff: 'holz' });
    turn(g, [[0.95, FLOOR + 0.04], [0.95, FLOOR + 0.42], [0, FLOOR + 0.42]], 0, 0, 0, C.holzDunkel, { seg: 12, stuff: 'holz' });
    stone(g, 1.02, 0.3, FLOOR + 0.42, false);
    // Werktisch links, Säcke rechts
    g.box(0.78, 0.09, 2.3, -1.88, FLOOR + 0.62, -0.72, C.holz, { stuff: 'holz' });
    for (const z of [-1.75, 0.3]) g.box(0.6, 0.6, 0.1, -1.88, FLOOR + 0.04, z, C.holzDunkel, { stuff: 'holz' });
    for (const [px, pz, r] of SÄCKE) sackUp(g, px, FLOOR + 0.04, pz, r, 0.9, false, {});
    läufer(g, 'grund');
    g.beam([LICHT[0], TOP - 0.16, LICHT[2]], [LICHT[0], LICHT[1] + 0.55, LICHT[2]], 0.02, C.eisen);
    lantern(g, ...LICHT, false);
  },
  nah: (g) => {
    stone(g, 1.02, 0.3, FLOOR + 0.42, true);
    turn(g, [[0.28, FLOOR + 1.45], [0.72, FLOOR + 2], [0.78, FLOOR + 2], [0.78, FLOOR + 2.08], [0.7, FLOOR + 2.08], [0.26, FLOOR + 1.5]], 0, 0, 0, C.messing, { seg: 14, stuff: 'metall' });
    for (const s of [-1, 1]) g.beam([s * 0.76, FLOOR + 2.03, 0], [s * 0.76, TOP - 0.16, 0], 0.03, C.eisen, { stuff: 'metall' });
    // Mehlrohr durch den Boden in die Schublade
    g.beam([0.75, FLOOR + 0.5, 0.75], [1.05, FLOOR - 0.05, 1.35], 0.14, C.holzHell, { stuff: 'holz' });
    g.box(0.5, 0.05, 0.5, 1.05, FLOOR + 0.02, 1.35, C.holzDunkel, { stuff: 'holz' });
    // Tisch: Waage mit Garnrollengewicht, Tintenfass, Sackband, bemehlte Platte
    const T = FLOOR + 0.71;
    g.box(0.6, 0.02, 0.86, -1.86, T, -0.02, C.mehl, {});
    g.cyl(0.03, 0.06, 0.62, -1.95, T, -1.2, C.messing, { stuff: 'metall' }, 6);
    g.beam([-1.95, T + 0.6, -1.62], [-1.95, T + 0.5, -0.78], 0.025, C.messing, { stuff: 'metall' });
    for (const [z, y] of [[-1.6, 0.26], [-0.8, 0.16]] as const) { turn(g, [[0, 0], [0.2, 0.06], [0.19, 0.08], [0, 0.03]], -1.95, T + y, z, C.messing, { seg: 10, stuff: 'metall' }); for (const s of [-1, 1]) g.beam([-1.95 + s * 0.17, T + y + 0.07, z], [-1.95, T + y + 0.34, z], 0.01, C.eisen); }
    turn(g, [[0.09, 0], [0.09, 0.03], [0.05, 0.05], [0.05, 0.13], [0.09, 0.15], [0.09, 0.18], [0, 0.18]], -1.95, T + 0.3, -1.6, C.rot, { seg: 8, stuff: 'stoff' });
    g.ball(0.1, -1.95, T + 0.27, -0.8, C.mehl, { sy: 0.8 }, 7);
    // Regal mit Sieben, Stempel und Sackbändern; Schürze am Haken
    g.box(1.7, 0.07, 0.36, -1.25, FLOOR + 1.75, -D + 0.46, C.holz, { stuff: 'holz' });
    for (const [x, c, h] of [[-1.95, C.heide, 0.3], [-1.6, C.creme, 0.4], [-1.25, C.senf, 0.26], [-0.9, C.garnrot, 0.34], [-0.58, C.creme, 0.22]] as const) turn(g, [[0.12, 0], [0.14, h * 0.5], [0.12, h], [0, h]], x, FLOOR + 1.82, -D + 0.46, c, { seg: 8 });
    for (const [x, r] of [[-1.7, 0.3], [-1.02, 0.24]] as const) { turn(g, [[r, -0.05], [r, 0.05], [r - 0.05, 0.05], [r - 0.05, -0.05]], x, FLOOR + 1.35, -D + 0.34, C.holzHell, { rx: Math.PI / 2, seg: 14, stuff: 'holz' }); disc(g, r - 0.05, x, FLOOR + 1.35, -D + 0.32, C.stahl, { rx: Math.PI / 2, seg: 12, stuff: 'metall' }); }
    g.box(0.05, 0.9, 0.55, W - 0.325, FLOOR + 0.9, 0.55, C.rosa, { stuff: 'stoff' });
    g.box(0.06, 0.24, 0.3, W - 0.34, FLOOR + 1.12, 0.55, C.creme, { stuff: 'stoff' });
    for (const s of [-1, 1]) g.beam([W - 0.32, FLOOR + 1.78, 0.55 + s * 0.22], [W - 0.32, FLOOR + 2.05, 0.55], 0.015, C.rosa);
    // Dreibeinhocker aus einem Knopf, Besen
    turn(g, [[0.24, 0], [0.26, 0.05], [0.2, 0.09], [0, 0.07]], -1.12, FLOOR + 0.42, -0.05, C.heide, { seg: 12 });
    for (const [x, z] of circle(3, 0.17)) g.beam([-1.12 + x * 1.2, FLOOR + 0.04, -0.05 + z * 1.2], [-1.12 + x, FLOOR + 0.43, -0.05 + z], 0.025, C.holzDunkel, { stuff: 'holz' });
    g.beam([2.1, FLOOR + 0.4, 1.5], [2.25, FLOOR + 1.9, 1.75], 0.03, C.holz, { stuff: 'holz' });
    g.cone(0.2, 0.44, 2.07, FLOOR + 0.04, 1.46, C.senf, { stuff: 'stoff' }, 8);
    for (const [px2, pz2, r] of SÄCKE) g.at(px2, FLOOR + 0.04, pz2, r, () => { g.torus(0.12, 0.028, 0, 0.7, 0, C.rot, { rx: Math.PI / 2, stuff: 'stoff' }); });
    dust(g, 0.6, 0.6, FLOOR + 0.046, 1.5, { seed: 6, floor: C.holzHell });
    dust(g, 0.45, -1.15, FLOOR + 0.047, 0.45, { seed: 9, floor: C.holzHell });
    läufer(g, 'maschen');
    lantern(g, ...LICHT, true);
    g.cyl(0.09, 0.07, 0.02, KERZE[0], KERZE[1], KERZE[2], C.messing, { stuff: 'metall' }, 8);
    kerze(g, KERZE[0], KERZE[1] + 0.02, KERZE[2], 0.18, { r: 0.04 });
    // Schiefertafel: Klicks je Umdrehung. Es sind immer gleich viele, sie zählt trotzdem nach.
    g.at(1.32, FLOOR + 1.5, -D + 0.3, 0, () => {
      g.box(1.24, 0.72, 0.04, 0, 0, 0, C.holz, { stuff: 'holz' });
      g.box(1.12, 0.6, 0.02, 0, 0.06, 0.02, 0x2c3436);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) g.box(0.014, i % 6 === 5 ? 0.17 : 0.11, 0.008, -0.45 + i * 0.075 + (i > 5 ? 0.07 : 0) - (i % 6 === 5 ? 0.18 : 0), 0.46 - r * 0.17 - (i % 6 === 5 ? 0.03 : 0), 0.028, C.creme, { rz: i % 6 === 5 ? 1.15 : (i % 3) * 0.05 });
    });
  },
};

/** Mit dem Finger ins Mehl gemalt: ein Brot, darüber ein Haken. Heißt ungefähr: war gut. */
function answer(g: Geo): void {
  const ink = 0x7a5534, line = (p: readonly (readonly [number, number])[]) => tube(g, p.map(([x, z]) => [x, 0, z] as const), 0.013, ink, { sides: 4, sy: 0.3 });
  // Vom Hocker aus gelesen: Oben zeigt nach −x.
  line([[0.1, 0.3], [-0.05, 0.31], [-0.12, 0.18], [-0.13, 0], [-0.11, -0.16], [-0.03, -0.27], [0.1, -0.26], [0.1, 0.3]]);
  for (const z of [0.14, 0, -0.14]) line([[-0.09, z + 0.03], [0.02, z - 0.04]]);
  line([[-0.2, 0.12], [-0.16, 0.05], [-0.26, -0.12]]);
}

import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import { KIND } from '../../../view/windows.ts';
import { C, DRY, WARE, WOLLE, ball, band, button, knit, lamp, model, motif, needle, pane, plate, pompom, rnd, skin, spool, strand, stud, turn, type Masche, type Model, type Part, type Pattern, type V3 } from './kit.ts';

/* ------------------------------------------------------------------ Mützen */
type Layer = 'grund' | 'maschen';
export type HatKind = 'bommel' | 'zipfel' | 'ohren';
type Hat = { readonly h: number; readonly path: readonly (readonly [x: number, y: number])[]; readonly girth: (v: number) => number; readonly rows: number; readonly pattern: Pattern; readonly cuff: number; readonly tip: number };
const DOTS = ['..........', '..w.......', '..........', '.......w..', '..........', '..........', 'pppppppppp', '.p.p.p.p.p', 'pppppppppp', '..........', '..........', '..w....w..', '.www..www.', 'wwwwwwwwww', 'wwwwwwwwww', '.www..www.', '..w....w..'];
const EARS = ['..........', '..........', '..........', 's.s.s.s.s.', '.s.s.s.s.s', '..........', '..........', 'wwwwwwwwww', '....w.....', '...www....', '..wwwww..w', '.wwwwwww..', '...www....', '..wwwww...', '.wwwwwww..', '....s.....', 'wwwwwwwwww'];
const HATS: Readonly<Record<HatKind, Hat>> = {
  bommel: { h: 3.3, path: [[0, 0], [0, 0.4], [0.04, 0.75], [0.1, 1]], girth: (v) => Math.pow(Math.cos(v * Math.PI * 0.485), 0.62), rows: 15, pattern: motif(DOTS, { w: C.creme, p: C.petrol }, C.senf), cuff: C.petrol, tip: C.creme },
  zipfel: { h: 4.4, path: [[0, 0], [0, 0.34], [0.08, 0.68], [0.36, 0.95], [0.72, 0.92], [0.94, 0.6]], girth: (v) => 1 - Math.pow(v, 0.82) * 0.93, rows: 18, pattern: (_, r) => (r % 6 < 3 ? C.moos : C.creme), cuff: C.moos, tip: C.senf },
  ohren: { h: 3.0, path: [[0, 0], [0, 0.5], [0, 1]], girth: (v) => Math.pow(Math.cos(v * Math.PI * 0.485), 0.55), rows: 15, pattern: motif(EARS, { w: C.creme, s: C.rosa }, C.pflaume), cuff: C.creme, tip: C.rosa },
};
/** Punkt auf dem Mützenweg, stückweise weich */
const along = (p: Hat['path'], v: number): [number, number] => {
  const n = p.length - 1, k = Math.min(n - 1, Math.floor(v * n)), t = v * n - k, a = p[Math.max(0, k - 1)]!, b = p[k]!, c = p[k + 1]!, d = p[Math.min(n, k + 2)]!;
  const f = (i: 0 | 1) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
  return [f(0), f(1)];
};
/** Mütze über einem Grundriss w × d: unten fast eckig, oben rund. Unterkante bei y = 0. */
const crown = (hat: Hat, w: number, d: number, out = 0) => (u: number, v: number): V3 => {
  const a = u * Math.PI * 2, n = 2 + 4 * (1 - Math.min(1, v * 1.6)) ** 2, s = Math.sin(a), c = Math.cos(a), k = (Math.abs(s) ** n + Math.abs(c) ** n) ** (-1 / n);
  const p = along(hat.path, v), q = along(hat.path, Math.min(1, v + 0.01)), o = along(hat.path, Math.max(0, v - 0.01));
  const tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty) || 1, r = hat.girth(v), rx = s * k * ((w / 2) * r + out), rz = c * k * ((d / 2) * r + out);
  return [p[0] * hat.h + (ty / l) * rx, p[1] * hat.h - (tx / l) * rx, rz];
};
/** Mützendach auf ein Haus mit Grundfläche w × d; y ist die Traufe. Ohne Bommel bleibt ein Fadenrest. */
export function hatRoof(g: Geo, kind: HatKind, w: number, d: number, y: number, layer: Layer): void {
  const hat = HATS[kind], W = w + 0.5, D = d + 0.5, top = crown(hat, W, D);
  g.at(0, y, 0, 0, () => {
    knit(g, 30, hat.rows, top, hat.pattern, layer, { snow: 0.12 });
    // Bündchen: zwei rechts, zwei links, nach außen umgeschlagen
    const cuff = crown({ ...hat, path: [[0, 0], [0, 1]], h: 0.8, girth: () => 1 }, W, D);
    const EDGE = [[-0.28, -0.3], [-0.26, 0.14], [0.02, 0.24], [0.32, 0.2], [0.5, 0.08], [0.56, -0.45]] as const;
    const roll = (ribs: number, o: number) => (u: number, v: number): V3 => {
      const [y, e] = EDGE[Math.round(v * 5)]!, rib = ribs && e > 0 ? (Math.round(u * ribs * 3) % 3 ? 0.055 : -0.03) : 0, p = cuff(u, 0), k = 1 + (e + o + rib) / Math.hypot(p[0], p[2]);
      return [p[0] * k, y, p[2] * k];
    };
    if (layer === 'grund') {
      skin(g, 30, 5, roll(0, -0.045), hat.cuff, { snow: 0.25, loop: true });
      g.box(w + 0.04, 0.06, d + 0.04, 0, -0.1, 0, C.dunkel, DRY);
    } else skin(g, 90, 5, roll(30, 0.02), hat.cuff, { snow: 0.25, loop: true });
    if (kind !== 'ohren') return;
    // Ohrenklappen seitlich, davor geflochtene Bänder
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 0.17);
      const flap = (u: number, v: number): V3 => { const h = 1 - v, b = Math.sqrt(Math.max(0, 1 - h ** 2.6)) * 0.95; return [x + s * 0.05 * Math.sin(v * 3), -1.5 + v * 1.45, (u - 0.5) * 2 * b * -s]; };
      knit(g, 9, 7, flap, (_, r) => (r === 3 ? C.creme : C.pflaume), layer, DRY);
      if (layer === 'grund') { skin(g, 6, 5, (u, v) => { const p = flap(1 - u, v); return [p[0] - s * 0.07, p[1], p[2]]; }, C.rosa, DRY); strand(g, [[x, -1.45, 0], [x + s * 0.1, -1.8, 0.05], [x + s * 0.02, -2.05, 0]], 0.06, C.creme, { n: 6, snow: 0 }); }
      else { for (let i = 0; i < 5; i++) g.ball(0.09, x + s * (0.03 + (i % 2) * 0.05), -1.5 - i * 0.12, 0.02, i % 2 ? C.creme : C.rosa, { snow: 0, sy: 1.2 }, 6); g.ball(0.16, x + s * 0.03, -2.12, 0, C.rosa, DRY, 8); }
    }
  });
}
/** Wo der Bommel sitzt, gemessen von der Traufe */
export const hatTip = (kind: HatKind): V3 => { const h = HATS[kind], p = along(h.path, 1); return kind === 'zipfel' ? [p[0] * h.h, p[1] * h.h - 0.25, 0] : [p[0] * h.h, p[1] * h.h + 0.3, 0]; };

/* -------------------------------------------------------------- Mützenhäuser */
const WALL = 2.35;
type Cottage = { readonly name: string; readonly kind: HatKind; readonly w: number; readonly d: number; readonly wall: number; readonly door: number; readonly side: 1 | -1; readonly sign: string; readonly loose?: boolean };
/** Kleines Haus unter einer Mütze, Tür nach +z */
function cottage(o: Cottage): Model<Masche> {
  const { kind, w, d, side } = o, dx = side * w * 0.24, tip = hatTip(kind), at: V3 = [tip[0], WALL + tip[1], tip[2]], win = -side * w * 0.22;
  const windows = [pane(win, 1.35, d / 2 + 0.02, 0, 1.05, 0.95, kind === 'ohren' ? KIND.familie : kind === 'zipfel' ? KIND.leser : KIND.bogen), pane(0, 1.35, -d / 2 - 0.02, Math.PI, 1, 0.9, KIND.pflanze), ...(kind === 'ohren' ? [] : [pane(w / 2 + 0.02, 1.35, 0, Math.PI / 2, 0.95, 0.9, KIND.katze), pane(-w / 2 - 0.02, 1.35, 0, -Math.PI / 2, 0.95, 0.9, KIND.regal)])];
  const draw = (g: Geo): void => { pompom(g, 0.62, 0, 0, 0, HATS[kind].tip, 'grund'); pompom(g, 0.62, 0, 0, 0, HATS[kind].tip, 'maschen'); };
  const parts: readonly Part[] = o.loose ? [{ name: 'bommel', at, draw }] : [];
  return model({
    name: o.name, area: { x0: -w / 2 - 0.9, x1: Math.max(w / 2 + 0.9, tip[0] + 0.95), z0: -d / 2 - 0.6, z1: d / 2 + 1.3, top: WALL + 5.2 },
    base: (g) => {
      g.box(w + 0.24, 0.22, d + 0.24, 0, 0, 0, C.stein);
      g.box(w, WALL - 0.18, d, 0, 0.18, 0, o.wall, DRY);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(0.16, 0.16, WALL - 0.194, x * w / 2, 0.2, z * d / 2, C.creme, DRY, 10);
      g.box(0.95, 1.75, 0.1, dx, 0.2, d / 2 + 0.03, o.door, DRY);
      g.box(1.3, 0.14, 0.7, dx, 0, d / 2 + 0.4, C.stein);
      hatRoof(g, kind, w, d, WALL, 'grund');
      if (!o.loose) pompom(g, 0.62, ...at, HATS[kind].tip, 'grund');
    },
    detail: (g) => {
      hatRoof(g, kind, w, d, WALL, 'maschen');
      if (!o.loose) pompom(g, 0.62, ...at, HATS[kind].tip, 'maschen');
      else strand(g, [[at[0], at[1] - 0.45, 0], [at[0] + 0.1, at[1] - 0.12, 0.05], [at[0] + 0.32, at[1] - 0.05, 0.1], [at[0] + 0.42, at[1] - 0.3, 0.12]], 0.04, C.creme, { n: 10, snow: 0 });
      // Garn um die Eckpfosten gewickelt
      for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0.62, 0.78, 1.76]) turn(g, [[0.16, -0.08], [0.215, 0], [0.16, 0.08]], x * w / 2, y, z * d / 2, HATS[kind].cuff === C.creme ? C.pflaume : HATS[kind].cuff, { snow: 0, seg: 8 });
      // Tür: Knöpfe als Beschlag, eine Reihe Knopfleiste
      for (const y of [0.55, 0.95, 1.35]) stud(g, 0.1, dx, y + 0.1, d / 2 + 0.1, C.creme);
      for (const s of [-1, 1]) g.box(0.09, 1.84, 0.14, dx + s * 0.53, 0.22, d / 2 + 0.05, C.creme, DRY);
      g.box(1.2, 0.1, 0.2, dx, 2.0, d / 2 + 0.05, C.creme, DRY);
      g.ball(0.05, dx + 0.34, 1.0, d / 2 + 0.12, C.messing, DRY, 7);
      g.ball(0.11, dx - side * 0.86, 1.72, d / 2 + 0.22, C.warm, { snow: 0, glow: 2.6 }, 10);
      turn(g, [[0.17, 0], [0.13, 0.2], [0, 0.22]], dx - side * 0.86, 1.78, d / 2 + 0.22, C.stahl, { seg: 12, snow: 0.3 });
      g.beam([dx - side * 0.86, 1.96, d / 2], [dx - side * 0.86, 1.96, d / 2 + 0.24], 0.025, C.eisen, DRY);
      for (const q of windows) {
        const e = q.m.elements, ry = Math.atan2(e[8]!, e[10]!);
        g.at(e[12]!, e[13]!, e[14]!, ry, () => {
          for (const s of [-1, 1]) { g.box(0.09, q.h + 0.16, 0.08, s * (q.w / 2 + 0.03), -q.h / 2 - 0.08, 0.02, C.creme, DRY); g.box(0.26, q.h + 0.05, 0.05, s * (q.w / 2 + 0.22), -q.h / 2, 0.02, o.door, DRY); stud(g, 0.07, s * (q.w / 2 + 0.22), 0.1, 0.06, C.creme); }
          g.box(q.w + 0.3, 0.09, 0.2, 0, -q.h / 2 - 0.12, 0.06, C.creme, { snow: 0.7 });
          g.box(q.w + 0.14, 0.08, 0.09, 0, q.h / 2, 0.02, C.creme, DRY);
        });
      }
      // Knopfreihe als Fries, Fußmatte, Garnrolle neben der Tür
      for (let i = 0; i < 6; i++) stud(g, 0.085, -w / 2 + 0.42 + i * ((w - 0.84) / 5), 0.36, d / 2 + 0.028, WOLLE[(i * 3 + 1) % 8]!);
      knit(g, 9, 5, (u, v) => [dx + (u - 0.5) * 0.9, 0.155, d / 2 + 0.68 - v * 0.5], (c, r) => ((c + r) % 2 ? C.senf : C.ziegel), 'grund', DRY);
      spool(g, 0.24, 0.5, dx + side * 0.86, 0, d / 2 + 0.42, WOLLE[(w * 10) % 8 | 0]!, { fine: true, snow: 0.5 });
      ball(g, 0.17, dx + side * 0.86, 0.66, d / 2 + 0.42, C.himmel, 3, { snow: 0.4 });
    },
    parts, pose: (s) => ({ bommel: { show: !s.bommelLos } }), windows,
    lamps: [lamp(dx, 1.7, d / 2 + 0.7, 3.6, 0.6)],
    signs: [plate(o.sign, dx, 2.2 - 0.24, d / 2 + 0.17, 0, 0.98, 0.2, { bg: '#f3e8d0', fg: '#33231c', px: 220 })],
  });
}
export const zweiRechts = cottage({ name: 'mützenhaus-bommel', kind: 'bommel', w: 4.6, d: 4, wall: C.putz, door: C.petrol, side: 1, sign: 'Zwei rechts', loose: true });
export const zweiLinks = cottage({ name: 'mützenhaus-ohren', kind: 'ohren', w: 4.4, d: 4.2, wall: 0xf0cdb4, door: C.pflaume, side: -1, sign: 'Zwei links' });
export const eineFallen = cottage({ name: 'mützenhaus-zipfel', kind: 'zipfel', w: 3.8, d: 3.8, wall: 0xd8dcc0, door: C.ziegel, side: 1, sign: 'Eine fallen gelassen' });

/* ------------------------------------------------------------ Knopfbrunnen */
/** Vier Knöpfe, eine Rolle, und das Wasser ist Garn. Durchmesser 5,6 mit Stufe. */
const POOL = 0.52;
export const knopfbrunnen = model({
  name: 'knopfbrunnen', area: { x0: -2.8, x1: 2.8, z0: -2.8, z1: 2.8, top: 3.6 },
  base: (g) => {
    turn(g, [[2.75, 0], [2.75, 0.14], [0, 0.14]], 0, 0, 0, C.stein, { seg: 32 });
    turn(g, [[2.05, 0.14], [2.3, 0.3], [2.3, 0.72], [2.2, 0.8], [1.98, 0.8], [1.9, 0.72], [1.9, 0.4]], 0, 0, 0, C.senf, { seg: 28, snow: 0.5 });
    g.cyl(1.92, 1.92, 0.03, 0, POOL - 0.09, 0, C.petrolHell, DRY, 32);
    spool(g, 0.62, 1.5, 0, 0.4, 0, C.creme, { seg: 14, fine: true, snow: 0.3 });
    button(g, 1.2, 0.26, 0, 1.9, 0, C.ziegel, { snow: 0.45 });
    spool(g, 0.3, 0.6, 0, 2.12, 0, C.petrolHell, { seg: 14, snow: 0.3 });
    button(g, 0.62, 0.18, 0, 2.72, 0, C.creme, { snow: 0.5, thread: C.ziegel });
    // Garnwasser: acht Fäden vom oberen Knopf, zwölf vom unteren
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); strand(g, [[s * 1.05, 2.1, c * 1.05], [s * 1.27, 2.14, c * 1.27], [s * 1.42, 1.7, c * 1.42], [s * 1.5, POOL - 0.05, c * 1.5]], 0.045, i % 2 ? C.himmel : 0xd5e8ee, { n: 7, seg: 5, snow: 0.1 }); }
  },
  detail: (g) => {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, s = Math.sin(a), c = Math.cos(a); strand(g, [[s * 0.5, 2.86, c * 0.5], [s * 0.68, 2.88, c * 0.68], [s * 0.8, 2.6, c * 0.8], [s * 0.84, 2.1, c * 0.84]], 0.03, i % 2 ? C.himmel : 0xd5e8ee, { n: 8, seg: 4, snow: 0.1 }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; turn(g, [[0.14, -0.05], [0.07, 0.05]], Math.sin(a) * 1.5, POOL + 0.03, Math.cos(a) * 1.5, 0xe8f2f5, { snow: 0, seg: 7 }); }
    // Lichter unter dem großen Knopf
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.ball(0.075, Math.sin(a) * 0.86, 1.84, Math.cos(a) * 0.86, C.warm, { snow: 0, glow: 3 }, 8); }
    // Kleine Knöpfe als Wunschmünzen, einer liegt daneben
    for (let i = 0; i < 9; i++) { const a = rnd(i, 1) * 6.28, r = 0.95 + rnd(i, 2) * 0.35; g.cyl(0.085, 0.085, 0.03, Math.sin(a) * r, POOL + 0.055, Math.cos(a) * r, WOLLE[i % 8]!, { snow: 0, rx: (rnd(i, 4) - 0.5) * 0.3 }, 10); }
    button(g, 0.16, 0.05, 2.1, 0.14, 1.35, WARE.band, DRY);
    // Eisfransen am Beckenrand
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2 + rnd(i) * 0.1, h = 0.12 + rnd(i, 3) * 0.2; g.cone(0.035, h, Math.sin(a) * 2.31, 0.72 - h, Math.cos(a) * 2.31, 0xcfe6f0, { snow: 0 }, 5); }
    for (let i = 0; i < 4; i++) for (const y of [0.42, 0.6]) stud(g, 0.075, Math.sin(i * 1.571) * 2.3, y, Math.cos(i * 1.571) * 2.3, C.petrol, i * 1.571);
  },
  parts: [{ name: 'strudel', at: [0, POOL, 0], draw: (g) => { for (let k = 0; k < 3; k++) strand(g, Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * 9 + k * 2.094, r = 0.7 + t * 1.14; return [Math.sin(a) * r, Math.sin(t * 20) * 0.012, Math.cos(a) * r] as const; }), 0.062, [C.himmel, 0xd5e8ee, C.petrolHell][k]!, { n: 40, seg: 4, snow: 0.1 }); } }],
  pose: (s) => ({ strudel: { ry: s.t * 0.35 } }),
  lamps: [lamp(0, 1.6, 0, 5, 0.65)],
  signs: [plate('Trinkgarn', 0, 0.28, 2.77, 0, 0.8, 0.2, { bg: '#f3e8d0', fg: '#2c5a63', px: 200 })],
});

/* ------------------------------------------------------ Handschuh-Wegweiser */
/** Handschuh, zeigt nach +x, Bündchen bei x = 0 */
function mitten(g: Geo, main: number, trim: number, layer: Layer): void {
  const hand = (u: number, v: number): V3 => { const a = -u * Math.PI * 2, r = Math.sin((0.26 + v * 0.6) * Math.PI) ** 0.5; return [0.2 + v * 0.58, Math.sin(a) * 0.27 * r, Math.cos(a) * 0.15 * r]; };
  knit(g, 12, 6, hand, (_, r) => (r === 1 || r === 3 ? trim : main), layer, { snow: 0.3 });
  if (layer === 'grund') {
    g.ball(0.17, 0.77, 0.02, 0, main, { snow: 0.3, sx: 0.6, sz: 0.62 }, 10);
    for (let i = 0; i < 3; i++) g.ball(0.085, 0.86 - i * 0.03, 0.02 - i * 0.1, 0.02, main, { snow: 0.2, sz: 1.3 }, 8);
    strand(g, [[0.7, 0.12, 0], [1.0, 0.135, 0], [1.3, 0.13, 0]], 0.082, main, { n: 3, seg: 8, snow: 0.3 });
    g.ball(0.082, 1.3, 0.13, 0, main, { snow: 0.3 }, 8);
    strand(g, [[0.36, 0.16, 0.02], [0.42, 0.36, 0.03], [0.52, 0.47, 0.03]], 0.085, main, { n: 6, seg: 8, snow: 0.4 });
    g.ball(0.088, 0.53, 0.485, 0.03, main, { snow: 0.4 }, 8);
    g.add(CUFF, 0.1, 0, 0, 1, 1, 1, trim, { rz: -Math.PI / 2, sz: 0.62, snow: 0.3 });
  } else for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.beam([-0.06, Math.sin(a) * 0.262, Math.cos(a) * 0.165], [0.25, Math.sin(a) * 0.255, Math.cos(a) * 0.16], 0.03, trim, { snow: 0.3 }); }
}
const CUFF = new THREE.CylinderGeometry(0.25, 0.26, 0.32, 14).toNonIndexed();
export type Way = { readonly text: string; readonly ry: number };
/** Wegweiser: eine Stricknadel, je Ziel ein Handschuh. `ry` dreht +x auf das Ziel. */
export function wegweiser(ways: readonly Way[]): Model<Masche> {
  const hues = [[C.petrol, C.creme], [WARE.band, C.creme], [C.senf, C.pflaume], [C.moos, C.creme]] as const, y = (i: number): number => 3.2 - i * 0.82;
  const put = (g: Geo, layer: Layer): void => ways.forEach((w, i) => g.at(0, y(i), 0, w.ry, () => g.at(0.1, 0, 0, 0, () => { const [main, trim] = hues[i % 4]!; mitten(g, main, trim, layer); }, 1.12)));
  return model({
    name: 'handschuh-wegweiser', area: { x0: -1.7, x1: 1.7, z0: -1.7, z1: 1.7, top: 4.5 },
    base: (g) => { needle(g, [0, 0, 0], [0, 3.95, 0], 0.075, C.stahl, C.ziegel); spool(g, 0.42, 0.42, 0, 0, 0, C.petrol, { seg: 16, fine: true, snow: 0.5 }); put(g, 'grund'); },
    detail: (g) => {
      put(g, 'maschen');
      ways.forEach((w, i) => g.at(0, y(i), 0, w.ry, () => { g.box(1.16, 0.24, 0.05, 0.72, -0.56, 0, C.holzHell, { snow: 0.5 }); for (const x of [0.3, 1.1]) g.beam([x, -0.34, 0], [x, -0.12, 0], 0.012, C.dunkel, DRY); band(g, 0.09, 0.04, 0, 0, 0, C.creme, { snow: 0, seg: 10 }); }));
      // Der zweite Handschuh des untersten Paars, verloren und aufgehängt
      g.at(0.36, 0, 0.42, 0.5, () => { g.box(0.05, 0.7, 0.05, 0, 0, 0, C.balken, DRY); g.box(0.62, 0.3, 0.03, 0, 0.5, 0.04, C.creme, { snow: 0.3 }); });
    },
    signs: [
      ...ways.flatMap((w, i) => [0, Math.PI].map((f) => { const a = w.ry, n = f ? -0.032 : 0.032; return plate(w.text, Math.cos(a) * 0.72 + Math.sin(a) * n, y(i) - 0.44, -Math.sin(a) * 0.72 + Math.cos(a) * n, a + f, 1.1, 0.2, { bg: '#f3e8d0', fg: '#33231c', px: 200, border: '' }); })),
      plate('Fundsache:\nlinker Handschuh, zeigt falsch', 0.36 + Math.sin(0.5) * 0.06, 0.65, 0.42 + Math.cos(0.5) * 0.06, 0.5, 0.58, 0.26, { bg: '#f3e8d0', fg: '#a8382f', px: 300, border: '' }),
    ],
  });
}

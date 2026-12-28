import type { Geo } from '../../../view/geo.ts';
import { TAU, clamp } from '../../../core/math.ts';
import { KIND } from '../../../view/windows.ts';
import { kerze } from '../../einrichtung.ts';
import { WARE, type Model, type V3 } from '../../model.ts';
import type { Raum } from '../raum.ts';
import { knit } from '../spinnerei/kit.ts';
import { C, DRY, circle, cog, disc, dust, lantern, lining, pinwheel, sackDown, sackUp, shell, sheet, stone, tube, turn, windowAt, type P2 } from './kit.ts';
import { level, type MuehlenState } from './zustand.ts';

/** Rutsch, der Fingerhut: rund, träge, mit Strickmütze. Unten rauschen die Säcke heraus, oben wohnt Wanda. Der Mütze fehlt der Bommel; er weidet. */
const OPEN = 0.93, WALL = 0.22, UP = 3.25, CEIL = 5.85, AXIS = 10, FRONT = 3.75, SHAFT = -1.35;
const silver = 0xb3bcc1, silverDark = 0x8d979e;
const LOW: readonly P2[] = [[3.95, 0.4], [4.02, 0.55], [3.95, 0.72], [3.78, 0.8], [3.62, 3.2], [3.45, CEIL]];
const HIGH: readonly P2[] = [[3.45, CEIL], [3.52, 5.95], [3.52, 6.15], [3.43, 6.25], [3.3, 8.3]];
const rAt = (y: number): number => 3.8 - (y - 0.8) * 0.0675;
const at = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];

/* ------------------------------------------------------------- Rundrutsche */
const SR = 4.55, A0 = 2.95, A1 = 1.02, RUN = 2.5, ARC = (A0 - A1) * SR, LEN = ARC + RUN, Y0 = 6.5, Y1 = 1.05;
/** Mittellinie von oben (0) nach unten (1): halb um den Fingerhut, dann geradeaus auf das Nadelkissen. `ry` dreht einen liegenden Sack in Fahrtrichtung. */
export function slidePath(t: number): { x: number; y: number; z: number; ry: number; rz: number } {
  const d = clamp(t) * LEN, a = A0 - Math.min(d, ARC) / SR, over = Math.max(0, d - ARC), q = clamp(t);
  const y = Y0 + (Y1 - Y0) * (q * 1.12 - 0.12 * q ** 4);
  return { x: Math.sin(a) * SR - Math.cos(a) * over, y, z: Math.cos(a) * SR + Math.sin(a) * over, ry: Math.atan2(-Math.sin(a), -Math.cos(a)), rz: Math.atan(((Y1 - Y0) * (1.12 - 0.48 * q ** 3)) / LEN) };
}
/** Querschnitt der Rinne: v von der inneren zur äußeren Wange */
const chute = (u: number, v: number, w = 0.52, drop = 0): V3 => {
  const p = slidePath(u), nx = Math.sin(p.ry), nz = Math.cos(p.ry), k = (v - 0.5) * 2;
  // nx, nz zeigt quer zur Fahrt nach außen, sobald die Achse längs liegt.
  return [p.x + nx * k * w, p.y - drop + Math.abs(k) ** 3 * 0.34, p.z + nz * k * w];
};

/* ----------------------------------------------------------------- Mütze */
const CAP: readonly P2[] = [[3.42, 0], [3.56, 0.1], [3.58, 0.5], [3.5, 0.98], [3.36, 1.05]], CROWN: readonly P2[] = [[3.36, 1], [3.3, 1.5], [3.02, 2.2], [2.45, 2.9], [1.6, 3.5], [0.75, 3.85], [0.3, 3.98]];
const TILT = -0.075, CY = 7.95;
const capPoint = (a: number, r: number, y: number): V3 => {
  const x = Math.sin(a) * r;
  return [x * Math.cos(TILT) - y * Math.sin(TILT), CY + x * Math.sin(TILT) + y * Math.cos(TILT), Math.cos(a) * r];
};
const crownR = (y: number): number => {
  for (let i = 1; i < CROWN.length; i++) if (y <= CROWN[i]![1]) { const a = CROWN[i - 1]!, b = CROWN[i]!; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); }
  return 0.3;
};

export const rutsch: Model<MuehlenState> = {
  name: 'Rutsch',
  area: { x0: -5.7, x1: 5.7, z0: -5.6, z1: 7.6, top: 14.4 },
  base: (g) => {
    // Mantelknopf als Fundament
    turn(g, [[5.4, -0.5], [5.55, 0.1], [5.45, 0.4], [5.05, 0.44], [4.85, 0.3], [0, 0.3]], 0, 0, 0, C.heide, { seg: 36, snow: 0.8 });
    // Fingerhut mit offener Front über zwei Geschosse
    shell(g, LOW, WALL, OPEN, { out: silver, cut: silverDark }, { seg: 32, snow: 0.2 });
    turn(g, HIGH, 0, 0, 0, silver, { seg: 32, snow: 0.3 });
    // Strickmütze, leicht verrutscht
    turn(g, CAP, 0, CY, 0, C.senf, { seg: 44, rz: TILT, snow: 0.7, tint: (_i, k) => (k % 2 ? 0.78 : 1) });
    turn(g, CROWN, 0, CY, 0, C.senf, { seg: 44, soft: true, rz: TILT, tint: (i) => (i === 1 ? 0.82 : 1) });
    g.cyl(0.17, 0.17, 1.9, 0, AXIS - 0.95, 2.9, C.eisen, { rx: Math.PI / 2, snow: 0 }, 8);
    // Rutsche: Rinne, Unterseite, Stützen aus Stecknadeln, Luke
    sheet(g, 34, 6, (u, v) => chute(u, v), 0xd9893b, { snow: 0, back: 0xa8622a });
    for (const t of [0.14, 0.32, 0.5, 0.68]) { const p = slidePath(t), r = Math.hypot(p.x, p.z) + 0.42, a = Math.atan2(p.x, p.z); const [x, , z] = at(a, r, 0); g.cyl(0.07, 0.07, p.y + 0.1, x, 0.2, z, C.stahl, DRY, 6); g.ball(0.17, x, p.y + 0.38, z, C.garnrot, { snow: 0.5 }, 9); }
    g.at(...at(A0, rAt(6.6) - 0.06, 6.35), A0, () => { g.box(1.5, 1.5, 0.3, 0, 0, 0, C.holzDunkel, { snow: 0.6 }); g.box(1.1, 1.15, 0.05, 0, 0.12, 0.16, 0x2a1d16, DRY); });
    // Nadelkissen fängt die Säcke
    const e = slidePath(1);
    g.ball(1.05, e.x - 0.35, 0.34, e.z + 0.55, C.garnrot, { sy: 0.52, snow: 0.5 }, 16);
    // Ofenrohr ab der Wand und Schornstein
    g.beam([3.24, UP + 1.95, -1.6], [3.75, UP + 1.95, -1.85], 0.12, C.eisen, DRY);
    g.cyl(0.16, 0.16, 3.2, 3.75, UP + 1.85, -1.85, C.eisen, DRY, 8);
    g.cone(0.32, 0.26, 3.75, UP + 5.15, -1.85, C.eisen, { snow: 0.9 }, 8);
    lantern(g, -3.5, 2.55, 2.75, false);
    g.box(2.3, 0.56, 0.1, 0, UP - 0.58, 3.5, C.holzDunkel, DRY);
  },
  detail: (g) => {
    // Grübchen des Fingerhuts, gegeneinander versetzt
    const e = 2.35;
    for (let k = 0; k < 15; k++) {
      const y = 1.15 + k * 0.46;
      if (y > 5.7 && y < 6.4) continue;
      const r = rAt(y) + 0.012, open = y < 5.8 ? OPEN + 0.12 : 0.6, n = 30;
      for (let i = 0; i < n; i++) {
        const a = ((i + (k % 2) / 2) / n) * TAU;
        if (Math.min(a, TAU - a) < open || y > 7.8 || (Math.abs(a - A0) < 0.34 && y > 6.2)) continue;
        disc(g, 0.13, ...at(a, r, y), silverDark, { rx: Math.PI / 2, ry: a, seg: 6, snow: 0 });
      }
    }
    // Maschen: Bündchen und ein rotes Zackenband
    for (const [y, c, n] of [[1.62, C.garnrot, 40], [1.88, C.creme, 40], [2.14, C.garnrot, 38]] as const) for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const a = ((i + s * 0.23) / n) * TAU, p = capPoint(a, crownR(y) + 0.02, y);
      g.box(0.13, 0.27, 0.07, p[0], p[1] - 0.13, p[2], c, { ry: a, rz: s * 0.45, snow: 0.5 });
    }
    for (let i = 0; i < 22; i++) tube(g, [0.06, 0.3, 0.6, 0.94].map((y) => capPoint((i / 22) * TAU, 3.56 + Math.sin(y * 3) * 0.05, y)), 0.11, 0xe8b14c, { sides: 4, snow: 0.6 });
    // Wo der Bommel saß: drei lose Fäden
    for (const [dx, dz, l] of [[0.3, 0.1, 0.5], [-0.25, 0.22, 0.36], [0.05, -0.3, 0.44]] as const) { const p = capPoint(0, 0, 3.96); tube(g, [p, [p[0] + dx * 0.4, p[1] + l, p[2] + dz * 0.4], [p[0] + dx * 1.3, p[1] + l * 0.9, p[2] + dz * 1.3], [p[0] + dx * 1.9, p[1] + l * 0.4, p[2] + dz * 1.8]], 0.035, C.garnrot, { sides: 4, ply: 0.3, snow: 0 }); }
    // Rand der Rutsche, Stoßnaht
    for (const v of [0, 1]) tube(g, Array.from({ length: 35 }, (_, i) => chute(i / 34, v)), 0.055, C.holzDunkel, { sides: 5, snow: 0.5 });
    // Kissen: Naht und Nadeln
    const end = slidePath(1), kx = end.x - 0.35, kz = end.z + 0.55;
    for (const [x, z, a] of circle(6, 0.5)) tube(g, [0, 0.35, 0.7, 1].map((t) => { const b = t * 1.35; return [kx + Math.sin(a) * Math.sin(b) * 1.07, 0.34 + Math.cos(b) * 0.565, kz + Math.cos(a) * Math.sin(b) * 1.07] as const; }), 0.03, x * z > 0 ? 0x8c2620 : 0x9c2c25, { sides: 4, snow: 0.2 });
    for (const [x, z, c] of [[0.78, 0.35, C.petrol], [0.6, 0.62, C.senf], [-0.75, 0.42, C.creme]] as const) { g.beam([kx + x, 0.55, kz + z], [kx + x * 1.25, 1.35, kz + z * 1.25], 0.022, C.stahl, DRY); g.ball(0.09, kx + x * 1.25, 1.38, kz + z * 1.25, c, { snow: 0.4 }, 7); }
    // Knopfrand, Stufen
    for (const [x, z, a] of circle(36, 5.25, 0.05)) g.box(0.12, 0.03, 0.3, x, 0.42, z, 0x634877, { ry: a, snow: 0.3 });
    for (let i = 0; i < 2; i++) turn(g, [[0.9 - i * 0.2, 0], [0.9 - i * 0.2, 0.14], [0, 0.14]], -0.6, 0.0 + i * 0.14, 5.75 - i * 0.25, i ? C.creme : C.petrolHell, { seg: 16, snow: 0.5 });
    // Schornsteinmanschette am Silber
    disc(g, 0.26, ...at(1.98, rAt(5.2) + 0.03, UP + 1.95), C.messing, { rx: Math.PI / 2, ry: 1.98, seg: 10, snow: 0 });
    // Fensterrahmen
    for (const a of [-1.75, 1.45, -2.6]) g.at(...at(a, rAt(4.6) + 0.02, 4.15), a, () => { g.box(1.02, 0.1, 0.26, 0, -0.08, 0, C.creme, { snow: 0.8 }); g.box(1.02, 0.1, 0.22, 0, 0.9, -0.02, C.creme, { snow: 0.8 }); for (const s of [-1, 1]) g.box(0.1, 0.92, 0.2, s * 0.46, 0, 0, C.creme, DRY); });
    lantern(g, -3.5, 2.55, 2.75, true);
    g.beam([-3.0, 3.2, 2.35], [-3.55, 3.18, 2.8], 0.03, C.eisen, DRY);
    // Bank neben der Tür: ein Holzstiel auf zwei Garnrollen
    g.at(-4.35, 0.42, e, -1.05, () => { g.box(1.7, 0.08, 0.42, 0, 0.42, 0, C.holzHell, { snow: 0.7 }); for (const s of [-1, 1]) turn(g, [[0.2, 0], [0.2, 0.06], [0.12, 0.09], [0.12, 0.33], [0.2, 0.36], [0.2, 0.42]], s * 0.58, 0, 0, s > 0 ? C.petrol : C.garnrot, { seg: 10, snow: 0 }); });
  },
  parts: [
    { name: 'rutsch-rad', at: [0, AXIS, FRONT], draw: (g) => pinwheel(g, { r: 4.35, blades: 8, front: (_i, j) => (j === 4 ? C.garnrot : j === 2 ? 0xf6d58a : C.creme), back: C.senf, knopf: C.heide, kopf: C.creme }) },
    { name: 'rutsch-welle', at: [0, 1.2, SHAFT], draw: (g) => {
      turn(g, [[1.14, 0], [1.14, 0.3], [1.08, 0.36], [0.3, 0.36], [0.16, 0.22], [0, 0.22]], 0, 0, 0, C.stein, { seg: 18, stuff: 'stein' });
      for (const [x, z, a] of circle(3, 0.7)) g.box(0.2, 0.03, 0.36, x, 0.35, z, C.eisen, { ry: a, stuff: 'metall' });
      g.cyl(0.1, 0.1, CEIL - 1.44, 0, 0.22, 0, C.holz, { stuff: 'holz' }, 8);
      // Die Welle geht mitten durch die Wohnung. Wanda trocknet daran ihre Handschuhe und Socken.
      const y = UP - 1.2 + 2.05;
      cog(g, 0.4, 10, 0.12, 0, y + 0.3, 0, C.holzHell);
      g.torus(0.62, 0.025, 0, y, 0, C.holzHell, { rx: Math.PI / 2, stuff: 'holz' });
      for (const [x, z] of circle(3, 0.62)) g.beam([0, y, 0], [x, y, z], 0.02, C.holzHell, { stuff: 'holz' });
      circle(6, 0.62, 0.3).forEach(([x, z, a], i) => g.at(x, y, z, a, () => {
        const c = [C.garnrot, C.garnrot, C.senf, C.petrolHell, C.petrolHell, C.creme][i]!;
        g.box(0.14, 0.32, 0.07, 0, -0.36, 0, c, { stuff: 'stoff' });
        g.box(0.15, 0.07, 0.08, 0, -0.1, 0, C.creme, { stuff: 'stoff' });
        if (i % 3) g.box(0.13, 0.11, 0.2, 0, -0.42, 0.08, c, { stuff: 'stoff' }); else g.box(0.07, 0.15, 0.06, 0.1, -0.28, 0, c, { rz: -0.5, stuff: 'stoff' });
      }));
    } },
    { name: 'rutsch-sack', at: [0, 0, 0], draw: (g) => sackDown(g, 0, 0.06, 0, 0, true, DRY) },
    ...[1, 2, 3].map((n) => ({ name: `rutsch-vorrat${n}`, at: [0, 0.4, 0] as const, draw: (g: Geo) => { for (const [x, y, z, r] of ([[0.75, -0.4, 6.1, 0.3], [0.5, -0.4, 6.9, 0.5], [-0.45, -0.4, 6.45, -0.2], [0.68, 0.03, 6.5, 0.45], [-0.3, 0.03, 6.8, 0.1], [0.15, 0.46, 6.6, 0.25]] as const).slice(0, n * 2)) sackDown(g, x, y, z, r, true); } })),
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ name: `rutsch-zettel${n}`, at: [-2.03, UP + 1.8, -1.27] as const, draw: (g: Geo) => { g.at(0, 0, 0, 1.016, () => { for (let i = 0; i < n; i++) note(g, (i - 2.5) * 0.43, i); }); } })),
  ],
  pose: (s) => {
    const n = level(s.stock, 3), p = slidePath(s.slide), on = s.slide >= 0 && s.slide <= 1, notes = Math.round(s.notes);
    return {
      'rutsch-rad': { rz: -s.turn[2] },
      'rutsch-welle': { ry: s.turn[2] * 1.3 },
      'rutsch-sack': { ...p, show: on },
      ...Object.fromEntries([1, 2, 3].map((k) => [`rutsch-vorrat${k}`, { show: k === n }])),
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((k) => [`rutsch-zettel${k}`, { show: k === notes }])),
    };
  },
  lamps: [{ x: 0.2, y: 4, z: 3.8, r: 7.5, color: C.warm, power: 0.85 }],
  windows: ([[-1.75, KIND.pflanze], [1.45, KIND.baum], [-2.6, KIND.katze]] as const).map(([a, k]) => { const [x, y, z] = at(a, rAt(4.6) + 0.075, 4.61); return windowAt(x, y, z, a, 0.82, 0.82, k); }),
  signs: [{ text: 'Rutsch', w: 2.16, h: 0.44, o: { bg: '#f1e4c8', fg: '#8c2a22', font: '"Old Standard TT", serif' }, at: [0, UP - 0.3, 3.565], ry: 0 }],
  smokes: [[3.75, UP + 5.45, -1.85]],
};

/* ------------------------------------------------- Unten Mahlwerk, oben Wandas Wohnung */
const LIEGEND = [[-2.35, 0.42, 1.0, 0.2], [-2.3, 0.42, 0.25, -0.1], [-2.32, 0.86, 0.62, 0.3], [-2.45, 0.42, -0.6, 0.1]] as const;
const UNTEN: V3 = [1.5, 2.14, 1.15], OBEN: V3 = [0.4, CEIL - 0.7, 1.5], STUMPF = at(1.3, 3.2, 1.95), TISCHKERZE: V3 = [1.62, UP + 0.7, 0.72];
/** Flickendecke über dem Bett, vorn hängt sie herunter */
const decke = (g: Geo, layer: 'grund' | 'maschen'): void => knit(g, 12, 12, (u, v) => {
  const s = (u - 0.5) * 2, a = Math.abs(s);
  return [-2.3 + Math.sign(s) * Math.min(a / 0.7, 1) * 0.57, UP + 0.63 - Math.max(0, a - 0.7) * 0.9 + 0.015 * Math.sin(v * 9) * (1 - a), 0.56 - v * 1.32];
}, (c, r) => (c % 4 === 3 || r % 4 === 3 ? C.creme : [C.senf, C.garnrot, C.petrolHell, C.heide, C.rosa][((c >> 2) * 2 + (r >> 2) * 3) % 5]!), layer, { stuff: 'stoff', lift: 0.022 });
/** Häkelteppich, in Runden gearbeitet. Die Farben gingen ihr aus, die Runden nicht. */
const teppich = (g: Geo): void => g.at(0.25, UP + 0.004, 1.35, 0, () => {
  for (let i = 0; i < 9; i++) { const r = 0.06 + i * 0.105; tube(g, circle(i ? 9 + i * 2 : 6, r).map(([x, z]) => [x, 0, z] as const), 0.062, [C.senf, C.senf, C.petrolHell, C.petrolHell, C.creme, C.garnrot, C.garnrot, C.creme, C.heide][i]!, { sides: 4, ply: 0.22, closed: true, sy: 0.28, stuff: 'stoff' }); }
});

export const rutschRaum: Raum = {
  plan: [
    {
      box: { x0: -3.5, x1: 3.5, y0: 0.42, y1: UP - 0.2, z0: -3.5, z1: 3.5 },
      lights: [
        { kind: 'fenster', at: [0, 1.7, 3], size: [5.4, 2.5], ry: Math.PI, power: 0.8 },
        { kind: 'lampe', at: [UNTEN[0], UNTEN[1] + 0.2, UNTEN[2]] },
        { kind: 'kerze', at: [STUMPF[0] * 0.97, STUMPF[1] + 0.28, STUMPF[2] * 0.97] },
      ],
    },
    {
      box: { x0: -3.5, x1: 3.5, y0: UP - 0.02, y1: CEIL - 0.02, z0: -3.5, z1: 3.5 },
      lights: [
        { kind: 'fenster', at: [0, 4.55, 3], size: [5.4, 2.4], ry: Math.PI, power: 0.8 },
        { kind: 'lampe', at: [OBEN[0], OBEN[1] + 0.2, OBEN[2]] },
        { kind: 'ofen', at: [1.93, UP + 0.45, -0.52] },
        { kind: 'kerze', at: [TISCHKERZE[0], TISCHKERZE[1] + 0.3, TISCHKERZE[2]] },
      ],
    },
  ],
  bewegt: ['rutsch-welle', ...[1, 2, 3, 4, 5, 6].map((n) => `rutsch-zettel${n}`)],
  fest: (g) => {
    lining(g, LOW, WALL, OPEN, C.creme, { seg: 32 });
    disc(g, 3.7, 0, 0.42, 0, C.stein, { seg: 26, stuff: 'stein' });
    turn(g, [[0, UP - 0.2], [3.48, UP - 0.2], [3.44, UP], [0, UP]], 0, 0, 0, C.holz, { seg: 30, stuff: 'bretter' });
    disc(g, 3.4, 0, CEIL - 0.02, 0, C.holzHell, { seg: 26, down: true, stuff: 'bretter' });
    // Unten: Mahlgang und Säcke
    turn(g, [[1.1, 0.42], [1.1, 0.86], [0, 0.86]], 0, 0, SHAFT, C.holzDunkel, { seg: 12, stuff: 'holz' });
    g.at(0, 0, SHAFT, 0, () => stone(g, 1.18, 0.32, 0.86, false));
    for (const [x, y, z, r] of LIEGEND) sackDown(g, x, y, z, r + 0.1, false, {});
    g.beam([UNTEN[0], UP - 0.2, UNTEN[2]], [UNTEN[0], UNTEN[1] + 0.55, UNTEN[2]], 0.02, C.eisen);
    lantern(g, ...UNTEN, false);
    // Oben: Bett, Ofen mit Rohr, Tisch und zwei Hocker
    g.box(1.15, 0.34, 2.1, -2.3, UP, -0.5, C.holz, { stuff: 'holz' });
    g.box(1.02, 0.26, 1.95, -2.3, UP + 0.34, -0.5, C.creme, { stuff: 'stoff' });
    g.box(1.15, 0.85, 0.1, -2.3, UP, -1.58, C.holz, { stuff: 'holz' });
    decke(g, 'grund');
    turn(g, [[0.4, 0], [0.46, 0.08], [0.42, 0.9], [0.5, 0.95], [0.44, 1.02], [0, 1.04]], 2.3, UP, -1.15, C.garnrot, { seg: 12 });
    g.cyl(0.11, 0.11, 1.05, 2.3, UP + 1, -1.15, C.eisen, { stuff: 'metall' }, 8);
    g.beam([2.3, UP + 1.95, -1.15], [3.24, UP + 1.95, -1.6], 0.12, C.eisen, { stuff: 'metall' });
    turn(g, [[0.12, 0], [0.12, 0.6], [0.62, 0.62], [0.62, 0.7], [0, 0.7]], 1.45, UP, 1.05, C.holzHell, { seg: 14, stuff: 'holz' });
    for (const [x, z] of [[0.62, 1.2], [2.25, 1.35]] as const) { turn(g, [[0.23, 0.36], [0.25, 0.41], [0.2, 0.45], [0, 0.43]], x, UP, z, C.heide, { seg: 10, stuff: 'stoff' }); g.cyl(0.05, 0.12, 0.36, x, UP, z, C.holzDunkel, { stuff: 'holz' }, 6); }
    lantern(g, ...OBEN, false);
  },
  nah: (g) => {
    /* Unten */
    g.at(0, 0, SHAFT, 0, () => stone(g, 1.18, 0.32, 0.86, true));
    turn(g, [[0.32, 2.05], [0.82, 2.6], [0.88, 2.6], [0.88, 2.7], [0.8, 2.7], [0.3, 2.1]], 0, 0, SHAFT, C.petrolHell, { seg: 14 });
    for (const s of [-1, 1]) g.beam([s * 0.85, 2.65, SHAFT], [s * 0.85, UP - 0.2, SHAFT], 0.03, C.eisen, { stuff: 'metall' });
    g.beam([0.75, 1, SHAFT + 0.8], [1.15, 0.84, SHAFT + 1.5], 0.14, C.holzHell, { stuff: 'holz' });
    sackUp(g, 1.25, 0.42, SHAFT + 1.75, 0.4, 0.66, true, {});
    for (const [x, z, r, k] of [[2.4, 0.35, 0.3, 0.95], [2.75, -0.45, 1.2, 0.9], [2.1, -0.75, -0.5, 0.95]] as const) sackUp(g, x, 0.42, z, r, k, true, {});
    for (const [x, y, z, r] of LIEGEND) g.at(x, y, z, r + 0.1, () => { g.box(0.5, 0.012, 0.1, 0, 0.436, 0, WARE.papier, { stuff: 'stoff' }); });
    dust(g, 0.75, 1.15, 0.435, 0.6, { seed: 2, floor: C.stein });
    dust(g, 0.9, -0.5, 0.432, 1.3, { seed: 8, floor: C.stein });
    dust(g, 0.7, 0.4, 0.43, 2.6, { seed: 5, floor: C.stein });
    // Luke und Leiter in die Wohnung
    g.box(0.8, 0.012, 0.9, -1.15, UP + 0.004, 0.85, 0x2a1d16);
    g.box(0.8, 0.012, 0.9, -1.15, UP - 0.214, 0.85, 0x2a1d16);
    for (const s of [-1, 1]) g.beam([-1.15 + s * 0.24, 0.42, 1.55], [-1.15 + s * 0.24, UP + 0.65, 0.65], 0.045, C.holzHell, { stuff: 'holz' });
    for (let i = 1; i < 9; i++) g.box(0.48, 0.05, 0.05, -1.15, 0.42 + i * 0.36, 1.55 - i * 0.094, C.holzHell, { stuff: 'holz' });
    /* Oben */
    g.ball(0.36, -2.3, UP + 0.66, -1.2, C.mehl, { sy: 0.42, sz: 0.7, stuff: 'stoff' }, 10);
    // Ofentür, Topf; Holzscheite sind Streichholzstücke
    g.box(0.34, 0.3, 0.06, 2.05, UP + 0.3, -0.76, 0xff8a3a, { ry: -0.5, glow: -1.9 });
    turn(g, [[0.2, 0], [0.24, 0.04], [0.24, 0.24], [0.2, 0.26], [0, 0.22]], 2.3, UP + 1.03, -1.0, C.petrol, { seg: 10 });
    for (let i = 0; i < 5; i++) g.box(0.1, 0.1, 0.5, 2.62 + (i % 3) * 0.12, UP + Math.floor(i / 3) * 0.1, -0.25, C.holzHell, { ry: 0.1 * i, stuff: 'holz' });
    // Gedeckter Tisch: Brot, zwei Becher. Der zweite ist nur für den Fall.
    g.ball(0.17, 1.42, UP + 0.78, 0.92, 0xb9763a, { sx: 1.5, sy: 0.75 }, 9);
    for (const k of [-1, 0, 1]) g.box(0.03, 0.02, 0.16, 1.42 + k * 0.1, UP + 0.895 - Math.abs(k) * 0.02, 0.92, 0xe6bf86, { ry: 0.5 });
    for (const [x, z, c] of [[1.12, 1.25, C.garnrot], [1.72, 1.3, C.petrolHell]] as const) { turn(g, [[0.07, 0], [0.09, 0.15], [0.07, 0.15], [0.06, 0.08], [0, 0.08]], x, UP + 0.7, z, c, { seg: 8 }); g.torus(0.045, 0.014, x + 0.1, UP + 0.78, z, c); }
    // Regal mit Tassen, Bild einer Bäckerei
    { const a = 2.75; g.at(...at(a, 3.12, UP + 1.45), a + Math.PI, () => { g.box(1.3, 0.06, 0.3, 0, 0, 0, C.holz, { stuff: 'holz' }); for (let i = 0; i < 5; i++) turn(g, [[0.08, 0], [0.1, 0.18], [0, 0.18]], -0.5 + i * 0.25, 0.06, 0, [C.garnrot, C.creme, C.petrolHell, C.senf, C.rosa][i]!, { seg: 7 }); }); }
    { const a = 3.38; g.at(...at(a, 3.2, UP + 1.2), a + Math.PI, () => { g.box(0.62, 0.5, 0.05, 0, 0, 0, C.messing); g.box(0.52, 0.4, 0.02, 0, 0.05, 0.025, 0xa9c4d6); g.box(0.24, 0.2, 0.02, 0, 0.07, 0.035, C.garnrot); g.roof(0.3, 0.13, 0.02, 0, 0.27, 0.035, C.holzDunkel); }); }
    // Leine für Krumes Zettel
    tube(g, [at(-1.42, 3.2, UP + 1.95), [-2.5, UP + 1.83, -0.51], [-2.03, UP + 1.8, -1.27], [-1.56, UP + 1.83, -2.03], at(-2.8, 3.15, UP + 1.95)], 0.016, C.seil, { sides: 4 });
    // Geländer der Wohnung
    for (let i = 0; i <= 8; i++) { const a = -0.84 + i * 0.21; const [x, , z] = at(a, 3.36, 0); g.cyl(0.022, 0.022, 0.6, x, UP, z, C.stahl, { stuff: 'metall' }, 5); g.ball(0.06, x, UP + 0.62, z, i % 2 ? C.senf : C.garnrot, { stuff: 'stoff' }, 6); }
    tube(g, Array.from({ length: 9 }, (_, i) => at(-0.84 + i * 0.21, 3.36, UP + 0.5)), 0.022, C.garnrot, { sides: 4 });
    decke(g, 'maschen');
    teppich(g);
    for (const p of [UNTEN, OBEN]) lantern(g, ...p, true);
    kerze(g, ...TISCHKERZE, 0.17, { r: 0.04 });
    g.at(...STUMPF, 1.3 + Math.PI, () => { g.box(0.44, 0.04, 0.24, 0, -0.04, 0, C.holz, { stuff: 'holz' }); kerze(g, 0, 0, 0.02, 0.18, { r: 0.045 }); });
    // Strickkorb neben dem Bett. Aus dem Rand wird etwas, sie sagt nur nicht, für wen.
    g.at(-2.25, UP, 1.2, 0.4, () => {
      turn(g, [[0.2, 0], [0.29, 0.26], [0.32, 0.28], [0.27, 0.27], [0.2, 0.12]], 0, 0, 0, C.holzHell, { seg: 10, stuff: 'stoff' });
      for (const [x, z, c] of [[-0.1, 0.06, C.garnrot], [0.12, -0.05, C.senf], [0.02, 0.14, C.petrolHell]] as const) g.ball(0.14, x, 0.27, z, c, { stuff: 'stoff' }, 7);
      for (const r of [-0.5, 0.35]) { g.cyl(0.012, 0.012, 0.5, r * 0.1, 0.26, 0, C.stahl, { rz: r, stuff: 'metall' }, 4); g.ball(0.03, r * 0.1 - Math.sin(r) * 0.27, 0.51 + Math.cos(r) * 0.26, 0, C.heide, {}, 5); }
      tube(g, [[0.12, 0.3, 0.05], [0.33, 0.27, 0.1], [0.4, 0.02, 0.25], [0.7, 0.01, 0.3], [0.85, 0.01, 0.05]], 0.012, C.senf, { sides: 3 });
    });
  },
};

/** Krumes Zettel: mehlig, handgeschrieben, unten ein kleines Brot */
function note(g: Geo, x: number, i: number): void {
  const y = x * x * 0.03;
  g.at(x, y, 0.03, 0, () => {
    g.box(0.3, 0.36, 0.012, 0, -0.38, 0, 0xfbf5e6, { rz: Math.sin(i * 2.3) * 0.09 });
    for (let k = 0; k < 3; k++) g.box(0.2 - ((k * 7 + i * 3) % 4) * 0.025, 0.018, 0.01, -0.01, -0.12 - k * 0.07, 0.008, C.tinte);
    g.ball(0.045, 0.05, -0.32, 0.008, 0xb9763a, { sx: 1.5, sz: 0.2 }, 6);
    g.box(0.05, 0.1, 0.04, 0, -0.05, 0, C.holzHell);
  });
}

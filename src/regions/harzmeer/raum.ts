import type { Person } from '../../sim/people.ts';
import type { Folk } from '../../view/folk/folk.ts';
import type { Geo, Opt } from '../../view/geo.ts';
import { makeRng } from '../../core/math.ts';
import { HUE, hoop, line, patch, turn, type V3 } from './kit.ts';

/* Bausteine für Innenräume am Harzmeer. Möbel sind auch hier Dinge vom Schreibtisch: Fingerhut, Garnrolle, Schachtel. */

/** Öffnung in einer Wand */
export type Hole = readonly [x0: number, x1: number, y0: number, y1: number];
/** Wand entlang x mit Öffnungen, Mitte bei z. Außen- und Innenhaut nehmen dieselben Öffnungen, damit jede ihr eigenes Licht behält. */
export function wall(g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, t: number, holes: readonly Hole[], color: number, o?: Opt): void {
  const put = (a: number, b: number, c: number, d: number) => { if (b - a > 1e-3 && d - c > 1e-3) g.box(b - a, d - c, t, (a + b) / 2, c, z, color, o); };
  let x = x0;
  for (const [a, b, c, d] of [...holes].sort((p, q) => p[0] - q[0])) {
    put(x, a, y0, y1);
    put(a, b, y0, c);
    put(a, b, d, y1);
    x = b;
  }
  put(x, x1, y0, y1);
}
/** Wer daheim ist, ist in der Simulation unsichtbar. Dies ist sein Bild am Platz im Haus; `alpha` schaltet es. */
export const indoors = (p: Person, [x, y, z]: V3, heading: number, pose: Folk['pose'], hold = ''): Folk =>
  ({ x, y, z, heading, phase: p.phase, size: p.size, coat: p.coat, hat: p.hat, name: p.name, kind: p.kind, pose, hold, carry: false, alpha: 0 });
/** Rahmen und Sprossen einer Öffnung */
export function sash(g: Geo, [x0, x1, y0, y1]: Hole, z: number, nx: number, ny: number, color: number, t = 0.05, o?: Opt): void {
  const w = x1 - x0, h = y1 - y0, m = (x0 + x1) / 2;
  for (const x of [x0 + t / 2, x1 - t / 2]) g.box(t, h, 0.07, x, y0, z, color, o);
  for (const y of [y0, y1 - t]) g.box(w - t * 2, t, 0.07, m, y, z, color, o);
  for (let i = 1; i < nx; i++) g.box(t * 0.6, h - t * 2, 0.04, x0 + (w * i) / nx, y0 + t, z, color, o);
  for (let i = 1; i < ny; i++) g.box(w - t * 2, t * 0.6, 0.035, m, y0 + (h * i) / ny - t * 0.3, z, color, o);
}
/** Dielen entlang x, jede anders alt; `worn` nennt die ausgetretenen Stellen. */
export function planks(g: Geo, x0: number, x1: number, z0: number, z1: number, y: number, seed: number, worn: (x: number, z: number) => boolean = () => false): void {
  const r = makeRng(seed), n = Math.round((z1 - z0) / 0.2), d = (z1 - z0) / n;
  // Dunkler Grund für die Fugen
  patch(g, x1 - x0, z1 - z0, (x0 + x1) / 2, y - 0.003, (z0 + z1) / 2, 0x3a2416, { rx: -Math.PI / 2 });
  for (let i = 0; i < n; i++) for (let x = x0, k = 0; x < x1 - 0.02; k++) {
    const rest = x1 - x, l = rest < 0.6 ? rest : Math.min(rest, k ? r.range(0.7, 1.5) : r.range(0.35, 1.2)), z = z0 + (i + 0.5) * d;
    patch(g, l - 0.01, d - 0.01, x + l / 2, y, z, worn(x + l / 2, z) ? r.pick([0xb98a58, 0xad7d4c]) : r.pick([0x8a5b38, 0x986640, 0x7c5032]), { rx: -Math.PI / 2, stuff: 'holz' });
    x += l;
  }
}
/** Aufgemalter Strichzug nach +z */
export function stroke(g: Geo, p: readonly (readonly [number, number])[], w: number, z: number, color: number, o?: Opt): void {
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1]!, [bx, by] = p[i]!;
    patch(g, Math.hypot(bx - ax, by - ay) + w * 0.7, w, (ax + bx) / 2, (ay + by) / 2, z, color, { ...o, rz: Math.atan2(by - ay, bx - ax) });
  }
}
/** Becher mit Henkel; y ist sein Fuß. */
export function mug(g: Geo, x: number, y: number, z: number, color: number, ry = 0, fill = 0x5a2a16): void {
  g.at(x, y, z, ry, () => {
    turn(g, [[0.032, 0], [0.042, 0.012], [0.044, 0.09], [0.037, 0.09], [0.035, 0.07], [0, 0.07]], 0, 0, 0, color, { seg: 8, soft: true });
    patch(g, 0.05, 0.05, 0, 0.074, 0, fill, { rx: -Math.PI / 2 });
    line(g, [[0.04, 0.075, 0], [0.072, 0.065, 0], [0.07, 0.03, 0], [0.04, 0.02, 0]], 0.007, color);
  });
}
/** Emaillierter Lampenschirm an der Schnur, Birne bei (x, y, z). Die Quelle dazu gehört in den Raumplan. */
export function pendant(g: Geo, [x, y, z]: V3, top: number, color: number, r = 0.2): void {
  g.box(0.012, top - y - 0.1, 0.012, x, y + 0.1, z, HUE.ink);
  turn(g, [[r, y + 0.01], [r * 0.62, y + 0.085], [0.04, y + 0.12], [0, y + 0.15]], x, 0, z, color, { seg: 12, soft: true });
  turn(g, [[0, y + 0.1], [0.04, y + 0.1], [r * 0.6, y + 0.075], [r * 0.97, y + 0.005]], x, 0, z, 0xfff0d8, { seg: 12, soft: true, glow: 0.7 });
  g.ball(0.05, x, y + 0.02, z, 0xffe6c4, { glow: 4 }, 6);
}
/** Petroleumlaterne, 0,3 hoch; y ist ihr Fuß. Sie brennt ohne Netz (`kerze` im Raumplan). */
export function oilLamp(g: Geo, x: number, y: number, z: number, color: number, s = 1): void {
  g.at(x, y, z, 0.4, () => {
    turn(g, [[0.07, 0], [0.072, 0.03], [0.045, 0.045]], 0, 0, 0, color, { seg: 8, stuff: 'metall' });
    turn(g, [[0.046, 0.045], [0.055, 0.09], [0.044, 0.15]], 0, 0, 0, 0xffc27a, { seg: 8, soft: true, glow: 2.6 });
    turn(g, [[0.072, 0.145], [0.045, 0.185], [0.02, 0.2], [0.02, 0.22], [0, 0.22]], 0, 0, 0, color, { seg: 8, stuff: 'metall' });
    line(g, [[-0.06, 0.16, 0], [-0.045, 0.27, 0], [0.045, 0.27, 0], [0.06, 0.16, 0]], 0.006, HUE.iron);
  }, s);
}
/** Garnrolle als Hocker, Sitz auf Höhe h */
export function spool(g: Geo, x: number, y: number, z: number, h: number, yarn: number): void {
  turn(g, [[0.19, 0], [0.19, 0.045], [0.11, 0.07]], x, y, z, HUE.woodDark, { seg: 12, stuff: 'holz' });
  turn(g, [[0.13, 0.06], [0.145, h / 2], [0.13, h - 0.06]], x, y, z, yarn, { seg: 12, soft: true, stuff: 'stoff' });
  turn(g, [[0.11, h - 0.07], [0.19, h - 0.045], [0.19, h], [0, h]], x, y, z, HUE.wood, { seg: 12, stuff: 'holz' });
}
/** Fingerhut als Ofen, Feuertür nach +z, Rohr bis `top`. Das Rohr steht bei (x, z), der Bauch davor. */
export function thimbleStove(g: Geo, x: number, y: number, z: number, top: number): void {
  g.box(0.62, 0.015, 0.68, x, y, z + 0.1, 0x6a6e70, { stuff: 'metall' });
  turn(g, [[0.23, 0.07], [0.25, 0.1], [0.23, 0.14], [0.2, 0.52], [0.21, 0.54], [0.18, 0.58], [0, 0.59]], x, y, z + 0.04, HUE.steel, { seg: 14, soft: true, stuff: 'metall' });
  for (const a of [0.6, 2.7, 4.7]) g.box(0.05, 0.08, 0.05, x + Math.sin(a) * 0.18, y + 0.01, z + 0.04 + Math.cos(a) * 0.18, HUE.iron);
  // Die Grübchen des Fingerhuts
  for (let i = 0; i < 27; i++) { const a = 0.75 + ((i % 9) + (i > 8 && i < 18 ? 0.5 : 0)) * 0.55, q = y + 0.24 + Math.floor(i / 9) * 0.09, R = 0.228 - (q - y - 0.14) * 0.08; patch(g, 0.034, 0.034, x + Math.sin(a) * R, q, z + 0.04 + Math.cos(a) * R, 0x59646b, { ry: a, rz: 0.78 }); }
  g.box(0.21, 0.19, 0.05, x, y + 0.17, z + 0.245, HUE.iron, { stuff: 'metall' });
  patch(g, 0.15, 0.13, x, y + 0.265, z + 0.272, 0x7a2410, { glow: -1.1 });
  for (let i = 0; i < 5; i++) patch(g, 0.035, 0.05 + (i % 3) * 0.02, x - 0.05 + i * 0.025, y + 0.235 + (i % 3) * 0.008, z + 0.274 + i * 0.0012, i % 2 ? 0xffb040 : 0xff7a24, { glow: -2.4, rz: 0.78 });
  for (let i = 0; i < 4; i++) g.box(0.01, 0.14, 0.01, x - 0.05 + i * 0.033, y + 0.195, z + 0.28, HUE.ink);
  g.cyl(0.055, 0.055, top - y - 0.56, x, y + 0.56, z, 0x3b4348, { stuff: 'metall' }, 9);
  for (const q of [0.62, 1.15]) g.cyl(0.066, 0.066, 0.04, x, y + q, z, 0x5a656b, { stuff: 'metall' }, 9);
}
/** Topf mit Deckel und zwei Henkeln; y ist sein Boden. */
export function pot(g: Geo, x: number, y: number, z: number, color: number): void {
  turn(g, [[0.12, 0], [0.14, 0.02], [0.14, 0.15], [0.15, 0.16], [0.06, 0.2], [0, 0.205]], x, y, z, color, { seg: 11, soft: true });
  g.ball(0.022, x, y + 0.215, z, HUE.brass, {}, 5);
  for (const s of [-1, 1]) g.box(0.05, 0.015, 0.05, x + s * 0.155, y + 0.11, z, color);
}
/** Schachtelschublade als Koje: Länge entlang x, Kopf bei −x, Oberkante der Matratze bei h. */
export function matchboxBed(g: Geo, l: number, d: number, x: number, y: number, z: number, h: number, sleeve: number): void {
  g.box(l - 0.01, 0.025, d - 0.01, x, y + 0.005, z, HUE.card, { stuff: 'putz' });
  for (const s of [-1, 1]) {
    g.box(l, h - 0.02, 0.03, x, y, z + s * (d / 2 - 0.015), HUE.cream, { stuff: 'putz' });
    g.box(0.03, h + (s < 0 ? 0.14 : 0.02), d, x + s * (l / 2 - 0.015), y, z, HUE.cream, { stuff: 'putz' });
  }
  patch(g, l * 0.94, (h - 0.02) * 0.66, x, y + h * 0.46, z + d / 2 + 0.004, sleeve, { stuff: 'putz' });
}
/** Aufgeschossenes Tau an der Wand, nach +z */
export function hungRope(g: Geo, x: number, y: number, z: number, color: number = HUE.rope): void {
  for (let i = 0; i < 3; i++) hoop(g, 0.15 - i * 0.02, 0.022, x, y - i * 0.02, z + 0.03 + i * 0.03, color, { rx: Math.PI / 2, seg: 11, stuff: 'stoff' });
  g.box(0.05, 0.12, 0.09, x, y + 0.09, z + 0.05, color, { stuff: 'stoff' });
}
/** Ölzeug am Haken, Rücken zur Wand, nach +z; y ist der Haken. */
export function oilskin(g: Geo, x: number, y: number, z: number, color: number): void {
  turn(g, [[0.17, -0.78], [0.13, -0.35], [0.12, -0.14], [0.05, -0.04], [0, -0.02]], x, y, z + 0.08, color, { seg: 9, soft: true, sz: 0.55 });
  for (const s of [-1, 1]) g.beam([x + s * 0.11, y - 0.12, z + 0.08], [x + s * 0.17, y - 0.5, z + 0.09], 0.04, color);
  g.box(0.02, 0.6, 0.02, x, y - 0.72, z + 0.155, 0x8a6a20, { rx: -0.06 });
  g.ball(0.018, x, y, z + 0.05, HUE.brass, {}, 5);
}

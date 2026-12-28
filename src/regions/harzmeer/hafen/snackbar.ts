import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan, Level } from '../../contract.ts';
import { zweig } from '../../einrichtung.ts';
import { makeRng } from '../../../core/math.ts';
import { PODIUM, STEP, STOOL } from './masse.ts';
import { HUE, WARM, dot, lampAt, line, match, patch, pin, prism, ring, seat, sheet, signAt, still, turn, type V3, area } from '../kit.ts';
import { barrel, chain, lifebuoy, sittingGull } from '../clutter.ts';
import { mug, oilLamp, stroke } from '../raum.ts';

/*
 * Imbiss Zur Luftblase: eine Fischdose auf der Längskante, der aufgerollte Deckel ist das Vordach.
 * Theke nach +z, Tür hinten. Boden bei y = 0.
 */
const W = 5.4, H = 3, D = 2.7, R = 0.85, Y0 = 0.12, TIN = 0x2f7fa6, GOLD = 0xe0b552;
/** Umriss der Dose, u läuft gegen den Uhrzeigersinn ab unten Mitte */
const outline: readonly (readonly [number, number])[] = (() => {
  const p: [number, number][] = [];
  const arc = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI * 0.5; p.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } };
  p.push([0, 0]);
  arc(W / 2 - R, R, -Math.PI / 2); arc(W / 2 - R, H - R, 0); arc(-W / 2 + R, H - R, Math.PI / 2); arc(-W / 2 + R, R, Math.PI);
  p.push([0, 0]);
  return p;
})();
const N = outline.length - 1;
/** Mantelfläche der Dose zwischen zwei Tiefen, `k` verschiebt nach außen */
const wall = (k: number, z0: number, z1: number) => (u: number, v: number): V3 => {
  const [x, y] = outline[Math.round(u * N)]!, cx = x / (W / 2), cy = (y - H / 2) / (H / 2);
  return [x + cx * k, Y0 + y + cy * k, z1 + (z0 - z1) * v];
};
/** Deckelblech: flach nach vorn, dann eingerollt */
const lid = (off: number) => (u: number, v: number): V3 => {
  const flat = 0.42, x = (u - 0.5) * (W - 2 * R + 0.5);
  if (v <= flat) return [x, Y0 + H - 0.02 + (v / flat) * 0.34 + off, D / 2 + (v / flat) * 1.05];
  const t = (v - flat) / (1 - flat), a = t * Math.PI * 3.1, r = 0.4 - 0.17 * t + off * 0.9;
  return [x, Y0 + H + 0.32 - 0.4 + Math.cos(a) * r, D / 2 + 1.05 + Math.sin(a) * r];
};
const FISH: readonly (readonly [number, number])[] = [[-0.5, 0], [-0.2, 0.2], [0.2, 0.17], [0.42, 0], [0.62, 0.17], [0.62, -0.17], [0.42, 0], [0.2, -0.17], [-0.2, -0.2], [-0.5, 0]];
/** Aufgemalter Fisch nach +z */
const fish = (g: Geo, x: number, y: number, z: number, k: number, color: number): void => stroke(g, FISH.map(([a, b]) => [x + a * k, y + b * k] as const), 0.056, z, color);
const BUBBLES: readonly (readonly [number, number, number, number])[] = [[-0.1, 1.35, -0.35, 0.95], [1.2, 0.72, -0.2, 0.42], [-1.25, 0.6, -0.45, 0.34], [0.95, 1.65, -0.5, 0.24]];
const TOP = Y0 + H;

const LAMPS: readonly V3[] = [[-1.45, 2.42, 0.3], [2.02, 2.42, 0.3]], FLAME: V3 = [2.05, 1.42, 1.42], COUNTER = 1.28;
/** Lichte Maße der Dose bis über die Theke, davor steht man im Licht der Straße. `open`: Ist jemand wach? */
export const tinPlan = (open: Level): InteriorPlan => ({
  box: { x0: -W / 2 + 0.1, x1: W / 2 - 0.1, y0: Y0 + 0.09, y1: Y0 + H - 0.09, z0: -D / 2 + 0.07, z1: D / 2 + 0.41 },
  lights: [
    { kind: 'fenster', at: [0, 2.12, D / 2 - 0.05], size: [4.5, 1.7], ry: Math.PI },
    ...LAMPS.map((at) => ({ kind: 'lampe', at, power: 0.85, on: open }) as const),
    { kind: 'kerze', at: FLAME, power: 0.4 },
  ],
});
const base = (g: Geo): void => {
  sheet(g, 'dose', N, 1, wall(0, -D / 2, D / 2), TIN, { snow: 0.7, flip: true });
  for (const z of [-D / 2, D / 2 - 0.1]) sheet(g, 'wulst' + z, N, 4, (u, v) => { const a = v * Math.PI * 2, [x, y] = outline[Math.round(u * N)]!, k = 0.02 + Math.cos(a) * 0.09; return [x + (x / (W / 2)) * k, Y0 + y + ((y - H / 2) / (H / 2)) * k, z + 0.05 + Math.sin(a) * 0.09]; }, GOLD, { snow: 0.6, both: true });
  sheet(g, 'rückwand', N, 1, (u, v) => { const [x, y] = outline[Math.round(u * N)]!; return [x * v, Y0 + H / 2 + (y - H / 2) * v, -D / 2 + 0.02]; }, GOLD, { snow: 0 });
  // Untere Front, Theke
  g.box(W - 1.1, 1.0, 0.1, 0, Y0 + 0.08, D / 2 - 0.1, HUE.cream, { snow: 0 });
  for (const s of [-1, 1]) g.box(0.5, Y0 + 0.1, D * 0.8, s * 1.3, 0, 0, HUE.woodDark);
  g.box(STEP.w, STEP.top, STEP.d, 0, 0, STEP.z, HUE.wood, { snow: 0.3 });
  sheet(g, 'deckel', 8, 22, lid(0.018), TIN, { flip: true, snow: 0.7 });
  sheet(g, 'deckelunten', 8, 22, lid(-0.018), GOLD, { snow: 0 });
  // Dosenschlüssel quer durch die Rolle
  g.beam([-2.35, Y0 + H - 0.08, D / 2 + 1.05], [2.6, Y0 + H - 0.08, D / 2 + 1.05], 0.06, HUE.steel, { snow: 0.3 });
  g.torus(0.26, 0.065, 2.82, Y0 + H - 0.08, D / 2 + 1.05, HUE.steel, { snow: 0.3 });
  for (const s of [-1, 1]) match(g, [s * 2.05, 0, D / 2 + 1.05], [s * 2.05, Y0 + H - 0.4, D / 2 + 1.05], 0.055, HUE.wood, false);
  // Luftblasen auf dem Dach, Schild davor
  turn(g, [[0.62, 0], [0.66, 0.1], [0.5, 0.5], [0, 0.5]], -0.1, TOP - 0.05, -0.35, HUE.brass, { seg: 18 });
  for (const [x, y, z, r] of BUBBLES) g.ball(r, x, TOP + y, z, 0x9fe0d8, { snow: 0, glow: 0.75 }, r > 0.5 ? 20 : 12);
  for (const [x, y, z, r] of BUBBLES.slice(1)) g.beam([x, TOP - 0.05, z], [x, TOP + y - r * 0.9, z], 0.035, HUE.brass);
  g.box(4.1, 0.74, 0.08, 0, TOP + 0.38, D / 2 - 0.16, HUE.band);
  for (const s of [-1, 1]) g.beam([s * 1.7, TOP - 0.1, D / 2 - 0.25], [s * 1.7, TOP + 0.9, D / 2 - 0.25], 0.05, HUE.iron);
  // Trinkhalm als Schornstein, mit Knick
  const S: V3[] = [[1.95, TOP - 0.3, -0.85], [1.95, TOP + 1.35, -0.85], [2.6, TOP + 1.95, -0.85]];
  g.beam(S[0]!, S[1]!, 0.15, HUE.flour);
  g.beam(S[1]!, S[2]!, 0.15, HUE.flour);
  g.ball(0.155, ...S[1]!, HUE.flour, {}, 10);
  for (let i = 0; i < 5; i++) g.cyl(0.158, 0.158, 0.14, 1.95, TOP + 0.05 + i * 0.27, -0.85, HUE.band, { snow: 0 }, 10);
  for (const t of [0.3, 0.7]) g.beam([1.95 + 0.65 * (t - 0.09), TOP + 1.35 + 0.6 * (t - 0.09), -0.85], [1.95 + 0.65 * (t + 0.09), TOP + 1.35 + 0.6 * (t + 0.09), -0.85], 0.158, HUE.band, { snow: 0 });
};
const detail = (g: Geo): void => {
  for (const x of [-1.5, 0, 1.5]) fish(g, x, 0.7, D / 2 - 0.02, 0.95, HUE.paper);
  for (const x of [-1.62, -0.12, 1.38]) dot(g, 0.035, x, 0.74, D / 2 - 0.02, HUE.ink);
  // Lichtreflexe machen aus den Kugeln Blasen
  for (const [x, y, z, r] of BUBBLES) {
    sheet(g, 'reflex' + r, 7, 1, (u, v) => { const a = 1.75 + u * 1.1, b = 0.95 - v * 0.16, q = r * 1.012; return [x + Math.cos(a) * Math.sin(b) * q, TOP + y + Math.sin(a) * Math.sin(b) * q, z + Math.cos(b) * q]; }, 0xffffff, { snow: 0, glow: 1, both: true });
    g.ball(r * 0.09, x + r * 0.5, TOP + y - r * 0.45, z + r * 0.75, 0xffffff, { snow: 0, glow: 1 }, 6);
  }
  // Geprägter Streifen und Seitenbild der Dose
  for (const s of [-1, 1]) {
    for (const z of [-0.75, 0.75]) g.box(0.03, H - 2 * R - 0.1, 0.1, s * (W / 2 + 0.005), Y0 + R + 0.05, z, HUE.rule, { snow: 0 });
    g.at(s * (W / 2 + 0.02), Y0 + H / 2, 0, (s * Math.PI) / 2, () => stroke(g, FISH.map(([a, b]) => [-s * a, b * 1.1] as const), 0.06, 0, HUE.flour));
  }
  // Rückseite: geprägter Rahmen, Fisch und Inhaltsangabe
  g.at(0, 0, -D / 2, Math.PI, () => {
    for (const [k, c] of [[0.8, 0xc79a3e], [0.72, 0xf0cf7a]] as const) stroke(g, outline.slice(1).map(([x, y]) => [-x * k, Y0 + H / 2 + (y - H / 2) * k] as const), 0.06, 0.01, c);
    fish(g, -0.75, 2.15, 0.012, 1.5, HUE.band);
  });
  // Tür hinten
  g.box(0.95, 1.75, 0.06, -1.2, Y0 + 0.05, -D / 2 + 0.015, HUE.band, { snow: 0 });
  dot(g, 0.22, -1.2, 1.5, -D / 2 - 0.021, 0xffc27a, { glow: 1.5, ry: Math.PI });
  g.ball(0.05, -0.85, 0.95, -D / 2 - 0.03, HUE.brass, { snow: 0 }, 6);
  g.box(1.1, 0.12, 0.5, -1.2, 0, -D / 2 - 0.25, HUE.woodDark);
  g.at(-2.9, 1.45, 0, -Math.PI / 2, () => { lifebuoy.base(g); lifebuoy.detail(g); }, 0.95);
  g.at(1.9, TOP + 0.02, D / 2 - 1.05, 0.5, () => sittingGull(g), 0.95);
};
/** Goldlack, Podest, Regale und Theke der Dose */
export const tinShell = (g: Geo): void => {
  // Endet vor der Rückwand, sonst leuchtet ihr Rand nachts nach draußen.
  sheet(g, 'doseinnen', N, 1, wall(-0.09, -D / 2 + 0.055, D / 2), GOLD, { stuff: 'metall' });
  sheet(g, 'rückwandinnen', N, 1, (u, v) => { const [x, y] = outline[Math.round(u * N)]!; return [x * v, Y0 + H / 2 + (y - H / 2) * v, -D / 2 + 0.06]; }, GOLD, { flip: true, stuff: 'metall' });
  // Gedrückte Ringe im Boden der Dose
  for (const [k, c] of [[0.86, 0xc2953c], [0.8, 0xf0cf7a]] as const) stroke(g, outline.slice(1).map(([x, y]) => [x * k, Y0 + H / 2 + (y - H / 2) * k] as const), 0.05, -D / 2 + 0.07, c, { stuff: 'metall' });
  g.stuff = 'holz';
  // Podest hinter der Theke: Die Dose war nicht für Leute gedacht.
  g.box(PODIUM.w, PODIUM.top - 0.18, PODIUM.d, 0, 0.18, PODIUM.z, HUE.woodDark);
  g.box(W - 0.5, 0.1, 0.72, 0, 1.18, D / 2 + 0.04, 0xd19c48);
  for (let i = 0; i < 10; i++) patch(g, 0.02, 0.7, -2.0 + i * 0.44, COUNTER + 0.002, D / 2 + 0.04, 0x7d5227, { rx: -Math.PI / 2 });
  for (const y of [1.6, 2.15]) g.box(3.9, 0.05, 0.34, 0, y, -D / 2 + 0.26, HUE.woodDark);
  for (const x of [-1.9, 0, 1.9]) g.box(0.05, 0.62, 0.3, x, 1.55, -D / 2 + 0.24, HUE.woodDark);
  g.box(3.9, 0.05, 0.5, 0, 1.02, -D / 2 + 0.33, HUE.wood);
  for (const x of [-1.9, 1.9]) g.box(0.06, 0.84, 0.44, x, 0.21, -D / 2 + 0.31, HUE.woodDark);
  g.stuff = 'lack';
};
/** Was Wirtin Sprotte braucht: Pfanne, Kessel, Gläser und eine Liste, auf der alle Luftblasen stehen */
export const tinGoods = (g: Geo): void => {
  const r = makeRng(77), back = -D / 2 + 0.27, jars = [HUE.glass, HUE.band, HUE.rule, HUE.salt, HUE.paper, HUE.flour], steel = { stuff: 'metall' } as const;
  for (let i = 0; i < 15; i++) {
    const x = -1.68 + (i % 8) * 0.47 + r.range(-0.04, 0.04), y = i > 7 ? 2.2 : 1.65, z = back + r.range(-0.03, 0.03), c = jars[i % 6]!;
    if (i > 7 && x > 0.1 && x < 1.85) continue;
    if (i % 3) {
      turn(g, [[0.1, 0], [0.12, 0.04], [0.12, 0.2], [0.075, 0.25]], x, y, z, c, { seg: 9, soft: true });
      turn(g, [[0.085, 0.245], [0.085, 0.29], [0, 0.3]], x, y, z, HUE.brass, { seg: 9, ...steel });
      patch(g, 0.11, 0.09, x, y + 0.12, z + 0.121, HUE.cream, { rz: r.range(-0.08, 0.08) });
    } else turn(g, [[0.07, 0], [0.07, 0.24], [0.03, 0.32], [0.03, 0.39], [0, 0.4]], x, y, z, jars[(i + 2) % 6]!, { seg: 8, soft: true });
  }
  // Hinten: Tellerstapel, Brotkasten, Schneidbrett mit Messer und einer Gurke
  for (let i = 0; i < 6; i++) turn(g, [[0.08, 0], [0.15, 0.022], [0, 0.018]], -1.45 + (i % 2) * 0.008, 1.07 + i * 0.019, back + 0.05, i % 3 ? HUE.flour : 0x9fc4d8, { seg: 10 });
  g.box(0.62, 0.24, 0.3, 1.4, 1.07, back + 0.03, HUE.paper);
  for (let i = 0; i < 5; i++) g.box(0.6, 0.012, 0.012, 1.4, 1.1 + i * 0.042, back + 0.184, 0x2c5676);
  g.box(0.5, 0.03, 0.28, -0.1, 1.07, back + 0.08, HUE.wood, { ry: 0.12, stuff: 'holz' });
  g.box(0.26, 0.012, 0.035, 0.02, 1.102, back + 0.13, HUE.steel, { ry: 0.5, ...steel });
  g.ball(0.045, -0.24, 1.135, back + 0.06, HUE.glass, { sx: 2.4, ry: 0.3 }, 7);
  for (let i = 0; i < 4; i++) g.cyl(0.042, 0.042, 0.01, -0.1 + i * 0.03, 1.1, back + 0.03 + i * 0.012, 0x9fca86, {}, 7);
  // Kessel mit Kelle, Pfanne mit etwas, das kein Fisch ist
  const front = D / 2 - 0.05;
  g.box(0.86, 0.035, 0.52, -1.62, COUNTER, front, HUE.iron, steel);
  turn(g, [[0.28, 0.04], [0.33, 0.08], [0.33, 0.4], [0.35, 0.42], [0.12, 0.52], [0, 0.53]], -1.7, COUNTER, front, HUE.steel, { seg: 14, soft: true, ...steel });
  g.ball(0.045, -1.7, 1.84, front, HUE.band, {}, 6);
  for (const s of [-1, 1]) g.box(0.09, 0.03, 0.12, -1.7 + s * 0.36, 1.58, front, HUE.iron);
  turn(g, [[0.19, 0.015], [0.27, 0.08], [0.255, 0.08], [0.185, 0.03], [0, 0.03]], -0.8, COUNTER, front, HUE.iron, { seg: 13, ...steel });
  g.beam([-0.56, COUNTER + 0.07, front], [-0.2, COUNTER + 0.12, front + 0.1], 0.022, HUE.iron);
  for (const [x, z, c] of [[-0.88, -0.05, 0xc98a3e], [-0.74, 0.06, 0xb8742c], [-0.76, -0.1, 0xd6a04e]] as const) g.ball(0.065, x, COUNTER + 0.05, front + z, c, { sy: 0.45, sx: 1.3, ry: x * 9 }, 7);
  for (const [x, c] of [[0.35, HUE.band], [0.55, HUE.rule]] as const) { g.cyl(0.07, 0.08, 0.22, x, COUNTER, D / 2 + 0.12, c, {}, 9); g.cone(0.045, 0.12, x, COUNTER + 0.22, D / 2 + 0.12, c, {}, 7); }
  // Drei Brötchen auf dem Tablett, der Größe nach
  g.box(0.74, 0.03, 0.42, 1.3, COUNTER, D / 2 + 0.02, HUE.flour);
  for (let i = 0; i < 3; i++) {
    const x = 1.05 + i * 0.25, k = 0.85 + i * 0.12, y = COUNTER + 0.03;
    for (const [h, sy, c] of [[0.03, 0.42, 0xb87a34], [0.1, 0.62, 0xc98a3e]] as const) g.ball(0.11 * k, x, y + h * k, D / 2 + 0.02, c, { sz: 1.45, sy }, 8);
    g.box(0.21 * k, 0.018, 0.34 * k, x, y + 0.062 * k, D / 2 + 0.02, 0x6fae5a, { ry: 0.12 });
    g.box(0.17 * k, 0.016, 0.33 * k, x, y + 0.08 * k, D / 2 + 0.02, HUE.salt, { ry: -0.1 });
  }
  // Becher an der Stange, der dritte ist gerade in Gebrauch
  g.beam([-2.1, 2.62, D / 2 - 0.35], [0, 2.62, D / 2 - 0.35], 0.02, HUE.iron);
  for (let i = 0; i < 6; i++) if (i !== 2) { g.box(0.012, 0.06, 0.012, -1.9 + i * 0.3, 2.56, D / 2 - 0.35, HUE.steel); g.cyl(0.07, 0.055, 0.14, -1.9 + i * 0.3, 2.42, D / 2 - 0.35, jars[i]!, {}, 8); }
  mug(g, 0.08, COUNTER, D / 2 + 0.2, HUE.rule, 0.8);
  dot(g, 0.06, 0.2, COUNTER + 0.004, D / 2 + 0.24, 0x8a5a2c, { rx: -Math.PI / 2 });
  for (const [x, y, z] of LAMPS) { g.beam([x, 3, z], [x, y + 0.1, z], 0.015, HUE.iron); turn(g, [[0.22, y + 0.02], [0.13, y + 0.13], [0, y + 0.17]], x, 0, z, HUE.band, { seg: 12, soft: true }); g.ball(0.1, x, y, z, WARM, { glow: 3.8 }, 8); }
  oilLamp(g, FLAME[0], COUNTER, FLAME[2], HUE.paper, 1.05);
  // Geschirrtuch, Tannengrün im Becher, Schiefer mit der Zählung von gestern Abend: vier Luftblasen, alle da
  g.box(0.3, 0.02, 0.1, -0.1, 1.27, D / 2 + 0.37, HUE.flour, { stuff: 'stoff' });
  g.cyl(0.07, 0.055, 0.16, 0.62, 1.07, back + 0.05, HUE.band, {}, 8);
  for (let i = 0; i < 9; i++) zweig(g, [0.62, 1.2, back + 0.05], [r.range(-0.8, 0.8), 1, r.range(-0.1, 0.8)], 0.26, r, 1.3);
  for (const [x, y] of [[0.52, 1.33], [0.7, 1.38], [0.62, 1.27]] as const) g.ball(0.032, x, y, back + 0.16, HUE.brass, {}, 6);
  g.at(-0.72, 1.4, back - 0.17, 0, () => {
    g.box(0.62, 0.3, 0.03, 0, -0.15, 0, HUE.ink, { stuff: 'stein' });
    for (let i = 0; i < 4; i++) { const x = -0.21 + i * 0.14; dot(g, 0.045, x, 0.03, 0.017, 0x9fe0d8); dot(g, 0.034, x, 0.03, 0.019, HUE.ink); stroke(g, [[x - 0.03, -0.07], [x - 0.008, -0.1], [x + 0.035, -0.035]], 0.011, 0.0195, HUE.flour); }
  });
};
export const snackbar = still({
  name: 'Imbiss Zur Luftblase', area: area(-3, 3.1, -1.9, 2.8, 5.4),
  base, detail,
  // Nur der Schein vor der Theke; in der Dose leuchtet das Raumlicht.
  lamps: [lampAt(0, 2, 3.2, 5.4, 0.95)],
  smokes: [[2.72, TOP + 2.1, -0.85]],
  signs: [
    signAt('Zur Luftblase', 0, TOP + 0.75, D / 2 - 0.1, 0, 3.9, 0.6, { bg: '#b8322c', fg: '#fff1cf', px: 128, lamp: 2.4 }),
    signAt('Inhalt: 1 Imbiss.\nKühl und trocken lagern.', 0.75, 1.15, -D / 2 - 0.01, Math.PI, 1.7, 0.6, { bg: '#f0e3c6', fg: '#7a2520', px: 160 }),
    signAt('Fischbrötchen, ohne Fisch\nLuftblasen, nur frisch', 1.05, 2.35, -D / 2 + 0.47, 0, 1.6, 0.42, { bg: '#2a2320', fg: '#f0e3c6', px: 180 }),
  ],
});

/* --------------------------------------------------------------- Gäste */
/** Stehtisch aus Knopf und Zwirnrolle, drei Kronkorken als Hocker, ein Cocktailschirm; Radius 1,7 */
const cap = (g: Geo, x: number, z: number, color: number): void => {
  turn(g, [[0.12, 0], [0.12, 0.42], [0, 0.42]], x, 0, z, HUE.woodDark, { seg: 8 });
  prism(g, 16, 0.25, 0.32, STOOL.seat - 0.42, x, 0.42, z, color, { snow: 0.6 });
};
export const bistro = still({
  name: 'Gästetisch', area: area(-1.7, 1.7, -1.7, 1.7, 3.5),
  base: (g) => {
    turn(g, [[0.42, 0], [0.42, 0.1], [0.2, 0.16], [0.2, 0.78], [0.42, 0.84], [0.42, 0.9], [0, 0.9]], 0, 0, 0, HUE.wood, { seg: 16 });
    turn(g, [[0.78, 0.9], [0.84, 0.96], [0.84, 1.03], [0.76, 1.06], [0.68, 1.02], [0, 1.02]], 0, 0, 0, HUE.glass, { seg: 22, snow: 0.25 });
    ring(3, STOOL.r, STOOL.from).forEach(([x, z], i) => cap(g, x, z, [HUE.band, HUE.rule, HUE.paper][i]!));
    g.beam([0, 1, 0], [0, 3.35, 0], 0.045, HUE.wood);
    // Papierschirm: zwölf Bahnen, abwechselnd getönt
    for (let i = 0; i < 12; i++) sheet(g, 'schirm' + i, 1, 1, (u, v) => { const a = ((i + u) / 12) * Math.PI * 2, r = 0.02 + v * 1.7; return [Math.sin(a) * r, 3.2 - v * 0.62, Math.cos(a) * r]; }, i % 2 ? HUE.band : HUE.flour, { both: true, snow: 0.55 });
    g.ball(0.07, 0, 3.38, 0, HUE.band, {}, 7);
  },
  detail: (g) => {
    for (const [x, z] of ring(12, 1.68)) g.beam([0, 2.98, 0], [x * 0.96, 2.6, z * 0.96], 0.017, HUE.wood, { snow: 0 });
    for (const [x, z] of ring(4, 0.16, 0.78)) g.cyl(0.05, 0.05, 0.012, x * 1.6, 1.02, z * 1.6, HUE.ink, { snow: 0 }, 8);
    g.cyl(0.08, 0.065, 0.17, 0.42, 1.03, 0.22, HUE.band, { snow: 0 }, 9);
    g.cyl(0.075, 0.075, 0.01, 0.42, 1.205, 0.22, HUE.flour, { snow: 0 }, 9);
    g.box(0.4, 0.02, 0.26, -0.36, 1.03, 0.25, HUE.flour, { ry: 0.5, snow: 0 });
    g.ball(0.1, -0.36, 1.09, 0.25, 0xc98a3e, { sx: 1.5, sy: 0.7, ry: 0.5, snow: 0 }, 8);
    g.beam([-0.1, 1.05, -0.35], [0.05, 1.05, -0.3], 0.03, HUE.salt, { snow: 0 });
  },
});
/* ---------------------------------------------------------------- Floß */
/** Floß aus Weinkorken unter dem Imbiss, 13 × 9; Deck bei y = 0, Wasser bei −0,6. Hinten links ist das Geländer offen, dort liegt der Kai. */
export const corkRaft = still({
  name: 'Korkfloß', area: area(-6.6, 6.6, -4.5, 4.4, 1.1),
  base: (g) => {
    for (let i = 0; i < 8; i++) for (const x of [-4.4, 0, 4.4]) g.cyl(0.55, 0.55, 4.25, x, -2.7, -3.95 + i * 1.12, (i + x) % 3 ? HUE.cork : 0xb98452, { rz: Math.PI / 2, snow: 0.6 }, 14);
    for (let i = 0; i < 26; i++) g.box(0.48, 0.1, 8.9, -6.25 + i * 0.5, -0.1, 0, [0xc79a62, 0xb98a54, 0xd2a870][(i * 5) % 3]!, { snow: 0.4 });
    for (const x of [-6.2, -3.1, 0, 3.1, 6.2]) pin(g, x, 0, -4.2, 0.95, HUE.flour, 0.045);
    for (const [x, z] of [[-6.2, -1.4], [-6.2, 1.4], [-6.2, 4.2], [6.2, -1.4], [6.2, 1.4], [6.2, 4.2]] as const) pin(g, x, 0, z, 0.95, HUE.band, 0.045);
    for (const y of [0.42, 0.82]) {
      line(g, [[-6.2, y, 4.2], [-6.2, y, -1.4]], 0.032, HUE.band);
      line(g, [[-6.2, y, -4.2], [6.2, y, -4.2], [6.2, y, 4.2]], 0.032, HUE.band);
    }
  },
  detail: (g) => {
    for (let i = 0; i < 26; i++) for (const z of [-4.1, 4.1]) patch(g, 0.07, 0.07, -6.25 + i * 0.5, 0.006, z, HUE.steel, { rx: -Math.PI / 2 });
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { dot(g, 0.38, s * 6.53, -0.575, -3.95 + i * 1.12, 0x9b6f45, { ry: (s * Math.PI) / 2 }); dot(g, 0.345, s * 6.534, -0.575, -3.95 + i * 1.12, HUE.cork, { ry: (s * Math.PI) / 2 }); }
  },
});
const BULBS: readonly [V3, V3] = [[-6.2, 4, 4.2], [6.2, 4, 4.2]];
export const raftGoods = still({
  name: 'Floßgut', area: area(-6.3, 6.3, -3, 4.3, 4.3),
  base: (g) => { for (const p of BULBS) match(g, [p[0], 0, p[2]], [p[0], p[1] + 0.12, p[2]], 0.07); },
  detail: (g) => {
    chain(g, BULBS[0], BULBS[1], 0.55, 18);
    seat(g, (q) => { barrel.base(q); barrel.detail(q); }, [[-3.7, 0, -2.6], [-4.6, 0, -2.4, 0.4, 0.85]]);
    // Poller, der Hafenmeister, hat hier einen festen Platz: das Tischschild
    g.box(0.5, 0.02, 0.2, 4.1, 1.03, 2.1, HUE.flour, { snow: 0 });
    // Fingerhut als Papierkorb
    turn(g, [[0.24, 0], [0.32, 0.62], [0.35, 0.66], [0.28, 0.62], [0.2, 0.1], [0, 0.1]], 5.3, 0, -0.8, HUE.steel, { seg: 14, snow: 0.2 });
    for (let k = 0; k < 24; k++) { const a = (k % 8) * 0.785 + (k > 7 && k < 16 ? 0.39 : 0), y = 0.18 + Math.floor(k / 8) * 0.14; patch(g, 0.046, 0.046, 5.3 + Math.sin(a) * (0.255 + y * 0.13), y, -0.8 + Math.cos(a) * (0.255 + y * 0.13), 0x6d787e, { ry: a }); }
    g.box(0.16, 0.3, 0.02, 5.32, 0.5, -0.8, HUE.flour, { rz: 0.4, snow: 0 });
    patch(g, 1.7, 0.7, 0, 0.012, 2.4, HUE.band, { rx: -Math.PI / 2 });
    for (const s of [-1, 1]) patch(g, 1.7, 0.09, 0, 0.022, 2.4 + s * 0.22, HUE.flour, { rx: -Math.PI / 2 });
  },
  lamps: [-3.6, 3.6].map((x) => lampAt(x, 3.5, 3.6, 4.5, 0.4)),
  signs: [signAt('Reserviert: Poller', 4.1, 1.16, 2.1, 0, 0.62, 0.22, { bg: '#f0e3c6', fg: '#7a2520', px: 260 }), signAt('Reserviert: Poller', 4.1, 1.16, 2.095, Math.PI, 0.62, 0.22, { bg: '#f0e3c6', fg: '#7a2520', px: 260 })],
});

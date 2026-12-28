/** Das Nest der Nachbarin: eine echte Maus im Hohlraum unter der Stadt. Für sie ist die Welt eine warme Kiste. */
import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { HUE, WARM, dot, line, sag, sheet, turn } from '../kit.ts';
import { FACE, NEST, RAIL } from './masse.ts';
import { füllung } from './wand.ts';

const X0 = 54.3 - NEST[0], X1 = 63.7 - NEST[0], TOP = RAIL.y1 - NEST[1], BACK = 71.4 - NEST[2], FRONT = FACE - NEST[2];
const FELL = 0xa18a74, BAUCH = 0xd9c8b0, ROSA = 0xdca79a, DECKE = 0x3f6f9c, STREIF = 0xefe3c8;

export const raum: InteriorPlan = {
  at: NEST, q: -1, box: { x0: X0, x1: X1, y0: -1.3, y1: TOP, z0: BACK, z1: FRONT + 0.5 },
  lights: [{ kind: 'fenster', at: [0, 1.2, FRONT + 0.4], size: [9, 3], ry: Math.PI, power: 0.3 }, { kind: 'lampe', at: [2.9, 2.42, 1.5], power: 2, color: WARM }, { kind: 'lampe', at: [-3.6, 2.5, 1.5], power: 2.2, color: WARM }],
};
/** Höhle, Polster und Lämpchen */
export const höhle: Draw = (g) => {
  const h = TOP + 1.3, mid = (BACK + FRONT) / 2, d = FRONT - BACK, dark = 0x9a7a54;
  g.box(X1 - X0 + 0.5, h, 0.1, 0, -1.3, BACK, dark, { stuff: 'bretter' });
  for (const x of [X0, X1]) g.box(0.1, h, d, x, -1.3, mid, dark, { stuff: 'bretter' });
  g.box(X1 - X0, 0.1, d, 0, TOP - 0.05, mid, 0xb48f60, { stuff: 'bretter' });
  g.box(X1 - X0, 0.8, d, 0, -1.3, mid, 0x8d7a5c);
  // Papierfüllung in groben Zügen, die Knäuel kommen aus der Nähe dazu
  g.box(X1 - X0, 0.9, 0.5, 0, -1, FRONT, 0xd9d1bd).box(X1 - X0, 1.3, 1.2, 0, -0.4, BACK + 0.6, 0xcfc6b0);
  line(g, sag([X0 + 0.2, 2.8, 1.5], [X1 - 0.2, 2.7, 1.5], 0.15, 10), 0.025, HUE.ink);
  for (const [x, y, z] of [[2.9, 2.42, 1.5], [-3.6, 2.5, 1.5]] as const) g.ball(0.13, x, y, z, WARM, { glow: 2.4, stuff: 'birne' }, 8);
};
/** Was sie sich zusammengetragen hat: Zeitungsknäuel, Papierstreifen und Wollreste */
export const polster: Draw = (g) => {
  füllung(g, X0, X1, -0.9, 0.12, FRONT + 0.3, 91, 0.5);
  füllung(g, X0, X1, -0.2, 1.1, BACK + 0.9, 92, 0.75);
  // Papierstreifen und Wollreste als Polster
  const rng = makeRng(93);
  for (let i = 0; i < 70; i++) {
    const a = rng() * 6.28, r = rng.range(1.6, 3.6), b = a + 1.57 + rng.range(-0.5, 0.5);
    g.box(rng.range(0.7, 1.5), 0.02, 0.15, Math.cos(a) * r * 1.1, 0.12 + rng() * 0.3, Math.sin(a) * r * 0.42 + 0.15, rng.pick([0xf0e8d6, 0xe2dac6, HUE.band, 0xf0e8d6, 0x7ba08e, HUE.rule]), { ry: -b, rz: rng.range(-0.4, 0.4) });
  }
};
/** Laterne vor dem Nest, an einem Haken im Rahmenholz */
export const laterne: Draw = (g) => {
  const x = NEST[0] - 3.4, y = RAIL.y0 - 0.42, z = 76.45;
  g.beam([x, RAIL.y0 + 0.2, 75.9], [x, RAIL.y0 + 0.12, z], 0.035, HUE.iron).beam([x, RAIL.y0 + 0.12, z], [x, y + 0.3, z], 0.02, HUE.iron);
  g.ball(0.27, x, y, z, WARM, { glow: 5, q: -1, snow: 0 }, 9);
  for (const h of [0.24, -0.33]) g.cyl(0.2, 0.24, 0.1, x, y + h, z, HUE.brass, { stuff: 'metall', snow: 0.4 }, 9);
};
/** Rumpf samt Taschentuch als Decke; atmet um seinen Fuß */
export const rumpf: Draw = (g) => {
  g.ball(1, 0.35, 0.92, 0, FELL, { sx: 2.05, sy: 1.12, sz: 1.2, stuff: 'stoff' }, 22);
  g.ball(1, 0.1, 0.62, 0.42, BAUCH, { sx: 1.6, sy: 0.72, sz: 0.95, stuff: 'stoff' }, 16);
  // Kugelfläche knapp über dem Fell: `u` von der Schulter zum Schwanz, `v` vom Rücken nach vorn
  const tuch = (u: number, v: number, off = 0): V3 => {
    const a = -0.3 + u * 1.75, b = -1.2 + v * 2.85, k = 1.05 + off + 0.018 * Math.sin(u * 17 + v * 5);
    return [0.35 + 2.05 * k * Math.sin(a), 0.92 + 1.12 * k * Math.cos(a) * Math.cos(b), 1.2 * k * Math.cos(a) * Math.sin(b)];
  };
  sheet(g, 'nest/decke', 14, 14, tuch, DECKE, { stuff: 'stoff', flip: true, both: true });
  for (const s of [0.06, 0.28, 0.5, 0.72]) sheet(g, `nest/streif${s}`, 1, 14, (u, v) => tuch(s + u * 0.06, v, 0.016), STREIF, { stuff: 'stoff', flip: true, both: true });
};
/** Kopf, Drehpunkt im Nacken: liegt auf den Pfoten, die Nase zeigt nach vorn links */
const kopf = (g: Geo, wach: boolean): void => g.at(0, 0, 0, -0.62, () => {
  g.ball(0.8, 0, 0, 0.35, FELL, { sx: 1, sy: 0.88, sz: 1.08, stuff: 'stoff' }, 18);
  g.ball(0.5, 0, -0.16, 1.05, 0xb39c85, { sx: 0.95, sy: 0.8, sz: 1.15, stuff: 'stoff' }, 14);
  for (const s of [-1, 1]) g.ball(0.27, s * 0.2, -0.24, 1.36, BAUCH, { sy: 0.8 }, 10);
  g.ball(0.13, 0, -0.03, 1.66, 0xd87f7a, {}, 10);
  for (const s of [-1, 1]) {
    if (wach) { g.ball(0.115, s * 0.46, 0.16, 0.97, 0x17110e, {}, 10); g.ball(0.035, s * 0.49, 0.22, 1.065, 0xffffff, {}, 6); }
    // Geschlossenes Auge: ein zufriedener Bogen
    else line(g, [-0.13, -0.05, 0.05, 0.13].map((t): V3 => [s * (0.47 + t * 0.75), 0.13 - Math.cos(t * 10) * 0.05, 1.07 - t * 0.55]), 0.026, 0x2a1c16);
    for (const [y, q] of [[0.05, 0.12], [-0.05, 0], [-0.15, -0.12]] as const) g.beam([s * 0.3, -0.18 + y * 0.6, 1.42], [s * 1.12, -0.12 + y + q, 1.2], 0.009, 0xefe7da);
    g.ball(0.3, s * 0.42, -0.62, 0.95, ROSA, { sx: 0.8, sy: 0.5, sz: 1.2 }, 10);
  }
});
export const schläft: Draw = (g) => kopf(g, false);
export const wach: Draw = (g) => kopf(g, true);
/** Ohr, Drehpunkt am Ansatz, Muschel nach vorn */
export const ohr: Draw = (g) => {
  g.ball(0.54, 0, 0.42, 0, FELL, { sz: 0.2, stuff: 'stoff' }, 16);
  g.ball(0.42, 0, 0.41, 0.06, ROSA, { sz: 0.18 }, 14);
};
/** Der Schwanz liegt über dem Rahmen und kringelt sich davor. */
export const schwanz: Draw = (g) => {
  const P: V3[] = [[2.2, 0.35, 0.3], [2.7, 0.35, 0.9], [3.05, 0.42, 1.35], [3.2, 0.38, 1.7], [3.25, 0.1, 1.86], [3.2, -0.12, 1.9], [3.02, -0.25, 1.92], [2.8, -0.24, 1.92], [2.66, -0.1, 1.92], [2.68, 0.08, 1.92]];
  for (let i = 1; i < P.length; i++) { const r = 0.15 * (1 - i / P.length) + 0.035; g.beam(P[i - 1]!, P[i]!, r, ROSA); g.ball(r * 1.02, ...P[i]!, ROSA, {}, 7); }
};
/** Gastgeschenk auf einem Kronkorken */
export const käse: Draw = (g) => {
  turn(g, [[0.3, 0], [0.36, 0.1], [0.3, 0.1], [0.28, 0.04], [0, 0.04]], 0, 0, 0, HUE.band, { seg: 14 });
  g.box(0.3, 0.2, 0.24, 0, 0.05, 0, 0xf2c24a, { ry: 0.5, snow: 0 });
  dot(g, 0.05, 0.1, 0.16, 0.11, 0xc99524, { ry: 0.5 });
};

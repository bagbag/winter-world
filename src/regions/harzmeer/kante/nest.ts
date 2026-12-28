/** Das Nest der Nachbarin: eine echte Maus im Hohlraum unter der Stadt. Für sie ist die Welt eine warme Kiste. */
import { TAU, clamp, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw, InteriorPlan } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { HUE, WARM, digits, dot, line, sag, sheet, turn } from '../kit.ts';
import { FACE, NEST, RAIL, TUCH } from './masse.ts';
import { füllung } from './wand.ts';

const X0 = 54.3 - NEST[0], X1 = 63.7 - NEST[0], TOP = RAIL.y1 - NEST[1], BACK = 71.4 - NEST[2], FRONT = FACE - NEST[2];
const FELL = 0xa18a74, BAUCH = 0xd9c8b0, ROSA = 0xdca79a, WEISS = 0xcfcabf;

export const raum: InteriorPlan = {
  at: NEST, q: -1, box: { x0: X0, x1: X1, y0: -1.3, y1: TOP, z0: BACK, z1: FRONT + 0.5 },
  lights: [{ kind: 'fenster', at: [0, 1.2, FRONT + 0.4], size: [9, 3], ry: Math.PI, power: 0.3 }, { kind: 'lampe', at: [2.9, 2.42, 1.5], power: 2, color: WARM }, { kind: 'lampe', at: [-3.6, 2.5, 1.5], power: 2.2, color: WARM }, { kind: 'lampe', at: [0.6, 2.5, -2.3], power: 1.1, color: 0xffe6c8, on: () => 1 }],
};
/** Höhle, Polster und Lämpchen */
export const höhle: Draw = (g) => {
  const h = TOP + 1.29, mid = (BACK + FRONT) / 2, d = FRONT - BACK, cx = (X0 + X1) / 2, dark = 0x9a7a54;
  g.box(X1 - X0 + 0.5, h, 0.1, cx, -1.3, BACK, dark, { stuff: 'bretter' });
  for (const x of [X0, X1]) g.box(0.1, h, d, x, -1.3, mid, dark, { stuff: 'bretter' });
  g.box(X1 - X0, 0.1, d - 0.01, cx, TOP - 0.05, mid - 0.005, 0xb48f60, { stuff: 'bretter' });
  g.box(X1 - X0, 0.8, d - 0.01, cx, -1.294, mid - 0.005, 0x8d7a5c);
  // Papierfüllung in groben Zügen, die Knäuel kommen aus der Nähe dazu
  g.box(X1 - X0, 0.9, 0.5, cx, -1, FRONT, 0xd9d1bd).box(X1 - X0, 1.3, 1.2, cx, -0.4, BACK + 0.6, 0xcfc6b0);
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
/** Rumpf, atmet um seinen Fuß */
export const leib: Draw = (g) => {
  g.ball(1, 0.35, 0.92, 0, FELL, { sx: 2.05, sy: 1.12, sz: 1.2, stuff: 'stoff' }, 22);
  g.ball(1, 0.1, 0.62, 0.42, BAUCH, { sx: 1.6, sy: 0.72, sz: 0.95, stuff: 'stoff' }, 16);
};
type Fläche = (u: number, v: number, off?: number) => V3;
/** Ihr Taschentuch über eine Fläche gelegt, `off` hebt die Streifen an */
const tuch = (g: Geo, key: string, f: Fläche, nu: number, nv: number): void => {
  const o = { stuff: 'stoff', flip: true, both: true, snow: 0 } as const, d = 0.016;
  sheet(g, key, nu, nv, (u, v) => f(u, v), WEISS, o);
  for (const [i, [ab, breit]] of TUCH.streifen.entries()) for (const s of [0, 1]) {
    const q = (t: number): number => (s ? 1 - ab - breit + t * breit : ab + t * breit);
    sheet(g, `${key}/u${i}${s}`, 1, nv, (u, v) => f(q(u), v, d), TUCH.blau, o);
    sheet(g, `${key}/v${i}${s}`, nu, 1, (u, v) => f(u, q(v), d), TUCH.blau, o);
  }
};
/** Als Decke auf ihrem Rücken, knapp über dem Fell: `u` von der Schulter zum Schwanz, `v` vom Rücken nach vorn */
export const decke: Draw = (g) => tuch(g, 'nest/decke', (u, v, off = 0) => {
  const a = -0.3 + u * 1.75, b = -1.2 + v * 2.85, k = 1.05 + off + 0.018 * Math.sin(u * 17 + v * 5);
  return [0.35 + 2.05 * k * Math.sin(a), 0.92 + 1.12 * k * Math.cos(a) * Math.cos(b), 1.2 * k * Math.cos(a) * Math.sin(b)];
}, 14, 14);
/** Dasselbe Tuch über die ganze Maus gezogen */
export const hügel: Draw = (g) => tuch(g, 'nest/hügel', (u, v, off = 0) => {
  const a = -1.62 + u * 3.24, b = -1.2 + v * 2.85, k = 1.05 + off + 0.02 * Math.sin(u * 19 + v * 5) + 0.025 * Math.sin(u * 7 - v * 9);
  return [-0.15 + 2.5 * k * Math.sin(a), 0.7 + 1.5 * k * Math.max(-0.2, Math.cos(a)) ** 0.8 * Math.cos(b) || 0.7, 0.1 + 1.45 * k * Math.sqrt(Math.max(0.02, Math.cos(a))) * Math.sin(b)];
}, 18, 10);
export const rumpf: Draw = (g) => { leib(g); decke(g); };
/** Ausgebreitet, größer als sie: hängt vor ihr aus dem Nest und läuft auf dem Steg aus. Ursprung in der Mitte der Oberkante */
export const ausgebreitet: Draw = (g) => tuch(g, 'nest/ausgebreitet', (u, v, off = 0) => {
  const a = u * 2 - 1, tief = v * 3.3 + 0.34 * (1 - a * a) * (1 - v * 0.5) - 0.12 * a * a, liegt = Math.max(0, tief - 1.55);
  return [a * 2.35, -Math.min(1.55, tief) + (liegt ? off : 0), off + 0.12 * Math.sin(a * 8 + v * 1.5) * (0.35 + v) + 0.2 * Math.sin(v * 2.2) + liegt * 0.8];
}, 18, 16);
/** Beide Arme bis zu den Ecken des Tuchs, Ursprung wie `ausgebreitet` */
export const arme: Draw = (g) => {
  for (const s of [-1, 1]) {
    const e: V3 = [s * 1.28, -0.42, -0.5], h: V3 = [s * 1.52, 0.06, 0.12];
    g.beam([s * 0.62, -0.5, -1.1], e, 0.21, FELL, { stuff: 'stoff' }).beam(e, h, 0.17, FELL, { stuff: 'stoff' });
    g.ball(0.21, ...e, FELL, { stuff: 'stoff' }, 10);
    g.ball(0.2, ...h, ROSA, { sx: 1.1 }, 10);
    for (let i = 0; i < 4; i++) g.ball(0.075, h[0] + (i - 1.5) * 0.11, h[1] - 0.02 - Math.abs(i - 1.5) * 0.03, h[2] + 0.16, ROSA, { sy: 1.5 }, 7);
  }
};
/** Katzensocke, Größe 86: Bündchen am Hals, Ferse rechts, die Spitze steht hoch */
export const socke: Draw = (g) => {
  const ROT = 0xc23b34, CREME = 0xcdbfa4, GRÜN = 0x3f7a5a, N = 26, M = 20;
  // Mittellinie und Halbmesser vom Bündchen zur Spitze
  const mitte = (t: number): readonly [number, number, number] => {
    const k = Math.min(1, t / 0.55), q = Math.max(0, t - 0.55) / 0.45, w = (Math.min(1, q * 1.7) * Math.PI) / 2;
    return [-1.05 + k * 3.1 + Math.sin(w) * 0.75, 0.98 + (1 - Math.cos(w)) * 0.7 + Math.max(0, q - 0.4) * 1.3, w];
  };
  const r = (t: number) => (t < 0.55 ? 1.12 + 0.12 * Math.sin((t / 0.55) * Math.PI) : 1.12 - 0.3 * Math.min(1, (t - 0.55) / 0.25)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2.4));
  const haut = (t: number, a: number, off: number): V3 => {
    const [x, y, w] = mitte(t), R = r(t) + off + 0.02 * Math.sin(a * 24), c = Math.cos(a) * R, s = Math.sin(a) * R;
    return [x - Math.sin(w) * c, y + Math.cos(w) * c, s * 1.08];
  };
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, bund = i < 3, spitze = i > N - 6, ferse = i > 12 && i < 17;
    const farbe = spitze || bund ? GRÜN : Math.floor(i / 2) % 2 ? CREME : ROT;
    sheet(g, `nest/socke${i}`, M, 1, (u, v) => haut(t0 + (t1 - t0) * v, u * TAU, bund ? 0.1 : 0), farbe, { stuff: 'stoff', both: true, snow: 0 });
    if (ferse) sheet(g, `nest/ferse${i}`, 8, 1, (u, v) => haut(t0 + (t1 - t0) * v, Math.PI * (0.62 + u * 0.76), 0.03), GRÜN, { stuff: 'stoff', both: true, snow: 0 });
  }
  // Aufgenäht, damit es keine Verwechslung gibt
  const X = 0.62, Y = 1.02, Z = 1.42;
  g.box(1.72, 1.16, 0.1, X, Y - 0.58, Z - 0.06, CREME, { stuff: 'stoff', snow: 0 });
  for (const s of [-1, 1]) {
    for (let k = -3; k <= 3; k++) g.box(0.13, 0.03, 0.02, X + k * 0.23, Y + s * 0.51 - 0.015, Z, ROT, { snow: 0 });
    for (let k = -2; k <= 2; k++) g.box(0.03, 0.13, 0.02, X + s * 0.79, Y + k * 0.2 - 0.065, Z, ROT, { snow: 0 });
  }
  digits(g, 86, X, Y, Z + 0.012, 0.78, GRÜN);
};
/** Dieselbe Socke leer und flach, von der Seite: Bund oben, Ferse, Spitze nach rechts. Steht auf der Sohle, 3,2 hoch. */
export const sockeGanz: Draw = (g) => {
  const ROT = 0xc23b34, CREME = 0xe4d6ba, GRÜN = 0x3f7a5a, N = 28, M = 20, KNICK = 0.46, FUSS = 0.7;
  const mitte = (t: number): readonly [number, number, number] => {
    const w = clamp((t - KNICK) / (FUSS - KNICK)) * (Math.PI / 2);
    return [0.62 * (1 - Math.cos(w)) + Math.max(0, t - FUSS) * 4.4, 0.66 + 0.62 * (1 - Math.sin(w)) + Math.max(0, KNICK - t) * 4, w];
  };
  const haut = (t: number, a: number, off: number): V3 => {
    const [x, y, w] = mitte(t), R = (0.66 + 0.05 * Math.sin(t * 40) * 0.3 + off) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2.4)), c = Math.cos(a) * R;
    return [x + Math.cos(w) * c, y + Math.sin(w) * c, Math.sin(a) * R * 0.62];
  };
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, bund = i < 4;
    sheet(g, `nest/ganz${i}`, M, 1, (u, v) => haut(t0 + (t1 - t0) * v, u * TAU, bund ? 0.09 : 0), bund || i > N - 6 ? GRÜN : Math.floor(i / 2) % 2 ? CREME : ROT, { stuff: 'stoff', both: bund, snow: 0 });
    if (i > 11 && i < 20) sheet(g, `nest/ganzferse${i}`, 10, 1, (u, v) => haut(t0 + (t1 - t0) * v, Math.PI * (0.55 + u * 0.9), 0.03), GRÜN, { stuff: 'stoff', snow: 0 });
  }
  // Von beiden Seiten zu lesen
  for (const ry of [0, Math.PI]) g.at(0, 0, 0, ry, () => {
    g.box(0.96, 0.7, 0.06, 0, 1.75, 0.42, CREME, { stuff: 'stoff', snow: 0 });
    digits(g, 86, 0, 2.1, 0.49, 0.5, GRÜN);
  });
};
/** Kopf, Drehpunkt im Nacken: Die Nase zeigt nach vorn links. Augen, Mund und Pfoten sind eigene Teile am selben Ort. */
const amKopf = (draw: Draw): Draw => (g) => g.at(0, 0, 0, -0.62, () => draw(g));
export const kopf = amKopf((g) => {
  g.ball(0.8, 0, 0, 0.35, FELL, { sx: 1, sy: 0.88, sz: 1.08, stuff: 'stoff' }, 18);
  g.ball(0.5, 0, -0.16, 1.05, 0xb39c85, { sx: 0.95, sy: 0.8, sz: 1.15, stuff: 'stoff' }, 14);
  g.ball(0.13, 0, -0.03, 1.66, 0xd87f7a, {}, 10);
  for (const s of [-1, 1]) {
    g.ball(0.27, s * 0.2, -0.24, 1.36, BAUCH, { sy: 0.8 }, 10);
    for (const [y, q] of [[0.05, 0.12], [-0.05, 0], [-0.15, -0.12]] as const) g.beam([s * 0.3, -0.18 + y * 0.6, 1.42], [s * 1.12, -0.12 + y + q, 1.2], 0.009, 0xefe7da);
  }
});
export const augenOffen = amKopf((g) => {
  for (const s of [-1, 1]) g.ball(0.115, s * 0.46, 0.16, 0.97, 0x17110e, {}, 10).ball(0.035, s * 0.49, 0.22, 1.065, 0xffffff, {}, 6);
});
/** Geschlossen: ein zufriedener Bogen */
export const augenZu = amKopf((g) => {
  for (const s of [-1, 1]) line(g, [-0.13, -0.05, 0.05, 0.13].map((t): V3 => [s * (0.47 + t * 0.75), 0.13 - Math.cos(t * 10) * 0.05, 1.07 - t * 0.55]), 0.026, 0x2a1c16);
});
/** Fest zugekniffen: je zwei Striche, die sich zur Nase hin treffen */
export const augenFest = amKopf((g) => {
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const a: V3 = [s * 0.33, 0.14, 1.15], b: V3 = [s * 0.58, 0.14 + k * 0.1, 0.99];
    g.beam(a, b, 0.028, 0x2a1c16).ball(0.028, ...a, 0x2a1c16, {}, 6).ball(0.028, ...b, 0x2a1c16, {}, 6);
  }
});
/** Offener Mund, Ursprung in seiner Mitte, damit er wachsen kann */
export const mund: Draw = (g) => g.at(0, 0, 0, -0.62, () => g.ball(0.17, 0, 0, 0, 0x6e2a30, { sy: 1.1, sz: 0.7 }, 12));
export const MUND: V3 = [-Math.sin(0.62) * 1.42, -0.42, Math.cos(0.62) * 1.42];
/** Beide Pfoten unter dem Kinn */
export const pfoten = amKopf((g) => { for (const s of [-1, 1]) g.ball(0.3, s * 0.42, -0.62, 0.95, ROSA, { sx: 0.8, sy: 0.5, sz: 1.2 }, 10); });
export const wach: Draw = (g) => { for (const draw of [kopf, augenOffen, pfoten]) draw(g); };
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

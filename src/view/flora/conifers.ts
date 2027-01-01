import { TAU, clamp, lerp, makeRng, type Rng } from '../../core/math.ts';
import { SNOW, SNOW_SHADE, Skin, color, type P3, type TreeShape } from './skin.ts';

type Habit = {
  seed: number;
  /** Halbmesser unten, Höhe der untersten Zweige, Zahl der Quirle, Zweige im untersten Quirl */
  r: number; foot: number; tiers: number; boughs: number;
  /** Umriss: 1 Kegel, kleiner bauchig, größer spitz ausgezogen */
  taper: number;
  /** Hang der Zweige zur Länge und wie sehr die Spitze wieder steigt */
  droop: number; lift: number;
  /** Schneelast, 0 fast grün, 1 schwer beladen */
  load: number;
  /** Unregelmäßigkeit in Länge und Lücken */
  wild: number;
  green: number; bark: number; stem: number;
};
const TOP = 4.4;
/** `load` 0 bis 1: wie viel Schnee dieser Zweig trägt */
type Bough = { a: number; y: number; r: number; w: number; load: number; tone: number; low: boolean };

const radius = (h: Habit, t: number): number => h.r * (1 - t) ** h.taper + 0.1;
/** Höhe des Quirls `t` am Stamm; nach oben rücken die Quirle zusammen */
const height = (h: Habit, t: number): number => lerp(h.foot, TOP * 0.97, t ** 0.82);
/** Schnee sammelt sich auf der Wetterseite. Weich über den Umfang, damit der Baum nicht gescheckt aussieht. */
const loadAt = (h: Habit, a: number): number => clamp(0.3 + h.load * 0.7 + 0.22 * Math.cos(a - h.seed));

/** Ein Quirl nach dem anderen, unten weit, oben eng */
function boughs(h: Habit, rng: Rng): Bough[] {
  const out: Bough[] = [];
  let turn = rng() * TAU;
  for (let i = 0; i < h.tiers; i++) {
    const t = i / h.tiers, n = Math.max(3, Math.round(h.boughs * (1 - t * 0.55)));
    turn += 2.1;
    for (let k = 0; k < n; k++) {
      const a = turn + ((k + (rng() - 0.5) * 0.5 * h.wild) / n) * TAU, r = radius(h, t) * (1 + (rng() - 0.62) * 0.55 * h.wild);
      out.push({ a, r, w: Math.min(r * 0.62, (Math.PI * r) / n) * 1.12, load: clamp(loadAt(h, a) + (rng() - 0.5) * 0.3), tone: 0.86 + rng() * 0.28 + t * 0.12, low: t < 0.5, y: height(h, t) + (rng() - 0.5) * 0.16 * h.wild });
    }
  }
  return out;
}

const conifer = (h: Habit): TreeShape => (g, level, schlicht = false) => {
  const rng = makeRng(h.seed), body = new Skin();
  const G = color(h.green), dark = G.clone().multiplyScalar(0.42), tip = G.clone().lerp(color(0x7fae86), 0.16);
  const at = (a: number, r: number, y: number, side = 0): P3 => [Math.cos(a) * r - Math.sin(a) * side, y, Math.sin(a) * r + Math.cos(a) * side];
  /** Richtung nach außen, `up` nach oben, `side` quer */
  const to = (a: number, up: number, side = 0): P3 => at(a, 1, up, side);
  if (level === 0) {
    const gap = (TOP - h.foot) / h.tiers;
    for (const b of boughs(h, rng)) {
      // Höhe auf dem Zweig: `u` vom Stamm zur Spitze, `v` von der Rippe zum Rand
      const drop = b.r * h.droop, y = (u: number, v: number) => b.y + gap * 0.9 * (1 - u) ** 2 - drop * u + b.r * h.lift * u ** 3 + b.w * (0.2 - 0.42 * v) * Math.min(1, (1 - u) * 2.5);
      const green = G.clone().multiplyScalar(b.tone), frost = (k: number) => tip.clone().multiplyScalar(b.tone).lerp(SNOW, k * b.load);
      const p = (u: number, v: number, lift = 0) => at(b.a, b.r * u, y(u, Math.abs(v)) + lift, b.w * v);
      // Drei bereifte Spitzen je Zweig, zum Stamm hin wird es dunkel.
      const root = [p(0.1, 0), to(b.a, 1), dark] as const, M = [p(0.5, 0), to(b.a, 1.2), dark.clone().lerp(green, 0.3)] as const, end = [p(1, 0), to(b.a, 0.8), frost(0.4)] as const;
      // Am Rand Zacken wie von Nadelbüscheln: außen, dazwischen und an der Spitze. Oben am Baum genügen drei.
      for (const s of [1, -1]) {
        const S = [p(0.76, s), to(b.a, 0.7, s * 0.6), frost(0.28)] as const, N = [p(0.62, s * 0.52), to(b.a, 0.9, s * 0.3), green] as const;
        body.blend([root, S, M]);
        body.blend([M, S, N]);
        if (b.low) {
          const T = [p(0.94, s * 0.52), to(b.a, 0.8, s * 0.3), frost(0.3)] as const, K = [p(0.74, s * 0.2), to(b.a, 1), green] as const;
          body.blend([M, N, T]);
          body.blend([M, T, K]);
          body.blend([M, K, end]);
        } else body.blend([M, N, end]);
      }
      if (b.low) body.tri(p(0.76, 1), p(0.76, -1), p(1, 0, -0.02), to(b.a, -2), dark);
      // Das Schneekissen liegt auf der Rippe, ringsum schauen die Nadeln hervor.
      if (b.load < 0.3) continue;
      const k = 0.35 + 0.65 * b.load, crest = [p(0.7, 0, 0.05 + 0.06 * k), to(b.a, 2), SNOW] as const, back = [p(0.7 - 0.5 * k, 0, 0.012), to(b.a, 1.5), SNOW] as const, front = [p(0.7 + 0.2 * k, 0, 0.012), to(b.a, 0.6), SNOW] as const;
      for (const s of [1, -1]) {
        const rim = [p(0.72, s * 0.58 * k, 0.016), to(b.a, 0.8, s), SNOW_SHADE] as const;
        body.blend([back, rim, crest]);
        body.blend([crest, rim, front]);
      }
    }
  } else {
    // Geschlossene Kränze statt einzelner Zweige: in der Mitte Schneezungen auf durchgehendem Grün, fern nur noch ein weicher Saum.
    const near = level === 1, tiers = near ? 6 : 4;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, r = radius(h, t) * (near ? 1 : 0.9), n = near ? Math.max(4, Math.round(7 - 3.5 * t)) : 5, y0 = height(h, t) - r * (h.droop - h.lift) * 0.8, y1 = i === tiers - 1 ? TOP + 0.1 : Math.min(TOP, height(h, (i + 1.7) / tiers));
      const turn = (i * Math.PI) / n + h.seed, green = G.clone().multiplyScalar(near ? 0.9 : 0.68);
      const white = (a: number, k: number) => green.clone().lerp(SNOW, k * loadAt(h, a));
      /** Punkt auf dem Kranz: `u` von der Stammlinie zum Saum */
      const on = (a: number, u: number, k: number, q = r, dy = 0) => [at(a, q * u, lerp(y1, y0, u ** 0.8) + dy), to(a, 0.7), white(a, k)] as const;
      const apex = (a: number) => [[0, y1, 0], to(a, 0.7), i === tiers - 1 ? white(a, 0.25) : dark] as const;
      const rim = Array.from({ length: n }, (_, k) => {
        const a = turn + ((k + (near ? (rng() - 0.5) * 0.35 * h.wild : 0)) / n) * TAU, w = TAU / n / 2, q = near ? r * (1 + (rng() - 0.6) * 0.3 * h.wild) : r, dy = near ? (rng() - 0.5) * 0.12 * h.wild : 0;
        const c = 0.6 + 0.4 * rng();
        return near
          ? { a, b: on(a, 0.46, 0.7), l: on(a - w * 0.68, 0.84, c), r: on(a + w * 0.68, 0.84, c), t: on(a, 1, 1, q, dy), g: [on(a, 0.46, 0), on(a - w * 0.68, 0.84, 0.02), on(a + w * 0.68, 0.84, 0.02)] as const }
          : { a, b: on(a, 0.66, 0.02), t: on(a, 1, 0.85) };
      });
      rim.forEach((p, k) => {
        const q = rim[(k + 1) % n]!, a = p.a + ((((q.a - p.a) % TAU) + TAU) % TAU) / 2;
        if (schlicht) return void body.blend([apex(a), p.t, q.t]);
        if (!p.g || !q.g) return void (body.blend([apex(a), p.b, q.b]), body.blend([p.b, p.t, q.t]), body.blend([p.b, q.t, q.b]));
        body.blend([apex(a), p.g[0], q.g[0]]);
        body.blend([p.g[0], p.g[2], q.g[1]]);
        body.blend([p.g[0], q.g[1], q.g[0]]);
        body.blend([p.b, p.l, p.t]);
        body.blend([p.b, p.t, p.r]);
      });
      // Die ferne Form wirft den Schatten, und zwar mit ihren abgewandten Flächen. Unten offen fehlten sie unter dem steilen Mond.
      if (!near) for (let k = 1; k < n - 1; k++) body.tri(rim[0]!.t[0], rim[k]!.t[0], rim[k + 1]!.t[0], [0, -1, 0], dark);
    }
  }
  // Dunkler Kern, damit man zwischen den Zweigen nicht hindurchsieht, darüber der Wipfel
  const n = level === 0 ? 6 : 4, k = level === 0 ? 0.42 : 0.6;
  if (level < 2) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m = (a + b) / 2, A = at(a, h.r * k, h.foot + 0.08), B = at(b, h.r * k, h.foot + 0.08);
    if (level === 0) body.tri(A, B, [0, TOP * 0.95, 0], to(m, 0.3), dark, 0.3);
    body.tri(A, B, [0, h.foot + 0.3, 0], [0, -1, 0], dark);
  }
  if (level === 0) for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + h.seed, b = a + TAU / 4, c = (q: number) => tip.clone().lerp(SNOW, 0.6 * loadAt(h, q));
    body.blend([[at(a, 0.17, TOP * 0.89), to(a, 0.5), c(a)], [at(b, 0.17, TOP * 0.89), to(b, 0.5), c(b)], [[0, TOP + 0.12, 0], to((a + b) / 2, 0.5), G]]);
  }
  body.into(g, 0, 'nadel');
  if (level < 2) g.cyl(h.stem * 0.8, h.stem * 1.25, h.foot + 0.5, 0, -0.3, 0, h.bark, { snow: 0 }, level === 0 ? 5 : 3);
  else {
    const s = new Skin();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU, b = a + TAU / 3;
      s.tri(at(a, h.stem * 1.4, -0.3), at(b, h.stem * 1.4, -0.3), [0, h.foot * 2 + 0.5, 0], to((a + b) / 2, 0), color(h.bark));
    }
    s.into(g, 0);
  }
};

/** Waldfichte: hängende Zweige, Spitzen wieder aufgebogen */
export const fichte = conifer({ seed: 11, r: 1.22, foot: 0.62, tiers: 9, boughs: 7, taper: 0.95, droop: 0.5, lift: 0.1, load: 0.55, wild: 0.8, green: 0x2a5740, bark: 0x54392a, stem: 0.13 });
/** Weißtanne: breite, fast waagrechte Etagen */
export const tanne = conifer({ seed: 23, r: 1.5, foot: 0.5, tiers: 9, boughs: 7, taper: 0.82, droop: 0.27, lift: 0.04, load: 0.42, wild: 0.55, green: 0x1f4b39, bark: 0x6a5a50, stem: 0.15 });
/** Hochlagenfichte: schmale Säule unter schwerer Last */
export const saeule = conifer({ seed: 37, r: 0.78, foot: 0.4, tiers: 10, boughs: 6, taper: 0.7, droop: 0.75, lift: 0, load: 0.92, wild: 0.6, green: 0x2c5145, bark: 0x54392a, stem: 0.11 });
/** Wetterfichte am Waldrand: hoher kahler Stamm, zerzaust und lückig */
export const wetterfichte = conifer({ seed: 58, r: 1.3, foot: 1.25, tiers: 9, boughs: 6, taper: 0.88, droop: 0.42, lift: 0.12, load: 0.5, wild: 1.7, green: 0x33573a, bark: 0x5d4434, stem: 0.15 });
/** Jungwuchs: buschig bis zum Boden; wird klein gepflanzt */
export const jungfichte = conifer({ seed: 71, r: 1.75, foot: 0.3, tiers: 7, boughs: 8, taper: 1.05, droop: 0.2, lift: 0.2, load: 0.34, wild: 0.7, green: 0x3d6f4c, bark: 0x54392a, stem: 0.12 });

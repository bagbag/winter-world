/**
 * Materialien als Wellenform. Reine Rechnung ohne WebAudio, damit sie sich ohne Browser prüfen lässt.
 * Ein fertig gerechneter Schlag kostet beim Abspielen zwei Knoten statt eines Dutzends Oszillatoren.
 */
import { TAU, clamp, lerp, makeRng, smooth, type Rng } from '../core/math.ts';

type Wave = Float32Array<ArrayBuffer>;
export type Render = (sr: number, rng: Rng, variant: number) => Wave;
export type Sample = {
  render: Render;
  /** Anzahl leicht verschiedener Fassungen, damit Wiederholung nicht maschinell klingt */
  n?: number;
  sr?: number;
  loop?: boolean;
  peak?: number;
};

const buf = (sr: number, sec: number): Wave => new Float32Array(Math.round(sr * sec));
type FilterKind = 'lp' | 'bp' | 'hp';
/** Zustandsvariables Filter; die Grenzfrequenz darf sich über die Zeit ändern. */
function filt(d: Wave, sr: number, kind: FilterKind, f: number | ((t: number) => number), q = 0.7): Wave {
  let lo = 0, bp = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
  const k = 1 / q;
  for (let i = 0; i < d.length; i++) {
    if (i % 32 === 0) {
      g = Math.tan(Math.PI * clamp((typeof f === 'number' ? f : f(i / sr)) / sr, 0.0002, 0.45));
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const x = d[i]!, v3 = x - lo, v1 = a1 * bp + a2 * v3, v2 = lo + a2 * bp + a3 * v3;
    bp = 2 * v1 - bp;
    lo = 2 * v2 - lo;
    d[i] = kind === 'lp' ? v2 : kind === 'bp' ? k * v1 : x - k * v1 - v2;
  }
  return d;
}
const env = (d: Wave, sr: number, e: (t: number) => number): Wave => {
  for (let i = 0; i < d.length; i++) d[i] = d[i]! * e(i / sr);
  return d;
};
const add = (to: Wave, d: Wave, at = 0, g = 1): Wave => {
  for (let i = 0; i < d.length && i + at < to.length; i++) to[i + at] = to[i + at]! + d[i]! * g;
  return to;
};
const white = (sr: number, sec: number, rng: Rng): Wave => {
  const d = buf(sr, sec);
  for (let i = 0; i < d.length; i++) d[i] = rng() * 2 - 1;
  return d;
};
/** Rosa Rauschen nach Paul Kellet */
const pink = (sr: number, sec: number, rng: Rng): Wave => {
  const d = buf(sr, sec);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < d.length; i++) {
    const w = rng() * 2 - 1;
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    d[i] = (a + b + c + w * 0.1848) * 0.2;
  }
  return d;
};
const hit = (a: number, d: number) => (t: number): number => (t < a ? t / a : Math.exp((a - t) / d));
/** Angeschlagener Körper: Frequenz, Stärke, Nachhallzeit bis −60 dB */
type Mode = readonly [number, number, number];
function modal(sr: number, sec: number, modes: readonly Mode[], rng: Rng): Wave {
  const d = buf(sr, sec);
  for (const [f, a, t60] of modes) {
    if (f > sr * 0.42) continue;
    const r = Math.exp(-6.91 / (t60 * sr)), w = (TAU * f) / sr, c = 2 * r * Math.cos(w), ph = rng() * 0.6;
    let y1 = a * Math.sin(ph), y2 = (a * Math.sin(ph - w)) / r;
    for (let i = 0; i < d.length; i++) {
      d[i] = d[i]! + y1;
      const y = c * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
    }
  }
  return d;
}
const burst = (sr: number, sec: number, rng: Rng, kind: FilterKind, f: number, q: number, a: number, d: number): Wave => env(filt(white(sr, sec, rng), sr, kind, f, q), sr, hit(a, d));

/** Gleichanteil weg, Pegel fest, Enden auf null. */
export function finish(d: Wave, sr: number, peak = 0.9, loop = false): Wave {
  if (!loop) {
    let x1 = 0, y1 = 0;
    const r = 1 - (TAU * 18) / sr;
    for (let i = 0; i < d.length; i++) {
      const x = d[i]!;
      y1 = x - x1 + r * y1;
      x1 = x;
      d[i] = y1;
    }
    const a = Math.min(d.length >> 2, Math.round(sr * 0.0012)), z = Math.min(d.length >> 1, Math.round(Math.max(sr * 0.012, d.length * 0.12)));
    for (let i = 0; i < a; i++) d[i] = d[i]! * (i / a);
    for (let i = 0; i < z; i++) d[d.length - 1 - i] = d[d.length - 1 - i]! * smooth(0, z, i);
  } else {
    let m = 0;
    for (const v of d) m += v;
    m /= d.length;
    for (let i = 0; i < d.length; i++) d[i] = d[i]! - m;
  }
  let p = 1e-6;
  for (const v of d) p = Math.max(p, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i] = (d[i]! * peak) / p;
  return d;
}
/** Weicher Rand für Schläge, die in eine Schleife gemischt werden */
const edge = (k: number, n: number, sr: number): number => smooth(0, sr * 0.004, k) * smooth(n, n * 0.6, k);
/** Schleife ohne Naht: das Ende blendet leistungsgleich in den Anfang. */
const seam = (d: Wave, sr: number, sec: number): Wave => {
  const n = Math.round(sr * sec), L = d.length - n, o = d.slice(0, L);
  for (let i = 0; i < n; i++) o[i] = d[i]! * Math.sin((i / n) * Math.PI * 0.5) + d[L + i]! * Math.cos((i / n) * Math.PI * 0.5);
  return o;
};
/** Klangfarbe aus Teiltönen, deren Höhe sich bewegt */
const tones = (sr: number, sec: number, f: (t: number) => number, parts: readonly number[], jitter = 0, rng: Rng = makeRng(1)): Wave => {
  const d = buf(sr, sec);
  let ph = 0, j = 0;
  for (let i = 0; i < d.length; i++) {
    if (jitter && i % 64 === 0) j += (rng() - 0.5) * jitter - j * 0.1;
    ph += (TAU * f(i / sr) * (1 + j)) / sr;
    let s = 0;
    for (let k = 0; k < parts.length; k++) s += parts[k]! * Math.sin(ph * (k + 1));
    d[i] = s;
  }
  return d;
};

/* ------------------------------------------------------------ Glockenguss */

const BELL: readonly Mode[] = [[0.5, 0.5, 1], [1, 0.8, 0.62], [1.004, 0.45, 0.6], [1.19, 0.7, 0.5], [1.505, 0.3, 0.32], [2, 1, 0.42], [2.006, 0.35, 0.4], [2.52, 0.3, 0.2], [2.66, 0.25, 0.18], [3.01, 0.35, 0.16], [4.17, 0.25, 0.1], [5.43, 0.15, 0.06], [6.8, 0.08, 0.04]];
const bell = (f: number, sec: number, bright: number): Render => (sr, rng) => {
  const d = modal(sr, sec, BELL.map(([r, a, t]) => [f * r, a * (r > 2.1 ? bright : 1), t * sec * 1.25] as const), rng);
  return add(d, burst(sr, 0.03, rng, 'bp', f * 5, 0.8, 0.001, 0.006), 0, 0.5 * bright);
};

/* ----------------------------------------------------------------- Murmeln */

/** Stimme eines Bewohners; aus Name und Art abgeleitet, damit jeder immer gleich klingt. */
export type Persona = { seed: number; pitch: number; size: number; pace: number; sing: number; breath: number };
export type Mood = 'plaudern' | 'frage' | 'gruß' | 'ruf' | 'staunen' | 'seufzer' | 'singen';
/** Formanten [F1,F2,F3] ohne Bezug zu einer bestimmten Sprache */
const VOWELS = [[330, 1150, 2250], [480, 1650, 2450], [620, 1100, 2400], [420, 820, 2300], [380, 1900, 2550], [540, 1350, 2350]] as const;
/** Unverständliches Gemurmel: Silben mit gleitenden Formanten, weichen Einsätzen und eigener Satzmelodie. */
export function mumble(sr: number, p: Persona, mood: Mood, seed: number, melody?: readonly (readonly [number, number])[]): Wave {
  const rng = makeRng(p.seed * 131 + seed);
  type Syl = { t: number; len: number; v: readonly number[]; f: number; gap: number; k: number };
  const list: Syl[] = [];
  const n = melody ? melody.length : { plaudern: 5 + rng.int(8), frage: 3 + rng.int(4), gruß: 2, ruf: 2 + rng.int(2), staunen: 1, seufzer: 1, singen: 6 }[mood];
  let t = 0.03;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const word = i > 0 && rng() < 0.3 && !melody;
    if (word) t += rng.range(0.04, 0.12) / p.pace;
    const lengths = { plaudern: rng.range(0.1, 0.2) * (i === n - 1 ? 1.5 : 1), frage: rng.range(0.11, 0.19) * (i === n - 1 ? 1.6 : 1), gruß: i ? 0.42 : 0.17, ruf: i ? 0.4 : 0.22, staunen: 0.95, seufzer: 1.1, singen: 0.5 };
    const len = melody ? melody[i]![1] : lengths[mood] / p.pace;
    const contour = { plaudern: 1.12 - 0.26 * u, frage: 0.96 + 0.06 * u + (i === n - 1 ? 0.28 : 0), gruß: i ? 1.22 : 0.98, ruf: i ? 1.32 : 1.08, staunen: 1.3, seufzer: 1.15, singen: 1 }[mood];
    const f = melody ? melody[i]![0] : p.pitch * contour * (1 + (rng() - 0.5) * 0.22 * p.sing);
    list.push({ t, len, v: mood === 'staunen' ? VOWELS[3] : rng.pick(VOWELS), f, gap: rng() < 0.5 ? 0.45 : 0.12, k: rng() });
    t += len;
  }
  const d = buf(sr, t + 0.12), voice = buf(sr, t + 0.12);
  let ph = 0, i0 = 0, f = list[0]!.f, amp = 0, jit = 0, sylF = f;
  const F1 = buf(sr, t + 0.12), F2 = buf(sr, t + 0.12);
  let f1 = list[0]!.v[0]!, f2 = list[0]!.v[1]!;
  const slow = 1 - Math.exp(-1 / (sr * 0.022)), quick = 1 - Math.exp(-1 / (sr * 0.011));
  for (let i = 0; i < voice.length; i++) {
    const s = i / sr;
    while (i0 < list.length - 1 && s >= list[i0 + 1]!.t) i0++;
    const c = list[i0]!, u = clamp((s - c.t) / c.len);
    if (i % 48 === 0) jit = (rng() - 0.5) * 0.022;
    const glide = mood === 'staunen' ? 1.12 - 0.42 * smooth(0.25, 1, u) : mood === 'seufzer' ? 1 - 0.38 * u : 1 + 0.05 * Math.sin(u * Math.PI) * p.sing;
    sylF = c.f * glide * (melody ? 1 + 0.011 * Math.sin(s * 33 + p.seed) * smooth(0.12, 0.3, s - c.t) : 1);
    f += (sylF - f) * slow;
    f1 += (c.v[0]! * p.size - f1) * slow * 0.6;
    f2 += (c.v[1]! * p.size - f2) * slow * 0.6;
    F1[i] = f1;
    F2[i] = f2;
    const on = s < c.t || s > c.t + c.len ? 0 : (u < 0.18 ? lerp(c.gap, 1, u / 0.18) : 1) * (1 - smooth(0.62, 1, u) * (i0 === list.length - 1 ? 1 : 0.55));
    amp += (on - amp) * quick;
    ph += (f * (1 + jit)) / sr;
    ph -= Math.floor(ph);
    // Weicher Stimmbandpuls statt Sägezahn: weniger Schärfe, mehr Kehle
    const g = ph < 0.6 ? Math.sin((ph / 0.6) * Math.PI) ** 2 : 0;
    voice[i] = (g - 0.3) * amp + (rng() - 0.5) * p.breath * amp * (0.4 + g);
  }
  for (const [track, q, g] of [[F1, 5, 1], [F2, 7, 0.5]] as const) add(d, filt(voice.slice(), sr, 'bp', (s) => track[Math.min(track.length - 1, Math.round(s * sr))]!, q), 0, g);
  add(d, filt(voice.slice(), sr, 'bp', 2500 * p.size, 6), 0, 0.16);
  add(d, filt(voice, sr, 'lp', 260, 0.7), 0, 0.35);
  // Konsonanten nur als Hauch, sonst klänge es nach echten Wörtern
  for (const c of list)
    if (c.k > 0.55 && mood !== 'staunen' && !melody) add(d, burst(sr, 0.07, rng, 'bp', lerp(1500, 3200, c.k), 1.2, 0.012, 0.018), Math.round((c.t - 0.02) * sr), 0.14);
  return finish(d, sr, 0.8);
}
/** Persönlichkeit aus Name und Art */
export function persona(name: string, kind: string, size = 1): Persona {
  let h = 7;
  for (let i = 0; i < name.length; i++) h = (Math.imul(h, 33) + name.charCodeAt(i)) >>> 0;
  const r = makeRng(h), small = kind === 'kind' || kind === 'elf';
  const deep = r() < 0.5;
  const p: Persona = {
    seed: h % 9973, sing: r.range(0.5, 1.6), breath: r.range(0.15, 0.5), pace: r.range(0.85, 1.2) * (small ? 1.12 : 1),
    pitch: small ? r.range(265, 340) : deep ? r.range(98, 140) : r.range(170, 225), size: small ? 1.26 : (deep ? 0.95 : 1.1) / size ** 0.3,
  };
  const known: Record<string, Partial<Persona>> = {
    'Herr Eilig': { pace: 1.6, pitch: 168, sing: 1.7, breath: 0.8 }, 'Astronomin Lupe': { pace: 0.75, sing: 1.8, pitch: 205 },
    'Eisangler Ansgar': { pace: 0.6, pitch: 84, sing: 0.3 }, 'Bahnhofsvorsteher Pfeiffer': { pitch: 118, pace: 1.05, sing: 0.7 }, 'Fremdenführerin Oda': { sing: 1.9, pitch: 215, pace: 1.1 },
  };
  return Object.assign(p, known[name]);
}

/* ------------------------------------------------------------- Vorratskammer */

/** Kammzunge einer Spieldose, Saite, Glasstab: Grundton je 4 Halbtöne, dazwischen wird umgestimmt. */
export const PITCHED = [48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88] as const;
const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export const SAMPLES = {
  weiß: { n: 1, loop: true, peak: 1, render: (sr, r) => white(sr, 3, r) },
  rosa: { n: 1, loop: true, peak: 0.9, render: (sr, r) => seam(pink(sr, 7, r), sr, 0.5) },

  /* Bahn */
  auspuff: { n: 6, render: (sr, r) => {
    const d = env(filt(white(sr, 0.42, r), sr, 'bp', (t) => 780 * Math.exp(-t * 6) + r.range(170, 230), 0.75), sr, (t) => hit(0.009, 0.075)(t) + 0.12 * hit(0.03, 0.14)(t));
    return add(d, env(tones(sr, 0.3, (t) => 88 - t * 90, [1, 0.3]), sr, hit(0.01, 0.06)), 0, 0.34);
  } },
  luftpumpe: { n: 2, render: (sr, r) => {
    const d = add(buf(sr, 0.75), modal(sr, 0.3, [[310, 0.5, 0.12], [870, 0.3, 0.07], [1420, 0.12, 0.05]], r));
    return add(add(d, burst(sr, 0.4, r, 'bp', 1900, 0.8, 0.03, 0.08), Math.round(sr * 0.06), 0.55), modal(sr, 0.2, [[270, 0.4, 0.1], [760, 0.2, 0.06]], r), Math.round(sr * 0.42));
  } },
  dampfpfeife: { n: 1, peak: 0.8, render: (sr, r) => {
    const L = 1.7, d = buf(sr, L);
    for (const [f, a] of [[311, 1], [370, 0.8], [466, 0.7]] as const) add(d, tones(sr, L, (t) => f * (1 - 0.055 * Math.exp(-t * 16) - 0.03 * smooth(L - 0.4, L, t)), [1, 0.22, 0.24, 0.06, 0.07], 0.0012, r), 0, a);
    add(d, filt(white(sr, L, r), sr, 'bp', 900, 0.9), 0, 0.55);
    return env(filt(d, sr, 'lp', 2600, 0.6), sr, (t) => smooth(0, 0.11, t) * (1 - smooth(L - 0.45, L - 0.02, t)));
  } },
  horn: { n: 1, peak: 0.8, render: (sr, r) => {
    const L = 1.25, d = buf(sr, L);
    for (const [f, from, to] of [[277, 0, 0.55], [370, 0.52, 1.2]] as const) add(d, env(tones(sr, L, () => f, [0.7, 1, 0.65, 0.5, 0.25, 0.14, 0.08], 0.0008, r), sr, (t) => smooth(from, from + 0.05, t) * (1 - smooth(to - 0.13, to, t))));
    return filt(d, sr, 'lp', 1700, 0.7);
  } },
  trillerpfeife: { n: 1, peak: 0.7, render: (sr, r) => {
    const L = 0.55, d = tones(sr, L, (t) => 1560 + 55 * Math.sin(t * TAU * 27), [1, 0.12], 0.002, r);
    add(d, filt(white(sr, L, r), sr, 'bp', 1700, 3), 0, 0.5);
    return env(d, sr, (t) => smooth(0, 0.05, t) * (1 - smooth(0.36, 0.52, t)) * (0.75 + 0.25 * Math.sin(t * TAU * 27)));
  } },
  schiene: { n: 5, render: (sr, r) => {
    const k = r.range(0.92, 1.08);
    const d = modal(sr, 0.22, [[134 * k, 0.8, 0.08], [272 * k, 0.8, 0.075], [548 * k, 0.6, 0.06], [1130 * k, 0.34, 0.05], [1870 * k, 0.16, 0.035]], r);
    return add(d, burst(sr, 0.05, r, 'lp', 1500, 0.7, 0.002, 0.008), 0, 0.5);
  } },
  bremse: { n: 1, loop: true, peak: 0.8, render: (sr, r) => {
    const d = filt(white(sr, 3.4, r), sr, 'bp', 1180, 22);
    add(d, filt(white(sr, 3.4, r), sr, 'bp', 1690, 26), 0, 0.6);
    return seam(add(d, filt(white(sr, 3.4, r), sr, 'bp', 480, 2), 0, 0.5), sr, 0.4);
  } },
  diesel: { n: 1, loop: true, peak: 0.8, render: (sr, r) => {
    // 40 Zündungen in 2 s; jede Zylinderreihe klingt etwas anders
    const L = 2, d = buf(sr, L);
    for (let i = 0; i < 40; i++) {
      const at = Math.round(((i + (i % 5 === 3 ? 0.07 : 0)) / 40) * d.length), g = [1, 0.8, 0.93, 0.72, 0.88][i % 5]!;
      const p = modal(sr, 0.16, [[78, 0.6, 0.12], [152, 1, 0.1], [287, 0.7, 0.07], [495, 0.42, 0.05], [860, 0.2, 0.035]], makeRng(4));
      add(p, burst(sr, 0.05, r, 'bp', 900, 0.8, 0.002, 0.009), 0, 0.22);
      for (let k = 0; k < p.length; k++) d[(at + k) % d.length] = d[(at + k) % d.length]! + p[k]! * g * edge(k, p.length, sr);
    }
    return d;
  } },
  automotor: { n: 1, loop: true, peak: 0.8, render: (sr, r) => {
    const L = 2, d = buf(sr, L), wob = [1, 0.9, 0.96, 0.86];
    for (let i = 0; i < 64; i++) {
      const at = Math.round((i / 64) * d.length), p = modal(sr, 0.08, [[96, 0.6, 0.07], [176, 1, 0.055], [335, 0.6, 0.04], [610, 0.3, 0.03]], makeRng(4));
      add(p, burst(sr, 0.03, r, 'lp', 700, 0.7, 0.003, 0.008), 0, 0.15);
      for (let k = 0; k < p.length; k++) d[(at + k) % d.length] = d[(at + k) % d.length]! + p[k]! * wob[i % 4]! * edge(k, p.length, sr);
    }
    return d;
  } },
  /** Modellbahn aus der Ferne: kleiner Motor, kleine Räder */
  modellmotor: { n: 1, loop: true, peak: 0.7, render: (sr, r) => {
    const d = tones(sr, 2, () => 118, [0.5, 0.2, 0.45, 0.1, 0.16, 0.05, 0.08], 0, r);
    for (let i = 0; i < d.length; i++) d[i] = d[i]! * (0.85 + 0.15 * Math.sin((i / d.length) * TAU * 22));
    return add(d, filt(seam(white(sr, 2.3, r), sr, 0.3), sr, 'bp', 2400, 1.2), 0, 0.25);
  } },
  gong: { n: 2, peak: 0.8, render: (sr, r, v) => modal(sr, 0.9, [[(v ? 587 : 622), 1, 0.75], [(v ? 1190 : 1262), 0.4, 0.4], [1705, 0.25, 0.25], [2480, 0.1, 0.15]], r) },

  /* Schritte */
  knirsch: { n: 8, render: (sr, r) => {
    // Schnee bricht in vielen kleinen Körnern: erst die Ferse, dann der Ballen
    const d = buf(sr, 0.36), bright = r.range(1300, 2100);
    for (let i = 0; i < 95; i++) {
      const toe = r() < 0.55, at = toe ? 0.13 + Math.abs(r() + r() - 1) * 0.12 : 0.012 + r() * 0.075;
      add(d, burst(sr, 0.02, r, 'bp', bright * r.range(0.45, 1.7), 1.6, 0.0008, r.range(0.0015, 0.005)), Math.round(at * sr), r.range(0.15, 1) * (toe ? 0.75 : 1));
    }
    return add(d, burst(sr, 0.12, r, 'lp', 190, 0.8, 0.012, 0.03), 0, 0.9);
  } },
  pflaster: { n: 5, render: (sr, r) => {
    const d = add(buf(sr, 0.22), burst(sr, 0.1, r, 'lp', 420, 0.8, 0.004, 0.018), 0, 1.4);
    return add(add(d, burst(sr, 0.05, r, 'bp', r.range(1100, 1700), 1, 0.002, 0.008), 0, 0.4), burst(sr, 0.07, r, 'bp', 2100, 0.9, 0.012, 0.018), Math.round(sr * 0.07), 0.22);
  } },
  pfote: { n: 4, render: (sr, r) => add(burst(sr, 0.12, r, 'lp', 520, 0.8, 0.006, 0.016), burst(sr, 0.05, r, 'bp', 1500, 1.2, 0.006, 0.009), 0, 0.25) },
  kufe: { n: 5, render: (sr, r) => env(filt(white(sr, 0.75, r), sr, 'bp', (t) => 1500 + 1500 * smooth(0, 0.5, t) + r() * 60, 1.6), sr, (t) => smooth(0, 0.16, t) * (1 - smooth(0.3, 0.73, t))) },
  schwung: { n: 4, render: (sr, r) => env(filt(pink(sr, 1.1, r), sr, 'bp', (t) => 700 + 900 * Math.sin(Math.min(1, t) * Math.PI), 0.8), sr, (t) => smooth(0, 0.35, t) * (1 - smooth(0.45, 1.08, t))) },

  /* Glocken */
  kirchenglocke: { n: 1, peak: 0.8, render: bell(196, 6.5, 0.55) },
  kapellenglocke: { n: 1, peak: 0.8, render: bell(466, 3.2, 0.75) },
  schelle: { n: 5, peak: 0.7, render: (sr, r) => {
    const d = buf(sr, 0.4);
    for (let i = 0; i < 5; i++) {
      const f = r.range(1750, 2900);
      add(d, modal(sr, 0.3, [[f, 1, 0.2], [f * 1.52, 0.5, 0.12], [f * 2.2, 0.2, 0.07]], r), Math.round(r() * 0.06 * sr), r.range(0.3, 1));
    }
    return d;
  } },
  türglocke: { n: 1, peak: 0.7, render: (sr, r) => {
    const d = buf(sr, 1.6), note = (f: number) => modal(sr, 1.1, [[f, 1, 0.8], [f * 2.76, 0.25, 0.3], [f * 5.4, 0.08, 0.1]], r);
    return add(add(d, note(659)), note(523), Math.round(sr * 0.42), 0.9);
  } },

  /* Handwerk und Haus */
  hammer: { n: 3, render: (sr, r) => {
    const k = r.range(0.95, 1.06);
    return add(modal(sr, 0.35, [[190 * k, 1, 0.1], [415 * k, 0.7, 0.08], [980 * k, 0.35, 0.12], [1610 * k, 0.16, 0.16]], r), burst(sr, 0.04, r, 'lp', 1600, 0.7, 0.001, 0.007), 0, 0.7);
  } },
  presse: { n: 2, render: (sr, r) => {
    const d = add(buf(sr, 1), env(filt(white(sr, 0.4, r), sr, 'bp', (t) => 700 + t * 2600, 0.9), sr, (t) => smooth(0, 0.1, t) * (1 - smooth(0.22, 0.38, t))), 0, 0.7);
    return add(add(d, modal(sr, 0.4, [[96, 1, 0.2], [230, 0.6, 0.12], [610, 0.3, 0.08]], r), Math.round(sr * 0.36), 1.2), burst(sr, 0.4, r, 'bp', 1500, 0.7, 0.02, 0.09), Math.round(sr * 0.5), 0.5);
  } },
  zahn: { n: 4, render: (sr, r) => modal(sr, 0.09, [[r.range(1250, 1500), 0.5, 0.03], [r.range(620, 760), 1, 0.045], [2300, 0.15, 0.02]], r) },
  holz: { n: 4, render: (sr, r) => modal(sr, 0.25, [[r.range(210, 330), 1, 0.12], [r.range(520, 700), 0.5, 0.08], [1240, 0.2, 0.05]], r) },
  relais: { n: 3, render: (sr, r) => add(modal(sr, 0.16, [[r.range(330, 380), 0.7, 0.05], [1050, 0.5, 0.035], [2100, 0.2, 0.02]], r), modal(sr, 0.1, [[680, 0.5, 0.04], [1500, 0.25, 0.025]], r), Math.round(sr * 0.021), 0.6) },
  schütz: { n: 2, render: (sr, r) => add(add(modal(sr, 0.7, [[63, 1, 0.35], [118, 0.7, 0.25], [240, 0.35, 0.14], [505, 0.18, 0.08]], r), burst(sr, 0.05, r, 'lp', 900, 0.7, 0.002, 0.01), 0, 0.6), modal(sr, 0.2, [[320, 0.3, 0.08], [890, 0.12, 0.05]], r), Math.round(sr * 0.05)) },
  uhr: { n: 2, render: (sr, r, v) => add(modal(sr, 0.16, [[v ? 690 : 830, 0.6, 0.05], [v ? 1720 : 2050, 0.35, 0.03], [v ? 205 : 235, 0.7, 0.08]], r), modal(sr, 0.1, [[v ? 1350 : 1500, 0.2, 0.03]], r), Math.round(sr * 0.012)) },
  becher: { n: 4, render: (sr, r) => { const f = r.range(950, 1350); return modal(sr, 0.3, [[f, 1, 0.14], [f * 1.63, 0.5, 0.09], [f * 2.31, 0.2, 0.06]], r); } },
  papier: { n: 2, render: (sr, r) => {
    const d = buf(sr, 0.9);
    for (let i = 0; i < 120; i++) add(d, burst(sr, 0.03, r, 'bp', r.range(1200, 3800), 1, 0.002, 0.005), Math.round((r() * r() * 0.35 + (i % 2) * 0.38) * sr), r.range(0.1, 0.6));
    return d;
  } },
  plumps: { n: 3, render: (sr, r) => {
    // Eine Ladung Schnee rutscht und landet
    const d = add(buf(sr, 0.9), env(filt(pink(sr, 0.5, r), sr, 'bp', 1500, 0.6), sr, (t) => smooth(0, 0.3, t) * (1 - smooth(0.34, 0.48, t))), 0, 0.5);
    return add(d, burst(sr, 0.45, r, 'lp', 260, 0.7, 0.014, 0.07), Math.round(sr * 0.36), 2.2);
  } },
  schneeball: { n: 3, render: (sr, r) => add(burst(sr, 0.2, r, 'lp', 700, 0.7, 0.004, 0.025), burst(sr, 0.16, r, 'bp', 2100, 0.8, 0.01, 0.035), 0, 0.35) },
  weiche: { n: 2, render: (sr, r) => add(add(buf(sr, 0.7), modal(sr, 0.3, [[250, 0.6, 0.1], [690, 0.4, 0.09], [1300, 0.15, 0.07]], r), 0, 0.6), modal(sr, 0.45, [[140, 1, 0.16], [330, 0.7, 0.13], [860, 0.4, 0.16], [1480, 0.15, 0.12]], r), Math.round(sr * 0.2)) },
  zisch: { n: 2, render: (sr, r) => env(filt(white(sr, 1.5, r), sr, 'bp', (t) => 2300 - t * 700, 0.6), sr, (t) => smooth(0, 0.09, t) * Math.exp(-t * 2.8)) },

  /* Natur */
  knistern: { n: 7, render: (sr, r) => add(burst(sr, 0.05, r, 'bp', r.range(700, 2600), 1.6, 0.0008, r.range(0.002, 0.007)), modal(sr, 0.05, [[r.range(420, 900), 0.5, 0.025]], r)) },
  bach: { n: 1, loop: true, peak: 0.8, render: (sr, r) => {
    const L = 6, d = buf(sr, L);
    for (let i = 0; i < 520; i++) {
      // Luftblase: kurzer Ton, der beim Aufsteigen höher wird
      const f = 320 * 5 ** (r() ** 1.3), len = 0.02 + 0.05 * r(), at = Math.floor(r() * d.length), g = r.range(0.05, 0.5) ** 1.5 * (500 / f) ** 0.4;
      const b = env(tones(sr, len * 3, (t) => f * (1 + t * 3.2), [1]), sr, hit(0.003, len * 0.5));
      for (let k = 0; k < b.length; k++) d[(at + k) % d.length] = d[(at + k) % d.length]! + b[k]! * g * smooth(b.length, b.length * 0.6, k);
    }
    return add(d, filt(seam(pink(sr, L + 0.5, r), sr, 0.5), sr, 'bp', 760, 0.5), 0, 0.16);
  } },
  eule: { n: 2, peak: 0.7, render: (sr, r, v) => {
    const L = 2.6, base = v ? 345 : 318, d = buf(sr, L);
    for (const [t0, len, k] of [[0, 0.5, 1], [0.95, 0.16, 0.97], [1.22, 0.16, 0.98], [1.5, 0.75, 1.02]] as const)
      add(d, env(add(tones(sr, len, (t) => base * k * (1 + 0.04 * Math.sin((t / len) * Math.PI)), [1, 0.09, 0.05], 0.001, r), filt(white(sr, len, r), sr, 'bp', base * 1.5, 1.5), 0, 0.25), sr, (t) => smooth(0, 0.07, t) * (1 - smooth(len * 0.6, len * 0.98, t))), Math.round(t0 * sr));
    return d;
  } },
  meise: { n: 3, peak: 0.6, render: (sr, r, v) => {
    const d = buf(sr, 0.95), a = [2650, 2950, 2450][v]!;
    for (let i = 0; i < 3; i++) for (const [o, f] of [[0, a], [0.11, a * 0.8]] as const) add(d, env(tones(sr, 0.1, (t) => f * (1 + 0.05 * Math.sin(t * 40)), [1, 0.05]), sr, (t) => smooth(0, 0.02, t) * (1 - smooth(0.045, 0.098, t))), Math.round((i * 0.27 + o) * sr), i ? 0.9 : 0.6);
    return d;
  } },
  wuff: { n: 2, peak: 0.7, render: (sr, r) => env(filt(add(tones(sr, 0.24, (t) => 300 - 480 * Math.abs(t - 0.05), [0.6, 1, 0.7, 0.4, 0.3, 0.15], 0.01, r), white(sr, 0.24, r), 0, 0.5), sr, 'bp', 620, 0.8), sr, (t) => smooth(0, 0.02, t) * (1 - smooth(0.08, 0.23, t))) },
  eisriss: { n: 3, peak: 0.7, render: (sr, r) => {
    // Biegewellen im Eis: hohe Anteile laufen voraus, darum das fallende „Piu“
    const top = r.range(1300, 1900), d = env(tones(sr, 0.9, (t) => 130 + top / (1 + t * 26), [1, 0.3, 0.1], 0.002, r), sr, hit(0.004, 0.13));
    return add(d, burst(sr, 0.3, r, 'lp', 300, 0.8, 0.004, 0.05), 0, 0.5);
  } },
  wal: { n: 4, sr: 24000, peak: 0.8, render: (sr, r, v) => {
    const L = [4.6, 5.4, 3.8, 5][v]!, c = [[92, 168, 120], [210, 118, 176], [140, 290, 240], [260, 150, 84]][v]!;
    const f = (t: number) => { const u = t / L; return (u < 0.5 ? lerp(c[0]!, c[1]!, smooth(0, 0.5, u)) : lerp(c[1]!, c[2]!, smooth(0.5, 1, u))) * (1 + 0.012 * Math.sin(t * 17) * smooth(0.2, 0.6, u)); };
    return env(filt(tones(sr, L, f, [1, 0.42, 0.24, 0.16, 0.07, 0.04], 0.002, r), sr, 'lp', 900, 0.7), sr, (t) => smooth(0, L * 0.25, t) * (1 - smooth(L * 0.62, L * 0.98, t)) * (0.85 + 0.15 * Math.sin(t * 5)));
  } },

  welle: { n: 4, peak: 0.8, render: (sr, r) => {
    // Läuft an, bricht weich, zieht sich über Kies zurück
    const L = 4.4, d = env(filt(pink(sr, L, r), sr, 'lp', (t) => 260 + 1500 * smooth(0.4, 1.7, t) * (1 - smooth(1.8, 3.6, t)), 0.6), sr, (t) => smooth(0, 1.6, t) * (1 - smooth(1.8, 4.3, t)));
    return add(d, env(filt(white(sr, L, r), sr, 'bp', 2100, 0.7), sr, (t) => smooth(1.4, 2.2, t) * (1 - smooth(2.3, 4.2, t))), 0, 0.09);
  } },
  möwe: { n: 3, sr: 24000, peak: 0.55, render: (sr, r, v) => {
    const d = buf(sr, 1.5);
    for (let i = 0; i < 2 + (v % 2); i++) add(d, env(filt(tones(sr, 0.36, (t) => (v === 1 ? 640 : 720) + 260 * Math.sin(Math.min(1, t / 0.3) * Math.PI) - i * 40, [0.8, 1, 0.5, 0.25, 0.1], 0.006, r), sr, 'bp', 1350, 1), sr, (t) => smooth(0, 0.07, t) * (1 - smooth(0.17, 0.35, t))), Math.round(i * 0.42 * sr), 1 - i * 0.22);
    return d;
  } },
  mäh: { n: 4, sr: 24000, peak: 0.7, render: (sr, r, v) => {
    const L = 0.85, f = [205, 255, 310, 230][v]!, src = tones(sr, L, (t) => f * (1.04 - 0.12 * t + 0.035 * Math.sin(t * 58)), [1, 0.8, 0.7, 0.6, 0.45, 0.35, 0.25, 0.15], 0.006, r), d = buf(sr, L);
    add(d, filt(src.slice(), sr, 'bp', (t) => 520 + 180 * smooth(0, 0.2, t), 3));
    add(d, filt(src, sr, 'bp', 1750, 4), 0, 0.4);
    return env(d, sr, (t) => smooth(0, 0.06, t) * (1 - smooth(0.5, 0.83, t)) * (0.8 + 0.2 * Math.sin(t * 58)));
  } },
  nebelhorn: { n: 1, sr: 24000, peak: 0.8, render: (sr, r) => env(filt(tones(sr, 3.2, (t) => 98 - 9 * smooth(2.2, 3, t), [1, 0.7, 0.5, 0.35, 0.2, 0.12], 0.001, r), sr, 'lp', 620, 0.7), sr, (t) => smooth(0, 0.35, t) * (1 - smooth(2.3, 3.15, t))) },
  säge: { n: 3, peak: 0.7, render: (sr, r) => env(filt(pink(sr, 0.62, r), sr, 'bp', (t) => 900 + 700 * Math.sin((t / 0.62) * Math.PI), 1.3), sr, (t) => Math.sin(Math.min(1, t / 0.6) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 260))) },
  knarren: { n: 4, render: (sr, r) => {
    // Haftreibung: das Holz ruckt in unregelmäßigen, kürzer werdenden Schritten
    const d = buf(sr, 0.9), k = r.range(0.85, 1.2);
    for (let t = 0.02, g = 0.024; t < 0.72; t += g * r.range(0.9, 1.1), g *= r.range(0.965, 1.02)) add(d, modal(sr, 0.09, [[290 * k, 1, 0.05], [640 * k, 0.6, 0.035], [1180 * k, 0.25, 0.025]], r), Math.round(t * sr), 0.4 + 0.6 * Math.sin((t / 0.74) * Math.PI));
    return filt(d, sr, 'lp', 1900, 0.6);
  } },

  /* Riesenkatze */
  schnurren: { n: 1, loop: true, peak: 0.85, sr: 24000, render: (sr, r) => {
    // Kehlkopfschläge, beim Einatmen etwas höher und leiser
    const L = 3.6, d = buf(sr, L), rate = 19, N = Math.round(L * rate);
    for (let i = 0; i < N; i++) {
      const at = Math.round((i / N) * d.length), out = i / N < 0.55, k = out ? 1 : 1.22, swell = Math.sin(((i / N) % 0.55) / 0.55 * Math.PI) ** 0.3 || 0.5;
      const p = modal(sr, 0.14, [[47 * k, 1, 0.1], [96 * k, 0.9, 0.08], [188 * k, 0.45, 0.06], [330 * k, 0.2, 0.04]], makeRng(9));
      add(p, burst(sr, 0.05, r, 'bp', 520 * k, 0.7, 0.006, 0.012), 0, 0.5);
      for (let j = 0; j < p.length; j++) d[(at + j) % d.length] = d[(at + j) % d.length]! + p[j]! * (out ? 1 : 0.62) * clamp(swell, 0.35, 1) * r.range(0.96, 1.04) * edge(j, p.length, sr);
    }
    return d;
  } },
  miau: { n: 1, peak: 0.75, sr: 24000, render: (sr, r) => {
    const L = 1.9, f = (t: number) => 175 + 120 * smooth(0, 0.5, t) - 135 * smooth(0.75, 1.8, t);
    const src = tones(sr, L, f, [1, 0.9, 0.7, 0.55, 0.42, 0.33, 0.25, 0.2, 0.15, 0.1], 0.0025, r), d = buf(sr, L);
    add(src, white(sr, L, r), 0, 0.12);
    add(d, filt(src.slice(), sr, 'bp', (t) => 320 + 520 * smooth(0.15, 0.7, t) - 480 * smooth(0.9, 1.7, t), 2.6));
    add(d, filt(src, sr, 'bp', (t) => 1500 - 550 * smooth(0.6, 1.7, t), 4), 0, 0.4);
    return env(d, sr, (t) => smooth(0, 0.22, t) * (1 - smooth(1.15, 1.86, t)));
  } },
  tatze: { n: 2, render: (sr, r) => add(modal(sr, 0.9, [[44, 1, 0.4], [71, 0.6, 0.3], [128, 0.3, 0.18]], r), burst(sr, 0.3, r, 'lp', 240, 0.7, 0.02, 0.05), 0, 1) },

  /* Himmel */
  feuerwerk: { n: 4, peak: 0.85, render: (sr, r) => {
    const L = 2.6, d = add(buf(sr, L), env(filt(white(sr, 1.4, r), sr, 'lp', (t) => 110 + 620 * Math.exp(-t * 9), 0.7), sr, (t) => smooth(0, 0.018, t) * Math.exp(-t * 4.2)), 0, 1.5);
    add(d, env(tones(sr, 0.7, (t) => 62 - t * 26, [1, 0.2]), sr, hit(0.02, 0.16)), 0, 0.5);
    for (let i = 0; i < 46; i++) { const t = 0.35 + r() ** 1.4 * 1.8; add(d, burst(sr, 0.03, r, 'bp', r.range(1300, 3000), 1.2, 0.001, 0.005), Math.round(t * sr), 0.24 * (1 - t / 2.5)); }
    return d;
  } },
  glas: { n: 5, sr: 24000, peak: 0.7, render: (sr, r, v) => {
    // Angestrichenes Glas: Rauschen, das nur in schmalen Resonanzen überlebt
    const L = 6, f = [262, 330, 392, 494, 587][v]!, d = buf(sr, L);
    for (const [k, g] of [[1, 1], [1.003, 0.8], [2.01, 0.25], [3.02, 0.1]] as const) add(d, filt(white(sr, L, r), sr, 'bp', f * k, 90), 0, g);
    return env(d, sr, (t) => smooth(0, 2.2, t) * (1 - smooth(3, 5.9, t)));
  } },
  menge: { n: 1, loop: true, sr: 22050, peak: 0.8, render: (sr, r) => {
    const L = 7, d = buf(sr, L);
    for (let i = 0; i < 24; i++) {
      const v = mumble(sr, persona(`Gast ${i}`, i % 6 === 5 ? 'kind' : 'mensch'), 'plaudern', i), at = Math.floor(((i + r() * 0.8) / 24) * d.length), g = r.range(0.35, 1);
      for (let k = 0; k < v.length; k++) d[(at + k) % d.length] = d[(at + k) % d.length]! + v[k]! * g;
    }
    // Zweimal durch den Filter: Beim zweiten Mal ist er eingeschwungen, die Schleife hat keine Naht.
    const twice = new Float32Array(d.length * 2);
    twice.set(d);
    twice.set(d, d.length);
    return filt(twice, sr, 'lp', 1700, 0.6).slice(d.length);
  } },
} satisfies Record<string, Sample> as Record<string, Sample>;

/** Gestimmte Klänge; `variant` zählt durch PITCHED. */
export const STRINGS = {
  spieldose: { render: (sr, r, v) => {
    const f = mtof(PITCHED[v]!), L = clamp(2.6 - v * 0.14, 1.1, 2.6), d = modal(sr, L, [[f, 1, L * 1.1], [f * 2.0, 0.07, L * 0.5], [f * 6.27, 0.22, 0.28], [f * 1.003, 0.35, L * 0.9]], r);
    return add(add(d, burst(sr, 0.02, r, 'bp', 2600, 1, 0.0008, 0.003), 0, 0.14), modal(sr, 0.12, [[310, 0.12, 0.06], [540, 0.08, 0.05]], r));
  } },
  zither: { render: (sr, r, v) => {
    // Gezupfte Saite nach Karplus und Strong, mit gebrochener Verzögerung sauber gestimmt
    const f = mtof(PITCHED[v]!), L = clamp(3 - v * 0.16, 1.2, 3), d = buf(sr, L), T = sr / f - 0.5, n = Math.floor(T), fr = T - n, line = new Float32Array(n + 2);
    const pluck = filt(white(sr, (n + 2) / sr + 0.001, r), sr, 'lp', Math.min(5200, f * 7), 0.6);
    for (let i = 0; i < n + 2; i++) line[i] = pluck[i]! - pluck[(i + Math.round(n * 0.23)) % (n + 2)]! * 0.7;
    const loss = Math.exp(-6.91 / (f * L * 1.15));
    let p = 0, last = 0;
    for (let i = 0; i < d.length; i++) {
      const N = line.length, a = line[(p - n + N * 2) % N]!, b = line[(p - n - 1 + N * 2) % N]!, x = a + (b - a) * fr;
      d[i] = x;
      line[p] = loss * (x * 0.5 + last * 0.5);
      last = x;
      p = (p + 1) % N;
    }
    return add(d, modal(sr, 0.2, [[142, 0.2, 0.09], [233, 0.14, 0.08]], r));
  } },
  celesta: { render: (sr, r, v) => {
    const f = mtof(PITCHED[v]!), L = clamp(2.4 - v * 0.13, 1, 2.4);
    return add(modal(sr, L, [[f, 1, L], [f * 1.002, 0.4, L], [f * 3.98, 0.16, L * 0.22], [f * 9.1, 0.03, 0.08]], r), burst(sr, 0.03, r, 'lp', 900, 0.7, 0.002, 0.007), 0, 0.12);
  } },
} satisfies Record<string, Sample> as Record<string, Sample>;

/** Raumantwort in Stereo: Tal (weich, verschneit) oder Bastelzimmer (kurz, holzig). */
export function impulse(sr: number, sec: number, dark: number, early: readonly (readonly [number, number])[], seed: number): [Wave, Wave] {
  const one = (k: number): Wave => {
    const r = makeRng(seed + k), d = env(white(sr, sec, r), sr, (t) => smooth(0, 0.012, t) * Math.exp((-6.91 * t) / sec));
    filt(d, sr, 'lp', (t) => dark * Math.exp((-2.2 * t) / sec) + 250, 0.6);
    for (const [t, g] of early) add(d, burst(sr, 0.02, r, 'lp', dark, 0.7, 0.0008, 0.002), Math.round((t + r() * 0.004) * sr), g);
    let e = 0;
    filt(d, sr, 'hp', 90, 0.7);
    for (const v of d) e += v * v;
    e = 1 / Math.sqrt(e);
    for (let i = 0; i < d.length; i++) d[i] = d[i]! * e * smooth(d.length, d.length * 0.8, i);
    return d;
  };
  return [one(1), one(2)];
}

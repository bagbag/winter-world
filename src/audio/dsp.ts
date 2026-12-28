/**
 * Das Wenige, was gerechnet statt aufgenommen ist: das Gemurmel der Bewohner, Herrn Eiligs Seufzer und der Hall der beiden Räume.
 * Gemurmel, weil jeder Bewohner seine eigene Stimme behalten und niemand verständlich sein soll; das gibt keine Aufnahme her.
 */
import { TAU, clamp, lerp, makeRng, smooth, type Rng } from '../core/math.ts';

type Wave = Float32Array<ArrayBuffer>;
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
const hit = (a: number, d: number) => (t: number): number => (t < a ? t / a : Math.exp((a - t) / d));
const burst = (sr: number, sec: number, rng: Rng, kind: FilterKind, f: number, q: number, a: number, d: number): Wave => env(filt(white(sr, sec, rng), sr, kind, f, q), sr, hit(a, d));

/** Gleichanteil weg, Pegel fest, Enden auf null. */
function finish(d: Wave, sr: number, peak: number): Wave {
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
  let p = 1e-6;
  for (const v of d) p = Math.max(p, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i] = (d[i]! * peak) / p;
  return d;
}

/* ----------------------------------------------------------------- Murmeln */

/** Stimme eines Bewohners; aus Name und Art abgeleitet, damit jeder immer gleich klingt. */
export type Persona = { seed: number; pitch: number; size: number; pace: number; sing: number; breath: number };
export type Mood = 'plaudern' | 'frage' | 'gruß' | 'ruf' | 'staunen' | 'seufzer';
/** Formanten [F1,F2,F3] ohne Bezug zu einer bestimmten Sprache */
const VOWELS = [[330, 1150, 2250], [480, 1650, 2450], [620, 1100, 2400], [420, 820, 2300], [380, 1900, 2550], [540, 1350, 2350]] as const;
/** Unverständliches Gemurmel: Silben mit gleitenden Formanten, weichen Einsätzen und eigener Satzmelodie. */
export function mumble(sr: number, p: Persona, mood: Mood, seed: number): Wave {
  const rng = makeRng(p.seed * 131 + seed);
  type Syl = { t: number; len: number; v: readonly number[]; f: number; gap: number; k: number };
  const list: Syl[] = [];
  const n = { plaudern: 5 + rng.int(8), frage: 3 + rng.int(4), gruß: 2, ruf: 2 + rng.int(2), staunen: 1, seufzer: 1 }[mood];
  let t = 0.03;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const word = i > 0 && rng() < 0.3;
    if (word) t += rng.range(0.04, 0.12) / p.pace;
    const lengths = { plaudern: rng.range(0.1, 0.2) * (i === n - 1 ? 1.5 : 1), frage: rng.range(0.11, 0.19) * (i === n - 1 ? 1.6 : 1), gruß: i ? 0.42 : 0.17, ruf: i ? 0.4 : 0.22, staunen: 0.95, seufzer: 1.1 };
    const len = lengths[mood] / p.pace;
    const contour = { plaudern: 1.12 - 0.26 * u, frage: 0.96 + 0.06 * u + (i === n - 1 ? 0.28 : 0), gruß: i ? 1.22 : 0.98, ruf: i ? 1.32 : 1.08, staunen: 1.3, seufzer: 1.15 }[mood];
    const f = p.pitch * contour * (1 + (rng() - 0.5) * 0.22 * p.sing);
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
    sylF = c.f * glide;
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
    if (c.k > 0.55 && mood !== 'staunen') add(d, burst(sr, 0.07, rng, 'bp', lerp(1500, 3200, c.k), 1.2, 0.012, 0.018), Math.round((c.t - 0.02) * sr), 0.14);
  return finish(d, sr, 0.8);
}
/* ------------------------------------------------- Laute ohne Worte */

/** Stützpunkt: Zeit, Tonhöhe, Stärke von Stimme und Atem, Formanten F1 und F2 */
type Punkt = readonly [t: number, hz: number, stimme: number, atem: number, f1: number, f2: number];
type Lautbild = {
  readonly bahn: readonly Punkt[];
  /** Die Lippen flattern in dieser Spanne, wie bei einem Pferd. */
  readonly flattern?: readonly [von: number, bis: number, hz: number];
  /** Wackeln der Tonhöhe: Anteil und Schwingungen je Sekunde, wächst über die Spanne */
  readonly wackeln?: readonly [von: number, bis: number, anteil: number, hz: number];
};
export type Laut = 'seufzer' | 'gähnen' | 'schnarchen' | 'fiepen' | 'quietschen' | 'plopp' | 'pinsel' | 'flügel' | 'luftholen' | 'niesen' | 'schniefen' | 'sausen' | 'hm';
const LAUTE: Record<Laut, Lautbild> = {
  /**
   * Lustig, nicht traurig: viel zu tief Luft geholt, wie eine Luftmatratze zusammengesunken, mit den Lippen geflattert,
   * und dann ein kleines „hm?“ nach oben. Der nächste Zug kommt ja.
   */
  seufzer: {
    bahn: [
      [0, 240, 0, 0, 420, 1300], [0.25, 240, 0, 0.6, 480, 1500], [0.75, 240, 0, 1.3, 620, 1900], [0.9, 300, 0, 0, 640, 1300],
      [1, 340, 0.5, 0.5, 760, 1250], [1.12, 335, 1, 0.3, 780, 1220], [1.6, 235, 0.85, 0.3, 560, 950], [2.05, 158, 0.6, 0.35, 380, 750], [2.2, 132, 0.8, 0.9, 340, 800],
      [2.65, 112, 0.5, 0.8, 330, 900], [2.72, 112, 0, 0, 330, 900], [2.9, 178, 0, 0, 340, 900], [2.95, 180, 0.6, 0.06, 340, 900], [3.13, 262, 0.55, 0.05, 360, 950], [3.2, 268, 0, 0, 360, 950], [3.3, 268, 0, 0, 360, 950],
    ],
    flattern: [2.12, 2.7, 19],
    wackeln: [1.2, 2.1, 0.07, 6.5],
  },
  /** Weit aufgerissen, dann langsam wieder zu */
  gähnen: {
    bahn: [
      [0, 220, 0, 0, 420, 1300], [0.2, 230, 0, 0.5, 480, 1400], [0.75, 250, 0.1, 1.1, 640, 1500], [0.95, 285, 0.6, 0.5, 780, 1250],
      [1.25, 305, 0.9, 0.35, 820, 1200], [1.8, 215, 0.7, 0.4, 640, 1000], [2.2, 150, 0.4, 0.6, 420, 800], [2.45, 130, 0, 0.3, 360, 800], [2.6, 130, 0, 0, 360, 800],
    ],
  },
  /** Ein Atemzug: herein mit Gaumensegel, hinaus als kleines „pfüüh“ */
  schnarchen: {
    bahn: [
      [0, 78, 0, 0, 480, 1150], [0.25, 80, 0.35, 0.7, 520, 1150], [0.95, 92, 0.6, 1, 600, 1250], [1.15, 90, 0, 0, 560, 1200], [1.4, 90, 0, 0, 380, 900],
      [1.55, 90, 0, 0.3, 380, 900], [2.2, 90, 0, 0.22, 420, 1000], [2.5, 90, 0, 0, 420, 1000], [2.6, 90, 0, 0, 420, 1000],
    ],
    flattern: [0.05, 1.12, 23],
  },
  /** Die Maus sagt etwas Kurzes und Freundliches, am Ende geht es nach oben. */
  fiepen: { bahn: [[0, 1250, 0, 0, 1500, 2700], [0.03, 1300, 0.8, 0.02, 1500, 2700], [0.1, 1500, 0.7, 0.02, 1600, 2800], [0.13, 1500, 0, 0, 1600, 2800], [0.2, 1350, 0, 0, 1500, 2700], [0.23, 1400, 0.9, 0.02, 1500, 2700], [0.38, 1950, 0.8, 0.02, 1900, 3000], [0.44, 2000, 0, 0, 1900, 3000], [0.5, 2000, 0, 0, 1900, 3000]] },
  /** Geschenkband, straff gezogen */
  quietschen: {
    bahn: [
      [0, 430, 0, 0, 800, 1900], [0.1, 460, 0.6, 0.1, 800, 1900], [0.5, 640, 0.8, 0.12, 950, 2100], [0.62, 640, 0, 0, 950, 2100], [0.72, 560, 0, 0, 900, 2000],
      [0.82, 580, 0.7, 0.1, 900, 2000], [1.25, 860, 0.9, 0.12, 1100, 2300], [1.33, 860, 0, 0, 1100, 2300], [1.45, 860, 0, 0, 1100, 2300],
    ],
    wackeln: [0, 0.3, 0.05, 31],
  },
  plopp: { bahn: [[0, 240, 0, 0, 420, 900], [0.012, 260, 1, 0.1, 420, 900], [0.075, 780, 0.8, 0, 850, 1500], [0.11, 900, 0, 0, 900, 1600], [0.2, 900, 0, 0, 900, 1600]] },
  /** Ein kleiner Vogel fliegt auf: erst hastig, dann ruhiger und leiser */
  flügel: { bahn: [[0, 100, 0, 0, 900, 2600], ...Array.from({ length: 9 }, (_, i): Punkt[] => {
    const t = 0.01 + i * 0.062 + i * i * 0.0022, a = 0.9 * (1 - i / 9.5);
    return [[t + 0.012, 100, 0, a, 1000, 2900], [t + 0.045, 100, 0, a * 0.12, 700, 2200]];
  }).flat(), [0.8, 100, 0, 0, 700, 2200]] },
  /** Haaa: nur Atem, der immer weiter aufgeht. Die Stimme dazu macht der Erzähler, und das Kind. */
  luftholen: { bahn: [[0, 220, 0, 0, 420, 1200], [0.3, 220, 0, 0.5, 520, 1500], [1.1, 240, 0.05, 1.1, 780, 1950], [1.32, 240, 0, 0.6, 800, 2000], [1.5, 240, 0, 0, 800, 2000], [1.55, 240, 0, 0, 800, 2000]] },
  /** Riesig, aber weich: Er schwillt an statt zu knallen, hat kaum Stimme und verweht als Wind. */
  niesen: {
    bahn: [
      [0, 300, 0, 0, 700, 1500], [0.07, 330, 0.35, 0.45, 800, 1700], [0.15, 350, 0.5, 0.9, 850, 2000], [0.26, 260, 0.3, 1.2, 700, 2500], [0.42, 190, 0.08, 1.1, 520, 2300],
      [0.7, 150, 0, 0.75, 430, 1700], [1.2, 150, 0, 0.36, 340, 1100], [1.9, 150, 0, 0, 300, 900], [1.95, 150, 0, 0, 300, 900],
    ],
  },
  /** „Hm?“ mit geschlossenem Mund, verschlafen nach oben */
  hm: { bahn: [[0, 150, 0, 0, 340, 900], [0.06, 155, 0.7, 0.05, 340, 900], [0.3, 170, 0.75, 0.05, 340, 900], [0.52, 245, 0.7, 0.04, 360, 950], [0.62, 255, 0, 0, 360, 950], [0.7, 255, 0, 0, 360, 950]] },
  /** Zweimal kurz die Nase hoch */
  schniefen: { bahn: [[0, 200, 0, 0, 1200, 2600], [0.05, 200, 0, 0.75, 1200, 2600], [0.2, 200, 0, 0.9, 1300, 2800], [0.27, 200, 0, 0, 1300, 2800], [0.43, 200, 0, 0, 1300, 2800], [0.49, 200, 0, 0.8, 1350, 2900], [0.74, 200, 0, 1, 1500, 3100], [0.83, 200, 0, 0, 1500, 3100], [0.9, 200, 0, 0, 1500, 3100]] },
  /** Etwas fliegt vorbei, oder ein Windstoß zieht davon. */
  sausen: { bahn: [[0, 100, 0, 0, 350, 900], [0.7, 100, 0, 0.6, 550, 1500], [1.1, 100, 0, 1.1, 900, 2200], [1.7, 100, 0, 0.5, 600, 1500], [2.4, 100, 0, 0, 350, 900], [2.45, 100, 0, 0, 350, 900]] },
  /** Hin und her auf Holz */
  pinsel: { bahn: [[0, 100, 0, 0, 1300, 3000], [0.09, 100, 0, 0.9, 1500, 3400], [0.33, 100, 0, 0.5, 2000, 4200], [0.42, 100, 0, 0, 1900, 4000], [0.5, 100, 0, 0, 1900, 4000], [0.58, 100, 0, 0.75, 1900, 4000], [0.8, 100, 0, 0.4, 1300, 3000], [0.88, 100, 0, 0, 1300, 3000], [0.95, 100, 0, 0, 1300, 3000]] },
};
export const laut = (sr: number, art: Laut): Wave => stimme(sr, LAUTE[art]);
/** Ton mit Einsatz und Länge in Sekunden */
export type Gesummt = readonly [at: number, dur: number, hz: number];
/** Mit geschlossenem Mund vor sich hin, jeder Ton rutscht ein wenig in den nächsten. */
export function summen(sr: number, töne: readonly Gesummt[]): Wave {
  const bahn: Punkt[] = [[0, töne[0]![2], 0, 0, 330, 900]];
  for (const [at, dur, hz] of töne) {
    const t = at + 0.05;
    bahn.push([t + 0.05, hz, 0.8, 0.05, 330, 900], [t + dur * 0.7, hz * 0.998, 0.6, 0.05, 330, 900], [t + dur - 0.02, hz * 0.99, 0.12, 0.03, 330, 900]);
  }
  const [t, hz] = bahn.at(-1)!;
  bahn.push([t + 0.1, hz, 0, 0, 330, 900], [t + 0.15, hz, 0, 0, 330, 900]);
  return stimme(sr, { bahn, wackeln: [0, 0.4, 0.012, 5.2] });
}
/** Gezeichnete Bahnen von Tonhöhe, Stimme, Atem und Mundform */
function stimme(sr: number, { bahn, flattern, wackeln }: Lautbild): Wave {
  const sec = bahn.at(-1)![0], rng = makeRng(907), n = Math.round(sr * sec);
  const ton = buf(sr, sec), hauch = buf(sr, sec), F1 = buf(sr, sec), F2 = buf(sr, sec);
  let k = 0, ph = 0, jit = 0;
  for (let i = 0; i < n; i++) {
    const s = i / sr;
    while (k < bahn.length - 2 && s >= bahn[k + 1]![0]) k++;
    const a = bahn[k]!, b = bahn[k + 1]!, u = smooth(a[0], b[0], s), at = (j: 1 | 2 | 3 | 4 | 5) => lerp(a[j], b[j], u);
    if (i % 48 === 0) jit = (rng() - 0.5) * 0.016;
    const w = wackeln ? wackeln[2] * smooth(wackeln[0], wackeln[1], s) * Math.sin(TAU * wackeln[3] * s) : 0;
    const lippe = flattern && s > flattern[0] && s < flattern[1] ? 0.15 + 0.85 * Math.max(0, Math.sin(TAU * flattern[2] * (s - flattern[0]))) : 1;
    ph += (at(1) * (1 + w + jit)) / sr;
    ph -= Math.floor(ph);
    const g = ph < 0.6 ? Math.sin((ph / 0.6) * Math.PI) ** 2 : 0;
    ton[i] = (g - 0.3) * at(2) * lippe;
    hauch[i] = (rng() - 0.5) * at(3) * lippe * 0.5;
    F1[i] = at(4);
    F2[i] = at(5);
  }
  const d = buf(sr, sec), quelle = add(ton.slice(), hauch);
  for (const [spur, q, g] of [[F1, 5, 1], [F2, 7, 0.5]] as const) add(d, filt(quelle.slice(), sr, 'bp', (s) => spur[Math.min(n - 1, Math.round(s * sr))]!, q), 0, g);
  add(d, filt(quelle, sr, 'bp', 2600, 5), 0, 0.12);
  add(d, filt(ton, sr, 'lp', 300, 0.7), 0, 0.35);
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

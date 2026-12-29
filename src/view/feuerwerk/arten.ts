import { TAU, makeRng, type Rng } from '../../core/math.ts';
import type { Farbe, Form, Rakete } from '../../sim/feuerwerk.ts';
import { FORMEN } from './formen.ts';

type C = readonly [number, number, number];
/** Satte Farben. Hell werden sie erst durch das Glühen, sonst bliche alles zu Weiß aus. */
const FARBEN: Readonly<Record<Farbe, C>> = { gold: [1, 0.46, 0.09], rot: [1, 0.07, 0.06], blau: [0.1, 0.32, 1], grün: [0.08, 1, 0.22], violett: [0.72, 0.14, 1], silber: [0.72, 0.8, 1] };
/** Wohin eine große Kugel wechselt */
const DANN: Readonly<Record<Farbe, Farbe>> = { gold: 'rot', rot: 'gold', blau: 'silber', grün: 'violett', violett: 'blau', silber: 'gold' };
export const schein = (f: Farbe): C => FARBEN[f];

/** Zahlen je Funke, siehe `funken.ts`: Ort und Geburt, Schwung und Lebensdauer, zwei Farben mit Größe und Schweif, dann Bremse, Fall, Flimmern und Sorte */
export const JE = 20;
/** Sorte: gewöhnlich, in der Bildebene (immer dem Betrachter zugewandt), weicher Schein. Die Nachkommastelle ist der Zufall des Funkens. */
const FREI = 0, FLACH = 1, SCHEIN = 2;
type Funke = {
  readonly ort: C; readonly ab: number; readonly flug: C; readonly lebt: number; readonly c: C; readonly dann?: C; readonly größe: number; readonly schweif: number;
  readonly bremse: number; readonly fall: number; readonly flimmert?: number; readonly sorte?: number;
};
/** Sammelt Funken; Zeiten zählen ab dem Start der Rakete. */
class Satz {
  readonly zahlen: number[] = [];
  readonly rng: Rng;
  private readonly schein: boolean;
  /** `schein` false: Nichts leuchtet auf. */
  constructor(seed: number, schein = true) {
    this.schein = schein;
    this.rng = makeRng(seed);
  }
  funke({ ort, ab, flug, lebt, c, dann = c, größe, schweif, bremse, fall, flimmert = 0, sorte = FREI }: Funke): void {
    if (sorte === SCHEIN && !this.schein) return;
    this.zahlen.push(...ort, ab, ...flug, lebt, ...c, größe, ...dann, schweif, bremse, fall, flimmert, sorte + this.rng() * 0.98);
  }
  /** Gleichmäßig in alle Richtungen */
  *kugel(n: number): Generator<C> {
    const dreh = this.rng() * TAU;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + dreh;
      yield [r * Math.cos(a), y, r * Math.sin(a)];
    }
  }
}
const mal = ([x, y, z]: C, k: number): C => [x * k, y * k, z * k];

/** Weg nach `t` Sekunden bei Bremse `k`, wie im Shader */
const weg = (k: number, t: number): number => (1 - Math.exp(-k * t)) / k;

/** Der helle Kopf und was er unterwegs verliert */
function aufstieg(s: Satz, von: C, bis: C, T: number): void {
  const k = 0.8, v: C = [(bis[0] - von[0]) / weg(k, T), (bis[1] - von[1]) / weg(k, T), (bis[2] - von[2]) / weg(k, T)];
  s.funke({ ort: von, ab: 0, flug: v, lebt: T, c: [1, 0.72, 0.34], größe: 0.34, schweif: 0.22, bremse: k, fall: 0 });
  for (let i = 0; i < 110; i++) {
    // Kurz vor dem Platzen erlischt sie: der Atemzug, in dem alle schauen.
    const t = (i / 110) * (T - 0.12), q = (): number => (s.rng() - 0.5) * 1.5;
    s.funke({ ort: [von[0] + v[0] * weg(k, t), von[1] + v[1] * weg(k, t), von[2] + v[2] * weg(k, t)], ab: t, flug: [q(), -1.5 + q(), q()], lebt: 0.5 + s.rng() * 0.75, c: [1, 0.42, 0.1], größe: 0.11, schweif: 0.12, bremse: 1.4, fall: 3, flimmert: 0.5 });
  }
}
/** Ein weicher Schein, wo sie aufgeht: Er schwillt an, statt zu blitzen. */
const aufleuchten = (s: Satz, ort: C, ab: number, c: C, größe: number, stark = 0.3): void => s.funke({ ort, ab, flug: [0, 0, 0], lebt: 1.5, c: mal(c, stark), größe, schweif: 0, bremse: 1, fall: 0, sorte: SCHEIN });

type Platzt = (s: Satz, ort: C, ab: number, q: Rakete) => void;
/** Große Kugel aus Strichen */
function schale(s: Satz, ort: C, ab: number, n: number, v: number, c: C, dann: C): void {
  for (const d of s.kugel(n)) s.funke({ ort, ab, flug: mal(d, v * (0.95 + s.rng() * 0.1)), lebt: 2.7 + s.rng() * 0.5, c, dann, größe: 0.27, schweif: 0.42, bremse: 1.7, fall: 1.7, flimmert: 0.25 });
}
/** Schnell aufgezogen, dann bleibt das Bild stehen, bis es jedes Kind erkannt hat, und sinkt als Ganzes. */
const bild = (form: Form): Platzt => (s, ort, ab, { farbe, groß, sanft }) => {
  // In der ruhigen Fassung steht es gleich da und wird nur heller.
  const k = sanft ? 40 : 3.4, R = 21 * groß;
  for (const { x, y, c } of FORMEN[form]) s.funke({ ort, ab, flug: [x * R * k, y * R * k, 0], lebt: 4.3 + s.rng() * 0.5, c, größe: 0.5 * Math.max(0.7, groß), schweif: 0.09, bremse: k, fall: 1.1, flimmert: 0.18, sorte: FLACH });
  aufleuchten(s, ort, ab, FARBEN[farbe], 28 * groß, 0.3);
};
const PLATZT: Readonly<Record<Rakete['art'], Platzt>> = {
  /** Groß, voll und rund, mit einem Kern in der zweiten Farbe, zu der sie auf halbem Weg wechselt */
  kugel: (s, ort, ab, { farbe, groß }) => {
    const c = FARBEN[farbe], dann = FARBEN[DANN[farbe]], n = Math.min(1, groß);
    schale(s, ort, ab, 400 * n, 44 * groß, c, dann);
    for (const d of s.kugel(120 * n)) s.funke({ ort, ab, flug: mal(d, 20 * groß), lebt: 2.2 + s.rng() * 0.4, c: dann, größe: 0.26, schweif: 0.28, bremse: 1.7, fall: 1.5, flimmert: 0.25 });
    aufleuchten(s, ort, ab, c, 30 * groß, 0.42);
  },
  /** Erst eine große Kugel, und wenn man glaubt, das war es, geht in ihr eine zweite auf. */
  doppel: (s, ort, ab, { farbe, groß }) => {
    const c = FARBEN[farbe], innen = FARBEN[DANN[farbe]], n = Math.min(1, groß);
    schale(s, ort, ab, 300 * n, 44 * groß, c, c);
    for (const d of s.kugel(170 * n)) s.funke({ ort, ab: ab + 0.5, flug: mal(d, 23 * groß), lebt: 2.3 + s.rng() * 0.3, c: innen, größe: 0.42, schweif: 0.2, bremse: 1.7, fall: 1.5, flimmert: 0.2 });
    aufleuchten(s, ort, ab, c, 28 * groß, 0.36);
  },
  /** Die Funken sinken schon, da zerspringt jeder für sich in kleine Sterne. */
  knister: (s, ort, ab, { farbe, groß }) => {
    const k = 1.8, fall = 2.4, c = FARBEN[farbe];
    for (const d of s.kugel(210 * Math.min(1, groß))) {
      const flug = mal(d, 42 * groß * (0.8 + s.rng() * 0.25)), t = 1.1 + s.rng() * 1.3, e = weg(k, t);
      s.funke({ ort, ab, flug, lebt: t + 0.1, c: FARBEN.gold, größe: 0.17, schweif: 0.4, bremse: k, fall });
      for (let i = 0; i < 3; i++) {
        const n = (): number => (s.rng() - 0.5) * 9;
        s.funke({ ort: [ort[0] + flug[0] * e, ort[1] + flug[1] * e - (fall * (t - e)) / k, ort[2] + flug[2] * e], ab: ab + t + i * 0.09, flug: [n(), n(), n()], lebt: 0.22 + s.rng() * 0.25, c: i === 1 ? [1, 0.86, 0.6] : c, größe: 0.46, schweif: 0.05, bremse: 3, fall: 2 });
      }
    }
    aufleuchten(s, ort, ab, c, 24 * groß, 0.3);
  },
  /** Trauerweide: lange goldene Fäden, die sich neigen und fast bis zum Wasser sinken */
  weide: (s, ort, ab, { farbe, groß }) => {
    const c = FARBEN[farbe], dann: C = farbe === 'gold' ? [0.9, 0.3, 0.05] : [0.5, 0.6, 1];
    for (const d of s.kugel(300)) {
      const v = (27 + s.rng() * 8) * groß;
      s.funke({ ort, ab, flug: [d[0] * v, d[1] * v + 6, d[2] * v], lebt: 4.4 + s.rng() * 1.6, c, dann, größe: 0.21, schweif: 1.5, bremse: 1.15, fall: 7.4, flimmert: 0.5 });
    }
    aufleuchten(s, ort, ab, c, 30 * groß, 0.36);
  },
  /** Der Schluss: Gold, das noch lange langsam sinkt und dabei glitzert */
  goldregen: (s, ort, ab, { groß }) => {
    for (const d of s.kugel(330)) {
      const v = (18 + s.rng() * 22) * groß;
      s.funke({ ort, ab, flug: [d[0] * v, d[1] * v * 0.8 + 5, d[2] * v], lebt: 5.8 + s.rng() * 2.6, c: [1, 0.52, 0.13], dann: [1, 0.36, 0.06], größe: 0.22, schweif: 0.8, bremse: 1.1, fall: 5, flimmert: 0.85 });
    }
    aufleuchten(s, ort, ab, FARBEN.gold, 34 * groß, 0.4);
  },
  /** Ein schräger Reif um eine kleine Kugel, wie der Saturn */
  ring: (s, ort, ab, { farbe, groß, x }) => {
    const c = FARBEN[farbe], neig = x < 0 ? 0.42 : -0.42, n = 150;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, u = Math.cos(a), w = Math.sin(a) * 0.34, v = 56 * groß;
      s.funke({ ort, ab, flug: [(u * Math.cos(neig) - w * Math.sin(neig)) * v, (u * Math.sin(neig) + w * Math.cos(neig)) * v, 0], lebt: 2.9 + s.rng() * 0.2, c, größe: 0.42, schweif: 0.24, bremse: 2, fall: 0.8, sorte: FLACH });
    }
    for (const d of s.kugel(170 * Math.min(1, groß))) s.funke({ ort, ab, flug: mal(d, 19 * groß), lebt: 2.4 + s.rng() * 0.6, c: FARBEN.gold, größe: 0.24, schweif: 0.24, bremse: 1.9, fall: 0.9, flimmert: 0.6 });
    aufleuchten(s, ort, ab, c, 26 * groß, 0.34);
  },
  /** Sprüht vom Rand des Floßes schräg nach außen. */
  fontäne: (s, ort, ab, { farbe, x, y, dauer = 6 }) => {
    const c = FARBEN[farbe], fall = 14, v = Math.sqrt(2 * fall * y) * 1.15, n = Math.round(dauer * 75);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * dauer, an = Math.min(1, 0.35 + t * 0.6, 0.35 + (dauer - t) * 0.6), q = (): number => (s.rng() - 0.5) * 5.5;
      s.funke({ ort, ab: ab + t, flug: [Math.sign(x) * 3.5 + q(), v * an * (0.8 + s.rng() * 0.2), q()], lebt: 1.5 + s.rng() * 1.1, c, dann: farbe === 'gold' ? [1, 0.3, 0.05] : [0.4, 0.55, 1], größe: 0.17, schweif: 0.22, bremse: 0.6, fall, flimmert: 0.4 });
    }
  },
  /** Ein Wölkchen, und ein Funke fällt betreten ins Meer. */
  blindgänger: (s, ort, ab) => {
    for (const d of s.kugel(26)) s.funke({ ort, ab, flug: mal(d, 5), lebt: 0.7 + s.rng() * 0.5, c: [0.5, 0.48, 0.5], größe: 0.2, schweif: 0.08, bremse: 2.4, fall: 1 });
    s.funke({ ort, ab, flug: [1.5, 1, 0], lebt: 3.4, c: [1, 0.36, 0.08], größe: 0.3, schweif: 0.5, bremse: 0.5, fall: 9, flimmert: 0.6 });
  },
  herz: bild('herz'), stern: bild('stern'), flocke: bild('flocke'), baum: bild('baum'), katze: bild('katze'),
};

/** Alle Funken einer Rakete vom Abheben bis zum letzten Glimmen */
export function rakete(q: Rakete, von: C, bis: C, seed: number): Float32Array {
  const s = new Satz(seed, !q.sanft);
  if (q.art !== 'fontäne') aufstieg(s, von, bis, q.steigt);
  PLATZT[q.art](s, q.art === 'fontäne' ? von : bis, q.steigt, q);
  return new Float32Array(s.zahlen);
}
/** Wenn ein Viertel feiert: eine kleine, einfarbige Kugel ohne Rakete */
export function kügelchen(farbe: Farbe, ort: C, seed: number, calm: boolean): Float32Array {
  const s = new Satz(seed, !calm);
  for (const d of s.kugel(120)) s.funke({ ort, ab: 0, flug: mal(d, 12), lebt: 2.4 + s.rng() * 0.6, c: FARBEN[farbe], größe: 0.15, schweif: 0.16, bremse: 1.6, fall: 1.9, flimmert: 0.3 });
  aufleuchten(s, ort, 0, FARBEN[farbe], 8, 0.24);
  return new Float32Array(s.zahlen);
}

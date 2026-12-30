import { clamp, lerp, smooth, TAU } from '../core/math.ts';
import { heightAt, TREE } from '../world/layout.ts';
import type { Ref } from '../contract.ts';

/** Kleine Schauspiele am hellen Tag. Jede Lage folgt allein aus der Laufzeit `t` und, bei der Mütze, aus der Lage des Ballons. */
type V = { readonly x: number; readonly y: number; readonly z: number };
/** Weiche Bahn durch die Punkte, `s` zählt sie: 1,5 liegt zwischen dem zweiten und dritten. */
function bahn(punkte: readonly (readonly number[])[], s: number, k: number): number {
  const i = clamp(Math.floor(s), 0, punkte.length - 2), f = s - i, p = (j: number): number => punkte[clamp(j, 0, punkte.length - 1)]![k]!;
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
}
export type Szene = { readonly dauer: number; readonly text: string; readonly at: Ref; readonly meldung: string;
  /** Dorthin schauen die Leute, dort geschieht es */
  readonly wo: (t: number, ballon: V) => V };

/* ------------------------------------------------ Eine Mütze für den Weihnachtsbaum */
/** Hier sitzt sie auf der Baumspitze. */
const SPITZE = { x: TREE[0], y: 9.2, z: TREE[1] } as const;
/** Wann sie sitzt, wann sie wieder abhebt und wann sie fort ist */
export const HUT = { sitzt: 12, hebt: 26, fort: 36 } as const;
/** Steht der Ballon am Boden, schwebt sie von hier oben herab: So nah am Baum sieht man sie auch nachts. */
const HIMMEL = { x: -7, y: 27, z: 1 } as const;
/** `da` 0…1: Im Korb ist sie noch zusammengefaltet. */
export function mütze(t: number, b: V): V & { readonly kipp: number; readonly da: number } {
  const k = smooth(0.4, HUT.sitzt, t) * (1 - smooth(HUT.hebt, HUT.fort, t)), luft = 4 * k * (1 - k), fliegt = smooth(8, 16, b.y);
  const pendel = Math.sin(t * 1.5) * luft, von = (a: 'x' | 'y' | 'z'): number => lerp(HIMMEL[a], b[a] - (a === 'y' ? 2.6 : 0), fliegt);
  return { x: lerp(von('x'), SPITZE.x, k) + pendel * 2.4, y: lerp(von('y'), SPITZE.y, k) + luft * 3 - Math.abs(pendel) * 0.6, z: lerp(von('z'), SPITZE.z, k), kipp: -pendel * 0.4 + 0.16 * (1 - luft) * k, da: smooth(0, 1.2, t) * (1 - smooth(HUT.fort - 1.5, HUT.fort, t)) };
}

/* --------------------------------------------------------------- Gipfel-Schneeball */
/** Vom Gipfel am Hüttenberg durch die baumfreie Mulde hinunter und im Tal nach Westen aus, vor den Schienen */
const HANG = [[-50, -199], [-56, -194], [-63, -186], [-69, -177], [-75, -168], [-83, -163.5], [-93, -164], [-103, -168]] as const;
/** Wann er losrollt, unten liegt, zerplatzt, und wann der Haufen eingesunken ist */
export const BALL = { rollt: 0.8, liegt: 20, platzt: 22.5, sinkt: 28, fort: 31 } as const;
/** Höhe der Mitte, bei der eine Kugel den Boden gerade berührt, auch am steilen Hang */
function liegtAuf(x: number, z: number, r: number): number {
  let y = heightAt(x, z) + r;
  for (let i = 0; i < 72; i++) {
    const a = (i % 12) * (TAU / 12), d = r * [0.2, 0.4, 0.55, 0.7, 0.82, 0.93][Math.floor(i / 12)]!;
    y = Math.max(y, heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) + Math.sqrt(r * r - d * d));
  }
  return y;
}
/** `r`: Halbmesser, `rest` 0…1: Er ist zerplatzt, und nur ein Haufen mit den Skiern bleibt, der dann einsinkt. */
export function schneeball(t: number): V & { readonly r: number; readonly roll: number; readonly rest: number } {
  // Er wird schneller, unten läuft er aus.
  const u = clamp((t - BALL.rollt) / (BALL.liegt - BALL.rollt)), s = u * u * (3 - 2 * u) * (HANG.length - 1), x = bahn(HANG, s, 0), z = bahn(HANG, s, 1);
  const rest = smooth(BALL.platzt, BALL.platzt + 0.5, t), sinkt = smooth(BALL.sinkt, BALL.fort, t), groß = lerp(1.1, 6.4, u) * smooth(0, 0.6, t), r = lerp(groß, 2.6, rest);
  return { x, y: lerp(liegtAuf(x, z, groß) - 0.05 * groß, heightAt(x, z) + 0.3, rest) - sinkt * 5.2, z, r, roll: s * 2.1, rest };
}
/** Was aus ihm herausragt, in Halbmessern: Richtung und Größe der Bäumchen, Richtung und Ende der Skier. Beim Rollen darf es nirgends hängen bleiben. */
export const BÄUMCHEN = [[[0.5, 0.9, 0.3], 1], [[-0.7, -0.5, 0.6], 0.8], [[0.2, -0.6, -0.9], 0.9]] as const;
export const SKIER = [[[-0.8, 0.6, 0.1], 1.75], [[-0.72, 0.62, 0.3], 1.7]] as const;
/** Brocken, in die er zerspringt */
export const BROCKEN = 140;
const PLATZT = schneeball(BALL.platzt);
/** Sie bleiben liegen, wo sie hinfallen, noch vor dem Gleis. */
export function brocken(t: number, i: number): V & { readonly r: number } {
  const s = Math.max(0, t - BALL.platzt), m = PLATZT, a = i * 2.39996, h = (i + 0.5) / BROCKEN, weit = Math.sqrt(1 - h * h) * m.r * (0.5 + 1.4 * (1 - Math.exp(-1.6 * s))), x = m.x + Math.cos(a) * weit, z = m.z + Math.sin(a) * weit;
  const y = m.y + (h * 1.6 - 0.6) * m.r * 0.6 + s * (5 + 9 * h) - 9 * s * s, boden = heightAt(x, z);
  // Die einen sind Klumpen, die anderen Pulver, das sich aufbläht und vergeht.
  const pulver = i % 3 === 0, r = pulver ? 0.7 + 0.7 * smooth(0, 1, s) : 0.35 + (i % 5) * 0.14;
  return { x, y: Math.max(boden, y), z, r: s <= 0 ? 0 : r * (1 - smooth(pulver ? 0.5 : 1.4, pulver ? 1.8 : 3, s)) };
}

/* --------------------------------------------------------------- Riesenseifenblase */
export function blase(t: number): V & { readonly r: number; readonly da: number } {
  // Je dicker sie wird, desto höher schwebt sie: So streift sie weder Buden noch Dächer.
  const u = smooth(3, 38, t), r = 8 * smooth(0, 6, t);
  return { x: lerp(-5, 74, u) + Math.sin(t * 0.5) * 2.5 * u, y: 6 + r * 1.3 + 16 * smooth(5, 26, t) + Math.sin(t * 0.8) * 1.2 * u, z: lerp(6, -2, u) + Math.sin(t * 0.37) * 3 * u, r, da: smooth(0, 1.5, t) * (1 - smooth(37.6, 38.4, t)) };
}

/* ------------------------------------------------------------- Papierflieger-Schwarm */
export const FLIEGER = 12;
/** Abstand der Starts in s, so groß, dass keiner den vorigen berührt. Danach Flugzeit und wie lange alle zusammen liegen bleiben */
export const TAKT = 1;
const FLUG = 40, LIEGT = 4;
/** Lippe der Rampe auf dem Bücherstapel. Der Test hält sie mit `abwurf()` gleich, denn das Modell gehört nicht in die Simulation. */
export const LIPPE = [-239.8, 30.03, -178.34] as const;
/** Von der Lippe der Rampe über die Stadt, um den Hüttenberg herum und hinaus auf die freie Fläche neben den Büchern */
const RUNDE = [LIPPE, [-222, 37, -165], [-184, 44, -132], [-135, 45, -84], [-78, 45, -38], [-22, 44, -2], [22, 43, -18], [30, 40, -62], [0, 37, -98], [-40, 29, -112], [-76, 17, -128]] as const;
export const landung = (i: number): number => i * TAKT + FLUG;
/** Eine weite Runde, in drei Höhen hintereinander her, seitlich nur wenig versetzt: Sonst holte in den Kurven einer den vorigen ein. Unten bleiben sie nebeneinander liegen. */
export function flieger(t: number, i: number): V & { readonly da: number } {
  const u = clamp((t - i * TAKT) / FLUG), a = u * TAU, q = i * 2.39996, frei = smooth(0.03, 0.2, u) * (1 - smooth(0.8, 0.95, u));
  // Wer zuerst kommt, liegt am weitesten hinten. So fliegt keiner durch die, die schon liegen.
  const x = -129 + Math.floor(i / 3) * 10, z = -146 + (i % 3) * 7.5, s = u * RUNDE.length, wege = [...RUNDE, [x, heightAt(x, z) + 1.25, z]];
  return {
    x: bahn(wege, s, 0) + Math.cos(q) * 2 * frei,
    y: bahn(wege, s, 1) + (Math.sin(a * 3 + q) * 0.9 + ((i % 3) - 1) * 3.4) * frei,
    z: bahn(wege, s, 2) + Math.sin(q) * 2 * frei,
    da: t < i * TAKT ? 0 : (0.3 + 0.7 * smooth(0, 0.08, u)) * (1 - smooth(SZENEN.flieger.dauer - 1.2, SZENEN.flieger.dauer, t)),
  };
}

export const SZENEN = {
  mütze: { dauer: HUT.fort, text: 'Dem Weihnachtsbaum fliegt eine Mütze zu', at: 'ort:markt', wo: mütze, meldung: 'Der Weihnachtsbaum bekam eine Mütze, auf dem Luftweg. Sie passte nicht. Er trug sie eine Weile, aus Höflichkeit.' },
  schneeball: { dauer: BALL.fort, text: 'Vom Gipfel rollt ein Schneeball und wird immer größer', at: 'region:gipsgebirge', wo: schneeball, meldung: 'Ein Schneeball kam vom Gipfel ins Tal. Er ging klein los und kam groß an. Vorbildlich.' },
  blase: { dauer: 39, text: 'Eine riesige Seifenblase schwebt über der Stadt', at: 'region:stadt', wo: blase, meldung: 'Über der Stadt schwebte eine Seifenblase, größer als das Rathausdach. Es wird vermutet, dass jemand sehr tief Luft geholt hat.' },
  flieger: { dauer: FLUG + FLIEGER * TAKT + LIEGT, text: 'Ein Schwarm Papierflieger zieht über die Stadt', at: 'region:stadt', wo: (t) => flieger(t, 0), meldung: 'Zwölf Papierflieger flogen eine Runde über die Stadt. Auf allen stand dasselbe: „Hallo!“' },
} as const satisfies Record<string, Szene>;
export type SzenenName = keyof typeof SZENEN;

import { clamp, lerp, smooth, TAU } from '../core/math.ts';
import { heightAt, TREE } from '../world/layout.ts';
import type { Ref } from '../contract.ts';

/** Kleine Schauspiele am hellen Tag. Jede Lage folgt allein aus der Laufzeit `t` und, bei der Mütze, aus der Lage des Ballons. */
type V = { readonly x: number; readonly y: number; readonly z: number };
export type Szene = { readonly dauer: number; readonly text: string; readonly at: Ref; readonly meldung: string;
  /** Dorthin schauen die Leute, dort geschieht es */
  readonly wo: (t: number, ballon: V) => V };

/* ------------------------------------------------ Eine Mütze für den Weihnachtsbaum */
/** Hier sitzt sie auf der Baumspitze. */
const SPITZE = { x: TREE[0], y: 9.2, z: TREE[1] } as const;
const SITZT = 19, HEIM = 48;
/** `da` 0…1: Im Korb ist sie noch zusammengefaltet. */
export function mütze(t: number, b: V): V & { readonly kipp: number; readonly da: number } {
  const k = smooth(2.5, SITZT, t) * (1 - smooth(HEIM, HEIM + 13, t)), luft = 4 * k * (1 - k);
  const pendel = Math.sin(t * 1.5) * luft;
  return { x: lerp(b.x, SPITZE.x, k) + pendel * 2.4, y: lerp(b.y - 2.6, SPITZE.y, k) + luft * 5 - Math.abs(pendel) * 0.6, z: lerp(b.z, SPITZE.z, k), kipp: -pendel * 0.4 + 0.16 * (1 - luft) * k, da: smooth(0, 2.2, t) * (1 - smooth(HEIM + 11.5, HEIM + 13, t)) };
}

/* --------------------------------------------------------------- Gipfel-Schneeball */
/** Vom Gipfel am Hüttenberg hinunter in den freien Schnee vor den Bäumen */
const HANG = [[-47, -199], [-58, -188], [-63, -172], [-56, -158], [-58, -143], [-52, -132], [-47, -123]] as const;
const ROLLT = 22;
export function schneeball(t: number): V & { readonly r: number; readonly roll: number; readonly platt: number } {
  // Erst zögert er, dann wird er schneller, unten läuft er aus.
  const u = clamp((t - 3) / ROLLT), s = (u * u * (3 - 2 * u)) * (HANG.length - 1), i = Math.min(HANG.length - 2, Math.floor(s)), f = s - i;
  const p = (j: number): readonly [number, number] => HANG[clamp(j, 0, HANG.length - 1)]!;
  const kurve = (k: 0 | 1): number => {
    const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  };
  const x = kurve(0), z = kurve(1), platt = smooth(50, 58, t), r = lerp(1.1, 6.4, u) * smooth(0, 1, t);
  return { x, y: heightAt(x, z) + r * 0.9 * (1 - platt) - platt * 0.4, z, r, roll: s * 3.2, platt };
}

/* --------------------------------------------------------------- Riesenseifenblase */
export function blase(t: number): V & { readonly r: number; readonly da: number } {
  const u = smooth(2, 38, t);
  return { x: lerp(-2, 74, u) + Math.sin(t * 0.5) * 2.5, y: 5 + 27 * smooth(0, 26, t) + Math.sin(t * 0.8) * 1.2, z: lerp(16, -2, u) + Math.sin(t * 0.37) * 3, r: 8 * smooth(0, 6, t), da: smooth(0, 1.5, t) * (1 - smooth(37.6, 38.4, t)) };
}

/* ------------------------------------------------------------- Papierflieger-Schwarm */
export const FLIEGER = 18;
const RAMPE = [-245, -205] as const, RUNDE = 44;
/** Eine weite Schleife von der Rampe über die Stadt und zurück; jeder fliegt etwas versetzt hinter dem anderen her. */
export function flieger(t: number, i: number): V & { readonly da: number } {
  const u = clamp((t - i * 0.42) / RUNDE), a = u * TAU, q = i * 2.39996, weit = Math.sin(u * Math.PI);
  return {
    x: RAMPE[0] + 150 * (1 - Math.cos(a)) + Math.cos(q) * 7 * weit,
    y: 22 + 24 * weit + Math.sin(a * 3 + q) * 2.4 * weit + Math.sin(q) * 3 * weit,
    z: RAMPE[1] + 215 * weit ** 1.3 + 40 * Math.sin(a) * weit + Math.sin(q) * 6 * weit,
    da: u > 0 && u < 1 ? smooth(0, 0.03, u) * (1 - smooth(0.97, 1, u)) : 0,
  };
}

export const SZENEN = {
  mütze: { dauer: HEIM + 13, text: 'Der Ballon bringt dem Weihnachtsbaum eine Mütze', at: 'ort:markt', wo: mütze, meldung: 'Der Weihnachtsbaum bekam eine Mütze geliefert. Sie passte nicht. Er trug sie aus Höflichkeit eine halbe Minute.' },
  schneeball: { dauer: 58, text: 'Vom Gipfel rollt ein Schneeball und wird immer größer', at: 'region:gipsgebirge', wo: schneeball, meldung: 'Ein Schneeball kam vom Gipfel ins Tal. Er ging klein los und kam groß an. Vorbildlich.' },
  blase: { dauer: 39, text: 'Eine riesige Seifenblase schwebt über der Stadt', at: 'region:stadt', wo: blase, meldung: 'Über der Stadt schwebte eine Seifenblase, größer als das Rathausdach. Es wird vermutet, dass jemand sehr tief Luft geholt hat.' },
  flieger: { dauer: RUNDE + FLIEGER * 0.42, text: 'Ein Schwarm Papierflieger zieht über die Stadt', at: 'region:stadt', wo: (t) => flieger(t, 0), meldung: 'Achtzehn Papierflieger flogen eine Runde über die Stadt. Auf allen stand dasselbe: „Hallo!“' },
} as const satisfies Record<string, Szene>;
export type SzenenName = keyof typeof SZENEN;

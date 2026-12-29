import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/math.ts';
import type { Folk } from '../folk/folk.ts';
import { outfitOf } from '../folk/outfit.ts';
import { GUESTS } from '../rolling/coaches.ts';
import type { Mirrored, Seat } from './types.ts';

/** Farbtöne der Puppen, für die Figuren an ihrer Stelle */
const CLOTHES = GUESTS.map(([coat, hat]) => { const h = (c: number) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).h; return { coat: h(coat), hat: h(hat) }; });
/** Im Glas trägt jeder, was er anhat. */
export const face = (f: Folk, x: number, y: number, z: number): Mirrored => {
  const o = (f.outfit ??= outfitOf(f.name!, { kid: f.kind ? f.kind === 'kind' : undefined, coat: f.coat, hat: f.hat }));
  return { x, y, z, size: f.size * f.alpha, coat: o.coatColor, hat: o.hatColor };
};

const short = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * Wer dem Betrachter gegenübersitzt: schaut hinaus, dann herüber, nickt und trinkt zwischendurch seinen Kakao.
 * Setzt Kopf und Hände, Rückgabe ist die Drehung des Körpers im Wagen.
 */
export function livelier(f: Folk, [x, z, ry]: Seat, eye: { readonly x: number; readonly z: number }, time: number): number {
  const out = short((Math.sign(x) * Math.PI) / 2 - ry), body = clamp(out, -0.3, 0.3), me = short(Math.atan2(eye.x - x, eye.z - z) - ry) - body;
  const t = (time + f.name!.length * 1.7) % 15, here = smooth(7, 7.9, t) * (1 - smooth(12, 13, t)), q = clamp((t - 8.3) / 1.1);
  f.hold = 'becher';
  f.gaze = { turn: lerp(clamp(out - body, -0.6, 0.6) * (0.75 + 0.25 * Math.sin(time * 0.5)), clamp(me, -0.9, 0.9), here), nod: 0.24 * Math.sin(q * Math.PI * 2) ** 2 };
  return ry + body;
}

type At = { readonly x: number; readonly z: number; /** null: sitzt */ readonly ry: number | null };
/** Ein namenloser Fahrgast, der am Halt durch die Tür kommt und geht */
export type Commuter = { readonly figure: Folk; readonly seat: Seat; here: boolean; turn: number; /** Ist sein Platz noch belegt? */ sits: boolean; /** lane: so weit neben der Mitte geht man durch den Gang. null, wenn er draußen ist. Führt der Weg zu dicht an `eye` vorbei, nimmt man die andere Tür oder ist auf einmal da. */ walk(dt: number, doors: readonly XZ[], lane: number, eye: { readonly x: number; readonly z: number }): At | null };
type XZ = readonly [x: number, z: number];
/** Kürzester Abstand von `eye` zur Strecke von a nach b */
const abstand = (eye: { readonly x: number; readonly z: number }, a: XZ, b: XZ): number => {
  const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((eye.x - a[0]) * dx + (eye.z - a[1]) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(a[0] + dx * k - eye.x, a[1] + dz * k - eye.z);
};
/** So nah kommt dem Betrachter niemand: Sonst füllte ein Kopf das halbe Bild. Gemessen von seinen Augen zur Mitte der Figur. */
export const ARMLÄNGE = 0.58;
/** So weit rückt, wer sitzt, von der Wand ab, damit auch eine breite Krempe Platz hat */
export const abgerückt = (x: number): number => x - Math.sign(x) * 0.04;
/** Schritttempo im Gang und Abstand zwischen zweien, die denselben Weg haben */
const PACE = 0.95, GAP = 0.55, FADE = 0.45;
export function commute(kind: number, key: string, seat: Seat, seated: boolean): Commuter {
  const figure: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 1, ...CLOTHES[kind]!, name: `Fahrgast ${key}`, pose: 'sitz', hold: '', carry: false, alpha: 1 };
  const [sx, sz, ry] = seat;
  // Weg ab der Tür in Schritten; Infinity heißt sitzt.
  let way = seated ? Infinity : NaN;
  return {
    figure, seat, here: true, turn: ry, sits: seated,
    walk(dt, doors, aisle, eye) {
      if (this.here && way === Infinity) return { x: sx, z: sz, ry: null };
      // Aus der Bank heraus, den Gang entlang, zur nächsten Tür, zu der man nicht am Betrachter vorbeimuss.
      const ways = doors.map((d): readonly XZ[] => [d, [aisle, d[1]], [aisle, sz], [sx, sz]]).filter((q) => q.slice(1).every((b, i) => abstand(eye, q[i]!, b) >= ARMLÄNGE)), far = (q: readonly XZ[]) => Math.hypot(q[0]![0] - sx, q[0]![1] - sz);
      // Links und rechts gehen nacheinander, sonst stießen sie im Gang zusammen. Ohne freien Weg blendet man an seinem Platz ein und aus.
      const points = ways.length ? ways.reduce((a, b) => (far(b) < far(a) ? b : a)) : null, dz = points ? points[0]![1] : sz, legs = points ? points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1])) : [FADE], all = legs.reduce((a, b) => a + b), turn = (sx > 0 ? 1 : 0) * GAP;
      if (way === Infinity) way = all + turn + Math.abs(dz - sz) * 0.35;
      // Erst aussteigen lassen
      else if (Number.isNaN(way)) way = -3.4 - turn - Math.abs(dz - sz) * 0.2;
      way += (this.here ? dt : -dt) * PACE;
      this.sits = way > all - 0.5;
      if (this.here && way >= all) {
        way = Infinity;
        figure.pose = 'sitz';
        figure.alpha = 1;
        return { x: sx, z: sz, ry: null };
      }
      if (!this.here && way <= 0) return null;
      if (way > all) return { x: sx, z: sz, ry: null };
      if (!points) {
        figure.alpha = clamp(way / FADE);
        return { x: sx, z: sz, ry: null };
      }
      figure.pose = way < 0 ? 'steh' : 'geh';
      figure.hold = '';
      delete figure.gaze;
      figure.alpha = clamp(way / FADE);
      let left = Math.max(0, way), i = 0;
      while (i < legs.length - 1 && left > legs[i]!) left -= legs[i++]!;
      const a = points[i]!, b = points[i + 1]!, k = legs[i]! ? left / legs[i]! : 0, f = this.here ? 1 : -1;
      return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), ry: Math.atan2((b[0] - a[0]) * f, (b[1] - a[1]) * f) };
    },
  };
}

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
export type Commuter = { readonly figure: Folk; readonly seat: Seat; here: boolean; turn: number; /** Ist sein Platz noch belegt? */ sits: boolean; /** lane: so weit neben der Mitte geht man durch den Gang. null, wenn er draußen ist */ walk(dt: number, doors: readonly (readonly [x: number, z: number])[], lane: number): At | null };
/** Schritttempo im Gang und Abstand zwischen zweien, die denselben Weg haben */
const PACE = 0.95, GAP = 0.55, FADE = 0.45;
export function commute(kind: number, key: string, seat: Seat, seated: boolean): Commuter {
  const figure: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 1, ...CLOTHES[kind]!, name: `Fahrgast ${key}`, pose: 'sitz', hold: '', carry: false, alpha: 1 };
  const [sx, sz, ry] = seat;
  // Weg ab der Tür in Schritten; Infinity heißt sitzt.
  let way = seated ? Infinity : NaN;
  return {
    figure, seat, here: true, turn: ry, sits: seated,
    walk(dt, doors, aisle) {
      if (this.here && way === Infinity) return { x: sx, z: sz, ry: null };
      const [dx, dz] = doors.reduce((a, b) => (Math.hypot(b[0] - sx, b[1] - sz) < Math.hypot(a[0] - sx, a[1] - sz) ? b : a));
      // Aus der Bank heraus, den Gang entlang, zur Tür. Links und rechts gehen nacheinander, sonst stießen sie im Gang zusammen.
      const points = [[dx, dz], [aisle, dz], [aisle, sz], [sx, sz]] as const, legs = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1])), all = legs.reduce((a, b) => a + b), turn = (sx > 0 ? 1 : 0) * GAP;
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

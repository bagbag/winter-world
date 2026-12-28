import { clamp, lerp } from '../core/math.ts';

/** Maße und Rechenhilfen, die Geschenkefabrik, Spielnacht und Bild gemeinsam brauchen */
export type V3 = [number, number, number];
/** Fußböden der vier Etagen, von unten nach oben */
export const FLOOR = [-5.1, 0.1, 5.1, 10.1] as const;
/** Liegt die Stunde `h` zwischen `a` und `b`, auch über Mitternacht */
export const within = (h: number, a: number, b: number): boolean => (a < b ? h >= a && h < b : h >= a || h < b);

/** Räumlicher Streckenzug mit Bogenlänge */
export class Track {
  readonly pts: V3[];
  readonly len: number;
  private cum = [0];
  constructor(pts: V3[], round = 0) {
    for (let k = 0; k < round; k++) {
      const q: V3[] = [pts[0]!];
      for (let i = 0; i < pts.length - 1; i++) for (const t of [0.25, 0.75]) if ((i || t > 0.5) && (i < pts.length - 2 || t < 0.5)) q.push(pts[i]!.map((v, a) => lerp(v, pts[i + 1]![a]!, t)) as V3);
      q.push(pts[pts.length - 1]!);
      pts = q;
    }
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + Math.hypot(...pts[i]!.map((v, a) => v - pts[i - 1]![a]!)));
    this.len = this.cum[this.cum.length - 1]!;
  }
  at(d: number): V3 {
    let i = 1;
    while (i < this.pts.length - 1 && this.cum[i]! < d) i++;
    const t = clamp((d - this.cum[i - 1]!) / (this.cum[i]! - this.cum[i - 1]! || 1));
    return this.pts[i]!.map((v, a) => lerp(this.pts[i - 1]![a]!, v, t)) as V3;
  }
}

import { clamp, lerp, smooth } from '../../core/math.ts';

/** Blick: worauf (x, y, z), von wo (Drehung, Neigung, Abstand) */
export type View = { x: number; y: number; z: number; yaw: number; pitch: number; dist: number };
export const smoother = (u: number): number => u * u * u * (u * (6 * u - 15) + 10);

/**
 * Bogen von einem Blick zum anderen: heraus, hinüber, heran. Karte und Film reisen so.
 * `half` ist die halbe Bildhöhe je Einheit Abstand, `max` die größte Bildhöhe unterwegs, `tilt` neigt die Kamera auf halbem Weg stärker nach unten.
 * `hub` hebt sie erst fast senkrecht an, dann geht es hinüber und am Ziel wieder senkrecht hinunter: So kommt sie aus dem Wald und hinein.
 */
export class Arc {
  readonly from: View;
  readonly to: View;
  private readonly bump: number;
  private readonly tilt: number;
  readonly hub: number;
  private readonly way = new Float32Array(33);

  constructor(from: View, to: View, half: number, max: number, tilt = 0, hub = 0) {
    this.from = from;
    this.to = to;
    this.tilt = tilt;
    this.hub = hub;
    const h = 2 * half, h0 = from.dist * h, h1 = to.dist * h, mid = Math.min(0.6 * Math.hypot(to.x - from.x, to.z - from.z), max), way = this.way;
    this.bump = mid > Math.max(h0, h1) ? Math.log(mid / Math.sqrt(h0 * h1)) : 0;
    // Der Weg wächst mit der Bildhöhe: Draußen geht es schnell voran, in der Nähe langsam. So bleibt das Tempo im Bild gleichmäßig.
    for (let i = 1; i <= 32; i++) way[i] = way[i - 1]! + this.span(smoother((i - 0.5) / 32)) * (smoother(i / 32) - smoother((i - 1) / 32));
    for (let i = 1; i <= 32; i++) way[i]! /= way[32]!;
  }
  private span(e: number): number {
    return Math.exp(lerp(Math.log(this.from.dist), Math.log(this.to.dist), e) + this.bump * 4 * e * (1 - e));
  }
  /** Blick nach dem Anteil `t` der Reisezeit. Das Ziel darf sich unterwegs bewegen. */
  at(t: number, out: View): void {
    const { from, to, way, hub } = this, u = clamp(hub ? (t - 0.2) / 0.6 : t), e = smoother(u), i = Math.min(31, Math.floor(u * 32)), w = lerp(way[i]!, way[i + 1]!, u * 32 - i);
    out.x = lerp(from.x, to.x, w);
    out.z = lerp(from.z, to.z, w);
    out.y = lerp(from.y, to.y, w) + hub * smooth(0, 0.36, t) * (1 - smooth(0.64, 1, t));
    out.yaw = lerp(from.yaw, to.yaw, e);
    out.pitch = lerp(from.pitch, to.pitch, e) + this.tilt * 4 * e * (1 - e);
    out.dist = this.span(e);
  }
}

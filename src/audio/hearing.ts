import { clamp, smooth } from '../core/math.ts';

/** Ohr und Blick des Zuschauers. `dist` ist die Entfernung der Kamera zu dem, was sie ansieht. */
export type Ear = { x: number; y: number; z: number; rx: number; ry: number; rz: number; fx: number; fy: number; fz: number; dist: number };
export type Heard = { gain: number; pan: number; cut: number; wet: number };
/** Ort einer Quelle; `muffle` 0…1 dämpft, etwa im Tunnel oder unter dem Eis. */
export type Spot = { x: number; y: number; z: number; muffle: number };

/**
 * Wie laut, wo und wie dumpf ein Ort klingt. Bei `reach` ist die Lautstärke genau null:
 * Dort darf eine Stimme verschwinden, ohne dass man es hört. Dieselbe Rechnung vergibt auch die Stimmen.
 */
export function hear(e: Ear, s: Spot, near: number, reach: number, snow: number, out: Heard): Heard {
  const dx = s.x - e.x, dy = s.y - e.y, dz = s.z - e.z, d = Math.hypot(dx, dy, dz), u = d / reach;
  if (u >= 1) {
    out.gain = 0;
    return out;
  }
  const fade = 1 - u * u;
  // Wer selbst im Tunnel mitfährt, hört die Lok nicht durch den Berg, sondern mit ihm.
  const m = s.muffle * smooth(5, 18, d);
  out.gain = (near / Math.max(near, d)) * fade * fade * (1 - 0.55 * m);
  // Ganz nah verschwimmt die Richtung, sonst springt der Klang beim Vorbeifahren von Ohr zu Ohr.
  out.pan = clamp(((dx * e.rx + dy * e.ry + dz * e.rz) / (d + near * 0.5)) * 1.05, -0.85, 0.85);
  const behind = clamp(-(dx * e.fx + dy * e.fy + dz * e.fz) / (d + near)) * 0.35;
  out.cut = 350 + 15000 * Math.exp(-u * (1.9 + snow * 1.3)) * (1 - behind) * (1 - m) ** 2;
  out.wet = (0.1 + 0.5 * u + 0.35 * s.muffle) * (1 - 0.45 * snow);
  return out;
}

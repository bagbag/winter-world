import * as THREE from 'three';
import { lerp } from '../core/math.ts';
import type { World } from '../sim/world.ts';

type V = readonly [number, number, number];
export type Shot = {
  id: string; dur: number;
  /** Gewicht nach Lage der Dinge; 0 = gerade nicht drehen, ab 30 unterbricht es den Film */
  want: (w: World) => number;
  frame: (u: number, w: World, pos: THREE.Vector3, look: THREE.Vector3) => void;
  /** Kamera darf unter Dächern und Bäumen bleiben */
  free?: boolean; ap?: number;
  /** Ist die Hauptfigur noch im Bild? Sonst endet die Einstellung früher. */
  alive?: (w: World) => boolean;
};
const mix = (out: THREE.Vector3, a: V, b: V, t: number) => out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
/** Kamera fährt von a nach b, der Blick von la nach lb. */
export const dolly = (id: string, dur: number, a: V, b: V, la: V, lb: V, want: Shot['want'], extra: Partial<Shot> = {}): Shot => ({
  id, dur, want, ...extra,
  frame: (u, _, p, l) => {
    const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    mix(p, a, b, e);
    mix(l, la, lb, e);
  },
});
/** Kamera kreist im Abstand r um c, Höhe von h0 nach h1, Winkel von a0 nach a1. */
export const orbit = (id: string, dur: number, c: V, r: number, h0: number, h1: number, a0: number, a1: number, want: Shot['want'], extra: Partial<Shot> = {}): Shot => ({
  id, dur, want, ...extra,
  frame: (u, _, p, l) => {
    const a = lerp(a0, a1, u);
    p.set(c[0] + Math.sin(a) * r, c[1] + lerp(h0, h1, u), c[2] + Math.cos(a) * r);
    l.set(...c);
  },
});
/** Uhrzeit zwischen a und b, auch über Mitternacht */
export const between = (w: World, a: number, b: number): boolean => (a < b ? w.hour >= a && w.hour < b : w.hour >= a || w.hour < b);

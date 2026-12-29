/** Mehreres zugleich ins Bild nehmen: Dafür findet die Kamera Richtung, Neigung und Abstand selbst. */
import { TAU, clamp, short } from '../../core/math.ts';
import type { View } from './arc.ts';
import type { Sight, Solid } from './sight.ts';
import type { Point } from './subjects.ts';

/** Halbe Bildhöhe je Einheit Abstand und Seitenverhältnis */
export type Linse = { readonly half: number; readonly aspect: number };
export type Richtung = { readonly yaw: number; readonly pitch: number };
/** Was ins Bild soll und was man davon sehen muss. `eigen`: Dieser Körper gehört dazu und verdeckt es nicht (`Solid.of`). */
export type Motiv = {
  /** Alles dazwischen liegt im Bild. */ readonly rand: readonly Point[];
  /** Was gleich noch dazukommt: Danach sucht sie sich ihren Platz, damit sie sich dafür nicht mehr drehen muss. */ readonly bald: readonly Point[];
  /** Das hier soll frei sein, das Wichtigste zuerst. */ readonly frei: readonly (Point & { readonly eigen?: string })[];
  /** Um wen es geht. Wechselt er, fliegt die Kamera hinüber. */ readonly wer: object;
  /** Was hier im Weg sein kann und die Kamera sonst nicht kennt */ readonly davor: () => Iterable<Solid>;
  /** Die Hauptfigur und wohin sie schaut: Man will ihr Gesicht sehen, und sie soll groß sein. */ readonly held: Point & { readonly heading: number };
};
/** So viel vom Bild bleibt bis zum Rand. */
const VOLL = 0.86;
/** Zur Wahl stehende Neigungen */
const NEIGT = [-0.36, -0.26, -0.16, -0.05, 0.1, 0.28, 0.46, 0.66] as const, RINGSUM = 24;

/** Der nächste Blick aus dieser Richtung, in den alles hineinpasst */
export function fasst(rand: readonly Point[], { yaw, pitch }: Richtung, { half, aspect }: Linse): View {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), hoch = half * VOLL, quer = hoch * aspect;
  let l = Infinity, r = -Infinity, u = Infinity, o = -Infinity, tief = 0;
  for (const { x, y, z } of rand) {
    // Rechts, oben und auf die Kamera zu. Mit dem Abstand wächst, was hineinpasst: Das Äußerste an jeder Seite entscheidet.
    const a = x * cy - z * sy, b = y * cp - (x * sy + z * cy) * sp, t = (x * sy + z * cy) * cp + y * sp;
    l = Math.min(l, a - t * quer), r = Math.max(r, a + t * quer), u = Math.min(u, b - t * hoch), o = Math.max(o, b + t * hoch);
    tief += t / rand.length;
  }
  const auge = Math.max((r - l) / (2 * quer), (o - u) / (2 * hoch)), a = (l + r) / 2, b = (u + o) / 2;
  return { x: a * cy - b * sp * sy + tief * cp * sy, y: b * cp + tief * sp, z: -a * sy - b * sp * cy + tief * cp * cy, yaw, pitch, dist: auge - tief };
}
/** Wie viel vom Motiv man so sieht, 0 bis 1 */
export function sichtbar(s: Sight, m: Motiv, v: View): number {
  const c = Math.cos(v.pitch) * v.dist, x = v.x + Math.sin(v.yaw) * c, y = v.y + Math.sin(v.pitch) * v.dist, z = v.z + Math.cos(v.yaw) * c;
  if (s.crowded(x, y, z, 0.6, 1)) return 0;
  let n = 0, alle = 0;
  m.frei.forEach((q, i) => {
    const wert = 1 / (i + 1);
    alle += wert;
    if (s.clear(x, y, z, q.x, q.y, q.z, q.eigen, 0.985)) n += wert;
  });
  return n / alle;
}
/** Wie viel vom Bild offen ist. Was der Kamera dicht vor der Nase steht, macht aus jedem Bild ein halbes. */
function offen(s: Sight, v: View, { half, aspect }: Linse): number {
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), k = v.dist * half;
  let n = 0;
  for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) for (const o of [-0.75, -0.3, 0.2, 0.7]) {
    const a = u * k * aspect, b = o * k;
    if (s.clear(v.x + sy * cp * v.dist, v.y + sp * v.dist, v.z + cy * cp * v.dist, v.x + a * cy - b * sp * sy, v.y + b * cp, v.z - a * sy - b * sp * cy, undefined, 0.7)) n++;
  }
  return n / 20;
}
/** Wie schön es von hier aussieht, jetzt und gleich: frei, groß und mit Gesicht */
function güte(s: Sight, m: Motiv, r: Richtung, linse: Linse): number {
  const v = fasst(m.bald, r, linse), jetzt = fasst(m.rand, r, linse), { half } = linse, { held: h } = m, cp = Math.cos(v.pitch), tief = v.dist - ((h.x - v.x) * Math.sin(v.yaw) * cp + (h.y - v.y) * Math.sin(v.pitch) + (h.z - v.z) * Math.cos(v.yaw) * cp);
  return 2 * sichtbar(s, m, v) + 0.45 * (offen(s, v, linse) + offen(s, jetzt, linse)) + Math.min(1.8, (8 * cp) / (half * tief)) + 0.12 * Math.min(0.6, Math.cos(v.yaw - h.heading));
}
/** Von überall ringsum die schönste Richtung. `jetzt`: Von hier aus zählt jeder Schwenk als Nachteil. */
export function schönste(s: Sight, m: Motiv, linse: Linse, jetzt: Richtung | null): Richtung {
  let best = -Infinity, aus: Richtung = jetzt ?? { yaw: 0, pitch: 0.46 };
  for (const pitch of NEIGT) for (let i = 0; i < RINGSUM; i++) {
    const yaw = (jetzt?.yaw ?? 0) + (i * TAU) / RINGSUM, n = güte(s, m, { yaw, pitch }, linse) - (jetzt ? Math.abs(short(yaw - jetzt.yaw)) * 0.16 : 0);
    if (n > best) (best = n), (aus = { yaw, pitch });
  }
  return aus;
}
/** Ein Stück Weg zu dieser Richtung, höchstens so schnell */
export const wendet = (von: Richtung, zu: Richtung, dt: number): Richtung => ({ yaw: von.yaw + clamp(short(zu.yaw - von.yaw) * 1.3, -0.75, 0.75) * dt, pitch: von.pitch + clamp((zu.pitch - von.pitch) * 1.3, -0.4, 0.4) * dt });

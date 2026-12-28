import { clamp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Spot } from '../contract.ts';
import { SNOWMAN, heightAt } from '../world/layout.ts';
import type { World } from './world.ts';

/*
 * Der Schneemann und sein Hut. Trifft ihn ein Schneeball, macht der Hut ein Kunststück und kommt immer zurück.
 * Nichts davon wird gespeichert, und ohne Treffer geschieht nichts.
 */
/** Dauer der Kunststücke in Sekunden, reihum: hüpft, fliegt und dreht sich, rutscht über die Augen, turnt auf dem Zweig, ist ganz weg */
const DAUER = [1.1, 2.1, 2.6, 2.9, 3.6] as const;
type Stand = { /** Kunststücke bisher */ nr: number; /** Beginn des letzten */ seit: number; /** Letzter Treffer, auch mitten im Kunststück */ stoß: number; gruß: number };
const buch = perWorld('schneemann', (): Stand => ({ nr: 0, seit: -Infinity, stoß: -Infinity, gruß: -Infinity }));

/** Wie groß er gerade ist; ein Modellmaß. Die Kinder bauen weiter, die Sonne nimmt etwas weg. */
export const größe = (w: World): number => 0.35 + w.people.snowman * 2.3;
/** Mitte seines Fußes */
export const fuß = (w: World): Spot => ({ x: SNOWMAN[0], y: heightAt(...SNOWMAN) - 0.08 * größe(w), z: SNOWMAN[1] });
/** Seine drei Kugeln und der Hut, von unten: Höhe und Halbmesser in seinem Maß */
export const KUGELN = [[0.5, 0.62], [1.3, 0.45], [1.93, 0.32], [2.38, 0.24]] as const;

/** Liegt diese Stelle an ihm? */
export function trifft(w: World, at: Spot): boolean {
  const f = fuß(w), k = größe(w);
  return KUGELN.some(([y, r]) => Math.hypot(at.x - f.x, at.y - f.y - y * k, at.z - f.z) < (r + 0.12) * k);
}
/** Ein Schneeball ist angekommen. Fliegt der Hut gerade, wackelt der Schneemann nur. Rückgabe: das wievielte Kunststück beginnt, sonst 0. */
export function triff(w: World): number {
  const s = buch(w);
  s.stoß = w.time;
  if (w.time - s.seit < DAUER[(s.nr - 1 + DAUER.length) % DAUER.length]!) return 0;
  s.seit = w.time;
  s.nr++;
  w.emit('schneemann', s.nr);
  return s.nr;
}
/** Lüftet kurz den Hut. */
export function grüßt(w: World): void {
  const s = buch(w);
  if (w.time - Math.max(s.stoß, s.seit) > 4) s.gruß = w.time;
}

/** Wo der Hut gerade ist, gegen seinen Platz auf dem Kopf und in seinem Maß; `wackelt`: Neigung des ganzen Schneemanns */
export type Hut = { readonly x: number; readonly y: number; readonly z: number; readonly rx: number; readonly ry: number; readonly rz: number; readonly wackelt: number };
const fenster = (t: number, ab: number, bis: number, weich: number): number => smooth(ab, ab + weich, t) * (1 - smooth(bis - weich, bis, t));
/** `ruhig`: Bei weniger Bewegung hebt er sich nur ein wenig. */
export function hut(w: World, ruhig = false): Hut {
  const s = buch(w), t = Math.min(60, w.time - s.seit), i = (s.nr - 1 + DAUER.length) % DAUER.length, d = DAUER[i]!, u = clamp(t / d), g = fenster(w.time - s.gruß, 0, 1.5, 0.45);
  const dt = Math.min(60, w.time - s.stoß), wackelt = Math.sin(dt * 15) * 0.06 * Math.exp(-dt * 3.2);
  const aus = { x: 0.16 * g, y: 0.28 * g, z: 0, rx: 0, ry: 0, rz: -0.35 * g, wackelt: dt < 3 ? wackelt * (ruhig ? 0.3 : 1) : 0 };
  if (u >= 1 || !s.nr) return aus;
  const bogen = 4 * u * (1 - u);
  if (ruhig) return { ...aus, y: 0.14 * bogen, rz: 0.16 * bogen };
  switch (i) {
    case 0: {
      const v = clamp(t / 0.62), hopp = 4 * v * (1 - v) * 0.7 + (t > 0.62 ? Math.abs(Math.sin((t - 0.62) * 9.8)) * 0.09 * (1 - smooth(0.62, 1.1, t)) : 0);
      return { ...aus, y: hopp, rz: 0.5 * Math.sin(v * Math.PI) - 0.12 * fenster(t, 0.55, 1.1, 0.2) };
    }
    case 1:
      return { ...aus, y: 1.35 * bogen, x: 0.35 * Math.sin(u * Math.PI * 2), ry: Math.PI * 8 * smooth(0, 1, u), rz: 0.5 * bogen };
    case 2: {
      const zu = fenster(t, 0.05, 2.6, 0.35), ruck = 0.05 * Math.sin(t * 17) * fenster(t, 1.2, 2.1, 0.2);
      return { ...aus, y: -0.1 * zu + 0.35 * fenster(t, 2.15, 2.6, 0.2), z: 0.17 * zu, rx: 0.42 * zu, rz: ruck };
    }
    case 3: {
      // Vom Kopf auf den Zweig, dort eine Pirouette, und mit einem Satz zurück
      const drauf = fenster(t, 0, 2.9, 0.7), satz = Math.sin(clamp(t / 0.7) * Math.PI) + Math.sin(clamp((t - 2.2) / 0.7) * Math.PI);
      return { ...aus, x: 0.86 * drauf, y: -0.32 * drauf + 0.6 * satz, z: 0.12 * drauf, ry: Math.PI * 6 * smooth(0.6, 2.3, t), rz: -0.22 * drauf };
    }
    default: {
      // Hinauf, weg, und nach einer Pause fällt er aus dem Himmel genau wieder auf den Kopf
      const weg = t < 1.8 ? smooth(0, 0.9, t) : 1 - clamp((t - 2.1) / 1.05) ** 2, platsch = t > 3.15 ? Math.sin(((t - 3.15) / 0.45) * Math.PI) * 0.12 : 0;
      return { ...aus, y: 9 * Math.max(0, weg) - platsch, ry: t * 7 * (1 - smooth(2.9, 3.15, t)), rz: 0.3 * Math.sin(t * 5) * (1 - smooth(2.8, 3.1, t)) };
    }
  }
}

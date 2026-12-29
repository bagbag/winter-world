/** Arbeitsplätze der Bläserei: Lage und Ablauf. Simulation und Modell lesen beide hier, deshalb ohne three. */
import { lerp } from '../../../core/math.ts';
import type { V3 } from '../../model.ts';

/** Perle steht am Drehpunkt der Pfeife, er liegt auf der Höhe ihres Mundes. Nach −z zeigt sie in den Ofen, nach +x bläst sie. */
export const PIVOT: V3 = [-2.7, 1.09, 2.55];
/** Drehteller auf dem Malertisch, davor der Hocker: Mitte und Höhe des Kissens */
export const DISH: V3 = [3.25, 1.0, 1.75], STOOL: V3 = [DISH[0] + 0.25, 0.72, DISH[2] + 1.12];
export const BLOWN = 0.6;
/** Sekunden für eine Kugel an der Pfeife und für eine Bemalung */
export const GANG = 40, PINSEL = 45;
/** Höhe der Stehleiter, auf der die Laternen geputzt werden */
export const LEITER = 1.4;

const step = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Eine Kugel vom Posten bis zum kalten Glas. */
export function blasgang(p: number): { turn: number; r: number; heat: number; long: number; drop: number } {
  const puff = step(0.26, 0.64, p), atem = p > 0.26 && p < 0.64 ? 0.018 * Math.sin((p - 0.26) * Math.PI * 2 / 0.076) : 0;
  return {
    turn: (1 - step(0.13, 0.25, p)) * (Math.PI / 2),
    r: lerp(0.06, 0.15, step(0, 0.1, p)) + (BLOWN - 0.15) * puff + atem,
    heat: 1 - 0.45 * step(0.2, 0.64, p) - 0.55 * step(0.64, 0.9, p),
    long: 0.45 * (1 - puff),
    drop: step(0.92, 0.98, p),
  };
}

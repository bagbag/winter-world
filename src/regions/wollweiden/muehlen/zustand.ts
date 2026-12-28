import { clamp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { NACHHALL, seitMäh } from '../land/miene.ts';

/** Was die Ansicht der Mühlen wissen muss. Alles kommt aus der Simulation. */
export type MuehlenState = {
  /** Stetig wachsender Drehwinkel von Ritsch, Ratsch und Rutsch */
  readonly turn: readonly [ritsch: number, ratsch: number, rutsch: number];
  /** Wind 0…1 wie `Weather.wind` */
  readonly wind: number;
  /** Mehlvorrat in den Mühlen 0…1 */
  readonly stock: number;
  /** Säcke am Mehlsteg 0…1 */
  readonly pier: number;
  /** 0 oben … 1 unten: Sack auf Rutschs Rundrutsche und auf der Rutsche am Steg; außerhalb davon ist keiner unterwegs */
  readonly slide: number;
  readonly load: number;
  /** Krumes gesammelte Zettel 0…6 (G12) */
  readonly notes: number;
  /** Wanda hat mit dem Finger im Mehl geantwortet (G12) */
  readonly answer: boolean;
  /** Sturm hat den langen Schal um Ritsch gewickelt (G2) */
  readonly scarf: boolean;
  /** Laterne am Steg: sie wartet auch (G12, Zustand 2) */
  readonly waiting: boolean;
};
export const RUHE: MuehlenState = { turn: [0, 0, 0], wind: 0.15, stock: 0.6, pier: 0.5, slide: -1, load: -1, notes: 0, answer: false, scarf: false, waiting: false };

/** Eigenes Tempo je Mühle in rad je Sekunde bei klarem Wetter: hastig, gleichmäßig, träge. */
const PACE = [1.15, 0.62, 0.34] as const, STORM = [6.2, 3.6, 2] as const;
/** Drehtempo aus dem Wind. Unter 0,12 steht alles, ab 0,15 (klar) läuft es gemächlich. */
export function pace(wind: number): [number, number, number] {
  const go = smooth(0.12, 0.15, wind), k = clamp((wind - 0.15) / 0.85);
  return PACE.map((p, i) => go * (p + (STORM[i]! - p) * k)) as [number, number, number];
}
/** Mäht der hohe Hügel, macht das Wind: Er erreicht erst Ritsch, dann Ratsch, dann Rutsch. Ein Mäh lang gibt es Sturm. */
const BÖE = [1.1, 1.8, 2.5] as const;
/** Drehtempo aller drei gerade jetzt, für Bild und Ton */
export function tempo(w: World): [number, number, number] {
  const mähs = seitMäh(w), v = pace(w.weather.wind);
  return v.map((p, i) => {
    const böe = Math.max(...mähs.map((t) => (t > NACHHALL ? 0 : smooth(0, 0.9, t - BÖE[i]!) * (1 - smooth(1.6, NACHHALL - BÖE[2], t - BÖE[i]!)))));
    return p + Math.max(0, STORM[i]! - p) * böe;
  }) as [number, number, number];
}
/** Ein Simulationsschritt. Die Winkel wachsen nur, so bleiben auch die Übersetzungen der Mahlsteine stetig. */
export const advance = (turn: readonly [number, number, number], v: readonly [number, number, number], dt: number): [number, number, number] => [turn[0] + v[0] * dt, turn[1] + v[1] * dt, turn[2] + v[2] * dt];
/** Welche der `n` Füllstufen zu sehen ist: 0 leer … n voll */
export const level = (v: number, n: number): number => (v <= 0.02 ? 0 : Math.max(1, Math.round(clamp(v) * n)));

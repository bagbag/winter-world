import { wirkt, type Lage } from '../../../sim/griffe.ts';
import { TAU, angleDamp, approach, damp, smooth } from '../../../core/math.ts';
import type { Weather, WeatherKind } from '../../../sim/weather.ts';

/** Die Karten liegen in dieser Reihenfolge am Ring der Tafeln. */
export const KARTEN = ['klar', 'wolken', 'schnee', 'sturm', 'nebel', 'egal'] as const satisfies readonly (WeatherKind | 'egal')[];
export type Karte = (typeof KARTEN)[number];

export type WetteramtState = {
  /** Laufzeit in Sekunden */
  readonly t: number;
  /** Winkel des Windmessers und des Hahns; der Schnabel zeigt bei 0 nach +x */
  readonly loeffel: number;
  readonly hahn: number;
  /** 0 Sturm … 1 schön */
  readonly druck: number;
  /** −1 der Herr mit Schirm ist draußen … 1 die Dame */
  readonly paar: number;
  /** Lage im Kartenstapel; zwischen zwei ganzen Zahlen klappt eine Karte um */
  readonly jetzt: number;
  readonly nachher: number;
  readonly kurbel: number;
  /** 0 bis 1: so viel fällt unten aus dem Sieb */
  readonly riesel: number;
  /** 0 eingeholt … 1 oben, und Neigung im Wind */
  readonly ballon: number;
  readonly neigung: number;
  /** G8: 1 = Barometer zur Wand gedreht */
  readonly abgewandt: number;
  readonly koffer: boolean;
};

/** Was ein Kind am Wetterhäuschen auslöst, nur für das Auge. Nach fünf Sekunden zeigt alles wieder das wirkliche Wetter. */
export function getippt(s: WetteramtState, { tipps }: Lage, jetzt: number, ruhig: boolean): WetteramtState {
  const q = tipps.at(-1);
  if (!q) return s;
  const t = jetzt - q.zeit, da = 1 - smooth(4.2, 5.6, t), klemmt = q.nr % 3 === 0;
  // 1 steht wie das Wetter, −1 vertauscht, 0 beide halb draußen. Jeder Tipp geht von dort weiter, wo der vorige gerade war.
  const seite = tipps.reduce((von, p, i) => von + ((p.nr % 3 ? (p.nr % 3 === 1 ? -1 : 1) : 0) - von) * smooth(0, 0.5, (tipps[i + 1]?.zeit ?? jetzt) - p.zeit), 1);
  const ruck = klemmt ? (ruhig ? 0.12 : 0.4) * Math.sin(t * 16) * smooth(0.4, 0.6, t) * (0.4 + 0.6 * Math.sin(t * 2.4) ** 2) : 0;
  // Beim zweiten Mal laufen die Karten einmal bis zum Ende durch und zurück.
  const blättert = wirkt(tipps.filter((p) => p.nr % 3 === 2), jetzt, (z) => smooth(0.2, 2, z) - smooth(2.8, 4.8, z));
  const ziel = ruhig ? s.nachher + (s.nachher < KARTEN.length - 1.5 ? 1 : -1) : s.nachher < 3 ? KARTEN.length - 1 : 0;
  return { ...s, paar: s.paar * (1 - da) + (s.paar * seite + ruck) * da, nachher: s.nachher + (ziel - s.nachher) * blättert };
}
export const RUHE: WetteramtState = { t: 0, loeffel: 0, hahn: Math.PI, druck: 1, paar: 1, jetzt: 0, nachher: 2, kurbel: 0, riesel: 0.25, ballon: 1, neigung: 0.06, abgewandt: 0, koffer: true };

export type WetteramtInput = {
  /** Karte auf der Tafel „Nachher“ */
  readonly vorhersage: Karte;
  /** Siebeck steht an der Kurbel und räumt das Sieb. Das ändert kein Wetter, es fällt nur durch, was oben liegt. */
  readonly kurbelt: boolean;
  /** G8 ab Zustand 1 */
  readonly gekraenkt: boolean;
  /** G8 Zustand 2 */
  readonly fort: boolean;
};

/** Unter dieser Bewölkung ist die Dame draußen. */
export const HEITER = 0.35;
/** Ein Schritt weiter. Zeigt das wirkliche Wetter und beeinflusst es nie. */
export function advance(s: WetteramtState, w: Pick<Weather, 'kind' | 'wind' | 'cloud' | 'snowfall'>, i: WetteramtInput, dt: number): WetteramtState {
  const t = s.t + dt;
  return {
    t,
    loeffel: (s.loeffel + dt * w.wind * 7) % TAU,
    // Der Wind weht nach +x, der Hahn schaut ihm entgegen.
    hahn: angleDamp(s.hahn, Math.PI + Math.sin(t * 0.21) * 0.3 + Math.sin(t * 1.7) * 0.3 * w.wind, 1.2, dt),
    druck: damp(s.druck, 1 - w.cloud * 0.5 - w.snowfall * 0.25 - Math.max(0, w.wind - 0.3) * 0.3, 0.5, dt),
    paar: damp(s.paar, w.cloud < HEITER ? 1 : -1, 0.8, dt),
    jetzt: approach(s.jetzt, KARTEN.indexOf(w.kind), dt * 0.9),
    nachher: approach(s.nachher, KARTEN.indexOf(i.gekraenkt ? 'egal' : i.vorhersage), dt * 0.9),
    kurbel: (s.kurbel + (i.kurbelt ? dt * 2.6 : 0)) % TAU,
    riesel: damp(s.riesel, i.kurbelt ? 1 : Math.max(0.25, w.snowfall), 1.5, dt),
    ballon: approach(s.ballon, w.wind > 0.55 ? 0 : 1, dt * 0.05),
    neigung: damp(s.neigung, w.wind * 0.45, 0.4, dt),
    abgewandt: damp(s.abgewandt, i.gekraenkt ? 1 : 0, 1.5, dt),
    koffer: !i.fort,
  };
}

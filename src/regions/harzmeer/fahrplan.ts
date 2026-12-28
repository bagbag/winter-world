import { clamp } from '../../core/math.ts';
import { Path, pose, spline, type XZ } from '../../core/path.ts';
import { SEA } from '../../world/table/shapes.ts';
import type { Lage } from '../gleiten.ts';

/** Die Fähre: ein Umlauf über Leuchtturminsel und Vorläufig, zurück durch den weiten Westen. Wo sie ist, folgt allein aus der Uhr. */
export type Halt = 'hafen' | 'insel' | 'vorlaeufig';
type Teil = { readonly weg: Path; /** Fährt mit dem Heck voran */ readonly rueck: boolean };
const teil = (rueck: boolean, ...punkte: XZ[]): Teil => ({ weg: new Path(spline(punkte)), rueck });
/** Liegeplätze: Mitte des Boots, Bug immer nach +x */
export const LIEGT: Readonly<Record<Halt, XZ>> = { hafen: [8, 88.35], insel: [126, 176], vorlaeufig: [178.7, 164.95] };
const { hafen, insel, vorlaeufig } = LIEGT;
const STRECKEN: readonly { readonly nach: Halt; readonly teile: readonly Teil[] }[] = [
  // Um das Imbissfloß herum, zwischen zwei Brückenbeinen hindurch
  { nach: 'insel', teile: [teil(false, hafen, [11.5, 88.5], [15, 91], [18, 96.5], [24, 108], [34, 130], [39.5, 145], [41.5, 157], [50, 170], [68, 175.5], [95, 176], [116, 176], insel)] },
  { nach: 'vorlaeufig', teile: [teil(false, insel, [136, 176], [150, 173], [161, 167.5], [169, 165.2], [174, 164.95], [176.5, 164.95], vorlaeufig)] },
  // Am Steg ist kein Platz zum Wenden: rückwärts hinaus, dann im Bogen unter die Brücke
  { nach: 'hafen', teile: [
    teil(true, vorlaeufig, [176.5, 164.95], [174, 164.95], [169, 164.2], [165, 162.2], [163.6, 160.8], [162.2, 159.4]),
    teil(false, [162.2, 159.4], [163.6, 160.8], [165, 162.4], [166.6, 167], [163.5, 172.5], [156.5, 174.5], [148.5, 170.5], [142.5, 161], [139.5, 149], [134, 136], [120, 122], [92, 108], [58, 102], [22, 101.8], [-2, 102.5], [-24, 104], [-38, 103.5], [-46, 98.5], [-45, 91.8], [-36, 88.6], [-14, 88.35], hafen),
  ] },
];
/** Abfahrten im Hafen. Fahrt in Einheiten je Sekunde, wie schnell sie darauf kommt, Aufenthalt in Sekunden */
export const ABFAHRTEN = [6.2, 15] as const;
const TEMPO = 5, SCHUB = 0.7, LIEGEZEIT = 13, STUNDE = 660 / 24;
/** Dauer eines Teils: anfahren, gleiten, auslaufen */
const dauer = (len: number): number => (len > (TEMPO * TEMPO) / SCHUB ? len / TEMPO + TEMPO / SCHUB : 2 * Math.sqrt(len / SCHUB));
function gefahren(len: number, t: number): { s: number; v: number } {
  const T = dauer(len), a = clamp(t, 0, T), b = Math.min(a, T - a), an = Math.min(TEMPO / SCHUB, T / 2), s = b < an ? (SCHUB * b * b) / 2 : (SCHUB * an * an) / 2 + TEMPO * (b - an);
  return { s: a < T / 2 ? s : len - s, v: SCHUB * Math.min(b, an) };
}
/** Der ganze Umlauf als Folge von Abschnitten in Sekunden nach der Abfahrt */
const PLAN = (() => {
  let um = 0;
  return STRECKEN.flatMap(({ nach, teile }, i) => {
    const fahrt = teile.map((q) => { const ab = um; um += dauer(q.weg.len); return { ...q, nach, ab, an: um }; });
    if (i < STRECKEN.length - 1) um += LIEGEZEIT;
    return fahrt;
  });
})();
/** Weltstunden für einen Umlauf */
export const UMLAUF = PLAN[PLAN.length - 1]!.an / STUNDE;
/** Wann sie auf einem der beiden Umläufe zu einem Halt ablegt und dort ankommt */
export function fahrt(umlauf: 0 | 1, nach: Halt): { readonly ab: number; readonly an: number } {
  const teile = PLAN.filter((q) => q.nach === nach), los = ABFAHRTEN[umlauf];
  return { ab: los + teile[0]!.ab / STUNDE, an: los + teile[teile.length - 1]!.an / STUNDE };
}
export type Stand = {
  readonly x: number; readonly z: number; readonly ry: number;
  /** Rückwärts negativ */ readonly tempo: number;
  /** Krümmung des gefahrenen Wegs, positiv, wenn ry wächst */ readonly bogen: number;
  /** Wo sie festliegt. null: unterwegs */ readonly halt: Halt | null;
  readonly nach: Halt;
};
const o = pose();
export function stand(hour: number): Stand {
  const ab = ABFAHRTEN.findLast((h) => hour >= h), t = ab === undefined ? Infinity : (hour - ab) * STUNDE, i = PLAN.findIndex((q) => t < q.an);
  if (i < 0) return { x: hafen[0], z: hafen[1], ry: Math.PI / 2, tempo: 0, bogen: 0, halt: 'hafen', nach: 'insel' };
  const q = PLAN[i]!, { s, v } = gefahren(q.weg.len, t - q.ab), wo = q.rueck ? Math.PI : 0;
  // Der Rumpf liegt als Sehne im Bogen, so dreht er ruhig.
  const ry = (at: number): number => { q.weg.at(Math.max(0, at - 1.5), o); const { x, z } = o; q.weg.at(Math.min(q.weg.len, at + 1.5), o); return Math.atan2(o.x - x, o.z - z) + wo; };
  const hier = ry(s), zurueck = Math.min(9, s), alt = ry(s - zurueck);
  q.weg.at(s, o);
  return {
    x: o.x, z: o.z, ry: hier, tempo: q.rueck ? -v : v, nach: q.nach, halt: t < q.ab ? PLAN[i - 1]!.nach : null,
    bogen: zurueck > 1 ? Math.atan2(Math.sin(hier - alt), Math.cos(hier - alt)) / zurueck : 0,
  };
}

/** Höhe auf der Dünung. Bild und Leute lesen hier dieselbe Stelle. */
export const wippt = (time: number, wind: number): number => SEA.level + 0.03 * Math.sin(time * 0.9) * (1 + wind);
/** Platz im Boot: rechts, hoch, zum Bug; `ry` dreht gegenüber dem Bug */
export type Platz = { readonly at: readonly [x: number, y: number, z: number]; readonly ry: number };
export function imBoot(w: { readonly hour: number; readonly time: number; readonly weather: { readonly wind: number } }, { at: [u, y, v], ry }: Platz): Lage {
  const f = stand(w.hour), c = Math.cos(f.ry), s = Math.sin(f.ry);
  return { x: f.x + u * c + v * s, y: wippt(w.time, w.weather.wind) + y, z: f.z - u * s + v * c, ry: f.ry + ry };
}
/** Nächster Halt der Uhr nach, solange sie dort noch liegt, sonst null */
export const liegt = (hour: number): Halt | null => stand(hour).halt;

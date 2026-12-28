import { clamp } from '../../core/math.ts';
import { Path, pose, spline, type XZ } from '../../core/path.ts';
import { SEA } from '../../world/table/shapes.ts';
import type { Lage } from '../gleiten.ts';

/** Weltstunde in Sekunden wie in sim/visit.ts. Von dort geholt, schlösse sich ein Kreis: Die Simulation liest die Maße des Hafens. */
const HOUR = 660 / 24;

/** Ein Boot nach Fahrplan. Wo es ist, folgt allein aus der Uhr. */
export type Teil = { readonly weg: Path; /** Fährt mit dem Heck voran */ readonly rueck: boolean };
export const teil = (rueck: boolean, ...punkte: XZ[]): Teil => ({ weg: new Path(spline(punkte)), rueck });
export type Kurs<H extends string> = {
  /** Heimathafen, Bug dort nach +x */ readonly daheim: H; readonly platz: XZ;
  readonly strecken: readonly { readonly nach: H; readonly teile: readonly Teil[] }[];
  readonly abfahrten: readonly number[];
  /** Fahrt in Einheiten je Sekunde, wie schnell es darauf kommt, Aufenthalt in Sekunden */
  readonly tempo: number; readonly schub: number; readonly liegezeit: number;
  /** Fährt in dieser Welt gerade etwas anderes, etwa für den Film. null: nach Plan */ readonly umweg?: (w: Uhr) => Stand<H> | null;
};
export type Stand<H extends string> = {
  readonly x: number; readonly z: number; readonly ry: number;
  /** Rückwärts negativ */ readonly tempo: number;
  /** Krümmung des gefahrenen Wegs, positiv, wenn ry wächst */ readonly bogen: number;
  /** Wo es festliegt. null: unterwegs */ readonly halt: H | null;
  readonly nach: H;
};
/** Platz im Boot: rechts, hoch, zum Bug; `ry` dreht gegenüber dem Bug */
export type Platz = { readonly at: readonly [x: number, y: number, z: number]; readonly ry: number };
type Uhr = { readonly hour: number; readonly time: number; readonly weather: { readonly wind: number } };
export type Linie<H extends string> = {
  readonly daheim: H; readonly abfahrten: readonly number[];
  /** Weltstunden für einen Umlauf */ readonly umlauf: number;
  readonly stand: (hour: number) => Stand<H>;
  /** Wo es in dieser Welt wirklich ist. Bild und Leute lesen hier. */ readonly wo: (w: Uhr) => Stand<H>;
  /** Wann es auf einem Umlauf zu einem Halt ablegt und dort ankommt */
  readonly fahrt: (umlauf: number, nach: H) => { readonly ab: number; readonly an: number };
  readonly imBoot: (w: Uhr, platz: Platz) => Lage;
};

/** Höhe auf der Dünung. Bild und Leute lesen hier dieselbe Stelle. */
export const wippt = (time: number, wind: number): number => SEA.level + 0.03 * Math.sin(time * 0.9) * (1 + wind);

export function linie<H extends string>({ daheim, platz: [hx, hz], strecken, abfahrten, tempo, schub, liegezeit, umweg }: Kurs<H>): Linie<H> {
  /** Dauer eines Teils: anfahren, gleiten, auslaufen */
  const dauer = (len: number): number => (len > (tempo * tempo) / schub ? len / tempo + tempo / schub : 2 * Math.sqrt(len / schub));
  const gefahren = (len: number, t: number): { s: number; v: number } => {
    const T = dauer(len), a = clamp(t, 0, T), b = Math.min(a, T - a), an = Math.min(tempo / schub, T / 2), s = b < an ? (schub * b * b) / 2 : (schub * an * an) / 2 + tempo * (b - an);
    return { s: a < T / 2 ? s : len - s, v: schub * Math.min(b, an) };
  };
  // Der ganze Umlauf als Folge von Abschnitten in Sekunden nach der Abfahrt
  let um = 0;
  const plan = strecken.flatMap(({ nach, teile }, i) => {
    const fahrt = teile.map((q) => { const ab = um; um += dauer(q.weg.len); return { ...q, nach, ab, an: um }; });
    if (i < strecken.length - 1) um += liegezeit;
    return fahrt;
  });
  const umlauf = plan[plan.length - 1]!.an / HOUR, o = pose();
  const stand = (hour: number): Stand<H> => {
    const ab = abfahrten.findLast((h) => hour >= h), t = ab === undefined ? Infinity : (hour - ab) * HOUR, i = plan.findIndex((q) => t < q.an);
    if (i < 0) return { x: hx, z: hz, ry: Math.PI / 2, tempo: 0, bogen: 0, halt: daheim, nach: strecken[0]!.nach };
    const q = plan[i]!, { s, v } = gefahren(q.weg.len, t - q.ab), wo = q.rueck ? Math.PI : 0;
    // Der Rumpf liegt als Sehne im Bogen, so dreht er ruhig.
    const ry = (at: number): number => { q.weg.at(Math.max(0, at - 1.5), o); const { x, z } = o; q.weg.at(Math.min(q.weg.len, at + 1.5), o); return Math.atan2(o.x - x, o.z - z) + wo; };
    const hier = ry(s), zurueck = Math.min(9, s), alt = ry(s - zurueck);
    q.weg.at(s, o);
    return {
      x: o.x, z: o.z, ry: hier, tempo: q.rueck ? -v : v, nach: q.nach, halt: t < q.ab ? plan[i - 1]!.nach : null,
      bogen: zurueck > 1 ? Math.atan2(Math.sin(hier - alt), Math.cos(hier - alt)) / zurueck : 0,
    };
  };
  const wo = (w: Uhr): Stand<H> => umweg?.(w) ?? stand(w.hour);
  return {
    daheim, abfahrten, umlauf, stand, wo,
    fahrt: (nr, nach) => {
      const teile = plan.filter((q) => q.nach === nach), los = abfahrten[nr]!;
      return { ab: los + teile[0]!.ab / HOUR, an: los + teile[teile.length - 1]!.an / HOUR };
    },
    imBoot: (w, { at: [u, y, v], ry }) => {
      const f = wo(w), c = Math.cos(f.ry), s = Math.sin(f.ry);
      return { x: f.x + u * c + v * s, y: wippt(w.time, w.weather.wind) + y, z: f.z - u * s + v * c, ry: f.ry + ry };
    },
  };
}

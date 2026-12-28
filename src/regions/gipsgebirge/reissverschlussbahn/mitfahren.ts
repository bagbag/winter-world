import type { People, Person, Pose } from '../../../sim/people.ts';
import type { Script } from '../../../sim/visit.ts';
import { gleite, setze, type Lage } from '../../gleiten.ts';
import { abfahrt, stand } from './fahrplan.ts';
import { gleis, type Seite } from './gleis.ts';
import { ABTEIL, AUSWEICHE, HALT, PUNKTE, STEIG } from './masse.ts';

/** Wo der Wagen und alle darin sind, allein aus der Uhr. Bild und Leute lesen hier dieselbe Stelle. */
const bahn = gleis(PUNKTE, AUSWEICHE), TAL = HALT.tal, BERG = bahn.len - HALT.vorBerg;
export type Station = 'tal' | 'berg';
export const schieber = (hour: number): { readonly at: number; readonly seite: Seite } => { const s = stand(hour); return { at: TAL + (BERG - TAL) * s.weg, seite: s.seite }; };
/** An welcher Station steht er? null heißt unterwegs. */
export const haelt = (hour: number): Station | null => { const s = stand(hour); return s.faehrt ? null : s.weg > 0.5 ? 'berg' : 'tal'; };

/** Platz im Wagen: Abteil und Stelle darin, wie `SITZE` und `FAHRERSTAND` in masse.ts. `ry` dreht gegenüber der Bergfahrt. */
export type Platz = { readonly abteil: 0 | 1 | 2; readonly at: readonly [x: number, y: number, z: number]; readonly ry: number };
export function imWagen(hour: number, { abteil, at: [u, y, v], ry }: Platz): Lage {
  const f = schieber(hour), o = bahn.ort(f.at + ABTEIL[abteil], f.seite), c = Math.cos(o.ry), s = Math.sin(o.ry);
  return { x: o.x + u * c + v * s, y: o.y + y, z: o.z - u * s + v * c, ry: o.ry + ry };
}
/** Stelle auf dem Bahnsteig neben einem Platz, `quer` ab Wagenmitte */
export function amSteig(ort: Station, { abteil, at: [, , v] }: Platz, quer = 2.1): Lage {
  const o = bahn.ort((ort === 'tal' ? TAL : BERG) + ABTEIL[abteil] + v, 1, -quer);
  return { x: o.x, y: o.y + STEIG, z: o.z, ry: o.ry + Math.PI / 2 };
}

/** Bleibt auf seinem Platz, bis `raus` gilt. Der Kern lässt niemanden schweben: `lift` geht immer zurück. */
export function* sitzen(P: People, p: Person, platz: Platz, pose: Pose, raus: (hour: number) => boolean): Script {
  try {
    while (!raus(P.w.hour)) {
      setze(P, p, imWagen(P.w.hour, platz), pose);
      p.heading = p.goal;
      yield;
    }
  } finally {
    p.pose = 'steh';
    p.lift = 0;
  }
}
/** Nach einem Zeitsprung beginnt ein Ablauf mittendrin, die Figur blendet gerade erst ein. Sonst steigt niemand in einen fahrenden Wagen. */
export const eingesetzt = (p: Person): boolean => p.alpha < 0.1;
/** Steigt ein, fährt mit und steigt an der nächsten Station aus. Der Wagen steht noch, oder die Figur wird nach einem Zeitsprung mitten in die Fahrt gesetzt. */
export function* mitfahren(P: People, p: Person, platz: Platz, pose: Pose, quer?: number): Script {
  const { w } = P;
  if (stand(w.hour).faehrt) p.alpha = 0;
  else {
    const s = imWagen(w.hour, platz), ab = abfahrt(w.hour)!;
    yield* gleite(P, p, [[s.x, s.y, s.z]], 1.4);
    yield* sitzen(P, p, platz, pose, (h) => h >= ab);
  }
  yield* sitzen(P, p, platz, pose, (h) => haelt(h) !== null);
  const s = amSteig(haelt(w.hour)!, platz, quer);
  yield* gleite(P, p, [[s.x, s.y, s.z]], 1.4);
}

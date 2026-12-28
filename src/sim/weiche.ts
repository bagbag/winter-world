import { smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Route } from './rail.ts';
import type { World } from './world.ts';

/*
 * Die Weiche am Bahnhof von Hand. Wohin der nächste Zug fährt, steht in `w.rail.route`; hier steht nur, wie der große Hebel sich dabei bewegt.
 * Die Züge gehen vor: Hat einer die Weiche schon für sich, klemmt der Hebel, bis er durch ist.
 */
/** Abschnitt der Weiche in `RailSim.zones` */
const ABZWEIG = 1;
/** Der große Stellhebel im Zwickel zwischen See- und Stadtgleis */
export const STELLHEBEL = { x: 48.7, z: 46.9 } as const;
/** −1 zum See, 1 zur Stadt */
const LAGE = { see: -1, stadt: 1 } as const;
const DAUER = 0.55;
/** So schräg steht er am Anschlag, in Bogenmaß */
export const NEIGUNG = 0.62;
const buch = perWorld('weiche', () => ({ nr: 0, von: 0, seit: -Infinity, klemmt: -Infinity }));

/** Wohin der nächste Zug abbiegt: wie von Hand gestellt, sonst nach seinem Fahrplan. Der nächste ist, wer auf der Strecke davor am weitesten ist. */
export function richtung(w: World, route: Route = w.rail.route): keyof typeof LAGE {
  if (route !== 'auto') return route;
  const t = w.rail.trains.filter((q) => q.edge === 'front').sort((a, b) => b.s - a.s)[0];
  return t && w.rail.nextEdge(t, 'front', route) === 'town' ? 'stadt' : 'see';
}
const REIHE: readonly Route[] = ['auto', 'see', 'stadt'];
/** Was ein Griff an den Hebel als Nächstes stellt: der Reihe nach, aber nie etwas, wobei der Hebel liegen bliebe. So sieht man jedes Mal, dass es gewirkt hat. */
export function nächste(w: World): Route {
  const i = REIHE.indexOf(w.rail.route), jetzt = richtung(w);
  return [1, 2].map((k) => REIHE[(i + k) % 3]!).find((r) => richtung(w, r) !== jetzt)!;
}
/** Darf man sie gerade stellen? */
export const frei = (w: World): boolean => !w.rail.holder(ABZWEIG);
export function stelle(w: World, route: Route): void {
  const b = buch(w), von = hebel(w).lage;
  Object.assign(b, { nr: b.nr + 1, von, seit: w.time });
  w.rail.route = route;
}
export function klemmt(w: World): void {
  buch(w).klemmt = w.time;
}
/** Wie der Hebel steht. `nr`: wie oft er schon gestellt wurde, `seit`: Sekunden danach, höchstens 60 */
export function hebel(w: World): { readonly lage: number; readonly nr: number; readonly seit: number } {
  const b = buch(w), nach = LAGE[richtung(w)], seit = Math.min(60, w.time - b.seit), k = smooth(0, DAUER, seit), ruck = Math.min(60, w.time - b.klemmt);
  // Am Anschlag federt er nach. Klemmt er, zittert er nur.
  const federt = seit > DAUER ? -0.16 * Math.sin((seit - DAUER) * 16) * Math.exp(-(seit - DAUER) * 5) * Math.sign(nach - b.von) : 0;
  return { lage: b.von + (nach - b.von) * k + federt + (ruck < 1 ? 0.1 * Math.sin(ruck * 34) * (1 - ruck) : 0), nr: b.nr, seit };
}
/** Wie die Weiche selbst liegen soll, solange kein Zug sie braucht: zur Stadt? */
export const liegt = (w: World): boolean => richtung(w) === 'stadt';

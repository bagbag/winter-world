import { lerp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import { GROUNDED } from './masse.ts';

/* Dienstzeiten am Hafen. Bild und Bewohner lesen dieselben, damit der Kran nur mit seiner Führerin fährt. Ohne three. */

const between = (h: number, a: number, b: number): boolean => h >= a && h < b;
/** Dienst des Hafenmeisters: Tor auf, Licht in der Stube */
export const onDuty = (w: World): boolean => between(w.hour, 6, 20);

/** Drehung (0 zeigt aufs Wasser), Ausladung ab Drehachse, Höhe des Hakens über dem Drehkranz */
export type CraneState = { readonly slew: number; readonly reach: number; readonly hook: number; readonly load: boolean };
/** Zwei Runden je Schicht. Jede endet dort, wo sie begann, also hängt in der Pause nichts in der Luft. */
export const SHIFTS = [[7, 12], [13.5, 18.5]] as const;
const TOUR = 2.5;
/** Weg der Last: Zeitpunkt, Drehung, Ausladung, Hakenhöhe. Vom linken Stellplatz übers Wasser zum rechten und zurück. */
const HIGH = 3, LEFT = -1.87, RIGHT = 1.74, NARROW = 4.35, WIDE = 6.6;
const ROUTE: readonly (readonly [t: number, slew: number, reach: number, hook: number])[] = [
  [0, LEFT, NARROW, GROUNDED], [0.08, LEFT, NARROW, GROUNDED], [0.17, LEFT, NARROW, HIGH], [0.29, 0, WIDE, HIGH], [0.35, 0, WIDE, HIGH], [0.46, RIGHT, NARROW, HIGH], [0.55, RIGHT, NARROW, GROUNDED],
  [0.66, RIGHT, NARROW, GROUNDED], [0.75, RIGHT, NARROW, HIGH], [0.88, LEFT, NARROW, HIGH], [0.97, LEFT, NARROW, GROUNDED], [1, LEFT, NARROW, GROUNDED],
];
/** So heißt der Arbeitsplatz im Führerhaus (life.ts). */
export const CRANE_JOB = 'harzmeer/hafen:kran';
/** Sitzt jemand im Führerhaus? */
const fährt = (p: Person): boolean => p.aim === CRANE_JOB && p.visible && p.pose === 'sitz';
/** Wer zuletzt fuhr. Meist sitzt sie noch da, und niemand muss alle durchsehen. */
const führerin = perWorld('harzmeer/hafen:führerin', (): { p: Person | undefined } => ({ p: undefined }));
const manned = (w: World): boolean => {
  const f = führerin(w);
  return !!(f.p && fährt(f.p)) || !!(f.p = w.people.list.find(fährt));
};
/** Ohne Führerin fährt er nicht: Kommt sie zu spät oder nach einem Sturm erst wieder, wartet er. */
export const craneRuns = (w: World): boolean => w.weather.kind !== 'sturm' && SHIFTS.some(([a, b]) => between(w.hour, a, b)) && manned(w);
/** Tempo, mit dem er aus der Ruhelage in die laufende Runde schwenkt und zurück, für `damp` */
export const SWING = 1.5;
/** Stand der Runde, 0 bis 1. Außer Betrieb 0: Die Last steht links. */
export function craneTime(w: World): number {
  const shift = craneRuns(w) ? SHIFTS.find(([a, b]) => between(w.hour, a, b)) : undefined;
  return shift ? ((w.hour - shift[0]) / TOUR) % 1 : 0;
}
export function craneAt(t: number): CraneState {
  const i = Math.max(1, ROUTE.findIndex((k) => k[0] >= t)), a = ROUTE[i - 1]!, b = ROUTE[i]!, u = smooth(a[0], b[0], t);
  return { slew: lerp(a[1], b[1], u), reach: lerp(a[2], b[2], u), hook: lerp(a[3], b[3], u), load: true };
}
/** Stellplatz der Last, wenn sie aufsetzt, von der Drehachse aus */
export const drop = (side: 'links' | 'rechts'): readonly [x: number, z: number] => {
  const a = side === 'links' ? LEFT : RIGHT;
  return [Math.sin(a) * NARROW, Math.cos(a) * NARROW];
};
/** Was die Last für den Mann am Stellplatz gerade tut */
export function loadAt(side: 'links' | 'rechts', t: number): 'unten' | 'kommt' | 'fort' {
  if (side === 'links') return t >= 0.97 || t < 0.09 ? 'unten' : t >= 0.86 ? 'kommt' : 'fort';
  return t >= 0.55 && t < 0.67 ? 'unten' : t >= 0.42 && t < 0.55 ? 'kommt' : 'fort';
}

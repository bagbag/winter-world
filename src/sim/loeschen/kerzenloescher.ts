import { lerp, smooth } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { hölzer } from '../../world/wald.ts';
import { kopf } from '../streichholz.ts';
import type { World } from '../world.ts';

/**
 * Das Dach der Feuerwache ist ein Kerzenlöscher. Brennt der ganze Wald, hebt er sich die letzte Flamme auf: Er fährt an seiner Schere hinüber,
 * stülpt sich über sie, wartet einen Augenblick und fährt wieder heim. Hier steht nur, wann er losfuhr und wo er deshalb gerade ist. Einmal
 * unterwegs, kommt er immer zurück, gleich was unten geschieht.
 */
/** Sekunden nach dem Losfahren: Er schwebt über ihr, saust hinab, sitzt, hebt sich, ist wieder daheim. */
const DA = 2.7, SAUST = 3.7;
export const SITZT = 4, HEBT = 6.6;
export const DAHEIM = 11.2;
/** Er ist fort, und der müde Funke hat gegähnt. */
export const WIEDER_LUFT = 10.2;
/** Rand des Dachs über dem Fuß des Turms, und so weit unter die Mitte des Kopfs stülpt er sich */
export const RAND = 12.5;
const ÜBER = 0.75, HÖHER = 3.9;
/** Das Holz steht frei am Weg zur Wache, und zwischen Turm und Holz ist nichts im Weg. Weiter weg oder höher am Hang käme er nicht hin. */
const DORT = { x: -255.7, z: -18.1 } as const;
let ziel = -1;
/** Das Holz, das er erreicht */
export const sein = (): number => (ziel < 0 ? (ziel = hölzer().reduce((a, h, i, l) => (Math.hypot(h.x - DORT.x, h.z - DORT.z) < Math.hypot(l[a]!.x - DORT.x, l[a]!.z - DORT.z) ? i : a), 0)) : ziel);

const buch = perWorld('kerzenlöscher', () => ({ um: -Infinity }));
/** Sekunden, seit er losgefahren ist. Unendlich: Er sitzt auf dem Turm; negativ: gleich. */
export const löscherSeit = (w: World): number => { const t = w.time - buch(w).um; return t < DAHEIM ? t : Infinity; };
export function fährtLos(w: World, in_: number): void {
  if (löscherSeit(w) === Infinity) buch(w).um = w.time + in_;
}
/** Wie weit er von seinem Platz auf dem Turm fort ist, `t` Sekunden nach dem Losfahren. Hinter der Glocke herum, damit er sie nicht streift. `ruhig`: Er senkt sich langsam, statt hinabzusausen. */
export function fahrt(t: number, ruhig = false): { readonly x: number; readonly y: number; readonly z: number } {
  if (t <= 0 || t >= DAHEIM) return { x: 0, y: 0, z: 0 };
  const k = kopf(hölzer()[sein()]!), zx = k.x - WACHE[0], zz = k.z - WACHE[2], unten = k.y - ÜBER - WACHE[1] - RAND, oben = unten + HÖHER;
  // 0 daheim, 1 über dem Holz
  const hin = t < HEBT ? smooth(0.35, DA, t) : 1 - smooth(HEBT + 0.7, DAHEIM - 0.5, t), auf = t < HEBT ? smooth(0, 0.7, t) : 1 - smooth(DAHEIM - 0.7, DAHEIM, t);
  const tief = t < HEBT ? (ruhig ? smooth(DA, SITZT, t) : smooth(SAUST, SITZT, t) ** 2) : 1 - smooth(HEBT, HEBT + 1.1, t), q = 2 * hin * (1 - hin);
  return { x: q * 2.6 + hin * hin * zx, y: lerp(1.3 * auf, lerp(oben, unten, tief), hin), z: q * -5.4 + hin * hin * zz };
}

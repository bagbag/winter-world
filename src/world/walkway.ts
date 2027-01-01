import { legDistance, type XZ } from '../core/path.ts';
import { walk } from './layout.ts';

/** Alle geraden Stücke der Fußwege, die es gerade gibt: `sim/paths.ts` hängt beim Laden noch welche an. */
export const wayLegs = (): (readonly [XZ, XZ])[] => walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i]!, b] as const)));
let dist: ReturnType<typeof legDistance> | null = null;
/** Abstand zur Mitte des nächsten Fußwegs. Wer etwas aufstellt, das in keinem Plan steht, hält damit die Wege frei. Erst nach dem Laden aller Module fragen, sonst fehlen Wege. */
export const wayDist = (x: number, z: number): number => (dist ??= legDistance(wayLegs()))(x, z);

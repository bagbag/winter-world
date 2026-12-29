import type { ThingId } from '../../../contract.ts';
import { smooth } from '../../../core/math.ts';
import { runden, type Lage } from '../../../sim/griffe.ts';

/** Antippen am Gatter: Die Säge schnurrt los und frisst einen ganzen Zweig auf einmal. Reine Rechnung, denn plan.ts, Leute und Bild lesen mit. */
export const GATTER: ThingId = 'ding:gatter';
export const SEKUNDEN = 6;
/** So lange braucht sie je Tipp für einen Zweig. Danach ist alles wieder, wo es war, auch über Nacht. */
const FRISST = 3;
export const zusätzlich = ({ tipps }: Lage, jetzt: number, ruhig: boolean): number => runden(tipps, jetzt, ruhig ? SEKUNDEN : FRISST, (u) => smooth(0, 1, u));
/** 0…1: wie dicht gerade die Späne fliegen */
export const späneflug = ({ tipps }: Lage, jetzt: number): number => { const t = tipps.length ? jetzt - tipps.at(-1)!.zeit : Infinity; return smooth(0.3, 0.6, t) * (1 - smooth(FRISST - 0.5, FRISST, t)); };

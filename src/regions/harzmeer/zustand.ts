import { perWorld } from '../../core/per-world.ts';

/** Was die Leute auf den Inseln bewegen. Die Tagesläufe schreiben es, build.ts zeigt es. */
export const sandwinde = perWorld('harzmeer/sandwinde', () => ({
  /** Fahrt des Fingerhuts, 0 bis 1: füllen, hinauf, auskippen, hinunter. Lässt die Kurbel jemand los, bleibt er hängen. */ t: 0,
}));
/** Sekunden je Fahrt, und wo darin gekurbelt wird */
export const TRIP = 36, UP = [0.05, 0.42] as const, DOWN = [0.62, 0.95] as const;

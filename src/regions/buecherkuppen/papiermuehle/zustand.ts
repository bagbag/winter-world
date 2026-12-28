import { perWorld } from '../../../core/per-world.ts';

/** Was die Leute an Mühle und Kran bewegen. Die Tagesläufe in life.ts schreiben es, build.ts zeigt es. */
export const muehle = perWorld('buecherkuppen/papiermuehle', () => ({
  /** Geschöpfte Bögen, der Bruchteil ist die Stellung des Siebs */ bogen: 0,
  /** Presse: 0 offen … 1 zugedreht */ druck: 0,
  /** Ladespiel am Kran, `null`: Der Haken hängt leer. */ last: null as number | null,
}));

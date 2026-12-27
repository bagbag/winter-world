import type { V3 } from '../../model.ts';
import { falzwerk } from './falzwerk.ts';
import { ARBEITSLICHT, haus } from './haus.ts';
import { BODEN } from './kit.ts';
import { botenplatz, briefkasten } from './kleinteile.ts';
import { FALZ_TIEFE, FALZ_Z, presse } from './presse.ts';

/** Druckerei des Tischrand-Boten: alle Modelle mit ihrem Platz im Grundstück (Fuß bei y = 0, Schauseite +z). */
export { ARBEITSLICHT, BODEN, botenplatz, briefkasten, falzwerk, haus, presse };
export { STAPEL_X } from './falzwerk.ts';
export { buendel, papierrolle } from './kleinteile.ts';

const PRESSE: V3 = [-0.5, BODEN + 0.03, 0.3];
export const modelle = [
  { model: haus, at: [0, 0, 0], ry: 0 },
  { model: presse, at: PRESSE, ry: 0 },
  { model: falzwerk, at: [PRESSE[0], PRESSE[1], PRESSE[2] + FALZ_Z + FALZ_TIEFE / 2], ry: 0 },
  { model: briefkasten, at: [-6.6, 0, 5.9], ry: 0.12 },
  { model: botenplatz, at: [5.6, 0, 6.2], ry: -0.1 },
] as const satisfies readonly { readonly model: { readonly name: string }; readonly at: V3; readonly ry: number }[];

/**
 * Vorschlag in Tischkoordinaten. Braucht die ebene Fläche `FLAECHE` um diesen Punkt.
 * Sechs Einheiten östlich von (−230, −165) aus geschichten.md: Dort stünde die Redaktion im Papierlager der Mühle.
 */
export const LAGE = { x: -224, z: -165, ry: 0 } as const;
export const FLAECHE = { x0: -10.4, x1: 11.2, z0: -5.2, z1: 7.4 } as const;

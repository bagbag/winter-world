import type { V3 } from '../../model.ts';
import { falzwerk } from './falzwerk.ts';
import { ARBEITSLICHT, haus, hausNah } from './haus.ts';
import { raumplan, stuben, stubenNah } from './innen.ts';
import { BODEN } from './kit.ts';
import { botenplatz, briefkasten } from './kleinteile.ts';
import { FALZ_TIEFE, FALZ_Z, presse } from './presse.ts';

/** Druckerei des Tischrand-Boten: alle Modelle mit ihrem Platz im Grundstück (Fuß bei y = 0, Schauseite +z). */
export { ARBEITSLICHT, BODEN, botenplatz, briefkasten, falzwerk, haus, hausNah, presse, raumplan, stuben, stubenNah };
export { STAPEL_X } from './falzwerk.ts';
export { buendel, papierrolle } from './kleinteile.ts';

const PRESSE: V3 = [-0.5, BODEN + 0.03, 0.3];
/** Lagen im System des Hauses; das Haus steht auf `STAND` in masse.ts. */
export const modelle = {
  haus: { model: haus, at: [0, 0, 0], ry: 0 },
  stuben: { model: stuben, at: [0, 0, 0], ry: 0 },
  presse: { model: presse, at: PRESSE, ry: 0 },
  falzwerk: { model: falzwerk, at: [PRESSE[0], PRESSE[1], PRESSE[2] + FALZ_Z + FALZ_TIEFE / 2], ry: 0 },
  briefkasten: { model: briefkasten, at: [-6.6, 0, 5.9], ry: 0.12 },
  botenplatz: { model: botenplatz, at: [5.6, 0, 6.2], ry: -0.1 },
} as const satisfies Record<string, { readonly model: { readonly name: string }; readonly at: V3; readonly ry: number }>;

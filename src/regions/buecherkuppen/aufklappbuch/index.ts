import type { Lage } from '../../../sim/griffe.ts';
import type { Model } from '../../model.ts';
import { bildPosen, bildTeile } from './bilder.ts';
import { lampe, scheibeAn, scheibeAus } from './lampe.ts';
import { HALB } from './masse.ts';
import { buchBau, geschichte, moebel, nahes } from './seiten.ts';
import type { Bild } from './zustand.ts';

export type BuchState = { readonly bilder: readonly Bild[]; readonly zeit: number; readonly liest: boolean; /** Leselampe an */ readonly hell: boolean; /** Was die Tipps mit jedem Bild tun */ readonly tipps?: readonly Lage[]; readonly ruhig?: boolean };
/** Areal aufklappbuch (Bücherkuppen): das große offene Buch mit Aufklappbildern und Leselampe */
export const aufklappbuch: Model<BuchState> = {
  name: 'Aufgeschlagenes Buch',
  area: { x0: -HALB.w - 1, x1: HALB.w + 1, z0: -HALB.d - 1, z1: HALB.d + 1, top: 3.4, solid: false },
  base: (g) => { buchBau(g); moebel(g); lampe(g); },
  detail: nahes,
  schrift: geschichte,
  parts: [...bildTeile, { name: 'an', at: [0, 0, 0], draw: scheibeAn }, { name: 'aus', at: [0, 0, 0], draw: scheibeAus }],
  pose: ({ bilder, zeit, liest, hell, tipps, ruhig }) => ({ ...bildPosen(bilder, zeit, liest, tipps, ruhig), an: { show: hell }, aus: { show: !hell } }),
  lamps: [], windows: [], signs: [], smokes: [],
};

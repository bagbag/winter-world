import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { LAGE } from './masse.ts';
import { KLOPFEN, arbeitet, packt } from './schicht.ts';

const shift = (w: World): number => (arbeitet(w.hour) ? 1 : 0);
/** Salzstollen */
export const sound: SoundPlan = {
  kinds: {
    // Drei Schläge und einer, tief im Berg. Kurz darauf klirrt ein Löffel.
    klopfzeichen: counted(...KLOPFEN.schlaege.map((t) => ['klopfen', t, 0.4, 0.55] as const), ['becher', 2.3, 0.05, 1.5]),
    förderturm: mixed(bed('seilbahn', 0.24, 0.8), seldom('gong', 0.12, [12, 22], [1.2, 1.25])),
    siebe: mixed(bed('bach', 0.3, 1.7, { type: 'highpass', frequency: 3000 }), seldom('knirsch', 0.12, [0.5, 1.2], [1.1, 1.4])),
    loren: mixed(bed('rollen', 0.3, 1.3, { type: 'highpass', frequency: 140 }), seldom('zahn', 0.14, [0.4, 1.3], [0.6, 0.9])),
  },
  sounds: () => [
    { id: 'salz/klopfzeichen', kind: 'klopfzeichen', at: spot(LAGE.stollen, 0, 1.4, -8.6), near: 10, reach: 54, drive: (w) => w.time / KLOPFEN.alle },
    { id: 'salz/turm', kind: 'förderturm', at: spot(LAGE.turm, 0, 7, 0), near: 8, reach: 54, level: shift },
    { id: 'salz/siebhaus', kind: 'siebe', at: spot(LAGE.siebhaus, 0, 2, 0), near: 8, reach: 51, level: (w) => (packt(w.hour) ? 1 : 0) },
    { id: 'salz/loren', kind: 'loren', at: spot(LAGE.hof, -6, 0.6, 2), near: 7, reach: 46, level: shift },
    { id: 'salz/taschenuhr', kind: 'uhr', at: spot(LAGE.drahtfenster, 0.5, 1.4, -2.3), near: 4, reach: 23, drive: (w) => w.time },
  ],
};

import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { LEITWARTE, SPULENHAUS, TRAFOS } from './lage.ts';
import { ANRUF } from './life.ts';
import { spulenDrehung } from './spulenhaus.ts';

const Q = net('Klemmenau');
/** Umspannwerk: Fällt der Strom aus, ist die Stille das Lauteste. */
export const sound: SoundPlan = {
  kinds: {
    umspanner: bed('trafo', 0.26, 1.35),
    spule: mixed(bed('rollen', 0.2, 0.7, { type: 'lowpass', frequency: 700 }), bed('trafo', 0.1, 2)),
    schütze: counted(['schütz', 0, 0.3], ['relais', 0.07, 0.2]),
    telefon: counted(['gong', 0, 0.2, 2.1], ['gong', 0.11, 0.16, 2.1], ['gong', 0.45, 0.2, 2.1], ['gong', 0.56, 0.16, 2.1]),
    perlen: seldom('knistern', 0.2, [0.15, 1.4], [1.1, 1.6]),
  },
  sounds: () => {
    let switched = 0, was = '';
    return [
      ...TRAFOS.map((o, i) => ({ id: `umspannwerk/trafo${i}`, kind: 'umspanner', at: spot(o, 0, 1.6, 0), near: 7, reach: 50, quarter: Q })),
      { id: 'umspannwerk/spule', kind: 'spule', at: spot(SPULENHAUS, 0, 3, 0), near: 7, reach: 48, quarter: Q, level: (w) => (spulenDrehung(w.hour) > 0 ? 1 : 0) },
      {
        id: 'umspannwerk/schütze', kind: 'schütze', at: spot(LEITWARTE, 0, 2, 0.3), near: 8, reach: 54,
        drive: (w) => {
          const now = w.power.failed.join();
          if (was && now !== was) switched++;
          was = now;
          return switched;
        },
      },
      // Voltas Anruf: drei Mal zwei kurze Töne
      { id: 'umspannwerk/telefon', kind: 'telefon', at: spot(LEITWARTE, 2.75, 1.6, 1.95), near: 8, reach: 45, level: (w) => (w.dayRate < 1.5 && w.hour > ANRUF.von - 0.1 && w.hour < ANRUF.von + 0.2 ? 1 : 0), drive: (w) => Math.max(0, Math.min(3, 1 + Math.floor((w.hour - ANRUF.von) / 0.07))) },
      { id: 'umspannwerk/perlen', kind: 'perlen', at: [212, 9.6, -32], near: 8, reach: 48, quarter: Q, level: (w) => (w.weather.kind === 'nebel' || w.weather.snowfall > 0.05 ? 1 : 0) },
    ];
  },
};

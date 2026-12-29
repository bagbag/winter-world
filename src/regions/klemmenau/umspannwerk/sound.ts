import { strike } from '../../../audio/cues.ts';
import { bed, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { QUARZ, TAKTGEBER } from '../land/lage.ts';
import { HAUPTSCHALTER, LEITWARTE, SPULENHAUS, TRAFOS, spulenDrehung } from './lage.ts';
import { ANRUF } from './life.ts';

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
  cues: {
    'ding:spulenhaus': (s, mal) => strike(s, spot(SPULENHAUS, 0, 5, 0), 12, 70, [['rollen', 0, 0.6, 1.1], ['rollen', 1.2, 0.5, 1.4], ['rollen', 2.6, 0.4, 1], ['trafo', 0.2, 0.2, 2.2], ...(mal % 3 ? [] : [['papier', 1.3, 0.5, 0.9]] as const)]),
    'ding:hauptschalter': (s, mal) => strike(s, spot(LEITWARTE, HAUPTSCHALTER[0], 2, HAUPTSCHALTER[1]), 12, 90, [['schütz', 0, 0.55, 0.7], ['wumms', 0.03, 0.25, 1.3], ...(mal % 3 ? [] : [['knistern', 0.1, 0.4, 1.4], ['knistern', 0.5, 0.35, 1.7]] as const)]),
    // Der Taktgeber draußen auf der Platine
    [TAKTGEBER]: (s, mal) => void strike(s, [QUARZ.x, 8, QUARZ.z], 12, 90, [['miau', 0, 0.4, 1.15 + (Number(mal) % 3) * 0.12]]),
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

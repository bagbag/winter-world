import { bed, bell, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { orte } from './index.ts';
import { läutet } from './schule.ts';

/** Post und Schule. Das Gemurmel der Klasse kommt aus src/audio. */
export const sound: SoundPlan = {
  kinds: { pausenglocke: bell('gong', 0.6, 1.5), rohrpost: bed('wind', 0.35, 1.4, { type: 'bandpass', frequency: 900, Q: 1.2 }), briefe: seldom('papier', 0.2, [1.5, 7]) },
  sounds: () => [
    // Der volle Ausschlag zu dieser Zeit sagt, ob gerade geläutet wird. Im Zeitraffer bleibt sie still.
    { id: 'schule/glocke', kind: 'pausenglocke', at: spot({ x: orte.klasse.at[0], y: orte.klasse.at[1], z: orte.klasse.at[2], ry: 0 }, 1.37, 3.5, 1.36), near: 8, reach: 60, level: (w) => (w.dayRate < 1.5 && läutet(w.hour, Math.PI / 16) > 0 ? 1 : 0), drive: (w) => läutet(w.hour, w.time) },
    { id: 'post/rohrpost', kind: 'rohrpost', at: [13.5, 3.5, -4], near: 6, reach: 34, quarter: net('Ostufer') },
    { id: 'post/briefe', kind: 'briefe', at: [15.5, 1, -4.2], near: 6, reach: 30, level: hours(6, 22) },
  ],
};

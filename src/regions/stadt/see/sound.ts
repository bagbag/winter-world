import { strike } from '../../../audio/cues.ts';
import { mixed, seldom } from '../../../audio/kinds.ts';
import { crowdLevel, hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { HEIM, HERAUS, HÜPFER, JE, NACH, STEHT, VERSETZT, ZURÜCK, fang } from './fang.ts';
import { HOLE, HUT, PAVILION, RINK } from './masse.ts';

const served = hours(9.4, 20.6), played = hours(10, 20);
/** See. Kufen gehören den Läufern (audio/folk.ts), der Wal seinem Ereignis. */
export const sound: SoundPlan = {
  kinds: {
    kakaobude: mixed(seldom('becher', 0.14, [1.5, 7], [0.85, 1.1]), seldom('holz', 0.1, [9, 24], [0.6, 0.7])),
    puck: seldom('holz', 0.24, [2, 9], [1.1, 1.4]),
    // Das Eis singt selten und tief, wenn niemand mehr darauf läuft.
    eis: seldom('eisriss', 0.16, [14, 40], [0.45, 0.7]),
  },
  sounds: () => [
    { id: 'see/kakaobude', kind: 'kakaobude', at: [HUT.x, 1.4, HUT.z], near: 7, reach: 38, level: served },
    { id: 'see/puck', kind: 'puck', at: [RINK.x, 0.4, RINK.z], near: 8, reach: 45, level: crowdLevel(RINK.x, RINK.z, 6, 2) },
    { id: 'see/eis', kind: 'eis', at: [78, 0, 34], near: 12, reach: 60, level: hours(20, 6) },
  ],
  cues: {
    // Die Rolle rattert, es platscht. Der Stiefel klopft aufs Eis, dem Fisch hüpfen beide hinterher.
    'ding:angel': (s, mal) => {
      const platsch = (t: number, g: number) => [['schneeball', t, 0.5 * g, 0.7], ['wumms', t + 0.02, 0.2 * g, 1.9]] as const;
      const hüpft = [0, VERSETZT].flatMap((v) => [...Array.from({ length: HÜPFER - 1 }, (_, i) => ['holz', NACH + v + (i + 1) * JE, 0.3, 0.9 + v] as const), ...platsch(NACH + v + HEIM, 0.6)]);
      strike(s, [HOLE.x, 0.5, HOLE.z], 8, 50, [...Array.from({ length: 9 }, (_, i) => ['zahn', i * 0.1, 0.16, 1.4 + i * 0.05] as const), ...platsch(HERAUS, 1),
        ...(fang(mal) === 'fisch' ? [...platsch(ZURÜCK, 0.8), ...hüpft] : [['holz', STEHT, 0.4, 0.8], ['holz', STEHT + 0.13, 0.15, 0.9]] as const)]);
    },
  },
  venues: () => [{ id: 'see/grammophon', at: [PAVILION.x, 1.6, PAVILION.z], near: 8, reach: 45, gain: 0.45, records: ['divertimento'], rest: [60, 140], when: (w) => played(w) > 0.5 }],
};

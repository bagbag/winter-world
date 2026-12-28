import { bell, counted, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { HALL, LAKE, PIER } from './lage.ts';

/** Wie `tolls` in build.ts: dreimal am Tag, 0,3 Stunden lang */
const tolls = (h: number): boolean => [8, 12, 18].some((at) => h >= at && h < at + 0.3);
/** Rathaus, Leimsee und Fähranleger. Die Glocke war früher ein Kochtopf. */
export const sound: SoundPlan = {
  kinds: {
    topfglocke: bell('becher', 0.6, 0.5),
    pappe: mixed(seldom('knarren', 0.14, [2, 9], [0.9, 1.2]), seldom('papier', 0.1, [3, 10], [1.2, 1.4])),
    // eine Leimblase in vierzig Sekunden, sie platzt, wenn sie am größten ist
    leimblase: counted(['schneeball', 0, 0.36, 0.42]),
  },
  sounds: () => [
    { id: 'rathaus/glocke', kind: 'topfglocke', at: [HALL.x - 6, 10, HALL.z], near: 10, reach: 80, level: (w) => (w.dayRate < 1.5 && tolls(w.hour) ? 1 : 0), drive: (w) => (tolls(w.hour) ? 0.5 * Math.sin(w.time * 4.2) : 0) },
    { id: 'rathaus/pappe', kind: 'pappe', at: [HALL.x, 5, HALL.z - 2], near: 8, reach: 45, level: (w) => (w.weather.wind > 0.2 ? Math.min(1, w.weather.wind * 1.5) : 0) },
    { id: 'rathaus/amtsstube', kind: 'öfchen', at: [HALL.x + 3.5, 1.5, HALL.z - 4], near: 6, reach: 34, level: hours(7, 22) },
    { id: 'leimsee/blase', kind: 'leimblase', at: [LAKE.x - 5, 0, LAKE.z + 1], near: 8, reach: 48, drive: (w) => w.time / 40 + 0.2 },
    { id: 'fähranleger/wasser', kind: 'meer', at: [PIER.x - 6, -5, PIER.z], near: 10, reach: 53, gain: 0.5 },
  ],
};

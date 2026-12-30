import { strike } from '../../../audio/cues.ts';
import { bell, counted, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { glockenschwung, laeutet } from '../kalender.ts';
import { FELD, bild, malt, stiftAt } from '../land/bild.ts';
import { RAD, ZIRKEL } from '../land/lage.ts';
import { HALL, LAKE, PIER, VISE } from './lage.ts';
import { BRUNNEN } from './brunnen.ts';

/** Rathaus, Leimsee und Fähranleger, dazu Klebebandrad und Zeichenstift aus dem Land daneben. Die Glocke war früher ein Kochtopf. */
export const sound: SoundPlan = {
  kinds: {
    topfglocke: bell('becher', 0.6, 0.5),
    pappe: mixed(seldom('knarren', 0.14, [2, 9], [0.9, 1.2]), seldom('papier', 0.1, [3, 10], [1.2, 1.4])),
    // eine Leimblase in vierzig Sekunden, sie platzt, wenn sie am größten ist
    leimblase: counted(['schneeball', 0, 0.36, 0.42]),
    klebeband: mixed(seldom('knarren', 0.16, [1.5, 5], [0.7, 1]), seldom('papier', 0.08, [4, 11], [1.1, 1.4])),
    rotstift: seldom('papier', 0.2, [0.5, 1.6], [0.7, 1.1]),
  },
  cues: {
    'ding:badebrunnen': (s, mal) => strike(s, [BRUNNEN.x, 0.4, BRUNNEN.z], 9, 65, [['bach', 0, 0.35, 1.2], ['becher', 0.1, 0.35, 0.8 + (mal % 3) * 0.15], ['bach', 0.7, 0.3, 1.4]]),
    'ding:papprathaus': (s, mal) => strike(s, [HALL.x, 8, HALL.z + 1], 14, 90, [['papier', 0, 0.4, 0.8], ['becher', 0.15, 0.4, 0.6], ['eule', 0.3, 0.5, 1.7], ['eule', 0.75, 0.5, 1.35], ...(mal % 3 ? [] : [['schelle', 0.5, 0.35, 0.7], ['schelle', 0.8, 0.3, 0.9], ['schneeball', 1.2, 0.4, 0.8]] as const)]),
    'ding:klebebandrad': (s, mal) => strike(s, [RAD.x, RAD.y, RAD.z], 14, 90, [['knarren', 0, 0.4, 1.1], ['schelle', 0.15, 0.3, 1 + (mal % 3) * 0.2], ['schelle', 0.4, 0.3, 1.2 + (mal % 3) * 0.2], ['papier', 0.5, 0.35, 0.8]]),
    'ding:zirkel': (s, mal) => strike(s, [ZIRKEL.x, 8, ZIRKEL.z], 14, 90, [['knarren', 0, 0.45, 0.8], ['schelle', 0.05, 0.25, mal > 1 ? 1.5 : 1.1], ['papier', 0.4, 0.35, 0.8], ['papier', 1.2, 0.3, 0.9]]),
    'ding:zeichenstift': (s, mal) => strike(s, [FELD.x, 1, FELD.z], 14, 90, [['papier', 0, 0.45, 1.3], ['papier', 0.22, 0.4, 1.5], ['schelle', 0.1, 0.25, mal % 3 ? 1.3 : 1.7], ['papier', 0.5, 0.35, 1.1]]),
    'ding:schraubzwinge': (s, mal) => strike(s, [VISE.x + 3.2, 12, VISE.z], 14, 90, [['knarren', 0, 0.5, 0.62], ['knarren', 0.45, 0.4, 0.72], ...(mal % 3 ? [] : [['schelle', 0.5, 0.3, 0.8], ['schneeball', 0.9, 0.5, 1.3], ['wumms', 1.15, 0.2, 1.3]] as const)]),
  },
  sounds: () => [
    { id: 'rathaus/glocke', kind: 'topfglocke', at: [HALL.x - 6, 10, HALL.z], near: 10, reach: 80, level: (w) => (w.dayRate < 1.5 && laeutet(w.hour) ? 1 : 0), drive: (w) => glockenschwung(w.hour, w.time) },
    { id: 'rathaus/pappe', kind: 'pappe', at: [HALL.x, 5, HALL.z - 2], near: 8, reach: 45, level: (w) => (w.weather.wind > 0.2 ? Math.min(1, w.weather.wind * 1.5) : 0) },
    { id: 'rathaus/amtsstube', kind: 'öfchen', at: [HALL.x + 3.5, 1.5, HALL.z - 4], near: 6, reach: 34 },
    { id: 'leimsee/blase', kind: 'leimblase', at: [LAKE.x - 5, 0, LAKE.z + 1], near: 8, reach: 48, drive: (w) => w.time / 40 + 0.2 },
    { id: 'klebebandrad/dreht', kind: 'klebeband', at: [RAD.x, RAD.y, RAD.z], near: 9, reach: 48 },
    {
      id: 'zeichenstift/malt', kind: 'rotstift', near: 8, reach: 50, level: (w) => (malt(bild(w)) ? 1 : 0),
      at: (w, out) => { const { x, z } = stiftAt(bild(w)); (out.x = x), (out.y = 1), (out.z = z); },
    },
    { id: 'fähranleger/wasser', kind: 'meer', at: [PIER.x - 6, -5, PIER.z], near: 10, reach: 53, gain: 0.5 },
  ],
};

import { strike } from '../../../audio/cues.ts';
import { bell, mixed, seldom } from '../../../audio/kinds.ts';
import type { SoundPlan } from '../../contract.ts';
import { manned, spot } from '../../hear.ts';
import { SCHULGLOCKE, STAND, STARTHEBEL } from './masse.ts';
import { laeutet, schulglocke } from './zustand.ts';

/** Bibliothek: Wer hier lauter ist als Papier, wird angesehen. */
export const sound: SoundPlan = {
  kinds: { hofglocke: bell('gong', 0.55, 1.35), lesepult: mixed(seldom('papier', 0.13, [3, 10], [1, 1.2]), seldom('knarren', 0.05, [12, 30], [0.9, 1.1])) },
  cues: {
    // Der Hebel knarrt, das Gummi schnalzt, das Papier rauscht davon.
    'ding:flieger': (s) => void strike(s, spot(STAND.fliegerrampe, STARTHEBEL.x, 1, STARTHEBEL.z), 10, 160, [['knarren', 0, 0.3, 1.6], ['papier', 0.7, 0.5, 1.3], ['papier', 1.1, 0.3, 1.7]]),
    [SCHULGLOCKE]: (s, mal) => strike(s, spot(STAND.schule, -4.75, 7, 2.4), 10, 75, [0, 1, 2, 3].map((k) => ['gong', k * 0.6, 0.5 - k * 0.09, mal % 3 ? 1.35 : 1.35 + k * 0.1] as const)),
  },
  sounds: () => [
    { id: 'bibliothek/kamin', kind: 'öfchen', at: spot(STAND.bibliothek, -2.9, 1, -3.4), near: 6, reach: 34 },
    { id: 'bibliothek/pult', kind: 'lesepult', at: spot(STAND.bibliothek, 3.35, 1.4, 1.75), near: 6, reach: 34, level: manned('buecherkuppen/bibliothek:pult') },
    { id: 'bibliothek/schulglocke', kind: 'hofglocke', at: spot(STAND.schule, -4.75, 7, 2.4), near: 8, reach: 60, level: (w) => (w.dayRate < 1.5 && laeutet(w) ? 1 : 0), drive: schulglocke },
    { id: 'bibliothek/klasse', kind: 'stimmen', at: (_, out) => { [out.x, out.y, out.z] = spot(STAND.schule, 0, 1.5, 0); out.muffle = 0.4; }, near: 8, reach: 42, level: manned('buecherkuppen/bibliothek:unterricht'), seed: 61, drive: () => 1 },
    { id: 'bibliothek/windsack', kind: 'flattern', at: spot(STAND.fliegerrampe, 5.4, 7.6, -3.4), near: 8, reach: 49 },
  ],
};

import { bell, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import { smooth } from '../../../core/math.ts';
import { DAY_SECONDS } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { STAND } from './masse.ts';

/** Ausschlag wie `glocke` in build.ts: acht Sekunden um 8 und um 13 Uhr */
const swing = (w: { hour: number; dayRate: number }): number => {
  if (w.dayRate <= 0 || w.dayRate > 1.5) return 0;
  const s = ((w.hour - (w.hour < 10 ? 8 : 13)) * DAY_SECONDS) / 24 / w.dayRate;
  return s > 0 && s < 8 ? 0.55 * smooth(0, 0.6, s) * (1 - smooth(5, 8, s)) * Math.sin(s * 5.2) : 0;
};
const pupils = hours(8.2, 12.8);
/** Bibliothek: Wer hier lauter ist als Papier, wird angesehen. */
export const sound: SoundPlan = {
  kinds: { hofglocke: bell('gong', 0.55, 1.35), lesepult: mixed(seldom('papier', 0.13, [3, 10], [1, 1.2]), seldom('knarren', 0.05, [12, 30], [0.9, 1.1])) },
  sounds: () => [
    { id: 'bibliothek/kamin', kind: 'öfchen', at: spot(STAND.bibliothek, -2.9, 1, -3.4), near: 6, reach: 34 },
    { id: 'bibliothek/pult', kind: 'lesepult', at: spot(STAND.bibliothek, 3.35, 1.4, 1.75), near: 6, reach: 34, level: hours(8, 20) },
    { id: 'bibliothek/schulglocke', kind: 'hofglocke', at: spot(STAND.schule, -4.75, 7, 2.4), near: 8, reach: 60, level: (w) => ((w.hour > 7.98 && w.hour < 8.4) || (w.hour > 12.98 && w.hour < 13.4) ? 1 : 0), drive: swing },
    { id: 'bibliothek/klasse', kind: 'stimmen', at: (_, out) => { [out.x, out.y, out.z] = spot(STAND.schule, 0, 1.5, 0); out.muffle = 0.4; }, near: 8, reach: 42, level: pupils, seed: 61, drive: () => 1 },
    { id: 'bibliothek/windsack', kind: 'flattern', at: spot(STAND.fliegerrampe, 5.4, 7.6, -3.4), near: 8, reach: 49 },
  ],
};

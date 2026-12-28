import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { BAND, bandtag } from './kalender.ts';
import { kreis, radiert } from './land/lage.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'band', text: 'Vor dem Rathaus wird ein Band durchgeschnitten', at: 'ort:rathaus', weight: 4, when: (w) => bandtag(w.day) && w.hour >= BAND.at && w.hour < BAND.at + BAND.dauer && tut('vorlaeufig/rathaus:band')(w) },
  { id: 'zirkel-zieht', text: 'Der große Zirkel zieht seinen Kreis', at: 'ort:grosser-zirkel', weight: 2, when: (w) => radiert(w.hour) === 0 && kreis(w.hour) > 0 && kreis(w.hour) < 1 },
  { id: 'zirkel-radiert', text: 'Der große Zirkel radiert seinen Kreis wieder aus', at: 'ort:grosser-zirkel', weight: 3, when: (w) => radiert(w.hour) === 1 && kreis(w.hour) > 0 && kreis(w.hour) < 1 },
];

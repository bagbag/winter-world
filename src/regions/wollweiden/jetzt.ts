import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { ausflug } from './schafweide/ausreisser.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'schafe-zählen', text: 'Schäfer Zwirn zählt seine Schafe', at: 'ort:schafweide', weight: 4, when: tut('wollweiden/schafweide:zählen') },
  { id: 'ausreißer', text: 'Krümel ist ausgerissen und hopst auf dem Zählrahmen', at: 'ort:schafweide', weight: 3, when: (w) => !!ausflug(w)?.da },
  { id: 'mühlen', text: 'Eine der drei Mühlen mahlt', at: 'ort:muehlen', weight: 2, when: (w) => ['ritsch', 'ratsch'].some((m) => tut(`wollweiden/muehlen:${m}`)(w)) },
  { id: 'spinnrad', text: 'Das Haus ist ein Spinnrad, und das Rad dreht sich', at: 'ort:spinnerei', weight: 2, when: tut('wollweiden/spinnerei:rad') },
];

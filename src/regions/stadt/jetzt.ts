import { Events } from '../../sim/events.ts';
import { SZENEN, type SzenenName } from '../../sim/szenen.ts';
import type { World } from '../../sim/world.ts';
import type { Jetzt } from '../contract.ts';
import { jetzt as werkstatt } from './werkstatt/jetzt.ts';

const läuft = (n: string) => (w: World): boolean => w.events.t[n]! >= 0;
export const jetzt: readonly Jetzt[] = [
  ...werkstatt,
  ...Object.entries(SZENEN).map(([was, { text, at }]): Jetzt => ({ id: `szene-${was}`, text, at, weight: 6, when: (w) => w.events.szenen.has(was as SzenenName) })),
  { id: 'katze', text: 'Eine sehr große Katze schaut herein', at: 'ort:schaltpult', weight: 9, when: läuft('katze') },
  { id: 'schlitten', text: 'Der Weihnachtsmann ist unterwegs', at: 'ort:bauhof', weight: 9, when: läuft('schlitten') },
  { id: 'polarlicht', text: 'Polarlicht über den Bergen', at: 'ort:sternwarte', zeigt: 'polarlicht', weight: 8, when: (w) => w.events.aurora > 0.05 },
  { id: 'feuerwerk', text: 'Feuerwerk über dem Meer', at: 'region:harzmeer', zeigt: 'feuerwerk', weight: 8, when: läuft('feuerwerk') },
  { id: 'sternregen', text: 'Es regnet Sternschnuppen', at: 'ort:sternwarte', zeigt: 'sternregen', weight: 7, when: (w) => w.events.regen !== null },
  { id: 'fest', text: 'Ein ganzes Viertel feiert seine Päckchen', at: 'region:stadt', weight: 6, when: (w) => w.events.fest !== null },
  { id: 'fuchs', text: 'Der Fuchs schleicht durch den Schnee', at: 'ort:markt', weight: 5, when: (w) => w.people.fox.visible },
  { id: 'ballon', text: 'Der Heißluftballon ist unterwegs. Flieg mit', at: 'fahrzeug:ballon', weight: 3, when: (w) => Events.balloon(w.hour).on > 0 && w.hour < 15 },
  { id: 'konzert', text: 'Auf dem Markt wird musiziert', at: 'ort:markt', weight: 3, when: (w) => w.market.music !== '' },
  { id: 'laternen', text: 'Laternenumzug um den Markt', at: 'ort:kirche', zeigt: 'laternen', weight: 6, when: (w) => w.events.procession },
  { id: 'sturm', text: 'Schneesturm. Mützen festhalten', at: 'ort:bauhof', weight: 5, when: (w) => w.weather.kind === 'sturm' },
  { id: 'nebel', text: 'Der Nebel hat die Stadt verschluckt', at: 'ort:sternwarte', weight: 4, when: (w) => w.weather.kind === 'nebel' },
  { id: 'sternschnuppe', text: 'Eine Sternschnuppe. Schnell, wünsch dir was', at: 'ort:sternwarte', weight: 3, when: (w) => läuft('sternschnuppe')(w) && !w.events.regen },
];

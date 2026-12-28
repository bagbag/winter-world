import { receivers } from '../../../sim/parcels.ts';
import type { World } from '../../../sim/world.ts';
import type { Jetzt } from '../../contract.ts';

/** So lange ist die Ankunft eine Neuigkeit. Danach führt nur noch die eigene Kachel hin. */
const NEU = 75;
const seit = ({ time, workshop: { wunsch: { daheim } } }: World, house: number): number => (daheim?.house === house ? time - daheim.at : -1);
/** Je Haus eigene Meldungen, weil der Ort feststehen muss. Seinen Namen bekommt ein Haus erst mit der Welt, der Satz liest ihn deshalb später. So führt ein Tipp darauf genau vor die Tür mit dem eigenen Geschenk. */
const geschenke: readonly Jetzt[] = receivers.flatMap((h): Jetzt[] => [
  { id: `geschenk-${h.key}`, get text() { return `Dein Geschenk ist da! Es steht hier: ${h.name}`; }, at: `ort:haus-${h.key}`, weight: 7, mein: 'ruft', when: (w) => seit(w, h.id) >= 0 && seit(w, h.id) < NEU },
  { id: `geschenk-daheim-${h.key}`, get text() { return `Hier wohnt dein Geschenk: ${h.name}`; }, at: `ort:haus-${h.key}`, weight: 2, mein: 'still', when: (w) => !w.workshop.wunsch.gift && seit(w, h.id) >= NEU },
]);
export const jetzt: readonly Jetzt[] = [
  ...geschenke,
  { id: 'geschenk-unterwegs', text: 'Dein Geschenk ist auf Reisen. Komm mit', at: 'fahrzeug:geschenk', weight: 6, mein: 'still', when: ({ workshop: { wunsch } }) => !!wunsch.gift },
  { id: 'spielnacht', text: 'In der Geschenkefabrik schlafen alle. Fast alle', at: 'ort:werkstatt', weight: 5, when: ({ workshop: { spiel } }) => spiel.wach && spiel.station !== 'wach' },
];

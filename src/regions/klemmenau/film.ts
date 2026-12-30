import type { World } from '../../sim/world.ts';
import { an, between, dabei, dolly, fahrt, dort, nurMit, type Shot } from '../shots.ts';
import { AUSGUCK, KORB, SCHUTZRAUM } from './katzenwarte/lage.ts';
import { PLATINE, punkt } from './lage.ts';
import { AM_TELEFON, LEITWARTE } from './umspannwerk/lage.ts';

const warte = an(LEITWARTE, PLATINE), raum = an(SCHUTZRAUM), DIENST = 'klemmenau/umspannwerk:dienst';
const [TX, TZ] = punkt(LEITWARTE, ...AM_TELEFON);
/** Um vier ruft die Katzenwarte an. */
const telefoniert = (w: World): boolean => between(w, 16, 17) && dabei(w, DIENST).some((p) => Math.hypot(p.x - TX, p.z - TZ) < 0.8);

/** Vormittags macht sie ihre Runde über die Platine, und kommt um fünf die Katze, muss sie danach zum Sicherungskasten. */
const amPult = dort(DIENST, LEITWARTE.x, LEITWARTE.z, 5);

export const shots: readonly Shot[] = [
  dolly('strom-fern', 17, [197, 30, 52], [212, 26, 56], [240, 8, -18], [242, 8, -16], (w) => (between(w, 16.5, 22) ? 1.6 : 1), { auftakt: true, about: 'region:klemmenau', ap: 0.3 }),
  dolly('strom-telefon', 16, warte(4.6, 3, 11), warte(3, 2.6, 8), warte(1.6, 1.9, 1), warte(1.9, 1.9, 1.1), { ...nurMit(DIENST, 8, amPult), want: (w) => (telefoniert(w) && w.hour < 16.4 ? 8 : 0) }, { free: true, about: 'person:ingenieurin-ohmke' }),
  dolly('strom-leitwarte', 17, warte(-5, 3.4, 13), warte(-1, 2.8, 10.5), warte(0, 2, 0.8), warte(0.3, 2, 0.8), nurMit(DIENST, 1.6, amPult, (w) => !between(w, 8.4, 12.4) && !between(w, 15.4, 18.2)), { free: true, about: 'person:ingenieurin-ohmke', hochkant: fahrt(warte(-5, 3.6, 15), warte(-2, 3, 12.5), warte(-1.2, 2, 0.8), warte(-1, 2, 0.8)) }),
  dolly('strom-ausguck', 17, [371, 17, 29], [367, 15, 28], [AUSGUCK.x, KORB, AUSGUCK.z], [AUSGUCK.x, KORB + 1, AUSGUCK.z], nurMit('klemmenau/katzenwarte:ausguck', 1.8, (w) => dabei(w, 'klemmenau/katzenwarte:ausguck').some((p) => p.y > KORB - 1)), { about: 'person:katzenwart-schnurr' }),
  // Wenn die Katze kommt, ist die Tür zu.
  dolly('strom-schutzraum', 17, raum(1.6, 2, 11), raum(0.3, 1.7, 8.4), raum(0, 1.3, 0), raum(0, 1.2, -0.4), nurMit('klemmenau/katzenwarte:tee', 2.2, (w) => w.events.t.katze < 0), { free: true, about: 'ort:katzenwarte' }),
  // Eine Uhr mit Schwanz.
  dolly('strom-taktgeber', 17, [195, 6, 40], [189, 4.5, 35], [186, 6, 14.5], [186, 7, 14.5], () => 1.2, { about: 'ort:taktgeber', zeigt: ['ding:taktgeber'] }),
  // Wer hier Strom tankt, hüpft danach wieder los. Solange der Stammgast im Liegestuhl liegt, nachts sind alle Stühle leer.
  dolly('strom-ladestation', 17, [169, 8.6, 14.5], [167.4, 7, 11], [163.8, 3.2, -2.5], [163.8, 3.2, -2.5], nurMit('klemmenau/ladestation:stamm', 1), { about: null, zeigt: ['ding:ladehebel'] }),
];

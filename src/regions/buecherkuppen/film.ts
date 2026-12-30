import type { World } from '../../sim/world.ts';
import { an, between, dolly, fahrt, nurMit, type Shot } from '../shots.ts';
import { BUCH } from './aufklappbuch/masse.ts';
import { buch } from './aufklappbuch/zustand.ts';
import { DRUCKPRESSE } from './druckerei/masse.ts';

const seite = an(BUCH), offen = (w: World): boolean => buch(w).bilder.some((b) => b.auf);

export const shots: readonly Shot[] = [
  dolly('buch-fern', 17, [-198, 33, -48], [-212, 28, -54], [-248, 6, -150], [-252, 6, -150], () => 1, { auftakt: true, about: 'region:buecherkuppen', ap: 0.3 }),
  // Wer eine Zeile schafft, dem springt ein Bild entgegen. Vorher ist die Seite leer. Gegen halb sechs und nach neun klappt alles zu.
  dolly('buch-seite', 18, seite(30, 8.5, 30), seite(26, 7, 24), seite(22, 5, -3), seite(22, 5, -3), { want: (w) => (offen(w) && (between(w, 14.7, 16.5) || between(w, 18.6, 20)) ? 2.2 : 0), alive: offen }, { about: 'ort:aufklappbuch' }),
  // Hier braucht es niemanden: Der Drache klappt von selbst auf und niest. Nachts sieht man ihn kaum.
  dolly('buch-drache', 17, [-242, 11, -68], [-243.6, 9.2, -73], [-246, 6.4, -101], [-246, 6.6, -101], (w) => (offen(w) || !between(w, 7, 16.5) ? 0 : 1.3), { about: 'ort:aufklappbuch', zeigt: ['ding:papierdrache', 3] }),
  dolly('buch-rad', 17, [-259, 7.2, -137], [-261.5, 6, -140.5], [-271, 5, -156], [-271, 5, -156], (w) => (between(w, 7, 15.6) ? 0.9 : 0), { about: 'ort:papiermühle', zeigt: ['ding:papierrad'] }),
  dolly('buch-fall', 18, [-262, 7, -128], [-266, 6, -133], [-273, 9, -166], [-274, 11, -166], (w) => (w.daylight > 0.4 ? 0.7 : 0), { about: 'ort:lesebändchenfall' }),
  // Die Buchstaben springen und bilden ein Wort. Nachts stehen sie im Stall.
  dolly('buch-weide', 17, [-184, 6, -143], [-188, 4.2, -148], [-194, 2.2, -165], [-195, 2.4, -165], (w) => (between(w, 8, 14.6) ? 1.4 : 0), { about: 'ort:buchstabenweide', zeigt: ['ding:buchstaben', 3] }),
  dolly('buch-druckerei', 17, [-216, 5.5, -143], [-220, 4, -147], [-224, 3, -163], [-224, 2.6, -163], () => 1, { about: 'ort:druckerei', zeigt: [DRUCKPRESSE] }),
  dolly('buch-lesesaal', 11, [-277.6, 3.6, -123.4], [-279, 3.2, -126], [-281, 2.4, -140], [-281, 2.2, -140], () => 0.3, { about: 'ort:bibliothek' }),
  dolly('buch-rampe', 17, [-232, 33, -160], [-237, 32, -165], [-245, 30, -185], [-247, 30, -185], nurMit('buecherkuppen/bibliothek:starten', 2.4), { about: 'ort:fliegerrampe', hochkant: fahrt([-236, 35, -156], [-241, 34, -160], [-248, 29.6, -185], [-249, 29.6, -185]) }),
];

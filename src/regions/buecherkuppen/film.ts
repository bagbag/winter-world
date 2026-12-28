import { an, dolly, nurMit, type Shot } from '../shots.ts';
import { BUCH } from './aufklappbuch/masse.ts';
import { buch } from './aufklappbuch/zustand.ts';

const seite = an(BUCH);

export const shots: readonly Shot[] = [
  dolly('buch-fern', 17, [-198, 33, -48], [-212, 28, -54], [-248, 6, -150], [-252, 6, -150], () => 1, { auftakt: true, about: 'region:buecherkuppen', ap: 0.3 }),
  // Wer eine Zeile schafft, dem springt ein Bild entgegen. Vorher ist die Seite leer.
  dolly('buch-seite', 18, seite(30, 8.5, 30), seite(26, 7, 24), seite(22, 5, -3), seite(22, 5, -3), (w) => (buch(w).bilder.some((b) => b.auf) ? 2.2 : 0), { about: 'ort:aufklappbuch' }),
  dolly('buch-fall', 18, [-262, 7, -128], [-266, 6, -133], [-273, 9, -166], [-274, 11, -166], () => 0.9, { about: 'ort:lesebändchenfall' }),
  dolly('buch-weide', 17, [-184, 6, -143], [-188, 4.2, -148], [-194, 2.2, -165], [-195, 2.4, -165], () => 1, { about: 'ort:buchstabenweide' }),
  dolly('buch-druckerei', 17, [-216, 5.5, -143], [-220, 4, -147], [-224, 3, -163], [-224, 2.6, -163], () => 1, { about: 'ort:druckerei' }),
  dolly('buch-lesesaal', 17, [-276, 4, -121], [-279, 3.2, -126], [-281, 2.4, -140], [-281, 2.2, -140], () => 1, { about: 'ort:bibliothek' }),
  dolly('buch-rampe', 17, [-232, 33, -160], [-237, 32, -165], [-245, 30, -185], [-247, 30, -185], nurMit('buecherkuppen/bibliothek:starten', 2.4), { about: 'ort:fliegerrampe' }),
];

import { griff } from '../../../sim/griffe.ts';
import type { Griffe } from '../../contract.ts';
import { drinnen, type Tier } from './herde.ts';
import { BUCHSTABEN, WORT_DAUER, gemeint, mitDrehung } from './locken.ts';

const GRUSS: Record<Tier, string> = {
  A: 'Das A verbeugt sich. A wie Applaus!', B: 'Das B verbeugt sich. B wie Bär!', E: 'Das E verbeugt sich. E wie Elefant!', M: 'Das M verbeugt sich. M wie Maus!',
  O: 'Das O verbeugt sich. O wie Oh!', S: 'Das S verbeugt sich. S wie Suppe!', Z: 'Das Z verbeugt sich. Z wie Zebra!',
  a: 'Das kleine a verbeugt sich, bis es fast umfällt.', '!': 'Das Ausrufezeichen verbeugt sich. Zack, fertig!',
};
const IM_SCHLAF: Partial<Record<Tier, string>> = { Z: 'Psst, das N ist ein Z. Es liegt nur auf der Seite.', M: 'Psst, das W ist ein M. Es schläft kopfüber.' };
export const griffe: Griffe = {
  // Länger als das Wort dauert, sonst risse die Ruhe es mitten im Auftritt ab.
  [BUCHSTABEN]: {
    sekunden: WORT_DAUER + 1, weit: 18,
    da: (w) => (drinnen(w) ? 'Die Buchstaben schlafen im Stall.' : 'Die Buchstaben grasen.'),
    sagt: (w, { mal }) => {
      const { tipps } = griff(w, BUCHSTABEN), tier = gemeint(tipps.at(-1)!.wo);
      if (drinnen(w)) return mal % 3 === 0 ? 'Da hüpft der ganze Stall im Schlaf, von A bis Z.' : IM_SCHLAF[tier] ?? 'Ein verschlafener Hüpfer. Gute Nacht, Buchstabe!';
      if (mal % 3 === 0) return mal > 3 ? 'Schon wieder OMA! Setzer Blocksatz hat nichts gesehen.' : 'OMA! Huch, ein Wort. Schnell wieder auseinander!';
      return mitDrehung(tipps, mal) ? 'Und noch einmal, jetzt mit Drehung!' : GRUSS[tier];
    },
  },
};

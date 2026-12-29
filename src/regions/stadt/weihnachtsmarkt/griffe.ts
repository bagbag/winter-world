import type { Griffe } from '../../contract.ts';
import { griff } from '../../../sim/griffe.ts';
import { MERKT as BAUM_MERKT, kunst as lichterkunst, sternFort } from './lichterlauf.ts';
import { MERKT, kannDrehen, kunst, reiter, sindFort, stürmt } from './ritt.ts';

export const griffe: Griffe = {
  'ding:karussell': {
    sekunden: MERKT, weit: 9,
    sagt: (w, { mal }) => {
      const art = kunst(mal), c = w.market.carousel, fort = !stürmt(w) && sindFort(griff(w, 'ding:karussell').tipps);
      if (art === 'blick') return mal > 3 ? 'Schon wieder du! Alle Pferde schauen her.' : 'Nanu, wer tippt da? Alle Pferde schauen dich an.';
      if (art === 'ausritt') {
        if (fort) return 'Sie sind doch schon fort! Gleich kommen sie wieder.';
        if (stürmt(w)) return 'Bei Sturm sind die Pferde festgebunden. Heute bleibt es beim Zappeln.';
        return reiter(w) ? 'Ausgebüxt! Die Pferde sind oben am Dach, und wer draufsitzt, reitet mit.' : 'Ausgebüxt! Die Pferde sind oben am Dach, ganz ohne Reiter.';
      }
      if (fort) return 'Hopp! Ein Extrasprung, nur für dich.';
      if (!kannDrehen(w)) return 'Hüh! Die Pferde stellen sich auf die Hinterbeine. Sie wollen los!';
      return c.mounted.size ? 'Hüüü! Das Karussell legt los, und alle juchzen.' : c.phase === 'zu' ? 'Pst! Wenn keiner guckt, dreht es heimlich eine Runde.' : 'Hüüü! Das Karussell legt los.';
    },
  },
  'ding:markttanne': {
    sekunden: BAUM_MERKT, weit: 13,
    sagt: (w, { mal }) => {
      const art = lichterkunst(mal);
      if (sternFort(griff(w, 'ding:markttanne').tipps)) return 'Moment, der Stern ist noch unterwegs!';
      if (art === 'wirbel') return 'Jetzt tanzen die Farben im Kreis um den Baum.';
      if (art === 'rutsch') return mal > 3 ? 'Huiii! Dem Stern hat es gefallen. Da kommt er schon wieder.' : 'Huiii! Der Stern kommt zu dir herunter. Gleich will er wieder heim.';
      return w.power.level[2]! < 0.4 ? 'Kein Strom? Der Baum hat noch buntes Licht aufgespart.' : 'Das Licht klettert bunt hinauf, und oben strahlt der Stern.';
    },
  },
};

import { griff } from '../../../sim/griffe.ts';
import { houseOf } from '../../../world/layout.ts';
import type { Griffe } from '../../contract.ts';
import { pointeLäuft } from '../pointe.ts';
import { FIGUREN, SEKUNDEN } from './figurenspiel.ts';
import { FAHRT, MERKT, kunst } from './kastenpost.ts';

export const griffe: Griffe = {
  [FIGUREN.id]: {
    sekunden: SEKUNDEN, weit: 9, stets: FIGUREN.stets,
    sagt: (w, { mal }) => FIGUREN.satz(w, mal, ['Nanu? Nummer 3 ist gar nicht weg. Nummer 3 badet nur.', 'Hopp, auf die Füße! Oh, da oben wird ihm schwindelig.', 'Der Sieger! Er verbeugt sich, dann muss er wieder schmelzen.'], 'Einen Augenblick! Die Schneefiguren sind noch nicht fertig.'),
  },
  'ding:wunschkasten': {
    sekunden: MERKT, weit: 8,
    sagt: (w, { mal }) => {
      if (pointeLäuft(griff(w, 'ding:wunschkasten').tipps, FAHRT.ende)) return 'Der Kasten ist leer. Der Briefwichtel ist noch unterwegs!';
      const art = kunst(mal);
      if (art === 'hicks') return 'Hicks! Der Kasten hat Schluckauf. Nanu, wer lugt denn da heraus?';
      if (art === 'fahrt') return mal > 3 ? 'Noch einmal! Der Briefwichtel landet jedes Mal auf dem Kopf.' : 'Huiii! Der Briefwichtel ist die Post von heute. Er landet kopfüber im Schnee.';
      return w.power.level[houseOf('post').quarter]! < 0.4 ? 'Kein Strom? Dann pustet drinnen eben jemand selbst.' : 'Schlupp! Der Kasten schluckt einen Brief, und ab geht’s durch den Looping.';
    },
  },
};

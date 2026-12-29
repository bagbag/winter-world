import { griff } from '../../../sim/griffe.ts';
import { houseOf } from '../../../world/layout.ts';
import type { Griffe } from '../../contract.ts';
import { pointeLäuft } from '../pointe.ts';
import { FAHRT, MERKT, kunst } from './kastenpost.ts';

export const griffe: Griffe = {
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

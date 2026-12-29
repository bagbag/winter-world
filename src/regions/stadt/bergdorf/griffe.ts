import type { Griffe } from '../../contract.ts';
import { MERKT, nacht, weg } from './kitz.ts';

const WEG = { luft: 'Mäh, mäh, mäh! Eine nach der anderen, und das Kitz macht Luftsprünge.', schirm: 'Boing! Das Kitz ist auf den Sonnenschirm gesprungen.', dach: 'Boing, boing! So kommen die Ziegen also aufs Dach.', zurück: 'Mäh! Und auf demselben Weg wieder herunter.' } as const;

export const griffe: Griffe = {
  'ding:kapellenglocke': {
    sekunden: 7, weit: 14,
    sagt: (w, { mal }) =>
      mal > 5 ? 'Bim! Der Berg hat sich ein Kissen über den Gipfel gezogen.' : mal > 2 ? (w.hour < 7 || w.hour > 19 ? 'Bim, bim, bim! Der Berg ist wach. Die Ziegen auch.' : 'Bim, bim, bim! Der Berg ist wach. Die Ziegen hüpfen.')
      : mal > 1 ? 'Bim! Der Berg dreht sich auf die andere Seite.' : 'Bim. Ganz leise. Der Berg schnarcht weiter.',
  },
  'ding:ziegen': {
    sekunden: MERKT, weit: 10,
    da: (w) => (nacht(w.hour) ? 'Die Ziegen sind im Stall.' : 'Die Ziegen sind da.'),
    sagt: (w, { mal }) => (nacht(w.hour) ? (mal > 2 ? 'Mäh, mäh, mäh! Jetzt ist der ganze Stall wach.' : mal > 1 ? 'Mäh, mäh! Das Kitz hat auch noch etwas zu sagen.' : 'Mäh. Im Stall wird noch geredet.') : WEG[weg(mal)]),
  },
};

import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:schulglocke': {
    sekunden: 8, weit: 14,
    tut: (w) => w.chronicle.log('griff', 'In der Baumschule läutete es, und alle standen still. Der Lehrer hat keinen Unterschied bemerkt.', 3),
    sagt: (w, { mal }) =>
      mal > 5 ? 'Bimmel! Der Große in der letzten Reihe wächst schon wieder.' : mal > 1 ? 'Bimmel! Noch gerader geht es kaum.' : w.hour < 6.5 || w.hour >= 20.5 ? 'Bimmel! Pscht. Die Kleinen schlafen im Stehen.' : 'Bimmel! Alle stehen stramm. Einer hat sich schnell noch umgedreht.',
  },
};

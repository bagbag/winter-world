import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:salzturm': {
    sekunden: 6, weit: 16,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Rumpel, rumpel, plopp! Ein Riesenklumpen.' : mal % 3 === 2 ? 'Noch mehr Salz! Der Zeiger saust nach unten.' : 'Rutsch! Rosa Salz für glatte Straßen.'),
  },
  'ding:paketbeine': {
    sekunden: 6, weit: 16,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Da kommt ja die ganze Paketfamilie!' : mal % 3 === 2 ? 'Das Paket hat Beine! Und wie es rennt.' : 'Psst! Da guckt ein Paket um die Ecke.'),
  },
};

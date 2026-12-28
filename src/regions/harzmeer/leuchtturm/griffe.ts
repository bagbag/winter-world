import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:nebelhorn': {
    sekunden: 8, weit: 30,
    sagt: (w, { mal }) =>
      mal > 5 ? 'Tuuut! Die Möwen wissen es jetzt.' : mal > 2 ? 'Tuuut! Vor Schreck fliegen die Möwen einen Purzelbaum.' : mal > 1 ? 'Tuuut! Die Möwen drehen noch eine Runde.'
      : w.weather.kind === 'nebel' || w.weather.kind === 'sturm' ? 'Tuuut! Heute tutet es sowieso. Doppelt hält besser.' : 'Tuuut! Kein Nebel weit und breit. Nur Möwen.',
  },
};

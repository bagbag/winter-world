import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:blasebalg': {
    sekunden: 5, weit: 20,
    sagt: (_, { mal, wer }) =>
      mal > 5 ? 'Puh! Der Ofen sagt danke. Ihm ist jetzt warm genug.' : mal > 2 ? 'Pffft! Da fliegen die Funken.' : mal > 1 ? 'Pffft! Gleich noch einmal, dann fliegt etwas.' : wer.length ? 'Pffft! Der Ofen glüht auf. Einmal weniger pumpen für die anderen.' : 'Pffft! Der Ofen holt tief Luft und glüht auf.',
  },
};

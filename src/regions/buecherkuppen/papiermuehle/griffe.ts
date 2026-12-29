import type { Griffe } from '../../contract.ts';

export const griffe: Griffe = {
  'ding:papierrad': {
    sekunden: 6, weit: 18,
    sagt: (_, { mal }) => (mal % 3 === 0 ? 'Huiii! Meister Bütten hat Flieger gefaltet.' : mal % 3 === 2 ? 'Noch schneller! Die Blätter fliegen nur so.' : 'Platsch! Das Mühlrad spritzt mit Papier.'),
  },
};

import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  // Vor dem Güterschuppen: Ein Päckchen bekommt Beine und läuft davon.
  dolly('bauhof', 17, [-16.5, 4.8, 69.6], [-20, 3.8, 66.8], [-22.8, 2.4, 57], [-22.8, 2.4, 57], () => 0.9, { about: 'ort:bauhof', zeigt: ['ding:paketbeine'] }),
];

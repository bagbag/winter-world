import { dolly, fahrt, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  // Von rechts oben: Weiter links hängen die Seile der Bahn vor den Häusern. Hochkant fallen sie aus dem Bild, dafür stünde von rechts eine Tanne vor der Alm.
  dolly('bergdorf', 18, [78, 19, -2], [75.6, 17.2, -6.5], [68.5, 13.2, -22], [68.5, 13.2, -22], () => 1, { about: 'ort:bergdorf', zeigt: ['ding:ziegen'], hochkant: fahrt([71.4, 18, -2], [70, 16.5, -6], [68.5, 12.8, -22], [68.5, 12.8, -22]) }),
];

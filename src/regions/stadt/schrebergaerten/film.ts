import { dolly, type Shot } from '../../shots.ts';

export const shots: readonly Shot[] = [
  dolly('gärten', 17, [-26, 3.6, 82.5], [-17, 3.2, 81], [-20, 0.9, 70], [-15, 0.9, 70], () => 0.8, { about: 'ort:gärten', zeigt: ['ding:gartenbahn'] }),
  // Zwerge und Elefant schauen, ob jemand schaut.
  dolly('gärten-zwerge', 17, [28, 4, 84], [26.4, 3.1, 80.5], [26.4, 0.9, 71.6], [26.4, 0.9, 71.6], () => 0.8, { about: 'ort:gärten', zeigt: ['ding:gartenzwerge'] }),
  dolly('gärten-elefant', 17, [15, 4, 83], [16.8, 3.1, 80.2], [20, 1.1, 72], [20, 1.1, 72], () => 0.8, { about: 'ort:gärten', zeigt: ['ding:eiselefant'] }),
];

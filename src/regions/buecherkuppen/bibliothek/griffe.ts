import type { Griffe } from '../../contract.ts';
import { SPANNEN } from './masse.ts';
import { bereit, bibliothek, starte, type Dach } from './zustand.ts';

const FLUG: Readonly<Record<Dach, string>> = {
  druckerei: 'Er soll zur Bibliothek. Er fliegt zur Druckerei.', bibliothek: 'Er soll zur Mühle. Er landet auf dem stillsten Dach.',
  'mühle': 'Er soll zur Druckerei. Bütten bekommt sein Papier zurück.', schule: 'Er soll überallhin, nur nicht zur Schule. Er fliegt zur Schule.',
};
export const griffe: Griffe = {
  'ding:flieger': {
    sekunden: SPANNEN[1],
    nein: (w) =>
      w.weather.kind === 'sturm' ? 'Bei Sturm bleibt jeder Flieger am Boden.'
      : bereit(w) ? null : 'Der Schlitten fährt noch zurück. Gleich geht es wieder.',
    tut: starte,
    sagt: (w) => FLUG[bibliothek(w).dach],
  },
};

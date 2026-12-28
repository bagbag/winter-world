import { KIND } from '../../../view/windows.ts';
import { MASSE, type Masse } from './masse.ts';

/** Die acht Häuser aus G6: Maße aus masse.ts, dazu Farben, Fenster und Macken */
export type Entwurf = Masse & {
  readonly key: string; readonly nr: number;
  readonly rise: number;
  readonly wall: number; readonly trim: number; readonly roof: number; readonly door: number;
  readonly kinds: readonly number[];
  /** Was beim Zusammenbauen schiefging. Alle halten es für Absicht. */
  readonly macke: 'obertuer' | 'laden-verdreht' | 'preisschild' | 'kamin-schief' | 'teilenummer' | 'wetterklammer' | 'knopffenster' | 'geschenk';
};
const K = KIND;
export const ENTWUERFE: readonly Entwurf[] = [
  { key: 'bau-1', nr: 1, ...MASSE[0]!, rise: 2.2, wall: 0xd98a6a, trim: 0xf3e6cf, roof: 0x5a3f3a, door: 0x2f6a6a, kinds: [K.familie, K.katze, K.pflanze], macke: 'preisschild' },
  { key: 'bau-2', nr: 2, ...MASSE[1]!, rise: 2, wall: 0x8fb7a4, trim: 0xf6efe0, roof: 0x7d3f33, door: 0x8a3b2c, kinds: [K.leser, K.pflanze, K.bogen, K.baum], macke: 'obertuer' },
  { key: 'bau-3', nr: 3, ...MASSE[2]!, rise: 2.4, wall: 0xdcc27c, trim: 0xffffff, roof: 0x3f5666, door: 0x7a3550, kinds: [K.regal, K.familie, K.bogen], macke: 'knopffenster' },
  { key: 'bau-4', nr: 4, ...MASSE[3]!, rise: 2.1, wall: 0x7f9fc0, trim: 0xf2ead8, roof: 0x47414d, door: 0xc8772f, kinds: [K.pflanze, K.katze, K.leser, K.baum], macke: 'kamin-schief' },
  { key: 'bau-5', nr: 5, ...MASSE[4]!, rise: 2.3, wall: 0xc9a5bd, trim: 0xf8f1e6, roof: 0x6b4334, door: 0x3f5f46, kinds: [K.bogen, K.familie, K.regal], macke: 'teilenummer' },
  { key: 'bau-6', nr: 6, ...MASSE[5]!, rise: 2, wall: 0xefe3cb, trim: 0x8a5a3a, roof: 0x963f2e, door: 0x35506b, kinds: [K.baum, K.leser, K.pflanze, K.katze], macke: 'laden-verdreht' },
  { key: 'bau-7', nr: 7, ...MASSE[6]!, rise: 2.3, wall: 0x6f9478, trim: 0xf6eeda, roof: 0x4d3a35, door: 0xd2a13a, kinds: [K.katze, K.baum, K.leser], macke: 'wetterklammer' },
  { key: 'bau-8', nr: 8, ...MASSE[7]!, rise: 2.1, wall: 0xb8604c, trim: 0xf6ead2, roof: 0x3d4f52, door: 0xf0e4c8, kinds: [K.familie, K.regal, K.baum, K.bogen], macke: 'geschenk' },
];

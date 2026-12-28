import type { RegionLife } from '../contract.ts';
import { life as muehlen } from './muehlen/life.ts';
import { life as schafweide } from './schafweide/life.ts';
import { life as spinnerei } from './spinnerei/life.ts';

/** Bewohner der Wollweiden. Packer Ballen hat auch den Sicherungskasten am Turm der Spinnerei. */
export const life: RegionLife = {
  key: 'wollweiden',
  repair: {
    who: 'Packer Ballen', node: 'rampe', stand: { at: [-227.38, 127.95], face: [-228.4, 127.95] },
    note: 'steckt eine Garnrolle als Sicherung ein', done: 'Packer Ballen hat in den Wollweiden eine Garnrolle eingesetzt. Es leuchtet wieder.',
  },
  districts: { 'wollweiden/muehlen': muehlen, 'wollweiden/spinnerei': spinnerei, 'wollweiden/schafweide': schafweide },
};

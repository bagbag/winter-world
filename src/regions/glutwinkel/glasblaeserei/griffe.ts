import type { Griffe } from '../../contract.ts';
import { busy } from '../dienst.ts';
import { KUGEL, SEKUNDEN } from './pusten.ts';

export const griffe: Griffe = {
  [KUGEL]: {
    sekunden: SEKUNDEN, weit: 14,
    sagt: (w, { mal }) =>
      mal % 3 === 0 ? 'Oh nein, viel zu groß! Gleich macht es … plopp!'
      : mal % 3 === 2 ? (busy(w, 'glutwinkel/glasblaeserei:malertisch') !== null ? 'Malgehilfe Tupfer leiht ihr seinen Pinsel. Hallo, Gesicht!' : 'Ein Pinsel hüpft aus dem Glas und malt. Hallo, Gesicht!')
      : busy(w, 'glutwinkel/glasblaeserei:pfeife') !== null ? 'Pfff! Perle pustet, und die Kugel bekommt einen dicken Bauch.' : 'Pfff! Perle ist nicht da, da pustet die Pfeife eben allein.',
  },
};

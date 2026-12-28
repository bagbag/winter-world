import { GOODS } from '../../../sim/freight.ts';
import type { Level, Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { between } from '../../shots.ts';
import { DRY, WARE, inHänden } from '../kit.ts';
import { kragenknopf } from './kragenknopf.ts';
import { kofferDa, last, type Ware } from './life.ts';
import { HALLE } from './plan.ts';

/** Stapel hat von 5 bis 21 Uhr Dienst. */
const besetzt: Level = (w) => (between(w, 5, 21) ? dusk(w) : 0);
/** Laufkatze hochgezogen und leer. Sie darf erst laufen, wenn auf beiden Gleisen offene Wagen halten. */
const RUHE = 0.85;

/** Stapel in der Reihe des Modells. Band bringt kein Wagen des Rings, dieser Stapel bleibt. */
const REIHE = (['holz', 'band', 'papier', 'mehl', 'glas', 'salz'] as const).map((w) => GOODS.findIndex((g) => g.good === w));

export const scene: Scene = {
  build: (site) => {
    const halle = place(site, kragenknopf, HALLE, 0, besetzt);
    const stücke = (['holz', 'papier', 'salz'] as const).map((ware: Ware) => ({ ware, teil: site.part((g) => void g.box(0.36, 0.24, 0.3, 0, 0, 0, WARE[ware], DRY)) }));
    return {
      update: (w) => {
        halle.pose({ turn: RUHE, koffer: kofferDa(w), stapel: REIHE.map((i) => w.ring.freight.pile[i] ?? 0.8) });
        const trägt = last(w);
        for (const { ware, teil } of stücke) inHänden(teil, trägt?.ware === ware ? trägt.wer : null);
      },
    };
  },
};

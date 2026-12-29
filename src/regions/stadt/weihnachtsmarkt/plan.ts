import type { Spot } from '../../../contract.ts';
import { TAU } from '../../../core/math.ts';
import { MARKET, TREE } from '../../../world/town.ts';
import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { SPITZE, breit } from './lichterlauf.ts';
import { ganz } from '../../umriss.ts';

/** Stellen rund um etwas Rundes. Sie liegen davor und nicht darin, damit man es von jeder Seite trifft. */
const ringsum = (x: number, z: number, r: number, y: number, n: number): Spot[] => Array.from({ length: n }, (_, i) => ({ x: x + Math.sin((i / n) * TAU) * r, y, z: z + Math.cos((i / n) * TAU) * r }));
const { x, z } = MARKET.carousel, [tx, tz] = TREE;
// Dicht an dicht und mit kurzem Fang: Wer jemanden davor antippt, meint den und nicht das Karussell.
const karussell = [...ringsum(x, z, 2.55, 2.35, 14), ...ringsum(x, z, 2.3, 0.75, 12), ...ringsum(x, z, 1.75, 3.2, 10), ...ringsum(x, z, 0.8, 3.75, 5)];
const baum = [...[1.9, 3.1, 4.3, 5.5, 6.7, 7.9, 9.1].flatMap((y) => ringsum(tx, tz, breit(y) + 0.25, y, Math.ceil(breit(y) * 5) + 3)), { x: tx, y: SPITZE, z: tz }];

export const plan: Content = {
  things: [
    { kind: 'griff', id: 'ding:karussell', place: 'ort:markt', name: 'Karussell', verb: 'Das Karussell anschubsen', sign: 'stand', at: karussell[0]!, also: karussell.slice(1), reach: 0.8, brass: false },
    { kind: 'griff', id: 'ding:markttanne', place: 'ort:baum', name: 'Lichter am Großen Baum', verb: 'Die Lichter laufen lassen', sign: 'tanne', at: baum[0]!, also: baum.slice(1), reach: 0.8, brass: false },
  ],
  places: [
    ganz(place('markt', 'Weihnachtsmarkt', 'Acht Buden, ein Karussell und der Geruch von gebrannten Mandeln.', 'stand', [-12, 2, 5], 1), [-26, 2], [0, 12.2], [-4, 14]),
    ganz(place('baum', 'Der Große Baum', 'Elf Einheiten hoch, davon eine Stern.', 'tanne', [-12, 6, 5], 2), [-15.2, -8.8], [0, 12], [2, 8]),
  ],
};

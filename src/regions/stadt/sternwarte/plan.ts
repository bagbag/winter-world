import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

/** Rund um die Kuppel, die ihren eigenen Mittelpunkt verdeckt */
const rundum = Array.from({ length: 8 }, (_, i) => ({ x: 86.4 + 5 * Math.sin((i * Math.PI) / 4), y: 39.6, z: -45.4 + 5 * Math.cos((i * Math.PI) / 4) }));
export const plan: Content = {
  places: [ganz(place('sternwarte', 'Sternwarte Tellerrand', 'Beobachtet das Große Auge. Das Fernrohr zeigt gerade auf dich.', 'stern', [86.4, 39, -45.4], 1), [83.5, 92], [35, 41.2], [-50.8, -41.5])],
  things: [
    { kind: 'griff', id: 'ding:fernrohr', place: 'ort:sternwarte', name: 'Fernrohr', verb: 'Dem Fernrohr zuzwinkern', sign: 'stern', at: rundum[0]!, also: rundum.slice(1), reach: 2.6, brass: false },
    { kind: 'griff', id: 'ding:winkschild', place: 'ort:sternwarte', name: 'Schild „Bitte zurückwinken!“', verb: 'Winken', sign: 'stern', at: { x: 90.15, y: 36.85, z: -41.6 }, reach: 1, brass: false },
  ],
};

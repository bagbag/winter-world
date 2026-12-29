import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';
import { ganz } from '../../umriss.ts';

/** Palas und Hof sind wie in `boden.ts` gedreht. */
const ry = 0.4;
/** Die Kammer liegt tief im offenen Turm, dessen Rundung zählt aber als Wand. Gezielt wird deshalb davor: von vorn, von beiden Seiten, flach und von oben. */
const vorDemTurm = [0, 0.5, -0.5].flatMap((seite) => [0.15, 0.45].map((steil) => ({ x: -83.55 + 3.4 * Math.sin(seite), y: 15.35 + 3.4 * Math.tan(steil), z: -33.85 + 3.4 * Math.cos(seite) })));
export const plan: Content = {
  blocks: [
    { x: -83.75, z: -33.15, ry: 0, w: 4.6, d: 4.6, top: 10.8, solid: true }, // Bergfried
    { x: -79.29, z: -38.73, ry, w: 7, d: 0.5, top: 7.2, solid: true }, // Giebel
    { x: -74.85, z: -36.48, ry, w: 0.5, d: 7.2, top: 2.4, solid: true }, // Ostmauer
    { x: -81.13, z: -36.43, ry, w: 0.5, d: 2.4, top: 1.2, solid: true }, // Westmauer
    { x: -78.86, z: -30.23, ry, w: 1.05, d: 0.7, top: 3.6, solid: true }, // Torpfeiler
    { x: -75.88, z: -31.48, ry, w: 1.05, d: 0.7, top: 2.8, solid: true },
    { x: -80.36, z: -29.48, ry, w: 1.7, d: 1.7, top: 2.2, solid: true }, // Zisterne
  ],
  things: [
    { kind: 'griff', id: 'ding:zisterne', place: 'ort:burgruine', name: 'Brunnen', verb: 'Schneeball in den Brunnen werfen', sign: 'kurbel', at: { x: -80.36, y: 9.1, z: -29.48 }, reach: 1.25, brass: false },
    { kind: 'griff', id: 'ding:turmladen', place: 'ort:burgruine', name: 'Fensterladen im Turm', verb: 'An den Laden klopfen', sign: 'haus', at: vorDemTurm[0]!, also: vorDemTurm.slice(1), reach: 1.6, brass: false },
  ],
  places: [ganz(place('burgruine', 'Burgruine', 'Das Feuer brennt immer. Wer es schürt, ist ungeklärt.', 'flamme', [-80, 10, -33], 1), [-86.3, -72.7], [5.6, 19], [-40.4, -28.3])],
};

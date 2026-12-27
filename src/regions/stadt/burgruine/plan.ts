import type { Content } from '../../contract.ts';
import { place } from '../ort.ts';

/** Palas und Hof sind wie in `boden.ts` gedreht. */
const ry = 0.4;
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
  places: [place('burgruine', 'Burgruine', 'Das Feuer brennt immer. Wer es schürt, ist ungeklärt.', 'flamme', [-80, 10, -33], 1)],
};

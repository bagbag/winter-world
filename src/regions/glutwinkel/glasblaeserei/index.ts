import { kugelallee, type AlleeState } from './allee.ts';
import { blaeserei, type BlaesereiState } from './blaeserei.ts';
import { eierkarton, type KartonState } from './eierkarton.ts';
import type { GlassModel } from './kit.ts';

export { LATERNEN, kugelallee } from './allee.ts';
export { PIVOT, REGAL, blaeserei, blasgang, zweiteWahl } from './blaeserei.ts';
export { MULDEN, eierkarton } from './eierkarton.ts';
export { mount } from './view.ts';
export type { AlleeState } from './allee.ts';
export type { BlaesereiState } from './blaeserei.ts';
export type { KartonState } from './eierkarton.ts';

/** Lagevorschlag in Tischkoordinaten, Orte aus geschichten.md Region 6. */
export type Placed<S> = { readonly model: GlassModel<S>; readonly x: number; readonly z: number; readonly ry: number };
export const areal: { readonly blaeserei: Placed<BlaesereiState>; readonly allee: Placed<AlleeState>; readonly karton: Placed<KartonState> } = {
  blaeserei: { model: blaeserei, x: 268, z: -152.5, ry: 0 },
  // Beide stehen nördlich des Rings (Achse hier bei z = −139). Das Ende ohne Guckkugel zeigt zur Bläserei. Auf Gelände mit Höhe neu erzeugen: kugelallee(ground).
  allee: { model: kugelallee(), x: 247.5, z: -153, ry: -Math.PI / 2 },
  karton: { model: eierkarton, x: 320, z: -120, ry: 0 },
};

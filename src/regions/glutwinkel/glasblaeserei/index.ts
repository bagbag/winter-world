import { kugelallee, type AlleeState } from './allee.ts';
import { blaeserei, type BlaesereiState } from './blaeserei.ts';
import { eierkarton, type KartonState } from './eierkarton.ts';
import type { GlassModel } from './kit.ts';
import { ALLEE, BLAESEREI, KARTON, type Lage } from '../lage.ts';

export { LATERNEN, kugelallee } from './allee.ts';
export { GLUTLOCH, REGAL, hülle, innen, raumplan, zweiteWahl } from './blaeserei.ts';
export { MULDEN } from './eierkarton.ts';
export type { AlleeState } from './allee.ts';
export type { BlaesereiState } from './blaeserei.ts';
export type { KartonState } from './eierkarton.ts';

/** Bauwerke mit ihrer Lage am Tisch. Alle drei stehen auf ebenen Bauflächen. */
export type Placed<S> = { readonly model: GlassModel<S>; readonly at: Lage };
export const areal: { readonly blaeserei: Placed<BlaesereiState>; readonly allee: Placed<AlleeState>; readonly karton: Placed<KartonState> } = {
  blaeserei: { model: blaeserei, at: BLAESEREI },
  allee: { model: kugelallee(), at: ALLEE },
  karton: { model: eierkarton, at: KARTON },
};

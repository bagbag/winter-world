import { heightAt } from '../../../world/layout.ts';

export { bergstation } from './gipfel.ts';
export { GAESTE, huette } from './huette.ts';
export { mittelstation } from './mitte.ts';
export { talstation } from './tal.ts';

/** Die Skifahrer verschwinden laut Simulation bei (103 / −2,4) in der Tür. */
export const HUETTE = { x: 105.25, y: heightAt(105.25, -2.4), z: -2.4, ry: -Math.PI / 2 } as const;

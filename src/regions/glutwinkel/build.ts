import type { RegionScene } from '../contract.ts';
import { scene as glasblaeserei } from './glasblaeserei/build.ts';
import { scene as grosserOfen } from './grosser-ofen/build.ts';

/** Zwischen den Arealen steht noch nichts Eigenes. */
export const scene: RegionScene = {
  build: () => null,
  districts: { 'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/glasblaeserei': glasblaeserei },
};

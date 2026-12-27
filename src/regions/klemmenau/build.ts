import type { RegionScene } from '../contract.ts';
import { scene as katzenwarte } from './katzenwarte/build.ts';
import { scene as umspannwerk } from './umspannwerk/build.ts';

/** Zwischen den Arealen steht noch nichts Eigenes. */
export const scene: RegionScene = {
  build: () => null,
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte },
};

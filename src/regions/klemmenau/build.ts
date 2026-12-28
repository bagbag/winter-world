import type { RegionScene } from '../contract.ts';
import { scene as katzenwarte } from './katzenwarte/build.ts';
import { scene as ladestation } from './ladestation/build.ts';
import { scene as land } from './land/build.ts';
import { scene as umspannwerk } from './umspannwerk/build.ts';

export const scene: RegionScene = {
  ...land,
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte, 'klemmenau/ladestation': ladestation },
};

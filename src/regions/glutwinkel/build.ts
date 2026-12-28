import type { RegionScene } from '../contract.ts';
import { scene as glasblaeserei } from './glasblaeserei/build.ts';
import { scene as grosserOfen } from './grosser-ofen/build.ts';
import { scene as land } from './land/build.ts';
import { scene as mantelkoffer } from './mantelkoffer/build.ts';

export const scene: RegionScene = {
  ...land,
  districts: { 'glutwinkel/grosser-ofen': grosserOfen, 'glutwinkel/mantelkoffer': mantelkoffer, 'glutwinkel/glasblaeserei': glasblaeserei },
};

import type { RegionScene } from '../contract.ts';
import { scene as bauplaetze } from './bauplaetze/build.ts';
import { scene as land } from './land/build.ts';
import { scene as rathaus } from './rathaus/build.ts';

export const scene: RegionScene = {
  ...land,
  districts: { 'vorlaeufig/rathaus': rathaus, 'vorlaeufig/bauplaetze': bauplaetze },
};

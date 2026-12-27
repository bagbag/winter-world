import type { RegionScene } from '../contract.ts';
import { scene as bibliothek } from './bibliothek/build.ts';
import { scene as druckerei } from './druckerei/build.ts';
import { scene as papiermuehle } from './papiermuehle/build.ts';

export const scene: RegionScene = {
  build: () => null,
  districts: { 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek },
};

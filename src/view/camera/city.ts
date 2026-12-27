import { plans } from '../../regions/all-plans.ts';
import type { Block, Content, RegionPlan } from '../../regions/contract.ts';
import type { World } from '../../sim/world.ts';
import { plantTrees } from '../nature.ts';
import type { Setting } from './rig.ts';
import { Sight } from './sight.ts';
import { cityTerrain, citySolids, cityWalls, movers } from './solids.ts';

/**
 * Grundflächen der Regionen als Hindernisse; eine Region zählt, sobald sie in `plans` steht.
 * Die Stadt fehlt: Ihre Bauten stehen genauer in solids.ts, mit offenen Toren und Vordächern, die ein ganzer Kasten verschlösse.
 */
export const regionBlocks = (list: readonly RegionPlan[] = Object.values(plans)): Block[] =>
  list.filter((p) => p.key !== 'stadt').flatMap((p): Content[] => [p, ...Object.values(p.districts)]).flatMap((c) => c.blocks ?? []);

/** Die Stadt im Bastelzimmer, wie `CameraRig` und `FilmGuard` sie brauchen. Einmal bauen und beiden geben. */
export const citySetting = (w: World, trees = plantTrees()): Setting => ({
  sight: new Sight(cityTerrain, citySolids(trees, regionBlocks())),
  walls: cityWalls,
  movers: (ahead) => movers(w, ahead),
  room: { x0: -300, x1: 300, z0: -210, z1: 350 },
  view: { min: 3.4, max: 166 },
  rim: -4.4,
});

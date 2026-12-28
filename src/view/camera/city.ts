import { plans } from '../../regions/all-plans.ts';
import type { Block, Content, RegionPlan } from '../../regions/contract.ts';
import type { Shown } from '../../shown.ts';
import { HALF_X, HALF_Z } from '../../world/layout.ts';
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

/** Der Tisch im Bastelzimmer, wie `CameraRig` und `FilmGuard` sie brauchen. Einmal bauen und beiden geben. */
export const citySetting = (shown: Shown, trees = plantTrees()): Setting => ({
  sight: new Sight(cityTerrain, citySolids(trees, regionBlocks())),
  walls: cityWalls,
  movers: (ahead) => movers(shown.world, ahead),
  // Die Totale steht hinter den Zimmerwänden: `Room` lässt die Wand weg, vor der die Kamera draußen ist.
  room: { x0: -HALF_X - 340, x1: HALF_X + 340, z0: -HALF_Z - 480, z1: HALF_Z + 480 },
  view: { min: 3.4, max: 480 },
  rim: -4.4,
});

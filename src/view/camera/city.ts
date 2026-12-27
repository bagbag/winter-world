import type { World } from '../../sim/world.ts';
import { plantTrees } from '../nature.ts';
import type { Setting } from './rig.ts';
import { Sight } from './sight.ts';
import { cityTerrain, citySolids, cityWalls, movers } from './solids.ts';

/** Die Stadt im Bastelzimmer, wie `CameraRig` und `FilmGuard` sie brauchen. Einmal bauen und beiden geben. */
export const citySetting = (w: World, trees = plantTrees()): Setting => ({
  sight: new Sight(cityTerrain, citySolids(trees)),
  walls: cityWalls,
  movers: (ahead) => movers(w, ahead),
  room: { x0: -300, x1: 300, z0: -210, z1: 350 },
  view: { min: 3.4, max: 166 },
  rim: -4.4,
});

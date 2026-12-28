/**
 * Bauten auf den Nähten zwischen den Regionen. Sie gehören keiner allein und haben deshalb ein eigenes Budget.
 * Grundflächen, an denen man sich stoßen kann, stehen in den Plänen der Region, auf deren Boden sie liegen.
 */
import type { XZ } from '../../core/path.ts';
import type { RegionKey } from '../../world/table/regions.ts';
import type { Budget, DistrictId, Scene } from '../contract.ts';
import { klein } from '../plot.ts';
import { glut } from './glut/build.ts';
import { meer } from './meer/build.ts';
import { bogen } from './papier/bogen.ts';
import { leinen } from './papier/leinen.ts';
import { platine } from './platine/build.ts';
import { strickrand } from './strickrand/build.ts';

export type Naht = {
  readonly id: DistrictId; readonly scene: Scene; readonly budget: Budget;
  /** Beide müssen gebaut sein, die erste liefert den Strom. */
  readonly zwischen: readonly [RegionKey, RegionKey];
  /** Mitte, von der aus der Kern die Entfernung zur Kamera misst */
  readonly mitte: XZ;
};
/** Reine Kanten ohne Szene: lang, aber schmal */
const schmal: Budget = { ...klein, triangles: 14_000, near: 6_000, moving: 0, calls: 0, lamps: 0, people: 0 };
export const naehte: readonly Naht[] = [
  { id: 'naehte/strickrand', scene: strickrand, budget: { ...klein, lamps: 6 }, zwischen: ['streichholzwald', 'wollweiden'], mitte: [-265, 84] },
  { id: 'naehte/glut', scene: glut, budget: { ...klein, lamps: 4 }, zwischen: ['glutwinkel', 'gipsgebirge'], mitte: [209, -93] },
  { id: 'naehte/meer', scene: meer, budget: { ...klein, lamps: 4 }, zwischen: ['wollweiden', 'harzmeer'], mitte: [-137, 180] },
  { id: 'naehte/platine', scene: platine, budget: schmal, zwischen: ['klemmenau', 'stadt'], mitte: [134, 0] },
  { id: 'naehte/leinen', scene: leinen, budget: schmal, zwischen: ['buecherkuppen', 'gipsgebirge'], mitte: [-120, -97] },
  { id: 'naehte/bogen', scene: bogen, budget: schmal, zwischen: ['vorlaeufig', 'klemmenau'], mitte: [252, 80] },
];

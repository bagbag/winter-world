import { boardInset } from '../../world/table/shapes.ts';
import { buchrand, distanceTo, glutrand, planrand, regionAt, wollrand } from '../../world/table/index.ts';
import { MANN } from './glut/lage.ts';
import { SITZ } from './meer/lage.ts';
import { BAND, QUASTE } from './papier/lage.ts';
import { STRICKPLATZ } from './strickrand/lage.ts';

/**
 * Wo wegen einer Naht kein Baum steht: auf Strick nirgends, auf den übrigen Kanten nur so breit, wie sie sind, und dort, wo jemand
 * Platz braucht. Vor dem Saum der Decke bleiben gut drei Einheiten für Fransen und Heringe.
 */
export const aufNaht = (x: number, z: number): boolean => {
  const k = regionAt(x, z);
  const d = k === 'glutwinkel' ? glutrand(x, z) : k === 'buecherkuppen' ? buchrand(x, z) : k === 'vorlaeufig' ? planrand(x, z) : k === 'klemmenau' ? boardInset(x, z) : Infinity;
  return (k === 'wollweiden' && wollrand(x, z) > -3.4) || Math.abs(d) < 2.6 || distanceTo(STRICKPLATZ, x, z) < 2 || Math.hypot(x - MANN.x + 2, z - MANN.z - 3) < 11 || Math.hypot(x - SITZ.x, z - SITZ.z) < 9 || [...BAND, QUASTE].some(([a, b]) => Math.hypot(x - a, z - b) < 5.5);
};

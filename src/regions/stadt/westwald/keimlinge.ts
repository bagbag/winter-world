import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { F } from './kit.ts';
import { KEIMLINGE } from './lage.ts';

/** Am Westrand geht der Wald in den Streichholzwald über: erste Sämlinge mit roten Köpfen */
export function keimlinge(g: Geo): void {
  for (const { x, z, h } of KEIMLINGE) g.at(x, heightAt(x, z), z, x * 3, () => {
    const k = 0.07 + h * 0.03;
    g.box(k, h + 0.2, k, 0, -0.2, 0, F.schnitt, { stuff: 'holz', snow: 0.2 });
    g.ball(k * 1.05, 0, h, 0, F.rot, { sy: 1.6, snow: 0.6 }, 9);
    g.ball(k * 2.2, 0, 0, 0, F.schnee, { sy: 0.4, stuff: 'schnee' }, 8);
  });
}

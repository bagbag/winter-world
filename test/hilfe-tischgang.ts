import { ANFANG, ENDE, PFOTEN, RUNDE, trittVon } from '../src/regions/klemmenau/katzenwarte/tischgang.ts';
import { TABLE } from '../src/world/table/regions.ts';
import { ring } from '../src/world/table/network.ts';
import { heightAt, houses, inRect } from '../src/world/layout.ts';
import { blocks } from '../src/world/places.ts';

/** Höher gehoben als das steht eine Pfote auf nichts. */
export const HUB_FREI = 0.35;
/** Tritte, die auf einem Bau, dem Gleis, der Tischkante oder einem Hang stünden */
export function trittfrei(): string[] {
  const out: string[] = [];
  PFOTEN.forEach(({ phase }, i) => {
    for (let k = Math.ceil(ANFANG / RUNDE - phase); (k + phase) * RUNDE < ENDE; k++) {
      const { x, z } = trittVon(i, k), auf = x < TABLE.x1 && z < TABLE.z1;
      const kante = Math.min(Math.abs(x - TABLE.x1), Math.abs(z - TABLE.z1));
      if (kante < 2) out.push(`${i}:${k} Kante ${kante.toFixed(1)}`);
      if (!auf) continue;
      if ([...houses, ...blocks].some((b) => inRect(b, x, z, 1.4))) out.push(`${i}:${k} Bau`);
      if (ring.nearest(x, z).d < 3.4) out.push(`${i}:${k} Gleis`);
      const h = [[-1.6, 0], [1.6, 0], [0, -1.6], [0, 1.6]].map(([a, b]) => heightAt(x + a!, z + b!));
      if (Math.max(...h) - Math.min(...h) > 2.4) out.push(`${i}:${k} Hang`);
    }
  });
  return out;
}

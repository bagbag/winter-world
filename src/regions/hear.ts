import type { OfferId } from '../sim/visit.ts';
import type { World } from '../sim/world.ts';
import { heightAt } from '../world/layout.ts';
import { QUARTERS, type Quarter } from '../world/quarters.ts';

/** Fuß eines Bauwerks, wie ihn die Lagen der Regionen führen. Ohne `y` steht er auf dem Gelände. */
type Foot = { readonly x: number; readonly y?: number; readonly z: number; readonly ry: number } | readonly [x: number, y: number, z: number, ry: number];
/** Punkt eines Bauwerks auf dem Tisch; `y` zählt ab seinem Fuß. */
export function spot(foot: Foot, x: number, y: number, z: number): [number, number, number] {
  const o = 'x' in foot ? foot : { x: foot[0], y: foot[1], z: foot[2], ry: foot[3] }, c = Math.cos(o.ry), s = Math.sin(o.ry);
  return [o.x + x * c + z * s, (o.y ?? heightAt(o.x, o.z)) + y, o.z - x * s + z * c];
}
/** Stromviertel einer Quelle: Fällt es aus, verstummt sie. */
export const net = (q: Quarter): number => QUARTERS.indexOf(q);
/** Pegel eines Geräts, das nur klingt, solange dort jemand angekommen ist. Ohne Bewohner der Region bleibt es still. */
export const manned = (id: OfferId) => (w: World): number => (w.people.visits.rooms.get(id)?.seats.some((p) => p !== null && (p.within !== '' || p.pose !== 'geh')) ? 1 : 0);

import type { Place, Sign } from '../../contract.ts';
import type { Hold, Person, Pose } from '../../sim/people.ts';
import type { Acting, Script, Stand } from '../../sim/visit.ts';
import type { Deck } from '../contract.ts';

export type Lage = readonly [x: number, y: number, z: number, ry: number];
/** Ort im Gipsgebirge mit üblichem Blick darauf */
export const place = (id: string, name: string, text: string, sign: Sign, [x, y, z]: readonly [number, number, number], rank: 1 | 2 | 3, height = rank === 1 ? 34 : 20): Place =>
  ({ id: `ort:${id}`, region: 'region:gipsgebirge', name, text, sign, at: { x, y, z }, framing: { yaw: 0, pitch: 0.42, height }, rank });

/** Punkt eines Bauwerks auf dem Tisch */
export const at = ([x, , z, ry]: Lage, u: number, v: number): readonly [number, number] => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)];
/** Begehbares Rechteck in den Koordinaten eines Bauwerks; `height` gilt über dessen Fuß. */
export function deck(l: Lage, u0: number, u1: number, v0: number, v1: number, height: (u: number, v: number) => number): Deck {
  const [x0, y, z0, ry] = l, c = Math.cos(ry), s = Math.sin(ry), [x, z] = at(l, (u0 + u1) / 2, (v0 + v1) / 2);
  return { area: { x, z, ry, w: u1 - u0, d: v1 - v0 }, height: (a, b) => y + height((a - x0) * c - (b - z0) * s, (a - x0) * s + (b - z0) * c) };
}
/** Unter dem Suppenaufzug des Wetteramts: Hier stellt Haken den Topf in den Korb. Gehört beiden Arealen, deshalb steht die Stelle hier. */
export const KORB: readonly [number, number] = [13.15, -198.65], KORB_HAENGT: readonly [number, number] = [12.6, -199.2];

/** Arbeit: Nur wer sie im Tagesplan hat, kommt, und bleibt bis zum nächsten Schritt. Lang genug auch nach einem Zeitsprung, der den Aufenthalt kürzt. */
export const DIENST = { appeal: () => 0, stay: [3000, 3000] } as const;
/** Arbeit im Freien, die auch bei Sturm weitergeht: Dann kommt alles aus der Hand, und die Mütze wird festgehalten. */
export const imWetter = (notes: readonly string[], pose: Pose, sturm: string, hold: Hold = '') => function* (p: Person, a: Acting, stand: Stand | null): Script {
  while (!a.over(p)) {
    const weht = a.world.weather.kind === 'sturm';
    p.hold = weht ? '' : hold;
    yield* a.stay(p, 0.4, weht ? sturm : a.world.people.inTurn(p, notes), weht ? 'festhalten' : pose, stand?.face);
  }
};

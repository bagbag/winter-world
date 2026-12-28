/** Orte, Griffe und Regionen für Karte und Suche, eingesammelt aus den Plänen. */
import type { Place, Region, Thing } from '../contract.ts';
import { plans } from '../regions/all-plans.ts';
import type { Block, Content } from '../regions/contract.ts';
import { slots } from '../regions/map.ts';
import { heightAt } from './terrain.ts';

const all: readonly Content[] = Object.values(plans).flatMap((p) => [p, ...Object.values(p.districts)]);
export const places: readonly Place[] = all.flatMap((c) => c.places);
export const things: readonly Thing[] = all.flatMap((c) => c.things ?? []);
/** Grundflächen der Sonderbauten */
export const blocks: readonly Block[] = all.flatMap((c) => c.blocks ?? []);
/** Alle Regionen stehen auf der Karte, auch ohne Areale. */
export const regions: readonly Region[] = slots.map(({ id, name, sign, bounds: b }) => {
  const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
  return { id, name, sign, at: { x, y: heightAt(x, z), z }, outline: [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], framing: { yaw: 0, pitch: 0.65, height: b.z1 - b.z0 } };
});

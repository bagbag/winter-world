import type { XZ } from '../core/path.ts';
import type { Quarter } from '../world/quarters.ts';
import type { Bounds, Budget, DistrictId, Plot } from './contract.ts';

export const klein: Budget = { triangles: 40_000, near: 25_000, moving: 16_000, calls: 10, lamps: 20, people: 5, ms: 0.15 };
export const mittel: Budget = { triangles: 80_000, near: 45_000, moving: 30_000, calls: 15, lamps: 30, people: 10, ms: 0.25 };

type Box = readonly [x0: number, x1: number, z0: number, z1: number];
const bounds = (b: readonly Box[]): Bounds[] => b.map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1 }));
/** Kurzform für plots.ts */
export const plot = (id: DistrictId, name: string, power: Quarter, budget: Budget, ground: readonly Box[], gates: Readonly<Record<string, XZ>> = {}, offers: readonly string[] = []): Plot => ({ id, name, power, budget, ground: bounds(ground), gates, offers });
/** Grundstück, durch das der Ring fährt */
export const withRing = (p: Plot): Plot => ({ ...p, ring: true });

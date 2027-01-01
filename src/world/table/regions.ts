/** Grundriss des Tisches nach docs/aufbau.md: neun Flächen, ihre Reihenfolge und ihre Grenzen. */
import { clamp } from '../../core/math.ts';

export type RegionKey = 'stadt' | 'streichholzwald' | 'klemmenau' | 'gipsgebirge' | 'buecherkuppen' | 'glutwinkel' | 'wollweiden' | 'vorlaeufig' | 'harzmeer';
/** Kennung wie im Vertrag der Oberfläche */
export type RegionId = `region:${RegionKey}`;
export const regionId = (key: RegionKey): RegionId => `region:${key}`;
export type Bounds = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
export type Slot = { readonly key: RegionKey; readonly name: string; readonly bounds: Bounds };

export const TABLE: Bounds = { x0: -380, x1: 380, z0: -240, z1: 240 };
/** Wer später kommt, passt sich an: Eine Region übernimmt die Randhöhe jeder früheren. */
export const REGIONS: readonly Slot[] = [
  { key: 'stadt', name: 'Stadt', bounds: { x0: -120, x1: 120, z0: -75, z1: 75 } },
  { key: 'streichholzwald', name: 'Streichholzwald', bounds: { x0: -380, x1: -120, z0: -75, z1: 75 } },
  { key: 'klemmenau', name: 'Klemmenau', bounds: { x0: 120, x1: 380, z0: -75, z1: 75 } },
  { key: 'gipsgebirge', name: 'Gipsgebirge', bounds: { x0: -116, x1: 204, z0: -240, z1: -75 } },
  { key: 'buecherkuppen', name: 'Bücherkuppen', bounds: { x0: -380, x1: -116, z0: -240, z1: -75 } },
  { key: 'glutwinkel', name: 'Glutwinkel', bounds: { x0: 204, x1: 380, z0: -240, z1: -75 } },
  { key: 'wollweiden', name: 'Wollweiden', bounds: { x0: -380, x1: -135, z0: 75, z1: 240 } },
  { key: 'vorlaeufig', name: 'Vorläufig', bounds: { x0: 195, x1: 380, z0: 75, z1: 240 } },
  { key: 'harzmeer', name: 'Harzmeer', bounds: { x0: -135, x1: 195, z0: 75, z1: 240 } },
];
export const boundsOf = (key: RegionKey): Bounds => REGIONS.find((r) => r.key === key)!.bounds;

/** Regionen, die noch als rohe Platte daliegen */
export type Raw = ReadonlySet<RegionId>;
/** Regionen mit fertiger Landschaft. Die Stadt gehört immer dazu. */
export type Built = ReadonlySet<RegionKey>;
export const builtFrom = (raw: Raw): Built => new Set(REGIONS.map((r) => r.key).filter((k) => k === 'stadt' || !raw.has(regionId(k))));
export const ALL_BUILT: Built = builtFrom(new Set());
/** Erstausgabe nach docs/offen.md: Stadt, Harzmeer und Streichholzwald sind fertig. */
export const FIRST_RELEASE_RAW: Raw = new Set<RegionId>(['region:klemmenau', 'region:gipsgebirge', 'region:buecherkuppen', 'region:glutwinkel', 'region:wollweiden', 'region:vorlaeufig']);

export const inside = (b: Bounds, x: number, z: number): boolean => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
export const distanceTo = (b: Bounds, x: number, z: number): number => Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1));
/** Besitzer eines Punktes. Auf einer Grenze gilt die frühere Region, außerhalb des Tisches die nächste Randstelle. */
export function regionAt(x: number, z: number): RegionKey {
  const u = clamp(x, TABLE.x0, TABLE.x1), v = clamp(z, TABLE.z0, TABLE.z1);
  // Fragen je Aufbau Millionen Mal: `for … of` und das Zerlegen von Listen legen jedes Mal etwas an, das wieder weggeräumt werden muss.
  for (let i = 0; i < REGIONS.length; i++) if (inside(REGIONS[i]!.bounds, u, v)) return REGIONS[i]!.key;
  throw new Error(`Kein Besitzer für ${x}, ${z}`);
}
/** Abstand zur nächsten Nachbarregion; der Tischrand zählt nicht. */
export function edgeDistance(b: Bounds, x: number, z: number): number {
  let d = Infinity;
  if (b.x0 > TABLE.x0) d = Math.min(d, x - b.x0);
  if (b.x1 < TABLE.x1) d = Math.min(d, b.x1 - x);
  if (b.z0 > TABLE.z0) d = Math.min(d, z - b.z0);
  if (b.z1 < TABLE.z1) d = Math.min(d, b.z1 - z);
  return d;
}

/** Gemeinsame Kante zweier Regionen, parallel zu einer Achse. `first` kommt in der Reihenfolge früher und besitzt die Linie. */
export type Border = { readonly first: RegionKey; readonly second: RegionKey; readonly axis: 'x' | 'z'; readonly at: number; readonly from: number; readonly to: number; /** Seite von `second` */ readonly side: 1 | -1 };
export const BORDERS: readonly Border[] = REGIONS.flatMap((a, i) => REGIONS.slice(i + 1).flatMap((b): Border[] => {
  const A = a.bounds, B = b.bounds, out: Border[] = [];
  const z: [number, number] = [Math.max(A.z0, B.z0), Math.min(A.z1, B.z1)], x: [number, number] = [Math.max(A.x0, B.x0), Math.min(A.x1, B.x1)];
  if (z[1] > z[0] && (A.x1 === B.x0 || A.x0 === B.x1)) out.push({ first: a.key, second: b.key, axis: 'x', at: A.x1 === B.x0 ? A.x1 : A.x0, from: z[0], to: z[1], side: A.x1 === B.x0 ? 1 : -1 });
  if (x[1] > x[0] && (A.z1 === B.z0 || A.z0 === B.z1)) out.push({ first: a.key, second: b.key, axis: 'z', at: A.z1 === B.z0 ? A.z1 : A.z0, from: x[0], to: x[1], side: A.z1 === B.z0 ? 1 : -1 });
  return out;
}));
/** Kante statt Übergang: am Nordufer des Harzmeers immer, sonst nur, wo gebaut auf roh trifft. */
export const isCliff = (first: RegionKey, second: RegionKey, axis: 'x' | 'z', built: Built): boolean =>
  (second === 'harzmeer' && axis === 'z') || !built.has(first) || !built.has(second);

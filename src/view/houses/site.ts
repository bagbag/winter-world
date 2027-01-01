/** Umgebung aller Häuser am Tisch, in der Stadt wie in den Regionen */
import {
  HALF_X, HALF_Z, TOWN_X, TOWN_Z, WALK_EDGE, heightAt, houses, inRect, railMain, railTown, reserved, roads, walk,
} from '../../world/layout.ts';
import { blocks } from '../../world/places.ts';
import { ROAD_HALF, landRoads, ring } from '../../world/table/network.ts';
import type { Site } from './pen.ts';

type Spot = { readonly x: number; readonly z: number; readonly s: number };
const known = new WeakMap<readonly Spot[], Site>();
/** Zu denselben Bäumen gehört dieselbe Umgebung: Bühne und Kamera fragen beide, und `lookOf` merkt sich je Umgebung seine Antworten. */
export function townSite(trees: readonly Spot[]): Site {
  let s = known.get(trees);
  if (!s) known.set(trees, (s = survey(trees)));
  return s;
}
function survey(trees: readonly Spot[]): Site {
  // Stützpunkte in Fächern von 4 Einheiten; die volle Suche je Anfrage kostete über eine Sekunde
  const bins = (list: readonly { path: { readonly n: number; readonly xs: ArrayLike<number>; readonly zs: ArrayLike<number> }; d: number }[]) => {
    // Je Fach drei Zahlen je Stützpunkt: x, z, Abstand
    const map = new Map<number, number[]>(), cell = (a: number, b: number) => (a + 512) * 1024 + b + 512;
    for (const { path, d } of list)
      for (let i = 0; i < path.n; i++) {
        const x = path.xs[i]!, z = path.zs[i]!, k = cell(Math.floor(x / 4), Math.floor(z / 4)), l = map.get(k);
        if (l) l.push(x, z, d);
        else map.set(k, [x, z, d]);
      }
    return (x: number, z: number): boolean => {
      const a = Math.floor(x / 4), b = Math.floor(z / 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const l = map.get(cell(a + i, b + j));
        if (l) for (let q = 0; q < l.length; q += 3) if ((l[q]! - x) ** 2 + (l[q + 1]! - z) ** 2 < l[q + 2]! ** 2) return true;
      }
      return false;
    };
  };
  const onRail = bins([railMain, railTown, ring].map((path) => ({ path, d: 2.8 })));
  const onRoad = bins([...roads.map((e) => ({ path: e.path, d: (e.walks ? WALK_EDGE : 3) + 0.05 })), ...landRoads.map((e) => ({ path: e.path, d: ROAD_HALF + 0.05 }))]);
  const onWalk = bins(
    walk.flatMap((n) => n.links.filter((l) => l.to > n.id).map((l) => {
      const xs: number[] = [], zs: number[] = [];
      l.pts.slice(1).forEach((b, i) => {
        const a = l.pts[i]!, k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
        for (let u = 0; u <= k; u++) xs.push(a[0] + ((b[0] - a[0]) * u) / (k || 1)), zs.push(a[1] + ((b[1] - a[1]) * u) / (k || 1));
      });
      return { path: { n: xs.length, xs, zs }, d: 0.56 };
    })),
  );
  const onTree = bins(trees.map((t) => ({ path: { n: 1, xs: [t.x], zs: [t.z] }, d: 0.75 * t.s })));
  // In einem flachen Feld: Beim Aufbau kommen Zehntausende Fragen, und fast jedes Rechteck liegt weit weg.
  const inside = (list: readonly Parameters<typeof inRect>[0][]) => {
    const near = Float64Array.from(list.flatMap((r) => [r.x, r.z, (r.w + r.d) / 2]));
    return (x: number, z: number): boolean => {
      for (let i = 0, k = 0; i < near.length; i += 3, k++) if (Math.abs(x - near[i]!) <= near[i + 2]! && Math.abs(z - near[i + 1]!) <= near[i + 2]! && inRect(list[k]!, x, z)) return true;
      return false;
    };
  };
  const inBlock = inside(blocks.filter((b) => b.solid)), inHouse = inside(houses), inReserve = inside(reserved);
  return {
    ground: heightAt,
    use: (x, z) => {
      // Ein schmaler Streifen am Stadtrand bleibt frei: Dort endet die Schneedecke der Stadt.
      const ax = Math.abs(x), az = Math.abs(z), town = ax <= TOWN_X && az <= TOWN_Z;
      if (town ? ax > TOWN_X - 0.6 || az > TOWN_Z - 0.6 : ax > HALF_X - 0.6 || az > HALF_Z - 0.6) return 'belegt';
      if (!town && inBlock(x, z)) return 'belegt';
      if (inHouse(x, z)) return 'belegt';
      if (inReserve(x, z)) return 'belegt';
      if (onRail(x, z)) return 'belegt';
      if (onRoad(x, z) || onTree(x, z) || onWalk(x, z)) return 'weg';
      return 'frei';
    },
  };
}

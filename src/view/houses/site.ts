/** Umgebung aller Häuser am Tisch, in der Stadt wie in den Regionen */
import {
  HALF_X, HALF_Z, TOWN_X, TOWN_Z, WALK_EDGE, heightAt, houses, inRect, railMain, railTown, reserved, roads, walk,
} from '../../world/layout.ts';
import { blocks } from '../../world/places.ts';
import { ROAD_HALF, landRoads, ring } from '../../world/table/network.ts';
import type { Site } from './pen.ts';

export function townSite(trees: readonly { x: number; z: number; s: number }[]): Site {
  // Stützpunkte in Fächern von 4 Einheiten; die volle Suche je Anfrage kostete über eine Sekunde
  const bins = (list: readonly { path: { readonly n: number; readonly xs: ArrayLike<number>; readonly zs: ArrayLike<number> }; d: number }[]) => {
    const map = new Map<number, [x: number, z: number, d: number][]>(), cell = (a: number, b: number) => (a + 512) * 1024 + b + 512;
    for (const { path, d } of list)
      for (let i = 0; i < path.n; i++) {
        const x = path.xs[i]!, z = path.zs[i]!, k = cell(Math.floor(x / 4), Math.floor(z / 4)), l = map.get(k);
        if (l) l.push([x, z, d]);
        else map.set(k, [[x, z, d]]);
      }
    return (x: number, z: number): boolean => {
      const a = Math.floor(x / 4), b = Math.floor(z / 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of map.get(cell(a + i, b + j)) ?? []) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < p[2] ** 2) return true;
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
  return {
    ground: heightAt,
    use: (x, z) => {
      // Ein schmaler Streifen am Stadtrand bleibt frei: Dort endet die Schneedecke der Stadt.
      const ax = Math.abs(x), az = Math.abs(z), town = ax <= TOWN_X && az <= TOWN_Z;
      if (town ? ax > TOWN_X - 0.6 || az > TOWN_Z - 0.6 : ax > HALF_X - 0.6 || az > HALF_Z - 0.6) return 'belegt';
      if (!town && blocks.some((b) => b.solid && inRect(b, x, z))) return 'belegt';
      if (houses.some((h) => Math.abs(h.x - x) < 6 && Math.abs(h.z - z) < 6 && inRect(h, x, z))) return 'belegt';
      if (reserved.some((q) => inRect(q, x, z))) return 'belegt';
      if (onRail(x, z)) return 'belegt';
      if (onRoad(x, z) || onTree(x, z) || onWalk(x, z)) return 'weg';
      return 'frei';
    },
  };
}

/** Waldmassen und Lichtungen. Dicht oder leer, dazwischen wenig: Aus der Ferne zählt die Fläche, nicht der Baum. */
import { TAU, fbm, makeRng, noise2, smooth } from '../../core/math.ts';
import { Path } from '../../core/path.ts';
import { ALL_BUILT, REGIONS, boundsOf, distanceTo, edgeDistance, regionAt, type Built, type RegionKey } from './regions.ts';
import { Nearby, landRoads, ring } from './network.ts';
import { cottages, landmarks } from './places.ts';
import { OPEN_BOOK, RIBBON, books, local } from './shapes.ts';
import type { RegionHeight } from './height.ts';

export type TreeKind = 'flaschenbuerste' | 'streichholz' | 'muetzenholz' | 'fichte' | 'saeule' | 'tanne';
export type TableTree = { readonly x: number; readonly y: number; readonly z: number; readonly s: number; readonly ry: number; readonly kind: TreeKind };

const oval = (x: number, z: number, cx: number, cz: number, rx: number, rz: number): number => Math.hypot((x - cx) / rx, (z - cz) / rz);
/** 0 kahl … 1 geschlossener Wald. Wege und Bauten hält erst die Pflanzung frei. */
export function forestAt(x: number, z: number, built: Built = ALL_BUILT): number {
  const key = regionAt(x, z);
  if (key === 'stadt' || key === 'harzmeer' || key === 'vorlaeufig' || !built.has(key)) return 0;
  const n = fbm(x * 0.03 + 40, z * 0.03 + 7, 3);
  if (key === 'streichholzwald') {
    const open = Math.min(oval(x, z, -230, 14, 42, 32), oval(x, z, -286, 10, 17, 15), oval(x, z, -326, -12, 18, 13), oval(x, z, -160, 46, 24, 14), oval(x, z, -346, 56, 21, 11));
    // Der Rand franst zu den Nachbarn hin aus.
    const rim = smooth(0, 9, edgeDistance(boundsOf(key), x, z) - noise2(x * 0.055, z * 0.055 + 3) * 30 + 8);
    return rim * smooth(0.86, 1.06, open + (n - 0.5) * 0.7) * smooth(0.24, 0.32, n + 0.05 * smooth(60, 0, distanceTo(boundsOf('stadt'), x, z)));
  }
  const e = edgeDistance(boundsOf(key), x, z);
  // Zwischen den Ländern stehen Waldstücke im Schnee und nehmen den Grenzen die gerade Linie.
  const belt = smooth(0.52, 0.6, n) * smooth(34, 18, e + (noise2(x * 0.04, z * 0.04) - 0.5) * 24);
  return key === 'gipsgebirge' ? Math.max(belt, smooth(0.49, 0.57, n) * smooth(-146, -128, z) * 0.9) : belt;
}

const KINDS: Record<Exclude<RegionKey, 'stadt' | 'harzmeer' | 'vorlaeufig' | 'streichholzwald'>, readonly TreeKind[]> = {
  gipsgebirge: ['saeule', 'saeule', 'fichte'], buecherkuppen: ['fichte', 'tanne'], klemmenau: ['fichte', 'tanne'], glutwinkel: ['fichte'], wollweiden: ['tanne', 'fichte'],
};
/** Alle Bäume außerhalb der Stadt, bei gleichem Stand immer dieselben. `keep` hält zusätzliche Flächen frei. */
/** Um so viel ist der Baum mit diesem Fuß gestreckt: Keine zwei Nachbarn sind gleich hoch. */
export const wuchs = (x: number, z: number): number => 0.9 + (Math.floor(Math.abs(x * 7.3 + z * 13.1)) % 5) * 0.06;

export function plantTable(height: RegionHeight, built: Built = ALL_BUILT, keep: (x: number, z: number) => boolean = () => false): TableTree[] {
  const rng = makeRng(1893), out: TableTree[] = [], hit = { d: 0, path: 0, i: 0 };
  const way = new Nearby([ring, ...landRoads.map((r) => r.path)], 5.4), brook = new Nearby([new Path(RIBBON)], 5);
  const free = (x: number, z: number) => !keep(x, z) && !way.find(x, z, hit) && !brook.find(x, z, hit) && landmarks.every((m) => Math.hypot(m.x - x, m.z - z) > m.r + 2) && cottages.every((c) => Math.hypot(c.x - x, c.z - z) > 6)
    && [OPEN_BOOK, ...books].every((b) => { const [u, v] = local(b, x, z); return Math.max(Math.abs(u), Math.abs(v)) > 1.06; });
  for (const { key, bounds: b } of REGIONS) {
    if (!built.has(key) || key === 'stadt' || key === 'harzmeer' || key === 'vorlaeufig') continue;
    const gap = key === 'streichholzwald' ? 3.35 : 3.9;
    for (let u = b.x0 + 2; u < b.x1 - 1.5; u += gap) for (let v = b.z0 + 2; v < b.z1 - 1.5; v += gap) {
      const x = Math.min(b.x1 - 1.6, u + rng() * gap * 0.9), z = Math.min(b.z1 - 1.6, v + rng() * gap * 0.9), pick = rng(), size = rng(), ry = rng() * TAU;
      if (pick > forestAt(x, z, built) * 0.96 || !free(x, z)) continue;
      const y = height(key, x, z);
      if (y > 26 || Math.hypot(height(key, x + 1, z) - y, height(key, x, z + 1) - y) > 1) continue;
      let kind: TreeKind;
      // Hohe Hölzer stehen in Horsten, jedes elfte trägt eine Mütze.
      if (key === 'streichholzwald') kind = noise2(x * 0.07 + 9, z * 0.07) + size * 0.4 > 0.86 ? (out.length % 11 ? 'streichholz' : 'muetzenholz') : 'flaschenbuerste';
      else kind = KINDS[key][Math.floor(noise2(x * 0.9, z * 0.9) * KINDS[key].length * 0.999)]!;
      out.push({ x, y, z, ry, kind, s: kind === 'streichholz' || kind === 'muetzenholz' ? 1 + size * 0.35 : 0.95 + size * 0.6 });
    }
  }
  return out;
}

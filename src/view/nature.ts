import { TAU, fbm, makeRng, noise2 } from '../core/math.ts';
import {
  TOWN_X, TOWN_Z, PEAK, PLATEAU, RUIN, WORKSHOP, heightAt, houses, inRect, lakeDist, liftPath, railMain, railTown, reserved, river, roads, skiPath, tunnels,
} from '../world/layout.ts';
import { plans } from '../regions/all-plans.ts';
import { plots } from '../regions/all-plots.ts';
import { amBogen, imWeg } from '../regions/streichholzwald/wald.ts';
import { distanceTo, landRoads, ring } from '../world/table/index.ts';
import { built } from '../world/terrain.ts';
import { wayDist } from '../world/walkway.ts';
import { Events } from '../sim/events.ts';
import type { Tree } from './forest.ts';

/** Höhe einer Tanne je Größe, und wie weit ihre Äste reichen */
const HOCH = 4.2, BREIT = 1.2;
/** Startwiese und Steigflug des Heißluftballons, in Schritten von einer Hundertstelstunde Fahrplan (sim/events.ts) */
const flugweg = () => Array.from({ length: 80 }, (_, i) => Events.balloon(8.2 + i * 0.01 + (i < 40 ? 0 : 7.8)));
/** Stünde dem Korb oder am Boden der Hülle im Weg */
const imFlugweg = (t: Tree, weg: ReturnType<typeof flugweg>): boolean => Math.hypot(t.x - weg[0]!.x, t.z - weg[0]!.z) < 4.4 || weg.some((p) => p.y - heightAt(p.x, p.z) < HOCH * t.s && Math.hypot(t.x - p.x, t.z - p.z) < BREIT * t.s + 0.9);
let gepflanzt: readonly Tree[] | null = null;
/** Alle Bäume der Stadt, immer dieselben. Bühne, Kamera und Modellbauklub teilen sich die Liste. */
export const plantTrees = (): readonly Tree[] => (gepflanzt ??= pflanze());
function pflanze(): Tree[] {
  const rng = makeRng(2024);
  const out: Tree[] = [];
  const cell = new Map<string, Tree[]>();
  const near = (x: number, z: number, d: number) => {
    const a = Math.floor(x / 4), b = Math.floor(z / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cell.get(`${a + i},${b + j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < d) return true;
    return false;
  };
  const free = (x: number, z: number) => {
    if (Math.abs(x) > TOWN_X - 1.6 || Math.abs(z) > TOWN_Z - 1.6) return false;
    if (reserved.some((r) => inRect(r, x, z, 1))) return false;
    if (houses.some((h) => inRect(h, x, z, 1.5) || Math.hypot(x - h.door[0], z - h.door[1]) < 2.2)) return false;
    if (Math.abs(x + 12) < 17 && Math.abs(z - 5) < 12) return false;
    if (x > WORKSHOP.x0 - 1 && x < WORKSHOP.x1 + 1 && z > 53 && z < 61.4) return false;
    if (z > 66 && x > -30 && x < 44) return false;
    if (lakeDist(x, z) < 1.12) return false;
    if (Math.hypot(x - PLATEAU.x, z - PLATEAU.z) < 9.5 || Math.hypot(x - PEAK.x, z - PEAK.z) < 9) return false;
    if (Math.hypot(x - RUIN.x, z - RUIN.z) < 9.5) return false;
    if (Math.hypot(x + 71, z + 24) < 3 || Math.hypot(x + 66.5, z - 37) < 6.2) return false;
    for (const r of roads) if (r.path.nearest(x, z).d < (r.loop && !r.walks ? 5.6 : 4.9)) return false;
    const m = railMain.nearest(x, z);
    if (m.d < 4 && !tunnels.some(([a, b]) => m.s > a && m.s < b)) return false;
    if (z > 48 && z < 58 && x < 24 && x > -100) return false;
    if (railTown.nearest(x, z).d < 3.6 || river.nearest(x, z).d < 3) return false;
    return skiPath.nearest(x, z).d > 5 && liftPath.nearest(x, z).d > 2.6;
  };
  for (let i = 0; i < 9000 && out.length < 980; i++) {
    const x = rng.range(-TOWN_X, TOWN_X), z = rng.range(-TOWN_Z, TOWN_Z);
    const h = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.8, z) - heightAt(x - 0.8, z), heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6;
    if (slope > 1.25 || h > 27) continue;
    const west = x < -58 && z < 44, north = z < -46;
    const density = west ? 0.95 : north ? 0.8 : x > 54 && z < 0 ? 0.55 * (1 - h / 34) : x > 50 ? 0.26 : 0.1;
    const clump = fbm(x * 0.05 + 40, z * 0.05, 3);
    if (rng() > density * (clump > 0.44 ? 1 : 0.22) || !free(x, z)) continue;
    const s = rng.range(0.7, 1.35) * (h > 15 ? 0.7 : 1) * (0.85 + noise2(x * 0.1, z * 0.1) * 0.4);
    if (near(x, z, 1.55 * s + 0.35)) continue;
    const t: Tree = { x, z, s, kind: x > -56 && x < 50 && z > -36 && z < 45 && rng() < 0.55 ? 2 : rng() < 0.7 ? 0 : 1, ry: rng() * TAU };
    out.push(t);
    const k = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
    cell.set(k, [...(cell.get(k) ?? []), t]);
  }
  // Diese acht stünden vor der Alm, im Weg der Gondeln (zwei), im Bahnwärterhäuschen, in der Skihütte und davor, die am Westrand auf Ring, Bögen, Waldstraße und Umladehalle. Sie fallen erst hier weg, damit alle anderen Bäume bleiben, wo sie sind.
  // Ebenso fällt weg, was mit den unteren Ästen über einem Fußweg hängt oder dem Ballon im Weg steht.
  const flug = flugweg(), wood = built.has('streichholzwald'), hall = plots.find((p) => p.id === 'streichholzwald/kragenknopf')!;
  return out.filter((t) => !amBogen(t.x, t.z) && !imFlugweg(t, flug) && wayDist(t.x, t.z) > 1.3 * t.s && !(wood && (ring.nearest(t.x, t.z).d < 3.6 || landRoads[0]!.path.nearest(t.x, t.z).d < 4.9 || hall.ground.some((b) => distanceTo(b, t.x, t.z) < 1.2))) && !(plans.streichholzwald && imWeg(t.x, t.z)) && ![[71.7, -17.5], [60.7, -14.4], [63.9, -13.8], [57.5, -16.1], [106.4, -5.6], [106.0, 7.1], [-71.8, 33.6], [-87.4, -24.2]].some(([x, z]) => Math.hypot(t.x - x!, t.z - z!) < 0.5));
}

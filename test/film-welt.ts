import * as THREE from 'three';
import { Shown } from '../src/shown.ts';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import type { RegionKey } from '../src/world/table/regions.ts';

export const reel = makeShots(), DT = 1 / 20;
const region = (id: string): RegionKey => (Object.keys(reel) as RegionKey[]).find((k) => reel[k]!.some((s) => s.id === id))!;

/** Stellt die Uhr und lässt die Welt sich eine halbe Minute lang einfinden, statt den halben Tag durchzurechnen. */
export function um(w: World, hour: number): void {
  w.hour = hour;
  for (let i = 0; i < 300; i++) w.step(0.1);
}

/** Lässt den Film laufen und nennt die Gegenden in ihrer Reihenfolge. */
export function play(minutes: number, still: boolean, each: (o: { film: Director; w: World; cam: THREE.PerspectiveCamera; from: THREE.Vector3; crowded: () => boolean; t: number }) => void): RegionKey[] {
  const w = new World(), set = citySetting(new Shown(w)), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), film = new Director(reel, new FilmGuard(set), makeRng(11)), from = new THREE.Vector3(), seen: RegionKey[] = [];
  film.still = still;
  um(w, 8);
  film.cut(w);
  for (let t = 0; t < minutes * 60; t += DT) {
    w.step(DT);
    film.update(DT, w, cam);
    if (t > 0) each({ film, w, cam, from, t, crowded: () => (set.sight.movers(set.movers(0)), set.sight.crowded(cam.position.x, cam.position.y, cam.position.z, 0.3)) });
    from.copy(cam.position);
    const k = region(film.shot.id);
    if (seen.at(-1) !== k) seen.push(k);
  }
  return seen;
}

/** Welt, Regie und Kamera für einen einzelnen Fall */
export function studio(seed: number): { w: World; film: Director; cam: THREE.PerspectiveCamera; step: () => ReturnType<Director['update']> } {
  const w = new World(), film = new Director(reel, new FilmGuard(citySetting(new Shown(w))), makeRng(seed)), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500);
  return { w, film, cam, step: () => (w.step(DT), film.update(DT, w, cam)) };
}

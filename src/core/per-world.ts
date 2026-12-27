import type { World } from '../sim/world.ts';
import { makeRng, type Rng } from './math.ts';

/** Fester Startwert aus einem Namen */
export function seedOf(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Zustand eines Areals je Welt, mit eigenem Zufall. Ansicht, Ton und Film lesen ihn darüber. */
export function perWorld<T>(id: string, make: (w: World, rng: Rng) => T): (w: World) => T {
  const all = new WeakMap<World, { v: T }>();
  return (w) => {
    let e = all.get(w);
    if (!e) all.set(w, (e = { v: make(w, makeRng(seedOf(id))) }));
    return e.v;
  };
}

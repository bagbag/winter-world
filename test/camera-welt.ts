import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { makeRng } from '../src/core/math.ts';
import { DAY_SECONDS, STEP, World } from '../src/sim/world.ts';
import { CameraRig, type Setting } from '../src/view/camera/rig.ts';
import { Sight, type Solid } from '../src/view/camera/sight.ts';
import { citySolids, cityTerrain, cityWalls, movers } from '../src/view/camera/solids.ts';
import { car, elf, person, train } from '../src/view/camera/subjects.ts';
import { plantTrees } from '../src/view/nature.ts';

export const flat = { half: [120, 75] as const, height: () => 0, hollows: [] };
export function rigOf(solids: Solid[], over: Partial<Setting> = {}): CameraRig {
  const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500);
  return new CameraRig(cam, { sight: new Sight(flat, solids), walls: [], movers: () => [], room: { x0: -300, x1: 300, z0: -210, z1: 350 }, view: { min: 3.4, max: 166 }, rim: -4.4, ...over });
}

/** Zwölf Begleitungen über einen Dritteltag ab `hour`. Mehr schafft ein Lauf nicht sicher in 10 Sekunden, deshalb zwei Starts in zwei Dateien. */
export const followed = (hour: number, seed: number): Promise<void> => test(`Echte Welt ab ${hour} Uhr: Figuren, Wichtel, Autos und Züge sind beim Begleiten fast immer frei zu sehen`, () => {
  const w = new World(), rng = makeRng(seed), sight = new Sight(cityTerrain, citySolids(plantTrees()));
  w.hour = hour;
  let seen = 0, all = 0, fastest = 0, worst = { seen: 0, all: 0 };
  const hidden: string[] = [];
  for (let n = 0; n < 12; n++) {
    for (let i = 0; i < DAY_SECONDS / 40 / STEP; i++) w.step(STEP);
    const people = w.people.list.filter((p) => p.visible), elves = w.workshop.elves.filter((e) => e.visible), pick = <T>(l: readonly T[]): T => l[Math.floor(rng() * l.length)]!;
    const s = n % 4 === 0 ? car(w, Math.floor(rng() * w.traffic.cars.length)) : n % 4 === 1 ? train(w, Math.floor(rng() * w.rail.trains.length)) : n % 4 === 2 && elves.length ? elf(pick(elves)) : people.length ? person(pick(people)) : train(w, 0);
    const r = rigOf([], { sight, walls: cityWalls, movers: (t) => movers(w, t) }), q = new THREE.Quaternion(), o = { x: 0, y: 0, z: 0 };
    r.jump({ x: 0, z: 0, yaw: rng() * 6, dist: 60 }, true);
    r.follow(s, 16, 'Ziel', false);
    const seen0 = seen, all0 = all;
    for (let i = 0; i < 9 * 30; i++) {
      w.step(STEP);
      r.update(STEP, false);
      if (r.flying || i < 130) q.copy(r.cam.quaternion);
      else {
        // Ein Schnitt hinter der geschlossenen Blende (in den Tunnel hinein oder heraus) ist keine Drehung.
        if (r.veil < 1) fastest = Math.max(fastest, q.angleTo(r.cam.quaternion) / STEP);
        q.copy(r.cam.quaternion);
        // Im Tunnel gibt es nichts zu sehen; steht sie selbst darin, sieht sie die Lok und nicht die Mitte des Zugs (tunnelfahrt.test.ts).
        if (i % 6 || sight.rohr || !s.at(0, o) || (cityTerrain.height(o.x, o.z) > o.y + 1.5 && !sight.inHollow(o.x, o.y, o.z))) continue;
        sight.movers(movers(w));
        all++;
        const c = r.cam.position;
        if (sight.clear(c.x, c.y, c.z, o.x, o.y, o.z, s.key, 1 - 0.25 / c.distanceTo(new THREE.Vector3(o.x, o.y, o.z)))) seen++;
      }
    }
    if (all - all0 - (seen - seen0) > worst.all - worst.seen) worst = { seen: seen - seen0, all: all - all0 };
    if (seen - seen0 < all - all0) hidden.push(`${s.key} ${seen - seen0}/${all - all0} um ${w.hour.toFixed(2)} Uhr`);
  }
  // Einer von zwölf darf ganz verdeckt sein, etwa die Astronomin in ihrer Kuppel. Die übrigen waren über neun Starts zu mehr als 96 % frei.
  assert.ok(all > 150 && (seen - worst.seen) / (all - worst.all) > 0.94, `${seen} von ${all} frei, verdeckt: ${hidden.join(', ')}`);
  assert.ok(fastest < 1.2, `Drehtempo ${fastest}`);
});

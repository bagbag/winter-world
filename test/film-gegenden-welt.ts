/** Spielt die Einstellungen ganzer Gegenden ab, gemeinsam für film.test.ts und film-gegenden.test.ts. */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Shown } from '../src/shown.ts';
import { makeRng } from '../src/core/math.ts';
import { Director, makeShots } from '../src/film.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { boundsOf, type RegionKey } from '../src/world/table/regions.ts';

export const reel = makeShots();
const DT = 1 / 10;
export const list = (Object.keys(reel) as RegionKey[]).flatMap((k) => reel[k]!.map((s) => ({ k, s })));
const far = (Object.keys(reel) as RegionKey[]).filter((k) => k !== 'stadt' && k !== 'harzmeer');
/** Die Gegenden in zwei Hälften, damit jede Testdatei kurz bleibt. Das Harzmeer hat aus demselben Grund film-meer.test.ts. */
export const halves = [far.filter((_, i) => i % 2 === 0), far.filter((_, i) => i % 2 === 1)] as const;

/** Jede Einstellung kommt vor, endet, bleibt in ihrer Gegend und steckt nirgends drin. */
export const play = (keys: readonly RegionKey[]): void => {
  const w = new World(), set = citySetting(new Shown(w)), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.3, 2500), film = new Director(reel, new FilmGuard(set), makeRng(7)), open = new Set(list.filter(({ k }) => keys.includes(k)));
  w.weather.auto = false;
  w.weather.set('klar', 1e9);
  for (let day = 0; day < 660 * 4 && open.size; day += 2) {
    for (let i = 0; i < 20; i++) w.step(DT);
    for (const it of open) {
      if (it.s.want(w) <= 0) continue;
      open.delete(it);
      film.cut(w, { shot: it.s.id });
      const b = boundsOf(it.k);
      let t = 0;
      for (; film.shot === it.s && !film.flying; t += DT) {
        w.step(DT);
        day += DT;
        const { look } = film.update(DT, w, cam), p = cam.position;
        if (film.shot !== it.s || film.flying) break;
        assert.ok(t < it.s.dur + 1, `${it.s.id} endet nicht`);
        set.sight.movers(set.movers(0));
        assert.ok(!set.sight.crowded(p.x, p.y, p.z, 0.2), `${it.s.id} steckt nach ${t.toFixed(1)} s bei ${p.toArray().map(Math.round)} in etwas`);
        // Der Kragenknopf steht an der Grenze und ragt in die Stadt.
        assert.ok(look.x > b.x0 - 8 && look.x < b.x1 + 8 && look.z > b.z0 - 8 && look.z < b.z1 + 8, `${it.s.id} blickt aus der Gegend`);
      }
      // Von vorn: Seltenes soll nicht verstreichen, während die übrigen der Reihe nach dran sind.
      break;
    }
  }
  assert.deepEqual([...open].map(({ s }) => s.id), [], 'in vier Tagen nie zu sehen');
};

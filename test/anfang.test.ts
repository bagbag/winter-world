// Rechenzeit: 30 s, simuliert einen ganzen Tag
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { makeRng } from '../src/core/math.ts';
import { Director } from '../src/film.ts';
import { winkel } from '../src/folge/erzaehler.ts';
import { Shown } from '../src/shown.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';
import { FilmGuard } from '../src/view/camera/film-guard.ts';
import { reel, um } from './film-welt.ts';

const DT = 0.1, TIERE = ['meer-maus-wach', 'meer-pinguine'], w = new World(), set = citySetting(new Shown(w)), q = new THREE.Vector3();
w.events.auto = false;
type Gast = { readonly film: Director; readonly cam: THREE.PerspectiveCamera; readonly wo: string };
const gast = (aspect: number, still: boolean, saat: number): Gast => {
  const cam = new THREE.PerspectiveCamera(winkel(aspect), aspect, 0.3, 2500), film = new Director(reel, new FilmGuard(set), makeRng(saat));
  film.still = still;
  return { film, cam, wo: `${aspect > 1 ? 'quer' : 'hochkant'}${still ? ', weniger Bewegung' : ''}` };
};
/** Ist jemand Waches nah und frei im Bild? Gemessen an der Kamera, wie sie wirklich steht. */
function belebt({ film, cam }: Gast): boolean {
  if (TIERE.includes(film.shot.id)) return film.shot.want(w) > 0;
  // Ohne Reiter ist das Karussell verlassen, auch wenn dahinter jemand vorbeigeht.
  if (film.shot.id === 'markt-karussell' && !w.market.carousel.seats.some(Boolean) && !w.market.carousel.line.length) return false;
  const { x: cx, y: cy, z: cz } = cam.position;
  cam.updateMatrixWorld();
  return [...w.people.list, ...w.workshop.elves.filter((e) => !e.asleep)].some((p) => {
    const y = p.y + 0.8, hoch = 1.25 / (2 * cam.position.distanceTo(q.set(p.x, y, p.z)) * Math.tan((cam.fov * Math.PI) / 360));
    q.project(cam);
    return p.visible && hoch > 0.09 && q.z < 1 && Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9 && set.sight.clear(cx, cy, cz, p.x, y, p.z, undefined, 0.9);
  });
}

test('Der erste Blick: zu jeder halben Stunde ist jemand nah im Bild, gleich, nach langem Warten und nach dem Herantreten', () => {
  const formen = [[16 / 9, false], [390 / 844, false], [16 / 9, true], [390 / 844, true]] as const, falsch: string[] = [], bilder = new Set<string>();
  // Wer nie herantritt, steht den ganzen Tag vor dem Startbild.
  const wartet = formen.map(([a, s], i) => ({ g: gast(a, s, i + 1), leer: 0 }));
  um(w, 0);
  for (let n = 0; n < 48; n++) {
    const neu = formen.map(([a, s], i) => gast(a, s, n * 4 + i)), da = neu.map(() => 0), ab = w.time;
    let bild = 0;
    while (w.time - ab < 660 / 48) {
      w.step(DT);
      const t = w.time - ab;
      for (const [i, g] of neu.entries()) {
        if (t > 9) continue;
        // Nach vier Sekunden tritt er heran.
        if (t < 4) g.film.verweile();
        g.film.update(DT, w, g.cam);
        if (!bild && !belebt(g)) falsch.push(`${w.hour.toFixed(1)} Uhr, ${g.wo}: ${g.film.shot.id} beginnt leer`);
        if (!bild) bilder.add(g.film.shot.id);
        if (t >= 4 && belebt(g)) da[i]!++;
      }
      bild++;
      for (const o of wartet) {
        o.g.film.verweile();
        o.g.film.update(DT, w, o.g.cam);
        o.leer = belebt(o.g) ? 0 : o.leer + DT;
        // Drei Sekunden wartet sie, ob jemand wiederkommt, dann blendet sie über.
        if (Math.abs(o.leer - 5) < DT / 2) falsch.push(`${w.hour.toFixed(1)} Uhr, ${o.g.wo}: ${o.g.film.shot.id} hinter dem Startbild verlassen`);
      }
    }
    for (const [i, g] of neu.entries()) if (da[i]! < 25) falsch.push(`${w.hour.toFixed(1)} Uhr, ${g.wo}: ${g.film.shot.id} nach dem Herantreten nur ${(da[i]! * DT).toFixed(1)} von 5 s belebt`);
  }
  assert.deepEqual(falsch, []);
  // Dort steht nur jemand klein neben einem großen Haus oder einer großen Maschine.
  assert.ok(!bilder.has('vorlaeufig-bau') && !bilder.has('buch-druckerei'));
  assert.ok(bilder.size >= 6 && bilder.has('markt-karussell') && bilder.has('markt-bühne') && bilder.has('meer-maus-wach'), [...bilder].join(', '));
});

test('Der erste Blick: Nach einem Sprung der Uhr sucht er sich die Leute von jetzt, nicht die von vorhin', () => {
  for (const [vorher, jetzt, reiten] of [[14, 2, false], [19, 9.5, false], [16, 22, false], [2, 13, true], [22, 17, true]] as const) {
    um(w, vorher);
    const g = gast(16 / 9, false, 3);
    w.hour = jetzt;
    for (let t = 0; t < 10; t += DT) w.step(DT);
    g.film.verweile();
    g.film.update(0, w, g.cam);
    assert.ok(belebt(g) && (g.film.shot.id === 'markt-karussell') === reiten, `${jetzt} Uhr: ${g.film.shot.id}`);
  }
});

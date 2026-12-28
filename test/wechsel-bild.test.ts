import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Lamp } from '../src/view/lightmap.ts';
import { eigene, fremde } from './wechsel-welt.ts';

// Schilder malen beim Aufbau. Hier genügt eine Zeichenfläche, die alles hinnimmt.
const ink: unknown = new Proxy(() => undefined, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : ink),
  apply: () => ink,
  set: () => true,
});
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) } });
const { Scenery } = await import('../src/view/scenery.ts');
const { Rolling } = await import('../src/view/rolling/fleet.ts');
const { FolkView } = await import('../src/view/folk/folk.ts');
type World = ReturnType<ReturnType<typeof eigene>['finish']>;

const eye = new THREE.PerspectiveCamera(40, 1.6, 0.3, 2500);
eye.position.set(0, 60, 80);
eye.lookAt(0, 0, 0);
eye.updateMatrixWorld();
const rund = (l: readonly number[]): number[] => l.map((v) => Math.round(v * 1e4) / 1e4);

function areale(w: World) {
  const lamps: Lamp[] = [], s = new Scenery(w, { add: (x, z, r, color, q, power = 1, on) => {
    const l: Lamp = { x, z, r, color: new THREE.Color(color), q, power, ...(on && { on }) };
    lamps.push(l);
    return l;
  } }, [], [], () => undefined);
  const { roots } = (s as unknown as { movers: { roots: THREE.Object3D[] } }).movers;
  return {
    s, licht: () => lamps.map((l) => rund([l.x, l.z, l.power, l.on?.() ?? 1])),
    // Wo Unsichtbare stehen, ist gleich.
    figuren: () => s.figures.map((f) => ('name' in f ? f.name : '') + (f.alpha ? rund([f.x, f.y, f.z, f.heading, f.alpha]).join() : ' unsichtbar')),
    teile: () => {
      s.group.updateMatrixWorld(true);
      return roots.map((o) => `${o.visible} ${rund(o.matrixWorld.elements).join()}`);
    },
  };
}
const ungleich = (a: readonly unknown[], b: readonly unknown[]): string[] => a.flatMap((x, i) => (JSON.stringify(x) === JSON.stringify(b[i]) ? [] : [`${i}: ${JSON.stringify(x)} statt ${JSON.stringify(b[i])}`]));

test('Areale zeigen nach einem Wechsel die neue Welt, als wären sie für sie gebaut', { timeout: 9000 }, () => {
  const own = eigene().finish(), film = fremde().finish(), a = areale(own), b = areale(film);
  const vorher = [a.licht(), a.figuren()];
  for (const x of [a, b]) x.s.update(film, 1 / 60, eye, true);
  assert.deepEqual(ungleich(a.licht(), b.licht()), []);
  assert.deepEqual(ungleich(a.figuren(), b.figuren()), []);
  assert.deepEqual(ungleich(a.teile(), b.teile()), []);
  a.s.update(own, 1 / 60, eye, true);
  const mittag = [a.licht(), a.figuren()];
  assert.notDeepEqual(mittag, vorher);
  // Auch nach längerem Betrieb in der einen Welt bleibt nichts von ihr hängen.
  for (let i = 0; i < 40; i++) a.s.update(own, 1 / 60, eye);
  a.s.update(film, 1 / 60, eye, true);
  assert.deepEqual(ungleich(a.licht(), b.licht()), []);
  assert.deepEqual(ungleich(a.figuren(), b.figuren()), []);
});

test('Züge und Autos stehen nach einem Wechsel, wo sie in der neuen Welt sind', () => {
  const own = eigene().finish(), film = fremde().finish(), a = new Rolling(own), b = new Rolling(film), at = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  const bild = (r: InstanceType<typeof Rolling>): unknown => [r.lamps.map((l) => rund([l.x, l.z, l.r, l.power])), ...[...film.rail.trains.map((t) => t.name), ...film.ring.line.vehicles.map((v) => v.id)].map((id) => { const e = r.eye(id, { ...at }); return e && rund([e.x, e.y, e.z, e.heading]); })];
  a.update(own, 1 / 60, eye);
  const mittag = bild(a);
  a.update(film, 1 / 60, eye);
  b.update(film, 1 / 60, eye);
  assert.deepEqual(bild(a), bild(b));
  assert.notDeepEqual(bild(a), mittag);
  a.update(own, 1 / 60, eye);
  assert.deepEqual(bild(a), mittag);
});

test('Figuren gehen mit in die andere Welt, statt neu dazuzukommen', () => {
  const own = eigene().finish(), film = fremde().finish(), v = new FolkView(), blick = { camera: eye, height: 800 };
  const zahl = (): number => (v as unknown as { tracks: Map<object, unknown> }).tracks.size;
  own.people.list.forEach((p, i) => {
    const q = film.people.list[i]!;
    assert.deepEqual([q.name, q.coat, q.hat, q.kind, q.size, q.id, !!q.pet], [p.name, p.coat, p.hat, p.kind, p.size, i, !!p.pet]);
  });
  // Alle zeigen, damit jeder eine Figur hat.
  for (const w of [own, film]) for (const p of w.people.list) p.alpha = 1;
  v.update(own, [], () => 0, blick);
  const n = zahl();
  assert.ok(n >= own.people.list.length);
  for (const w of [film, own, film]) v.update(w, [], () => 0, blick);
  assert.equal(zahl(), n);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { InteriorPlan } from '../src/regions/contract.ts';
import { baum, girlande } from '../src/regions/einrichtung.ts';
import { World } from '../src/sim/world.ts';
import { Geo } from '../src/view/geo.ts';
import { INTERIOR_U, Interiors } from '../src/view/interior.ts';
import { STUFF } from '../src/view/surface.ts';

const box = { x0: 0, x1: 6, y0: 0, y1: 3, z0: 0, z1: 6 };
const day = { night: 0, sky: new THREE.Color(1, 1, 1) }, night = { night: 1, sky: new THREE.Color(0, 0, 0) };
/** Werte aus der Tabelle des Shaders: Licht `k` des Raums mit Nummer `code` */
const cell = (code: number, col: number, i: number): number => { const { data, width } = (INTERIOR_U.uRoom.value as THREE.DataTexture).image as { data: Float32Array; width: number }; return data[((code - 32) * width + col) * 4 + i]!; };
const light = (code: number, k: number): number => cell(code, 5 + k * 3 + 1, 0);

test('Lampen hängen am Netz, Kerzen übernehmen, Fenster folgen dem Himmel', () => {
  const rooms = new Interiors(), w = new World(), eye = { x: 3, y: 1, z: 3 };
  const code = rooms.add([{ box, lights: [{ kind: 'lampe', at: [3, 2.5, 3] }, { kind: 'kerze', at: [1, 1, 1] }, { kind: 'fenster', at: [3, 1.5, 0], size: [2, 1] }] }], 0);
  const at = (o: typeof day, grid: number) => { w.power.level[0] = grid; rooms.update(w, 1 / 60, eye, o, 0); return [0, 1, 2].map((k) => light(code, k) > 0); };
  assert.deepEqual(at(day, 1), [false, false, true]);
  assert.deepEqual(at(night, 1), [true, true, false]);
  assert.deepEqual(at(night, 0), [false, true, false]);
});

test('Lämpchen an Girlande und Baum hängen am Netz, auch in einem Raum nur mit Kerzen', () => {
  const g = new Geo();
  girlande(g, [[0, 1, 0], [3, 1, 0]], 0.1, { seed: 1, kugel: 0.4, licht: 0.4 });
  baum(g, 1, 0, 1, 2, { seed: 2 });
  const lit = g.parts.filter((p) => p.glow > 0);
  assert.ok(lit.length > 8 && lit.every((p) => p.stuff === STUFF.birne));
  const rooms = new Interiors(), w = new World(), code = rooms.add([{ box, lights: [{ kind: 'kerze', at: [1, 1, 1] }] }], 0);
  const bulb = (o: typeof day, grid: number) => { w.power.level[0] = grid; rooms.update(w, 1 / 60, { x: 3, y: 1, z: 3 }, o, 0); return cell(code, 4, 3); };
  assert.deepEqual([bulb(day, 1), bulb(night, 1), bulb(night, 0)], [0, 1, 0]);
});

test('Hinter einem Schrank kommt weniger Lampenlicht an als davor', () => {
  const rooms = new Interiors(), w = new World(), g = new Geo();
  g.q = rooms.add([{ box, lights: [{ kind: 'lampe', at: [3, 1.5, 1] }] }], 0);
  g.box(3, 2.6, 0.4, 3, 0, 3, 0x885533);
  rooms.fill(g.parts);
  for (let i = 0; i < 400; i++) rooms.update(w, 1 / 60, { x: 3, y: 1, z: 3 }, night, 5);
  const field = (INTERIOR_U.uField.value as THREE.Data3DTexture).image.data as Uint8Array, seen = (z: number) => field[((Math.floor((z / 6) * 64) * 32 + 16) * 64 + 32) * 4 + 1]!;
  assert.ok(seen(2.2) > 230 && seen(4.5) < seen(2.2) * 0.75, `davor ${seen(2.2)}, dahinter ${seen(4.5)}`);
});

test('Ein Raum ohne Inhalt oder mit zu vielen Lichtern fällt sofort auf', () => {
  const plan = (n: number, b = box): InteriorPlan => ({ box: b, lights: Array.from({ length: n }, () => ({ kind: 'kerze', at: [1, 1, 1] }) as const) });
  assert.throws(() => new Interiors().add([plan(21)], 0));
  assert.throws(() => new Interiors().add([plan(1, { ...box, x1: 0 })], 0));
});

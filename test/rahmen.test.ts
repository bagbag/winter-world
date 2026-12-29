import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fasst, schönste, type Motiv } from '../src/view/camera/rahmen.ts';
import { Sight, type Solid } from '../src/view/camera/sight.ts';
import { flat, rigOf } from './camera-welt.ts';

const haus: Solid = { kind: 'quader', x: 0, z: 0, ry: 0, w: 8, d: 8, y0: 0, y1: 6 };

test('Hinüberfliegen führt über ein Haus, nicht hindurch', () => {
  const r = rigOf([haus]), sight = new Sight(flat, [haus]), flug = (z: number) => ({ x: 0, y: 2, z, yaw: 0, pitch: 0.05, dist: 12 });
  r.jump(flug(8), true, true);
  r.update(0, false);
  r.fliege(flug(-30), null, false, 2.8);
  for (let i = 0; r.flying && i < 300; i++) {
    r.update(1 / 30, false);
    const { x, y, z } = r.cam.position;
    assert.ok(!sight.amBau(x, y, z, 0.5), `Bild ${i}: ${[x, y, z].map((q) => q.toFixed(1)).join(', ')}`);
  }
  assert.ok(!r.flying);
});

test('Quer steht der Mensch links der Bedienung und die Kamera nie an einer Wand', () => {
  const kopf = { x: 0, y: 1, z: 10 }, motiv: Motiv = { rand: [{ x: 0, y: -0.4, z: 10 }, { x: 0, y: 12, z: 13 }], bald: [{ x: 0, y: -0.4, z: 10 }, { x: 0, y: 12, z: 13 }], frei: [kopf], wer: {}, davor: () => [], held: { ...kopf, heading: Math.PI } };
  const s = new Sight(flat, [haus]), linse = { half: 0.53, aspect: 5 / 3 }, v = fasst(motiv.bald, schönste(s, motiv, linse, null), linse), c = Math.cos(v.pitch) * v.dist;
  assert.ok(!s.amBau(v.x + Math.sin(v.yaw) * c, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * c, 2));
  assert.ok((kopf.x - v.x) * Math.cos(v.yaw) - (kopf.z - v.z) * Math.sin(v.yaw) < 0);
  assert.ok(v.pitch < 0.12);
});

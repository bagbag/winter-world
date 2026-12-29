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

test('Im Wald steigt sie über die Wipfel, und nichts steht ihr dicht vor der Nase', () => {
  const wald: Solid[] = Array.from({ length: 9 * 9 }, (_, i) => ({ kind: 'kegel', x: (i % 9) * 4 - 16, z: Math.floor(i / 9) * 4 - 21, r0: 1.6, r1: 0.1, y0: 0, y1: 8 }));
  const r = rigOf(wald), sight = new Sight(flat, wald), flug = (z: number) => ({ x: 0, y: 5, z, yaw: 0, pitch: -0.3, dist: 8 });
  r.jump(flug(16), true, true);
  r.update(0, false);
  r.fliege(flug(-34), null, false, 2.8);
  let hoch = 0;
  for (let i = 0; r.flying && i < 300; i++) {
    r.update(1 / 30, false);
    const { x, y, z } = r.cam.position, v = r.cam.getWorldDirection(r.cam.position.clone());
    hoch = Math.max(hoch, y);
    assert.ok(sight.clear(x, y, z, x + v.x * 3, y + v.y * 3, z + v.z * 3), `Bild ${i}: ${[x, y, z].map((q) => q.toFixed(1)).join(', ')}`);
  }
  assert.ok(!r.flying && hoch > 8, `höchstens ${hoch.toFixed(1)}`);
});

test('Was ins Bild soll, liegt ganz im freien Teil, auch wenn die Bedienung die Mitte verschiebt', () => {
  for (const eng of [false, true]) {
    const linse = { links: 0.7, rechts: 0.7, oben: 0.45, unten: eng ? 0.45 : 0.57, leiste: 0.45, eng }, rand = [{ x: 0, y: -0.4, z: 0 }, { x: 1, y: 12, z: 2 }];
    for (const pitch of [-0.3, 0, 0.4]) for (const yaw of [0, 2]) for (const neben of eng ? [0] : [0, 1]) {
      const v = fasst(rand, { yaw, pitch, neben }, linse), auge = [v.x + Math.sin(yaw) * Math.cos(pitch) * v.dist, v.y + Math.sin(pitch) * v.dist, v.z + Math.cos(yaw) * Math.cos(pitch) * v.dist] as const;
      const hoch = rand.map((q) => { const dx = q.x - auge[0], dy = q.y - auge[1], dz = q.z - auge[2], vorn = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) * Math.cos(pitch) - dy * Math.sin(pitch); return (dy * Math.cos(pitch) - (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * Math.sin(pitch)) / vorn; });
      // Quer liegt der Fuß über der Leiste, oder er steht links neben ihr und reicht tiefer.
      const unten = neben ? linse.unten : linse.leiste, q = rand[0]!, seit = (q.x - auge[0]) * Math.cos(yaw) - (q.z - auge[2]) * Math.sin(yaw);
      assert.ok(hoch[1]! < linse.oben && hoch[0]! > -unten, `${hoch}`);
      assert.ok(hoch[1]! - hoch[0]! > 0.9 * (linse.oben + unten), 'und füllt es');
      if (neben) assert.ok(seit < 0, 'links der Leiste');
    }
  }
});

test('Quer steht der Mensch links der Bedienung und die Kamera nie an einer Wand', () => {
  const kopf = { x: 0, y: 1, z: 10 }, motiv: Motiv = { rand: [{ x: 0, y: -0.4, z: 10 }, { x: 0, y: 12, z: 13 }], bald: [{ x: 0, y: -0.4, z: 10 }, { x: 0, y: 12, z: 13 }], frei: [kopf], wer: {}, davor: () => [], held: { ...kopf, heading: Math.PI } };
  const s = new Sight(flat, [haus]), linse = { links: 0.88, rechts: 0.88, oben: 0.47, unten: 0.53, leiste: 0.47, eng: false }, v = fasst(motiv.bald, schönste(s, motiv, linse, null), linse), c = Math.cos(v.pitch) * v.dist;
  assert.ok(!s.amBau(v.x + Math.sin(v.yaw) * c, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * c, 2));
  assert.ok((kopf.x - v.x) * Math.cos(v.yaw) - (kopf.z - v.z) * Math.sin(v.yaw) < 0);
  assert.ok(v.pitch < 0.12);
});

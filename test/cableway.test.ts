import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CABLE_LEN, ropeAt } from '../src/sim/cableway.ts';
import { heightAt, houses } from '../src/world/layout.ts';
import { ORT } from '../src/regions/stadt/sternwarte/index.ts';

/** Kasten der Gondel: halbe Breite, halbe Länge, Unterkante unter dem Seil */
const W = 0.65, L = 0.75, BOTTOM = 2.55;
const STATIONS = [[58, 0.4], [61.2, -16.6], [80.4, -40.6]] as const;
const around = Array.from({ length: Math.ceil(CABLE_LEN / 0.2) }, (_, i) => ({ s: i * 0.2, ...ropeAt(i * 0.2) }));
const travelling = around.filter((r) => STATIONS.every(([x, z]) => Math.hypot(r.x - x, r.z - z) > 2.4));
const corners = (r: { x: number; z: number; heading: number }) =>
  [-W, 0, W].flatMap((a) => [-L, 0, L].map((b) => [r.x + a * Math.cos(r.heading) + b * Math.sin(r.heading), r.z - a * Math.sin(r.heading) + b * Math.cos(r.heading)] as const));

test('Gondeln schweben zwischen den Stationen frei über dem Gelände', () => {
  let least = 99, where = '';
  for (const r of travelling) for (const [x, z] of corners(r)) {
    const free = r.y - BOTTOM - heightAt(x, z);
    if (free < least) [least, where] = [free, `Bogenlänge ${r.s.toFixed(1)} bei ${x.toFixed(1)} / ${z.toFixed(1)}`];
  }
  assert.ok(least >= 0.4, `nur ${least.toFixed(2)} frei, ${where}`);
});

test('Seil und Gondeln berühren weder Bergdorf noch Sternwarte', () => {
  for (const r of around) {
    const under = r.y - BOTTOM, at = `Bogenlänge ${r.s.toFixed(1)}`;
    for (const [x, z] of corners(r)) for (const h of houses.filter((q) => q.role === 'chalet')) {
      const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = x - h.x, dz = z - h.z;
      // Dachüberstand 0,8, First samt Schornstein höchstens 7 über dem Boden
      if (Math.abs(dx * c - dz * s) < h.w / 2 + 0.8 && Math.abs(dx * s + dz * c) < h.d / 2 + 0.8) assert.ok(under > h.y + 7.4, `Haus ${h.id}, ${at}`);
    }
    // Kapelle: Dachfirst 5 und Turmspitze 8,1 über dem Platz, der Turm mit Zwiebel ist 1,6 breit
    const ground = heightAt(66.8, -23.6);
    for (const [x, z] of corners(r)) {
      if (Math.abs(x - 66.8) < 2.1 && z > -27.9 && z < -22.1) assert.ok(under > ground + 5.4, `Kapellendach, ${at}`);
      if (Math.hypot(x - 66.8, z + 23.6) < 0.9) assert.ok(under > ground + 8.5, `Kapellenturm, ${at}`);
    }
    // Sternwarte: Haus und Kuppel samt Umgang
    assert.ok(Math.hypot(r.x - ORT[0], r.z - ORT[2]) > 4.3 + L || under > ORT[1] + 6.5, `Sternwarte, ${at}`);
  }
});

test('Über die Stützen fährt die Gondel weich', () => {
  for (const r of travelling) {
    const a = ropeAt(r.s - 0.5), b = ropeAt(r.s + 0.5), bend = Math.atan2(b.y - r.y, Math.hypot(b.x - r.x, b.z - r.z)) - Math.atan2(r.y - a.y, Math.hypot(r.x - a.x, r.z - a.z));
    assert.ok(Math.abs(bend) < 0.3, `Knick ${bend.toFixed(2)} bei Bogenlänge ${r.s.toFixed(1)}`);
  }
});

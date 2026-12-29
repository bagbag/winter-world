// Rechenzeit: 30 s
// Mitreisende sind nette Nachbarn: Von keinem Platz aus kommt ein Gesicht der Kamera zu nah, auch nicht beim Ein- und Aussteigen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { zipfahrt } from '../src/regions/gipsgebirge/reissverschlussbahn/platz.ts';
import { Fahrgaeste } from '../src/regions/stadt/seilbahn-piste/gondel.ts';
import { besetzt, gondelfahrt } from '../src/regions/stadt/seilbahn-piste/platz.ts';
import { COLORS, cabinAt } from '../src/regions/stadt/seilbahn-piste/seil.ts';
import { PLÄTZE } from '../src/regions/stadt/altstadt/innen.ts';
import { ORT } from '../src/regions/stadt/altstadt/kirche.ts';
import { World } from '../src/sim/world.ts';
import { ARMLÄNGE } from '../src/view/cabin/company.ts';
import type { Eye, Schein } from '../src/view/cabin/types.ts';
import type { Folk } from '../src/view/folk/folk.ts';
import { imBallon } from '../src/view/mittendrin/ballon.ts';
import { inDerBank } from '../src/view/mittendrin/kirche.ts';
import type { Bühne } from '../src/view/mittendrin/quelle.ts';
import { SIGHT } from './fahrgast.ts';

const { Rolling } = await import('../src/view/rolling/fleet.ts');
const auge = (): Eye => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0 });
const weg = (e: Eye, x: number, z: number, wer: string): void => assert.ok(Math.hypot(x - e.x, z - e.z) >= ARMLÄNGE, `${wer} ist ${Math.hypot(x - e.x, z - e.z).toFixed(2)} vor der Kamera`);
const none = (): void => {};
const bühne = (leute: Bühne['leute'] = none): Bühne => ({ calm: () => false, hoch: () => false, puff: none, rider: none, funken: () => {}, ballon: none, schein: none, leute, winkt: none, bitte: () => ({ ok: true, when: 'sofort' }), klang: none, stimme: none, wer: () => 'person:0', sieht: () => true, eile: none });

test('Züge und Bus: Niemand sitzt, steht oder geht dicht vor der Kamera', () => {
  const w = new World(), bus = w.traffic.cars.find((c) => c.kind === 'bus')!, ids = [w.rail.trains[0]!.name, w.rail.trains[2]!.name, `fahrzeug:auto-${bus.id}`], cam = new THREE.PerspectiveCamera();
  w.hour = 10;
  const plätze = ids.flatMap((id) => [false, true].map((across) => ({ id, across, r: new Rolling(w), e: auge(), n: 0, ging: 0 })));
  for (let i = 0; i < 1800; i++) {
    w.step(0.1);
    for (const q of plätze) {
      if (!q.r.passenger(q.id, q.e, { ...SIGHT, across: q.across })) continue;
      cam.position.set(q.e.x, q.e.y, q.e.z);
      cam.updateMatrixWorld();
      q.r.update(w, 0.1, cam);
      for (const f of q.r.riders) if (f.alpha > 0) {
        weg(q.e, f.x, f.z, `${f.name} (${f.pose}, ${q.id})`);
        q.n++;
        if (f.pose === 'geh') q.ging++;
      }
    }
  }
  for (const q of plätze) assert.ok(q.n > 0, `${q.id}: Es fährt jemand mit`);
  assert.ok(plätze.some((q) => q.ging > 0), 'Am Halt kommt und geht noch jemand zu Fuß');
});

test('Gondel voll besetzt: ein Gesicht ganz im Bild, keins zu nah, und wer bleibt, behält seinen Platz', () => {
  let licht: Schein | undefined;
  const w = new World(), gäste = new Fahrgaeste(w), fahrt = gondelfahrt({ ...bühne(), schein: (s) => { licht = s; } }), e = auge(), p = new THREE.Vector3();
  w.hour = 11;
  assert.ok(fahrt(w, e));
  const i = COLORS.findIndex((_, k) => besetzt(w, k)), ry = cabinAt(w, i, p), [a, b, c] = w.people.list.filter((q) => q.kind !== 'fuchs');
  const setzt = (...wer: typeof w.people.list): Folk[] => {
    gäste.reset();
    gäste.seat(wer, p, ry, false, true, w.time);
    return wer.map((q) => gäste.figures.find((f) => f.alpha > 0 && f.name === q.name)!);
  };
  const beide = setzt(a!, b!);
  for (const f of beide) weg(e, f.x, f.z, f.name!);
  // Das Licht der eigenen Gondel erreicht jeden Kopf.
  const { box } = licht!.plan, hinein = licht!.frame.clone().invert();
  for (const f of beide) {
    const k = new THREE.Vector3(f.x, f.y + 0.9, f.z).applyMatrix4(hinein);
    assert.ok(k.x > box.x0 && k.x < box.x1 && k.y > box.y0 && k.y < box.y1 && k.z > box.z0 && k.z < box.z1, `${f.name} sitzt im Dunkeln`);
  }
  // Halber Bildwinkel eines breiten Fensters: 0,73. Der Kopf braucht rund 0,25.
  const seite = beide.map((f) => { const q = Math.atan2(f.x - e.x, f.z - e.z) - e.heading; return Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); });
  assert.ok(Math.min(...seite) < 0.48, `Das nächste Gesicht liegt ${Math.min(...seite).toFixed(2)} neben der Blickrichtung`);
  const { x, z } = beide[1]!;
  const [bleibt, neu] = setzt(b!, c!) as [Folk, Folk];
  assert.ok(Math.hypot(bleibt.x - x, bleibt.z - z) < 1e-6, 'Der andere rückt nicht nach');
  weg(e, neu.x, neu.z, 'Wer zusteigt,');
});

test('Reißverschlussbahn, Ballon und Kirche: Alle halten Abstand', () => {
  const w = new World(), e = auge(), zip = zipfahrt(bühne());
  let n = 0;
  for (w.hour = 10; w.hour < 14; ) {
    w.step(0.1);
    if (!zip(w, e) || (e.veil ?? 0) > 0.8) continue;
    for (const p of w.people.list) if (p.visible && p.alpha > 0 && Math.hypot(p.x - e.x, p.z - e.z) < 3) weg(e, p.x, p.z, p.name), n++;
  }
  assert.ok(n > 0);
  w.hour = 9;
  let rosa: readonly Folk[] = [];
  assert.ok(imBallon(bühne((l) => { rosa = l; }))(w, e));
  assert.equal(rosa.length, 1);
  weg(e, rosa[0]!.x, rosa[0]!.z, 'Rosa');
  assert.ok(inDerBank(bühne())(w, e));
  for (const [x, z] of PLÄTZE) weg(e, ORT.x + x, ORT.z + z, 'Ein Nachbar in der Bank');
});

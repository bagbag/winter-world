// Rechenzeit: 30 s
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Scene } from '../src/regions/contract.ts';
import type { Folk } from '../src/view/folk/folk.ts';
import { areal, teile, world } from './freiraum-welt.ts';

const { plots } = await import('../src/regions/all-plots.ts');
const { seated } = await import('../src/sim/people.ts');
const { SITZ } = await import('../src/sim/sitz.ts');
const { hub } = await import('../src/sim/visit.ts');
const { World } = await import('../src/sim/world.ts');
const { floorAt } = await import('../src/world/layout.ts');
const { newJoints, strike } = await import('../src/view/folk/acts.ts');
const { bake } = await import('../src/view/folk/cloth.ts');
const { outfitOf } = await import('../src/view/folk/outfit.ts');
const { Geo } = await import('../src/view/geo.ts');
const { STRIDE, newGrip, solve } = await import('../src/view/folk/skeleton.ts');
const { layersOf, shapeOf } = await import('../src/view/folk/wardrobe.ts');
const { KABINENSITZ } = await import('../src/regions/vorlaeufig/land/lage.ts');
const { becher, dach } = await import('../src/regions/vorlaeufig/land/rad.ts');
const { abgerückt } = await import('../src/view/cabin/company.ts');
const { coach, plateCoach } = await import('../src/view/rolling/coaches.ts');
const { railbus } = await import('../src/view/rolling/engines.ts');
const { ROAD } = await import('../src/view/rolling/road.ts');
const { BANK, gondel } = await import('../src/regions/stadt/seilbahn-piste/gondel.ts');

type V3 = readonly [x: number, y: number, z: number];
/** Das Netz einer sitzenden Figur der Größe 1, so wie der Grafikchip es stellt */
function netz(pose: string, coat: string, girth: number, hang: RegExp, hat = 'bommel'): V3[] {
  const o = { ...outfitOf('Jemand 1 2', { coat: 0.3, hat: 0.3 }), coat, girth, hat, extras: [] } as unknown as Parameters<typeof layersOf>[0], j = newJoints(), m = new Float32Array(STRIDE), shape = shapeOf(o);
  strike(j, pose as Parameters<typeof strike>[1], { time: 1, seed: 0.3, gait: o.gait, mood: 'froh', hold: '', carry: false, step: 0, speed: 0, since: 2, spin: 0 });
  solve(j, shape, m, 0, newGrip());
  const g = bake(layersOf(o).filter((l) => hang.test(l.hang)), {}, 0, shape), p = g.getAttribute('position'), s = g.getAttribute('aSkin');
  return Array.from({ length: p.count }, (_, i) => {
    const w = s.getZ(i) / 255, zeile = (b: number, k: number): number => m[b * 12 + k * 4]! * p.getX(i) + m[b * 12 + k * 4 + 1]! * p.getY(i) + m[b * 12 + k * 4 + 2]! * p.getZ(i) + m[b * 12 + k * 4 + 3]!;
    return [0, 1, 2].map((k) => (1 - w) * zeile(s.getX(i), k) + w * zeile(s.getY(i), k)) as unknown as V3;
  });
}

test('in jedem Mantel und jeder Haltung liegen Schenkel und Saum auf dem Sitz auf, nicht darin', () => {
  for (const pose of ['sitz', 'gähn', 'strick', 'speist', 'werkelt', 'schlaf', 'sitzjubel']) for (const coat of ['mantel', 'uniform', 'jacke', 'stepp', 'pulli', 'latz', 'kleid', 'kittel', 'talar', 'poncho']) for (const girth of [0.86, 1.22]) {
    const tief = (hang: RegExp): number => Math.min(...netz(pose, coat, girth, hang).filter(([, , z]) => z < 0.17).map(([, y]) => y)) - SITZ, wer = `${pose}, ${coat}, ${girth}`;
    const beine = tief(/^leg/), mantel = tief(/^torso|^drape|^hips/);
    assert.ok(beine > -0.025 && beine < 0.025, `${wer}: Schenkel ${beine.toFixed(3)} über dem Sitz`);
    assert.ok(mantel > -0.025, `${wer}: Mantel ${mantel.toFixed(3)} über dem Sitz`);
  }
});

type Platz = { readonly wo: string; readonly x: number; readonly z: number; /** Unterseite der Schenkel */ readonly auf: number; readonly vorn: { readonly x: number; readonly z: number; h: number }[]; readonly proben: { readonly x: number; readonly z: number; h: number }[] };
const platz = (wo: string, x: number, z: number, auf: number, ry: number, size: number): Platz => {
  const s = Math.sin(ry), c = Math.cos(ry);
  return { wo, x, z, auf, vorn: Array.from({ length: 24 }, (_, i) => i * 0.02).flatMap((v) => [-0.08, 0.08].map((u) => ({ x: x + c * u * size + s * v, z: z + c * v - s * u * size, h: -99 }))), proben: [0, 0.07, 0.14].flatMap((v) => [-0.09, 0.09].map((u) => ({ x: x + c * u * size + s * v, z: z + c * v - s * u * size, h: floorAt(x, z) }))) };
};
/** Alle Plätze aus den Plänen und alle, die in drei Tagen wirklich irgendwo sitzen */
function plätze(): Platz[] {
  const alle = new Map<string, Platz>(), dazu = (wo: string, x: number, z: number, auf: number, ry: number, size: number): void => {
    alle.set(`${wo} ${x.toFixed(1)} ${z.toFixed(1)}`, platz(`${wo} bei ${x.toFixed(2)}, ${z.toFixed(2)}`, x, z, auf, ry, size));
  };
  for (const { offer } of world.people.visits.rooms.values()) if (typeof offer.room !== 'number' && seated(offer.pose ?? (offer.kind === 'sitzen' ? 'sitz' : 'schau')))
    for (const s of offer.room) dazu(offer.id, ...s.at, floorAt(...s.at) + hub(s) + SITZ, Math.atan2(s.face[0] - s.at[0], s.face[1] - s.at[1]), 1);
  const w = new World(), ruht = new Map<object, { x: number; y: number; z: number; n: number }>();
  w.events.auto = false;
  for (let t = 0; t < 3 * 660; t += 0.1) {
    w.step(0.1);
    for (const p of w.people.list) {
      const o = ruht.get(p);
      if (!p.visible || !seated(p.pose)) ruht.delete(p);
      else if (!o || Math.hypot(o.x - p.x, o.z - p.z) > 0.02 || Math.abs(o.y - p.y) > 0.002) ruht.set(p, { x: p.x, y: p.y, z: p.z, n: 0 });
      else if (++o.n === 10) dazu(`${p.aim ?? ''} ${p.name}`, p.x, p.z, p.y + SITZ * p.size, p.heading, p.size);
    }
  }
  return [...alle.values()];
}
/** Hebt jede Probe auf die höchste Fläche, die unter oder knapp über den Schenkeln liegt. */
function lege(liste: readonly Platz[], teile: ReturnType<typeof areal>): void {
  const box = new THREE.Box3(), [A, B, C] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  for (const { shape, at } of teile) {
    if (!shape.boundingBox) shape.computeBoundingBox();
    box.copy(shape.boundingBox!).applyMatrix4(at);
    const nah = liste.filter((o) => o.x > box.min.x - 0.3 && o.x < box.max.x + 0.3 && o.z > box.min.z - 0.3 && o.z < box.max.z + 0.3 && box.min.y < o.auf + 0.3 && box.max.y > o.auf - 0.7);
    if (!nah.length) continue;
    const pos = shape.getAttribute('position'), index = shape.index, ecke = (v: THREE.Vector3, i: number): THREE.Vector3 => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(at);
    for (let i = 0, n = index ? index.count : pos.count; i < n; i += 3) {
      ecke(A, i), ecke(B, i + 1), ecke(C, i + 2);
      const d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
      if (Math.abs(d) < 1e-9) continue;
      for (const o of nah) for (const p of [...o.proben, ...o.vorn]) {
        const a = ((B.z - C.z) * (p.x - C.x) + (C.x - B.x) * (p.z - C.z)) / d, b = ((C.z - A.z) * (p.x - C.x) + (A.x - C.x) * (p.z - C.z)) / d, c = 1 - a - b;
        if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
        const y = a * A.y + b * B.y + c * C.y;
        if (y < o.auf + 0.22 && y > p.h) p.h = y;
      }
    }
  }
}

/** Sie sitzen in etwas, das sich bewegt und das hier nicht mitgebaut wird: Kran, Reißverschlussbahn, ein Haus auf der Baustelle. */
const BEWEGT = /hafen:kran|:ausflug|:probewohnen/;
test('niemand steckt in seinem Sitz oder schwebt darüber', async () => {
  const liste = plätze(), fern = new Map<string, Platz[]>();
  for (const region of new Set(plots.map((p) => p.id.split('/')[0]!))) {
    const { scene } = await import(`../src/regions/${region}/build.ts`) as { scene: Scene & { readonly districts?: Readonly<Record<string, Scene>> } };
    for (const [id, s] of [[region, scene], ...Object.entries(scene.districts ?? {})] as const) {
      const figuren: Folk[] = [], teile = areal(id, s, figuren), hier = figuren.filter((f) => f.y && seated(f.pose as Parameters<typeof seated>[0])).map((f, i) => platz(`${id}: Figur ${i} ${f.name ?? ''}`, f.x, f.z, f.y + SITZ * f.size, f.heading, f.size));
      lege([...liste, ...hier], teile);
      fern.set(id, hier);
    }
  }
  const alle = [...liste, ...[...fern.values()].flat()];
  assert.ok(liste.length > 200, `${liste.length} Plätze`);
  const falsch = alle.flatMap((o) => {
    if (BEWEGT.test(o.wo)) return [];
    const h = o.proben.map((p) => o.auf - p.h).sort((a, b) => a - b), mitte = (h[2]! + h[3]!) / 2;
    // Weiter vorn als hier hängen die Unterschenkel, dort darf auf beiden Seiten kein Sitz mehr sein.
    const vorn = o.vorn.map((p) => Math.abs(p.h - o.auf) < 0.05), tief = vorn.findLastIndex((da, i) => da && vorn[i ^ 1]) >> 1;
    return mitte < -0.03 || mitte > 0.05 ? [`${o.wo}: ${mitte.toFixed(3)} über dem Sitz`] : tief * 0.02 > 0.3 ? [`${o.wo}: Der Sitz reicht ${(tief * 0.02).toFixed(2)} nach vorn, die Beine stecken darin`] : [];
  });
  assert.deepEqual(falsch, []);
});

test('in jedem Wagen hat jeder Hut Platz: nichts steckt in Decke, Wand oder Girlande', () => {
  const hüte = ['zylinder', 'zipfel', 'bäcker', 'förster', 'krempe', 'südwester', 'melone', 'bommel', 'barett', 'fell', 'helm'].map((hat) => [hat, netz('sitz', 'jacke', 1, /^head|^hat/, hat).filter(([, h]) => h > 0.85)] as const);
  const wagen = { Winterexpress: coach, Tellerrand: plateCoach, Brummer: railbus, Bus: ROAD.bus }, size = 1.06;
  const räume = [...Object.entries(wagen).map(([wo, l]) => ({ wo, draw: l.cabin!.draw, y: l.seats!.y, at: l.seats!.at.map(([x, z, ry]) => [abgerückt(x), z, ry] as const) })), { wo: 'Gondel', draw: (g: InstanceType<typeof Geo>) => gondel(g, 0), y: BANK, at: [[0.31, -0.48, 0], [-0.31, -0.48, 0], [0, 0.48, Math.PI]] as const }, { wo: 'Riesenrad', draw: (g: InstanceType<typeof Geo>) => (becher[0]!(g), dach[0]!(g)), y: -KABINENSITZ, at: [[0, 0, 0]] as const }];
  const strahl = new THREE.Raycaster(), hin = new THREE.Vector3(), von = new THREE.Vector3(), stoff = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const { wo, draw, y, at } of räume) {
    const g = new Geo();
    draw(g);
    const alle = teile(wo, g).map(({ shape, at }) => { const m = new THREE.Mesh(shape, stoff); m.matrixAutoUpdate = false; m.matrixWorld.copy(at); return { m, box: new THREE.Box3().setFromBufferAttribute(shape.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(at) }; });
    for (const [x, z, ry] of at) for (const [hat, punkte] of hüte) {
      const s = Math.sin(ry), c = Math.cos(ry), nah = new THREE.Box3(new THREE.Vector3(x - 0.45, y + 0.5, z - 0.45), new THREE.Vector3(x + 0.45, y + 1.3, z + 0.45)), netze = alle.filter((q) => q.box.intersectsBox(nah)).map((q) => q.m);
      // Von der Kopfmitte zu jedem Punkt des Huts darf nichts im Weg sein; Berühren (unter 0,005) zählt nicht.
      for (const [u, h, v] of punkte) {
        von.set(x, y + 0.75, z);
        hin.set(x + (c * u + s * v) * size, y + (h - SITZ) * size, z + (c * v - s * u) * size).sub(von);
        strahl.far = hin.length();
        strahl.set(von, hin.normalize());
        const [t] = strahl.intersectObjects(netze, false);
        assert.ok(!t || strahl.far - t.distance < 0.005, `${wo}, Platz ${x}/${z.toFixed(2)}, ${hat}: Der Hut steckt ${(strahl.far - (t?.distance ?? 0)).toFixed(2)} in etwas`);
      }
    }
  }
});

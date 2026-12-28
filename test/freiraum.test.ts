import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Path } from '../src/core/path.ts';
import type { RegionScene } from '../src/regions/contract.ts';
import { areal, entlang, teile, treffer, world, type Probe, type Teil } from './freiraum-welt.ts';

const { pose } = await import('../src/core/path.ts');
const { tight } = await import('../src/sim/people.ts');
const { plots } = await import('../src/regions/all-plots.ts');
const { TrackView } = await import('../src/view/rolling/trackwork.ts');
const { Geo } = await import('../src/view/geo.ts');
const { brush } = await import('../src/view/buildings.ts');
const { townTrees } = await import('../src/view/forest.ts');
const { plantTrees } = await import('../src/view/nature.ts');
const { LINK_IN, LINK_OUT, floorAt, heightAt, lanes, poi, railMain, railTown, walk } = await import('../src/world/layout.ts');
const { inSpan, landRoads, ring } = await import('../src/world/table/index.ts');

/**
 * Was dort stehen soll: Region, Mitte der Fundstelle auf dem Weg, Grund. Rückt es weg, meldet der Test die Ausnahme als überflüssig.
 * Neues gehört nur hierher, wenn man im Bild sieht, dass die Leute darübersteigen oder dass es sie anhalten soll.
 */
const AUSNAHMEN: readonly (readonly [region: string, x: number, z: number, was: string])[] = [
  ['gipsgebirge', 77.3, -193.7, 'Kabel der Salzlampe, man steigt darüber'],
  ['stadt', 63, 43.6, 'Steg im See, das Skript hebt die Leute auf seine Bohlen'],
  ['vorlaeufig', 336.5, 170.8, 'Büroklammern, sie sperren das Ende der Bleistiftallee'],
];
/** Hier sucht eine Ausnahme ihren Fund. */
const UM = 2.5;

/** Leute gehen in der Wegmitte und bis 0,46 daneben, sobald dort Platz ist. Verlangt wird die Mitte. Stufen bis 0,6 zählen nicht. */
const KNIE = 0.6, KOPF = 1.05, MITTE = 0.1;
/** Profil der Wagen bis zum Dach und der Autos, von der Mitte der Schiene oder Spur aus */
const ZUG = { w: 0.86, y0: 0.45, y1: 2.4 }, AUTO = { w: 0.72, y0: 0.4, y1: 1.8 };

const proben: Probe[] = [], name = new Map(Object.entries(poi).map(([k, i]) => [i, k]));
for (const n of walk) for (const l of n.links) if (l.to > n.id) for (const { x, z, dx, dz } of entlang(l.pts, 0.25)) {
  // Auf einer Stufe zählt die obere Fläche.
  const y = Math.max(...[-0.45, 0, 0.45].map((u) => floorAt(x + dx * u, z + dz * u)));
  proben.push({ was: `Weg ${name.get(n.id) ?? n.id} nach ${name.get(l.to) ?? l.to}`, x, z, dx, dz, y0: y + KNIE, y1: y + KOPF, l: MITTE, w: MITTE });
}
/** Um seinen Platz herum darf jemand die Bank, den Tisch oder das Werkzeug berühren. */
const SITZ = 0.9;
for (const { offer, nodes } of world.people.visits.rooms.values()) for (const s of typeof offer.room === 'number' ? [] : offer.room) {
  const [ex, ez] = s.via?.[0] ?? s.at, ab = nodes.map((i) => walk[i]!).reduce((a, b) => (Math.hypot(a.x - ex, a.z - ez) <= Math.hypot(b.x - ex, b.z - ez) ? a : b));
  for (const { x, z, dx, dz } of entlang([[ab.x, ab.z], ...(s.via ?? []), s.at], 0.25)) {
    if (Math.hypot(x - s.at[0], z - s.at[1]) < SITZ) continue;
    const y = Math.max(...[-0.45, 0, 0.45].map((u) => floorAt(x + dx * u, z + dz * u)));
    proben.push({ was: `Platz ${offer.id}`, x, z, dx, dz, y0: y + KNIE, y1: y + KOPF, l: MITTE, w: MITTE });
  }
}
const bahn = (was: string, path: Path, { w, y0, y1 }: typeof ZUG): void => {
  for (let s = 0; s < path.len; s += 0.5) {
    const o = path.at(s, pose());
    // Tunnel sind eng, ihre Portale prüft das Auge.
    if (path === ring && [-3, 0, 3].some((u) => inSpan(o.x + u, o.z)?.kind === 'tunnel')) continue;
    proben.push({ was, x: o.x, z: o.z, dx: o.dx, dz: o.dz, y0: o.y + y0, y1: o.y + y1, l: 0.3, w });
  }
};
bahn('Gleis Ring', ring, ZUG);
bahn('Gleis Stadt', railMain, ZUG);
bahn('Gleis Lokalbahn', railTown, ZUG);
bahn('Gleis Nordbogen', LINK_IN.path, ZUG);
bahn('Gleis Südbogen', LINK_OUT.path, ZUG);
for (const l of lanes) bahn(`Straße ${l.edge.id}`, l.path, AUTO);
for (const { id, path } of landRoads) for (const s of [1.2, -1.2]) bahn(`Straße ${id}`, path.offset(s, 0, path.len), AUTO);

/** Wo die Leute rechts neben der Mitte gehen. Geprüft wird es an Laternen, Brücke und allem anderen an den Straßen der Stadt; Buden und Zäune darf man streifen. */
const daneben: Probe[] = [];
for (const n of walk) for (const l of n.links) for (let i = 1; i < l.pts.length; i++) for (const k of [0.18, 0.32, 0.46]) {
  if (tight(l.pts, i, k)) continue;
  for (const { x, z, dx, dz } of entlang([l.pts[i - 1]!, l.pts[i]!], 0.25)) {
    const px = x - dz * k, pz = z + dx * k, y = Math.max(...[-0.45, 0, 0.45].map((u) => floorAt(px + dx * u, pz + dz * u)));
    daneben.push({ was: `Rand von Weg ${name.get(n.id) ?? n.id} nach ${name.get(l.to) ?? l.to}`, x: px, z: pz, dx, dz, y0: y + KNIE, y1: y + KOPF, l: MITTE, w: MITTE });
  }
}

/** Ein Fund je Stelle, Verursacher und Weg */
function funde(liste: readonly Teil[], wo = proben): { readonly x: number; readonly z: number; readonly text: string }[] {
  const out: { x: number; z: number; key: string; text: string }[] = [];
  for (const { probe: { was, x, z }, teil } of treffer(wo, liste)) {
    const key = `${teil.wo} ${was}`;
    if (!out.some((f) => f.key === key && Math.hypot(f.x - x, f.z - z) < UM)) out.push({ x, z, key, text: `${teil.wo} steht auf ${was} bei ${x.toFixed(1)}/${z.toFixed(1)}` });
  }
  return out;
}

const baeume = (): Teil[] => {
  const formen = townTrees(brush).map((form) => { const g = new Geo(); form(g, 0); return g.parts; });
  return plantTrees().flatMap((t) => {
    const at = new THREE.Matrix4().makeRotationY(t.ry).scale(new THREE.Vector3(t.s, t.s, t.s)).setPosition(t.x, heightAt(t.x, t.z), t.z);
    return formen[t.kind]!.map((p) => ({ wo: 'Baum', shape: p.shape, at: at.clone().multiply(p.at) }));
  });
};

for (const region of new Set(plots.map((p) => p.id.split('/')[0]!))) test(`${region}: Wege, Straßen und Gleise sind frei`, async () => {
  const { scene } = (await import(`../src/regions/${region}/build.ts`)) as { scene: RegionScene };
  const liste = [...areal(region, scene), ...Object.entries(scene.districts ?? {}).flatMap(([id, s]) => areal(id, s!))];
  if (region === 'stadt') liste.push(...baeume());
  const alle = funde(liste), erlaubt = AUSNAHMEN.filter(([r]) => r === region), trifft = (a: (typeof AUSNAHMEN)[number], f: { x: number; z: number }): boolean => Math.hypot(a[1] - f.x, a[2] - f.z) < UM;
  assert.deepEqual(alle.filter((f) => !erlaubt.some((a) => trifft(a, f))).map((f) => f.text), []);
  assert.deepEqual(erlaubt.filter((a) => !alle.some((f) => trifft(a, f))).map(([, x, z, was]) => `${was} bei ${x}/${z}`), [], 'Diese Ausnahmen braucht niemand mehr');
});

test('An den Straßen der Stadt läuft auch neben der Wegmitte niemand durch etwas hindurch', async () => {
  const { scene } = await import('../src/regions/stadt/build.ts');
  assert.deepEqual(funde(areal('stadt', scene), daneben).map((f) => f.text), []);
});

test('Schranken, Signale und Kreuze stehen frei', () => {
  assert.deepEqual(funde(teile('Gleisbau', new TrackView().fixed)).map((f) => f.text), []);
});

test('In der Fabrik liegt alles in der Fabrik', async () => {
  // Wer Nahdetails im Rahmen der groben Teile zeichnet, legt sie in den Nullpunkt der Welt, mitten auf den Markt.
  const { buildRooms } = await import('../src/view/workshop-rooms.ts');
  const { base, near, outside } = buildRooms();
const fremd = [base, near, outside].flatMap((g) => g.parts).map((p) => {
    p.shape.computeBoundingBox();
    return p.shape.boundingBox!.clone().applyMatrix4(p.at).getCenter(new THREE.Vector3());
  }).filter((c) => c.x < -130 || c.x > -45 || c.z < 45 || c.z > 90);
  assert.deepEqual(fremd.map((c) => `${c.x.toFixed(1)}/${c.y.toFixed(1)}/${c.z.toFixed(1)}`), []);
});

test('Die Prüfung schlägt an', () => {
  const pfosten = (x: number, z: number, y: number): string[] => { const g = new Geo(); g.box(0.1, 2, 0.1, x, y, z, 0); return funde(teile('Pfosten', g)).map((f) => f.text); };
  const mitte = (art: string): Probe => proben.filter((p) => p.was.startsWith(art)).at(40)!;
  for (const art of ['Weg', 'Gleis Ring', 'Straße']) { const p = mitte(art); assert.ok(pfosten(p.x, p.z, p.y0 - 0.5).some((f) => f.includes(art)), art); }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import './wechsel-ansicht.ts';
import * as THREE from 'three';
import { bewerte, reihe } from '../src/view/fein.ts';
import { eckenListe, Geo } from '../src/view/geo.ts';
import { Fassung, Maske } from '../src/view/masken.ts';
import { zellennetz, type Zelle } from '../src/view/zellen.ts';
// @ts-expect-error Werkzeug ohne Typen
import { richtungen, sichtbar } from '../tools/sicht.mjs';

const fertig = <T>(g: Generator<unknown, T>): T => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};

test('Ein Paket gilt nur für die Kachel, für die es entstand', () => {
  const s = { dreiecke: [12, 3, 20], lage: 1234.5 }, b = Maske.schreib(s, () => null);
  assert.ok(Maske.lies(b, s));
  assert.ok(Maske.lies(b, { ...s, lage: s.lage + 1e-7 }), 'andere letzte Stelle');
  assert.equal(Maske.lies(b, { ...s, lage: s.lage + 0.01 }), null, 'verschoben');
  assert.equal(Maske.lies(b, { ...s, dreiecke: [12, 3, 21] }), null);
  assert.equal(Maske.lies(b, { ...s, dreiecke: [12, 3] }), null);
  assert.equal(Maske.lies(b.subarray(0, -1), s), null, 'abgeschnitten');
  assert.equal(Maske.lies(new Uint8Array(3), s), null);
});

test('Eine Fassung zeichnet genau die Dreiecke, die bleiben, auch wenn ihre Zellen zusammengehen', () => {
  const g = new Geo();
  for (let i = 0; i < 400; i++) g.ball(0.1 + (i % 7) * 0.05, (i % 20) * 4, 0, Math.floor(i / 20) * 4, 0xffffff, {}, 12);
  const { form, zelle, teile, erste } = fertig(zellennetz(bewerte(g.parts).sort(reihe), true, 50)), nummern = Uint32Array.from(teile, (q) => q.nr), liste = form.index!.array.slice() as Uint16Array, dreiecke = g.parts.map((p) => p.shape.getAttribute('position').count / 3);
  const bleibt = (l: number, t: number) => Array.from({ length: dreiecke[t]! }, (_, i) => (t % 3 && (l ? i % 9 > 0 : (i * 7 + t) % 5 === 0) ? 1 : 0)), maske = Maske.lies(Maske.schreib({ dreiecke, lage: 0 }, bleibt), { dreiecke, lage: 0 })!;
  const { min, max } = form.boundingBox!, kästen = Uint8Array.from(teile.flatMap(({ p: { at: { elements: e } } }) => [-1, 1].flatMap((s) => [[e[12]!, min.x, max.x], [e[13]!, min.y, max.y], [e[14]!, min.z, max.z]].map(([v, a, b]) => Math.max(0, Math.min(255, Math.round(((v! + s * 0.4 - a!) / (b! - a!)) * 255)))))));
  const f = fertig(Fassung.falte({ form, breit: liste instanceof Uint32Array, zelle, nummern, ecken: teile.map((q) => eckenListe(q.p.shape)), erste, kästen }, maske, 0, new THREE.MeshBasicMaterial(), new THREE.Vector3(), 7));
  const soll: string[] = [], ist: string[] = [], zellen = (z: Zelle): Zelle[] => (z.folge ? [z] : z.kinder.flatMap(zellen));
  let k = 0;
  for (const { folge: q } of zellen(zelle)) for (let i = 0; i < q!.keys.length; i++) bleibt(0, nummern[k++]!).forEach((da, d) => {
    const a = (i ? q!.ends[i - 1]! : q!.ab) + d * 3;
    if (da) soll.push(liste.slice(a, a + 3).join());
  });
  const neu = f.mesh.geometry.index!.array;
  for (const { folge: q } of zellen(f.zelle)) {
    for (let a = q!.ab; a < (q!.ends.at(-1) ?? q!.ab); a += 3) ist.push(neu.slice(a, a + 3).join());
    assert.ok(q!.keys.every((v, i) => i <= q!.leinen || v <= q!.keys[i - 1]!), 'Großes steht vorn');
  }
  assert.ok(soll.length > 1000);
  assert.deepEqual(ist.sort(), soll.sort());
  assert.ok(zellen(f.zelle).length < zellen(zelle).length, 'Leere Viertel gehen zusammen');
});

test('Verdecktes fällt weg, Sichtbares bleibt, und was fehlen kann, verdeckt nichts Festes', () => {
  // Ein kleiner Würfel in einem großen, daneben ein freier
  const g = new Geo();
  g.box(4, 4, 4, 0, 0, 0, 0xffffff);
  g.box(1, 1, 1, 0, 1, 0, 0xffffff);
  g.box(1, 1, 1, 6, 1, 0, 0xffffff);
  const pos: number[] = [], teil: number[] = [];
  g.parts.forEach((p, t) => {
    const a = p.shape.getAttribute('position');
    for (let i = 0; i < a.count; i++) pos.push(...new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(p.at).toArray());
    for (let i = 0; i < a.count / 3; i++) teil.push(t);
  });
  const ecken = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), sicht = richtungen(12, [15, 45, 80]), da = (rang: (t: number) => number): number[] => {
    const m = sichtbar(Float32Array.from(pos), ecken, teil, 0.1, sicht, 0, rang) as Uint8Array;
    return [0, 1, 2].map((t) => teil.reduce((n, q, i) => n + (q === t ? m[i]! : 0), 0));
  };
  const [gross, innen, frei] = da(() => 0);
  assert.ok(gross! > 0 && frei! > 0);
  assert.equal(innen, 0);
  assert.ok(da((t) => (t === 0 ? 1 : 0))[1]! > 0, 'Der große könnte fehlen');
});

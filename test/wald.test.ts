import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { brush } from '../src/view/buildings.ts';
import { Forest, townTrees, type Tree } from '../src/view/forest.ts';
import type { TreeShape } from '../src/view/flora/skin.ts';
import { Geo } from '../src/view/geo.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import { plantTrees } from '../src/view/nature.ts';
import { landShapes, landTrees } from '../src/view/table/landscape.ts';
import { kasten } from '../src/view/table/roehren.ts';
import { View } from '../src/view/view.ts';
import { heightAt } from '../src/world/layout.ts';
import { wuchs } from '../src/world/table/forest.ts';

/** Alle Ecken eines Baums, wie ihn Sturm, Schütteln und Hüpfen am weitesten verbiegen (`SWAY`, `schwingt` und `hüpft` in forest.ts), unabhängig von der Auswahl nachgerechnet */
function verbogen(t: Tree, ecken: readonly (readonly [number, number, number])[]): THREE.Vector3[] {
  const fuß = heightAt(t.x, t.z) - 0.05, c = Math.cos(t.ry), s = Math.sin(t.ry), out: THREE.Vector3[] = [];
  for (const [x, y, z] of ecken) {
    const bend = Math.max(y - 0.4, 0) ** 2 * 0.045, stoß = 0.14 * Math.max(y - 0.3, 0);
    for (const seite of [-1, 1]) for (const hüpft of y > 6.85 ? [0, 1] : [0])
      out.push(new THREE.Vector3(t.x + (x * c + z * s) * t.s + (seite > 0 ? 1.07 * bend : 0) + seite * stoß, fuß + (y + hüpft) * t.s * wuchs(t.x, t.z), t.z + (z * c - x * s) * t.s + seite * (0.16 * bend + 0.4 * stoß)));
  }
  return out;
}
/** Wen die Netze zeigen, als Fußpunkte; jeder nur einmal */
const gezeigt = (netze: readonly THREE.InstancedMesh[]): Map<string, number> => {
  const out = new Map<string, number>();
  for (const n of netze) if (n.visible) for (let i = 0; i < n.count; i++) {
    const a = n.instanceMatrix.array, k = `${a[i * 16 + 12]}/${a[i * 16 + 14]}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
};

test('Der Wald lässt nur weg, was weder im Bild ist noch hineinschattet, und zeigt jeden anderen genau einmal', () => {
  const formen: TreeShape[] = [...townTrees(brush), ...landShapes];
  const ecken = formen.map((f) => ([0, 1, 2] as const).flatMap((l) => {
    const g = new Geo();
    f(g, l);
    const p = g.build().getAttribute('position');
    return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
  }));
  const bäume: Tree[] = [];
  for (let i = 0; i < 540; i++) bäume.push({ x: Math.fround(((i * 37) % 120) - 60 + (i % 7) * 0.3), z: Math.fround(((i * 61) % 110) - 55 + (i % 5) * 0.3), s: 0.7 + (i % 9) * 0.08, kind: i % formen.length, ry: i });
  const wald = new Forest(bäume, formen), hülle = bäume.map((t) => verbogen(t, ecken[t.kind]!));
  const netze = wald.group.children as THREE.InstancedMesh[], bild = netze.filter((n) => !n.castShadow), wirft = netze.filter((n) => n.castShadow);
  const cam = new THREE.PerspectiveCamera(40, 1.6, 0.5, 2000), v = new View(), licht = new THREE.DirectionalLight();
  licht.shadow.mapSize.set(2048, 2048);
  const sonne = new SunShadow(licht, { update: () => undefined } as unknown as FarShadow), dir = new THREE.Vector3(0.8, 0.35, 0.5), look = new THREE.Vector3(), p = new THREE.Vector3();
  let fort = 0, schattenlos = 0, zuvor = new Map<string, number>();
  for (let n = 0; n < 160; n++) {
    // Drehen, fahren und zoomen, damit Bäume hinaus- und wieder hereinkommen und ihre Form wechseln
    const a = n * 0.06, weit = 30 + 24 * Math.sin(n * 0.11);
    look.set(20 * Math.sin(n * 0.05), 3, 15 * Math.cos(n * 0.07));
    cam.position.set(look.x + Math.sin(a) * weit, 4 + weit * 0.35, look.z + Math.cos(a) * weit);
    cam.lookAt(look);
    v.set(cam, look, 720, n === 0);
    sonne.update({} as THREE.WebGLRenderer, v, dir);
    wald.select(v, sonne, 1 / 30);
    const da = gezeigt(bild), im = gezeigt(wirft), { e } = v.seiten;
    for (const [i, t] of bäume.entries()) {
      const k = `${t.x}/${t.z}`;
      assert.ok((da.get(k) ?? 0) <= 2 && (im.get(k) ?? 0) <= 1, `Bild ${n}: Baum ${i} steht doppelt`);
      assert.ok(zuvor.has(k) || da.get(k) !== 2, `Bild ${n}: Baum ${i} kommt mitten im Formwechsel herein`);
      // Ganz draußen ist, was vollständig hinter einer der sechs Bildkanten liegt.
      if (!da.has(k)) fort++, assert.ok([0, 1, 2, 3, 4, 5].some((s) => hülle[i]!.every((q) => e[s * 4]! * q.x + e[s * 4 + 1]! * q.y + e[s * 4 + 2]! * q.z + e[s * 4 + 3]! < 0)), `Bild ${n}: Baum ${i} fehlt im Bild`);
      if (im.has(k)) continue;
      schattenlos++;
      // Sein Schatten bis zum tiefsten Grund, als Strecken von jeder zehnten Ecke aus
      const strecken = hülle[i]!.filter((_, j) => j % 10 === 0).flatMap((q) => [q, p.copy(q).addScaledVector(sonne.dir, -(q.y + 9) / sonne.dir.y).clone()]);
      const kasten = sonne.frustum.planes.some((f) => hülle[i]!.every((q) => f.distanceToPoint(q) < 0));
      assert.ok(kasten || [0, 1, 2, 3, 4, 5].some((s) => strecken.every((q) => e[s * 4]! * q.x + e[s * 4 + 1]! * q.y + e[s * 4 + 2]! * q.z + e[s * 4 + 3]! < 0)), `Bild ${n}: Schatten von Baum ${i} fehlt`);
    }
    zuvor = da;
  }
  assert.ok(fort > 20000 && schattenlos > 10000, `Die Probe lässt kaum etwas weg (${fort}, ${schattenlos})`);
});

test('Die schlichte Form für die Schattenkarte hat überall denselben Umriss wie die ferne', () => {
  // So breit ist ein Baum in dieser Höhe, von der Seite gesehen
  const breit = (f: TreeShape, schlicht: boolean, um: number): number[] => {
    const g = new Geo(), out = new Array<number>(90).fill(0);
    f(g, 2, schlicht);
    const p = g.build().applyMatrix4(new THREE.Matrix4().makeRotationY(um)).getAttribute('position');
    for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) {
      const a = i + k, b = i + ((k + 1) % 3);
      for (let h = 0; h < out.length; h++) {
        const u = (h * 0.1 - p.getY(a)) / (p.getY(b) - p.getY(a));
        if (u >= 0 && u <= 1) out[h] = Math.max(out[h]!, p.getX(a) + (p.getX(b) - p.getX(a)) * u);
      }
    }
    return out;
  };
  for (const [nr, f] of [...townTrees(brush), ...landShapes].entries()) for (const um of [0, 1, 2, 3, 4, 5]) {
    const fern = breit(f, false, um);
    breit(f, true, um).forEach((b, h) => assert.ok(Math.abs(b - fern[h]!) < 0.13, `Form ${nr}, Höhe ${h / 10}: ${b.toFixed(2)} statt ${fern[h]!.toFixed(2)}`));
  }
});

test('Ein Baum, den jemand anders zeichnet, wirft nur dessen Schatten und steht danach wieder wie vorher', () => {
  const formen = [...townTrees(brush), ...landShapes], bäume: Tree[] = [0, 4, 8].map((x) => ({ x, z: 0, s: 1, kind: 4, ry: 0 }));
  const wald = new Forest(bäume, formen), netze = wald.group.children as THREE.InstancedMesh[], v = new View(), licht = new THREE.DirectionalLight();
  licht.shadow.mapSize.set(2048, 2048);
  const sonne = new SunShadow(licht, { update: () => undefined } as unknown as FarShadow), cam = new THREE.PerspectiveCamera(50, 1.6, 0.5, 2000), look = new THREE.Vector3(4, 3, 0);
  cam.position.set(4, 8, 30);
  cam.lookAt(look);
  const zeige = (): readonly [number, number[]] => {
    v.set(cam, look, 720);
    sonne.update({} as THREE.WebGLRenderer, v, new THREE.Vector3(0.4, 0.8, 0.4));
    wald.select(v, sonne, 1 / 30);
    const w = netze.find((n) => n.castShadow && n.visible)!;
    return [gezeigt(netze.filter((n) => !n.castShadow)).size, Array.from({ length: w.count }, (_, i) => Math.round(w.instanceMatrix.array[i * 16 + 5]! * 100) / 100).sort()];
  };
  const { nr, lage } = wald.sitz(4, 0), vorher = zeige();
  wald.ersetzt(nr, lage.clone().multiply(new THREE.Matrix4().makeScale(1, 0.1, 1)));
  const dabei = zeige();
  assert.equal(vorher[0], 3);
  assert.equal(dabei[0], 2);
  assert.equal(dabei[1].length, 3);
  assert.notDeepEqual(dabei[1], vorher[1]);
  wald.ersetzt(nr, null);
  assert.deepEqual(zeige(), vorher);
});

test('Kein Baum steht in einem Raum oder Tunnel, denn deren Licht fehlt seinem Shader', () => {
  for (const f of [...townTrees(brush), ...landShapes]) for (const l of [0, 1, 2] as const) {
    const g = new Geo();
    f(g, l);
    assert.ok(g.parts.every((p) => p.q < 32), 'Ein Teil trägt eine Raumnummer');
  }
  const offen = kasten.filter(({ r }) => !r.unten);
  assert.ok(offen.length);
  for (const { x, z } of [...plantTrees(), ...landTrees(0)]) for (const { b } of offen) assert.ok(x < b.x0 - 5 || x > b.x1 + 5 || z < b.z0 - 5 || z > b.z1 + 5, `Baum bei ${x}/${z}`);
});

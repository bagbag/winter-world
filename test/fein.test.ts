import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { QUALITY } from '../src/view/engine.ts';
import { anfang, bild, ecken, ordnen, sammelnetz, schattetInsBild } from '../src/view/fein.ts';
import { Geo, bake } from '../src/view/geo.ts';
import { hochladen } from '../src/view/hochladen.ts';
import { Movers } from '../src/view/movers.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import { View } from '../src/view/view.ts';

/** Grafikkarte, die nur mitschreibt: was hinübergeht und was danach wirklich dort steht */
function karte() {
  const log: THREE.Texture[] = [], drin = new Map<THREE.Texture, Float32Array>(), zahlen = (t: THREE.Texture): Float32Array => (t.image as { data: Float32Array }).data;
  const stand = new Map<THREE.Texture, number>();
  const gl = {
    // Wie three: Was in dieser Fassung schon drüben ist, geht nicht noch einmal.
    initTexture: (t: THREE.Texture) => {
      if (stand.get(t) === t.version) return;
      stand.set(t, t.version);
      log.push(t);
      drin.set(t, zahlen(t).slice());
    },
    copyTextureToTexture: (von: THREE.DataTexture, nach: THREE.DataTexture, { min, max }: THREE.Box2) => {
      log.push(nach);
      const je = zahlen(von).length / von.image.height;
      drin.get(nach)!.set(zahlen(von).subarray(min.y * je, max.y * je), min.y * je);
    },
  } as unknown as THREE.WebGLRenderer;
  return { gl, log, drin };
}
type Innen = { _multiDrawCount: number; _multiDrawCounts: Int32Array; _indirectTexture: THREE.Texture; _matricesTexture: THREE.Texture };
/** Zeichnet `b` im Schatten oder im Bild: Ecken und Ort je Teil, gelesen aus dem, was die Grafikkarte dafür hat */
function zeichne(b: THREE.BatchedMesh, { gl, drin }: ReturnType<typeof karte>, schatten: boolean): { ecken: number; x: number }[] {
  const args = [gl, null, null, b.geometry, b.material, null] as never as [never, never, never, never, never, never], l = b as unknown as Innen;
  // Im Schatten nennt three noch die Kamera des Lichts.
  if (schatten) b.onBeforeShadow(...args, null as never);
  else b.onBeforeRender(...args);
  const plätze = drin.get(l._indirectTexture)!, lagen = drin.get(l._matricesTexture)!;
  const out = Array.from({ length: l._multiDrawCount }, (_, k) => ({ ecken: l._multiDrawCounts[k]!, x: lagen[plätze[k]! * 16 + 12]! }));
  if (schatten) b.onAfterShadow(...args, null as never);
  else b.onAfterRender(...args);
  return out;
}

/** Kamera blickt aus `dist` auf den Nullpunkt, die Sonne steht im Westen. */
function blick(dist: number) {
  const cam = new THREE.PerspectiveCamera(32, 1.6, 0.5, 2500), light = new THREE.DirectionalLight();
  cam.position.set(0, dist * 0.6, dist * 0.8);
  cam.lookAt(0, 0, 0);
  light.shadow.mapSize.set(1024, 1024);
  const view = new View().set(cam, new THREE.Vector3(), 750, true), sonne = new SunShadow(light, { update: () => undefined } as unknown as FarShadow);
  sonne.update({} as THREE.WebGLRenderer, view, new THREE.Vector3(-1, 0.5, 0));
  return { cam, view, sonne, licht: light.shadow.getFrustum() };
}

test('Schatten zählen, solange sie ins Bild fallen, auch wenn der Körper selbst draußen ist', () => {
  const { view, sonne } = blick(40), ball = (x: number, y: number, r = 1) => new THREE.Sphere(new THREE.Vector3(x, y, 0), r);
  // Westlich des Bildes, sein Schatten fällt nach Osten mitten hinein.
  assert.equal(view.frustum.intersectsSphere(ball(-24, 12)), false);
  assert.equal(sonne.trifft(-24, 12, 0, 1), true);
  // Ebenso weit im Osten: Der Schatten läuft vom Bild weg.
  assert.ok(sonne.frustum.intersectsSphere(ball(24, 12)));
  assert.equal(sonne.trifft(24, 12, 0, 1), false);
  assert.equal(sonne.trifftKasten(new THREE.Box3(new THREE.Vector3(-25, 11, -1), new THREE.Vector3(-23, 13, 1))), true);
  assert.equal(sonne.trifftKasten(new THREE.Box3(new THREE.Vector3(23, 11, -1), new THREE.Vector3(25, 13, 1))), false);
});

test('Ein einzelnes Netz kommt nur in die Schattenkarte, wenn sein Schatten ins Bild fällt', () => {
  const { view, sonne, licht } = blick(40), vorher = { ...bild }, würfel = new THREE.BoxGeometry(1, 1, 1);
  // three fragt beim Zeichnen nach diesem Kasten, und er umfasst beide Körper.
  licht.copy(sonne.frustum);
  const exemplare = (): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(würfel, undefined, 1);
    m.setMatrixAt(0, new THREE.Matrix4());
    return m;
  };
  for (const baue of [() => new THREE.Mesh(würfel), exemplare]) for (const [x, da] of [[-24, true], [24, false]] as const) {
    const m = baue();
    m.position.set(x, 12, 0);
    m.updateMatrixWorld();
    assert.equal(m.intersectsFrustum(licht), true);
    schattetInsBild(m);
    try {
      Object.assign(bild, { view, sonne });
      assert.equal(m.intersectsFrustum(licht), da);
      assert.equal(m.intersectsFrustum(view.frustum), false);
      // Ohne Bühne bleibt es bei dem, was three sagt.
      bild.view = null;
      assert.equal(m.intersectsFrustum(licht), true);
    } finally {
      Object.assign(bild, vorher);
    }
  }
});

test('Ein Sammelnetz zeichnet, was zu sehen ist: ganz auf mittel, ohne Kleinstes auf niedrig, im Schatten nur, was einen halben Schattenpunkt dick ist', () => {
  const g = new Geo();
  g.box(0.02, 0.02, 0.02, 0, 1, 0, 0xffffff).box(0.4, 0.4, 0.4, 0, 0.5, 0, 0xffffff).box(3, 3, 3, 0, 0, 0, 0xffffff);
  const { parts, folge } = ordnen(g.parts), form = bake(parts), n = form.getAttribute('position').count, b = new THREE.BatchedMesh(3, n, 0, new THREE.MeshBasicMaterial());
  b.addGeometry(form);
  // Im Bild; hinter der Kamera; westlich des Bildes mit Schatten darin
  for (const [x, y, z] of [[0, 0, 0], [0, 200, 300], [-60, 30, 0]] as const) b.setMatrixAt(b.addInstance(0), new THREE.Matrix4().makeTranslation(x, y, z));
  sammelnetz(b, [folge]);
  b.castShadow = true;
  const { view, sonne, licht } = blick(100), gpu = karte(), szene = new THREE.Scene().add(b), würfel = (schatten: boolean): number[] => zeichne(b, gpu, schatten).map((t) => t.ecken / 36);
  const vorher = { ...bild };
  try {
    for (const [q, im, schatten] of [['mittel', [3], [2, 2]], ['niedrig', [2], [2, 2]]] as const) {
      Object.assign(bild, { view, sonne, fein: QUALITY[q].fein });
      hochladen(gpu.gl, szene);
      assert.equal(b.intersectsFrustum(licht), true);
      assert.deepEqual(würfel(true), schatten, `${q}, Schatten`);
      assert.equal(b.intersectsFrustum(view.frustum), true);
      assert.deepEqual(würfel(false), im, `${q}, Bild`);
    }
  } finally {
    Object.assign(bild, vorher);
  }
});

test('Beim Zoomen verliert ein dünnes Teil nach dem anderen seinen Schatten, beim Schwenken keins, und im Bild bleiben alle', () => {
  // Die Karte wächst in Stufen von einem Viertel. Zählte ihr wirklicher Punkt, verschwände je Stufe ein ganzer Schwung auf einmal.
  const g = new Geo(), ZAHL = 1000, vorher = { ...bild };
  for (let i = 0; i < ZAHL; i++) g.box(0.01 * 500 ** (i / ZAHL), 0.01 * 500 ** (i / ZAHL), 6, 0, 0, 0, 0xffffff);
  const { parts, folge } = ordnen(g.parts), form = bake(parts, false, true), b = new THREE.BatchedMesh(1, form.getAttribute('position').count, form.index!.count, new THREE.MeshBasicMaterial()), k = karte(), szene = new THREE.Scene().add(b);
  b.addInstance(b.addGeometry(form));
  b.castShadow = true;
  sammelnetz(b, [folge]);
  const { cam, view, sonne } = blick(20), wurf = (dist: number, um = 0): number => {
    cam.position.set(Math.sin(um) * dist * 0.8, dist * 0.6, Math.cos(um) * dist * 0.8);
    cam.lookAt(0, 0, 0);
    sonne.update(k.gl, view.set(cam, new THREE.Vector3(), 750), new THREE.Vector3(-1, 0.5, 0));
    Object.assign(bild, { view, sonne, fein: QUALITY.mittel.fein });
    hochladen(k.gl, szene);
    assert.equal(zeichne(b, k, false)[0]!.ecken, ZAHL * 36);
    return (zeichne(b, k, true)[0]?.ecken ?? 0) / 36;
  };
  try {
    for (const um of [0.5, 1.5, 3]) assert.equal(wurf(100, um), wurf(100));
    let alt = wurf(20), stufen = 0, { half } = sonne;
    const nah = alt;
    for (let dist = 20; dist < 400; dist *= 1.01) {
      const n = wurf(dist);
      assert.ok(alt - n >= 0 && alt - n <= ZAHL * 0.005, `Abstand ${dist.toFixed(0)}: ${alt - n} auf einmal`);
      if (sonne.half !== half) stufen++, ({ half } = sonne);
      alt = n;
    }
    assert.ok(stufen > 10 && nah - alt > ZAHL / 3, `Die Probe zoomt zu wenig (${stufen} Stufen, ${nah - alt} Schatten)`);
  } finally {
    Object.assign(bild, vorher);
  }
});

test('Schatten und Bild haben eigene Listen, und was sich nicht ändert, geht kein zweites Mal hinüber', () => {
  const form = new THREE.BoxGeometry(2, 2, 2).toNonIndexed(), b = new THREE.BatchedMesh(4, 36, 0, new THREE.MeshBasicMaterial()), setze = (i: number, x: number, y = 0, z = 0): void => void b.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z));
  b.addGeometry(form);
  // Hinter der Kamera; westlich des Bildes mit Schatten darin; zwei im Bild
  for (const [x, y, z] of [[1, 200, 300], [-60, 30, 0], [3, 0, 0], [4, 0, 0]] as const) setze(b.addInstance(0), x, y, z);
  sammelnetz(b);
  b.castShadow = true;
  const { view, sonne, licht } = blick(100), gpu = karte(), szene = new THREE.Scene().add(b), vorher = { ...bild };
  /** Ein Bild: So viele Texturen gehen vorher hinüber, und gezeichnet wird an diesen Orten. */
  const zeigt = (schatten: number[], imBild: number[]): number => {
    gpu.log.length = 0;
    hochladen(gpu.gl, szene);
    const n = gpu.log.length;
    assert.ok((b as unknown as Innen)._indirectTexture.version, 'Auch zwischen den Bildern steht eine Liste bereit, die es dort gibt');
    assert.deepEqual([true, false].map((s) => zeichne(b, gpu, s).map((t) => t.x)), [schatten, imBild]);
    assert.equal(gpu.log.length, n, 'Im Zeichnen kommt nichts mehr nach');
    return n;
  };
  try {
    Object.assign(bild, { view, sonne, fein: QUALITY.mittel.fein });
    // Beim Aufwärmen bindet `Engine.prime` die Liste, bevor etwas darin steht.
    gpu.gl.initTexture((b as unknown as Innen)._indirectTexture);
    assert.ok(zeigt([-60, 3, 4], [3, 4]) > 0);
    assert.equal(zeigt([-60, 3, 4], [3, 4]), 0, 'Im zweiten Bild hat sich nichts geändert');
    setze(3, 5);
    assert.equal(zeigt([-60, 3, 5], [3, 5]), 1, 'Nur die Lagen');
    setze(0, 2, 200, 300);
    assert.equal(zeigt([-60, 3, 5], [3, 5]), 0, 'Was niemand sieht, bleibt hier');
    b.setVisibleAt(1, false);
    zeigt([3, 5], [3, 5]);
    assert.equal(zeigt([3, 5], [3, 5]), 0);
    b.setInstanceCount(200);
    const viele = Array.from({ length: 100 }, (_, i) => i / 16);
    for (const x of viele) setze(b.addInstance(0), x);
    zeigt([3, 5, ...viele], [3, 5, ...viele]);
    assert.equal(zeigt([3, 5, ...viele], [3, 5, ...viele]), 0, 'Auch ein gewachsenes Netz ruht');
    b.visible = false;
    setze(3, 6);
    gpu.log.length = 0;
    hochladen(gpu.gl, szene);
    assert.equal(gpu.log.length, 0, 'Verborgenes wartet');
    assert.equal(b.intersectsFrustum(licht), true);
  } finally {
    Object.assign(bild, vorher);
  }
});

test('Ein Seil aus kurzen Stücken bleibt, auch wo gleich dünne einzelne Teile entfallen', () => {
  const g = new Geo(), teil = 24 * 3;
  for (let i = 0; i < 6; i++) g.beam([i * 2, 3, 0], [i * 2 + 0.8, 3, 0], 0.045, 0x2b3035);
  // Das Seil knickt leicht, und seine Stücke überlappen sich etwas.
  for (let i = 0; i < 10; i++) g.beam([i * 0.8, 5 + (i % 2) * 0.1, 0], [i * 0.8 + 0.82, 5 + ((i + 1) % 2) * 0.1, 0], 0.045, 0x2b3035);
  g.box(2, 2, 2, 0, 0, 0, 0xffffff);
  const { folge } = ordnen(g.parts);
  assert.equal(folge.leinen, 10);
  assert.equal(ecken(folge, 0.5) - anfang(folge, 0.01), 10 * teil + 36, 'Seil und Würfel, sonst nichts');
  assert.equal(ecken(folge, 0.5) - anfang(folge, 0.5), 36, 'Mit derselben Grenze wie alles andere entfällt auch das Seil');
});

test('Ein fernes Teil, das wächst, erscheint in demselben Bild', () => {
  for (const [klein, groß] of [[0, 1], [0.05, 1], [1, 3]] as const) for (let start = 1; start < 5; start++) {
    const m = new Movers(), o = m.add((g) => void g.box(1, 1, 1, 0, 0, 0, 0xffffff), 0), auge = { x: 0, y: 0, z: groß * 50, distance: 0, calm: false, camera: new THREE.PerspectiveCamera() };
    const zeige = (): void => void (m.begin(auge, false), m.update(0, auge, 40, true, new THREE.Box3()));
    const netz = m.finish(new THREE.MeshBasicMaterial(), new THREE.Group())!;
    o.scale.setScalar(klein);
    for (let i = 0; i < start; i++) zeige();
    assert.equal(netz.getVisibleAt(0), false);
    o.scale.setScalar(groß);
    zeige();
    assert.equal(netz.getVisibleAt(0), true, `${klein} auf ${groß} nach ${start} Bildern`);
  }
});

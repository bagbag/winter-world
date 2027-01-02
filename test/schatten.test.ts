import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Engine, QUALITY, type Quality } from '../src/view/engine.ts';
import { Mood } from '../src/view/light.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import { View } from '../src/view/view.ts';

/** Ohne WebGL: nur die Felder, die `render` und `distances` lesen. Die Klasse selbst brauchte eine Leinwand. */
function attrappe(q: Quality, { aperture, occlusion }: { aperture: number; occlusion: number }, bild: (shadowMap: { needsUpdate: boolean }) => void, verworfen: (ziel: number, was: readonly number[]) => void, samples = 0): Engine {
  const scene = new THREE.Scene(), shadowMap = { needsUpdate: false };
  const gl = {
    shadowMap, autoClear: true, getPixelRatio: () => 1, setRenderTarget: () => undefined, clear: () => undefined, initTexture: () => undefined, extensions: { has: () => false }, readRenderTargetPixels: () => undefined,
    getContext: () => ({ isContextLost: () => false, invalidateFramebuffer: verworfen, COLOR_ATTACHMENT0: 1, DEPTH_ATTACHMENT: 2 }),
    render: (s: THREE.Object3D) => void (s === scene && bild(shadowMap)),
  };
  const target = () => new THREE.WebGLRenderTarget(8, 8, { depthTexture: new THREE.DepthTexture(8, 8) });
  const pass = () => ({ uniforms: new Proxy({}, { get: () => ({ value: new THREE.Vector3() }) }) });
  return Object.assign(Object.create(Engine.prototype) as object, {
    gl, scene, camera: new THREE.PerspectiveCamera(), set: QUALITY[q], main: new THREE.WebGLRenderTarget(8, 8, { samples, depthTexture: new THREE.DepthTexture(8, 8) }), blurred: target(), ao: target(), aoSoft: target(), chain: Array.from({ length: 5 }, target),
    quad: { render: () => undefined }, aperture, occlusion, schärfe: pass().uniforms, aoPass: pass(), aoBlur: pass(), dof: pass(), down: pass(), up: pass(), final: pass(),
    depthAt: pass(), dots: target(), points: new THREE.DataTexture(new Float32Array(4), 1, 1),
  }) as unknown as Engine;
}

test('Die nahe Schattenkarte entsteht auf jeder Stufe in jedem Bild neu', () => {
  // Eine ältere Karte zeigt Züge und Leute, wo sie waren: Dann blinken Wände in der fahrenden Lok.
  for (const q of Object.keys(QUALITY) as Quality[]) {
    let world = 0;
    const e = attrappe(q, { aperture: 1, occlusion: 1 }, (shadowMap) => {
      world++;
      assert.ok(shadowMap.needsUpdate, `${q}, Bild ${world}: alte Schattenkarte`);
      // Wie WebGLShadowMap: Nach dem Zeichnen gilt die Karte als frisch.
      shadowMap.needsUpdate = false;
    }, () => undefined);
    for (let i = 0; i < 6; i++) e.render();
    assert.equal(world, 6);
  }
});

test('Die Tiefe des Bilds bleibt genau so lange, wie sie jemand liest', () => {
  Object.assign(globalThis, { window: { innerWidth: 8, innerHeight: 8 } });
  for (const [q, aperture, occlusion, bleibt] of [['niedrig', 1, 1, false], ['mittel', 0, 1, false], ['mittel', 1, 0, true], ['hoch', 0, 1, true], ['hoch', 0, 0, false]] as const) {
    let bilder = 0, verworfen = 0;
    const e = attrappe(q, { aperture, occlusion }, (s) => (bilder++, (s.needsUpdate = false)), () => verworfen++);
    e.render();
    assert.equal(verworfen, bleibt ? 0 : 1, `${q}, Blende ${aperture}, Verdeckung ${occlusion}`);
    // Wer jetzt tippt, bekommt das Bild noch einmal mit Tiefe, und das nächste behält sie.
    e.distances([{ x: 1, y: 1 }]);
    assert.equal(bilder, bleibt ? 1 : 2);
    e.render();
    e.distances([{ x: 1, y: 1 }]);
    assert.deepEqual([bilder, verworfen], bleibt ? [2, 0] : [3, 1]);
  }
});

test('Mit Kantenglättung gehen in jedem Bild alle Proben weg, auch wenn jemand die Tiefe liest', () => {
  Object.assign(globalThis, { window: { innerWidth: 8, innerHeight: 8 } });
  for (const aperture of [0, 1]) {
    const weg: (readonly number[])[] = [];
    attrappe('mittel', { aperture, occlusion: 0 }, (s) => (s.needsUpdate = false), (_, was) => weg.push(was), 2).render();
    assert.deepEqual(weg, [[1, 2]], `Blende ${aperture}`);
  }
});

test('Der nahe Schattenkasten sitzt um den Blickpunkt, auch hoch über dem Tisch', () => {
  // Auf der Fliegerrampe, 29 über dem Tisch, fiel die malende Hand aus einem Kasten auf Tischhöhe und warf keinen Schatten.
  const scene = new THREE.Scene(), light = new THREE.DirectionalLight(), far = { update: () => undefined } as unknown as FarShadow;
  scene.add(light, light.target);
  light.shadow.mapSize.set(2048, 2048);
  const shadow = new SunShadow(light, far), cam = new THREE.PerspectiveCamera(), mood = new Mood();
  for (const y of [0, 14, 29]) for (const hour of [8, 12, 16.6]) {
    const look = new THREE.Vector3(-246, y, -188);
    mood.set({ hour, daylight: 1, cloud: 0, snowfall: 0 });
    cam.position.set(-246, y + 1.5, -187.8);
    shadow.update({} as THREE.WebGLRenderer, new View().set(cam, look, 752, true), mood.sunDir);
    const c = light.shadow.camera, p = look.clone().applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
    assert.ok(Math.abs(p.x) < 0.5 && Math.abs(p.y) < 0.5, `Höhe ${y}, ${hour} Uhr: Blickpunkt am Rand (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
  }
});

test('In Ruhe bleibt die Auswahl, und bis zur nächsten fehlt kein Schatten im Bild', () => {
  const light = new THREE.DirectionalLight(), shadow = new SunShadow(light, { update: () => undefined } as unknown as FarShadow), cam = new THREE.PerspectiveCamera(32, 0.6, 0.5, 2500), view = new View(), gl = {} as THREE.WebGLRenderer, p = new THREE.Vector3();
  // Feine Punkte, damit nicht der Rand fürs Weichzeichnen Lücken verdeckt
  light.shadow.mapSize.set(16384, 16384);
  const sonne = (w: number): THREE.Vector3 => new THREE.Vector3(Math.cos(w), 0.45, Math.sin(w)).normalize();
  for (const dist of [12, 60, 190]) {
    const look = new THREE.Vector3(5, 0, 8), stelle = (x: number): void => {
      cam.position.set(x, dist * 0.6, 8 + dist * 0.8);
      cam.lookAt(look);
      view.set(cam, look, 752);
    };
    // Zweimal: Der erste Blick ist ein Schnitt.
    for (let i = 0; i < 2; i++) stelle(5), shadow.update(gl, view, sonne(1));
    // Je Punkt auf dem tiefsten Grund, der zu sehen ist: Dinge in verschiedener Höhe, deren Schatten gegen Ende der Ruhe dorthin fällt
    let w = 1, { stand } = shadow;
    const dinge: [number, number, number, boolean][] = [], spät = sonne(1.0028);
    for (let i = 0; i < 40000; i++) {
      p.set(5 + Math.sin(i * 12.9898) * dist, -8.85, 8 + Math.sin(i * 78.233) * dist);
      if (!view.sieht(p.x, p.y, p.z, 0)) continue;
      p.addScaledVector(spät, (i % 90) / spät.y);
      dinge.push([p.x, p.y, p.z, shadow.trifft(p.x, p.y, p.z, 0.05)]);
    }
    assert.ok(dinge.length > 100);
    // Außerhalb des Kastens um den Blickpunkt gilt die Fernkarte.
    assert.ok(dinge.filter((d) => !d[3]).every(([x, y, z]) => !shadow.umfasst(x, y, z, 1)), `Abstand ${dist}: Ein Schatten fehlte`);
    while (w < 1.0024) shadow.update(gl, view, sonne((w += 0.0005)));
    assert.equal(shadow.stand, stand, 'Kaum gedreht und doch neu');
    shadow.update(gl, view, sonne(1.0035));
    assert.equal(shadow.stand, ++stand);
    stelle(5.001);
    shadow.update(gl, view, sonne(1.0035));
    assert.equal(shadow.stand, ++stand, 'Jede Bewegung der Kamera zählt');
  }
});

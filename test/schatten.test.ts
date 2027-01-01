import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Engine, QUALITY, type Quality } from '../src/view/engine.ts';
import { Mood } from '../src/view/light.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import type { View } from '../src/view/view.ts';

test('Die nahe Schattenkarte entsteht auf jeder Stufe in jedem Bild neu', () => {
  // Eine ältere Karte zeigt Züge und Leute, wo sie waren: Dann blinken Wände in der fahrenden Lok.
  for (const q of Object.keys(QUALITY) as Quality[]) {
    let world = 0;
    const scene = new THREE.Scene(), shadowMap = { needsUpdate: false };
    const gl = {
      shadowMap, autoClear: true, setRenderTarget: () => undefined, clear: () => undefined, initTexture: () => undefined,
      render: (s: THREE.Object3D) => {
        if (s !== scene) return;
        world++;
        assert.ok(shadowMap.needsUpdate, `${q}, Bild ${world}: alte Schattenkarte`);
        // Wie WebGLShadowMap: Nach dem Zeichnen gilt die Karte als frisch.
        shadowMap.needsUpdate = false;
      },
    };
    const target = () => new THREE.WebGLRenderTarget(8, 8, { depthTexture: new THREE.DepthTexture(8, 8) });
    // Ohne WebGL: nur die Felder, die `render` liest. Die Klasse selbst brauchte eine Leinwand.
    const pass = () => ({ uniforms: new Proxy({}, { get: () => ({ value: new THREE.Vector3() }) }) });
    const e = Object.assign(Object.create(Engine.prototype) as object, {
      gl, scene, camera: new THREE.PerspectiveCamera(), set: QUALITY[q], main: target(), blurred: target(), ao: target(), aoSoft: target(), chain: Array.from({ length: 5 }, target),
      quad: { render: () => undefined }, aperture: 1, occlusion: 1, aoPass: pass(), aoBlur: pass(), dof: pass(), down: pass(), up: pass(), final: pass(),
    }) as unknown as Engine;
    for (let i = 0; i < 6; i++) e.render();
    assert.equal(world, 6);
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
    shadow.update({} as THREE.WebGLRenderer, { look, pos: cam.position, dist: 1.5, cut: true } as unknown as View, mood.sunDir);
    const c = light.shadow.camera, p = look.clone().applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
    assert.ok(Math.abs(p.x) < 0.5 && Math.abs(p.y) < 0.5, `Höhe ${y}, ${hour} Uhr: Blickpunkt am Rand (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
  }
});

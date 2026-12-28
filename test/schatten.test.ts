import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Engine, QUALITY, type Quality } from '../src/view/engine.ts';

test('Die nahe Schattenkarte entsteht auf jeder Stufe in jedem Bild neu', () => {
  // Eine ältere Karte zeigt Züge und Leute, wo sie waren: Dann blinken Wände in der fahrenden Lok.
  for (const q of Object.keys(QUALITY) as Quality[]) {
    let world = 0;
    const scene = new THREE.Scene(), shadowMap = { needsUpdate: false };
    const gl = {
      shadowMap, autoClear: true, setRenderTarget: () => undefined, clear: () => undefined,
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

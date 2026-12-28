import * as THREE from 'three';

// Schilder malen beim Aufbau. Hier genügt eine Zeichenfläche, die alles hinnimmt.
const ink: unknown = new Proxy(() => undefined, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : ink),
  apply: () => ink,
  set: () => true,
});
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) } });

export const eye = new THREE.PerspectiveCamera(40, 1.6, 0.3, 2500);
eye.position.set(0, 60, 80);
eye.lookAt(0, 0, 0);
eye.updateMatrixWorld();
export const rund = (l: readonly number[]): number[] => l.map((v) => Math.round(v * 1e4) / 1e4);

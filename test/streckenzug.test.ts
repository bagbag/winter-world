import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { bild } from '../src/view/fein.ts';
import { Geo } from '../src/view/geo.ts';
import { Streckennetz, Streckenzug } from '../src/view/strecken.ts';
import { Tiles } from '../src/view/tiles.ts';
import { View } from '../src/view/view.ts';

/** Ein langes Stück, damit es ins Bild ragen kann, wenn seine Mitte schon hinter der Kamera liegt */
const stange = (z: number): Geo => { const g = new Geo(); g.box(1, 1, 30, 0, 0, z, 0xffffff); return g; };
type Strich = { programm: unknown; ecken: unknown; zahlen: number[]; ab: number[] };

/** three selbst zeichnet, nur die Grafikkarte darunter ist falsch: Sie merkt sich Shader und Ecken und schreibt jedes Zeichnen auf. */
function karte(mehrfach: boolean): { gl: THREE.WebGLRenderer; striche: Strich[]; stand: () => [unknown, unknown] } {
  let programm: unknown = null, ecken: unknown = null;
  const striche: Strich[] = [], namen: string[] = [];
  const strich = (zahlen: ArrayLike<number>, ab: ArrayLike<number>, n: number): void => void striche.push({ programm, ecken, zahlen: Array.from(zahlen).slice(0, n), ab: Array.from(ab).slice(0, n) });
  const kann: Record<string, unknown> = {
    getParameter: (p: string) => (p === 'VERSION' ? 'WebGL 2.0' : p === 'CURRENT_PROGRAM' ? programm : p === 'VERTEX_ARRAY_BINDING' ? ecken : p === 'SCISSOR_BOX' || p === 'VIEWPORT' ? new Int32Array(4) : 4096),
    getExtension: (name: string) => (name === 'WEBGL_multi_draw' && mehrfach ? { multiDrawElementsWEBGL: (_: unknown, zahlen: Int32Array, __: number, ___: unknown, ab: Int32Array, ____: number, n: number) => strich(zahlen, ab, n) } : null),
    drawElements: (_: unknown, zahl: number, __: unknown, ab: number) => strich([zahl], [ab], 1),
    useProgram: (p: unknown) => void (programm = p),
    bindVertexArray: (e: unknown) => void (ecken = e),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getContextAttributes: () => ({}),
    getSupportedExtensions: () => [],
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    getShaderParameter: () => true,
    getProgramParameter: (_: unknown, p: string) => (p === 'ACTIVE_UNIFORMS' || p === 'ACTIVE_ATTRIBUTES' ? 0 : true),
  };
  // Alle Konstanten heißen wie sie selbst, alles Übrige tut nichts und gibt ein neues Ding zurück.
  const context = new Proxy(kann, { get: (k, name: string) => k[name] ?? (/^[A-Z0-9_]+$/.test(name) ? name : () => ({ nr: namen.push(name) })) });
  const canvas = { width: 300, height: 200, style: {}, addEventListener: () => undefined, removeEventListener: () => undefined };
  const gl = new THREE.WebGLRenderer({ canvas: canvas as unknown as HTMLCanvasElement, context: context as unknown as WebGL2RenderingContext });
  gl.shadowMap.enabled = true;
  return { gl, striche, stand: () => [programm, ecken] };
}

function bau(mehrfach: boolean) {
  const t = new Tiles([stange(-200), stange(0), stange(-100)], new THREE.MeshBasicMaterial()), cam = new THREE.PerspectiveCamera(40, 1.5, 0.5, 900), v = new View(), k = karte(mehrfach);
  const szene = new THREE.Scene(), sonne = new THREE.DirectionalLight();
  sonne.castShadow = true;
  sonne.position.set(0, 100, 0);
  Object.assign(sonne.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400 });
  szene.add(t.group, sonne);
  /** Aus welchem Netz three selbst gezeichnet hat, und mit welcher Lage */
  const selbst: { netz: Streckennetz; stimmt: boolean }[] = [], direkt = k.gl.renderBufferDirect;
  k.gl.renderBufferDirect = (...a) => {
    const netz = a[4] as Streckennetz, kamera = a[0];
    selbst.push({ netz, stimmt: netz.modelViewMatrix.equals(new THREE.Matrix4().multiplyMatrices(kamera.matrixWorldInverse, netz.matrixWorld)) });
    direkt(...a);
  };
  const zeichne = (z: number): void => {
    cam.position.set(0, 3, z);
    cam.updateMatrixWorld();
    Object.assign(bild, { view: v.set(cam, new THREE.Vector3(0, 0, z - 60), 800, true), sonne: null });
    t.select(2);
    selbst.length = k.striche.length = 0;
    k.gl.render(szene, cam);
  };
  return { t, k, selbst, zeichne };
}

test('der Zug zeichnet jede Kachel wie vorher three: einmal, mit ihren Ecken, Stücken und der Lage dieses Bildes', (kontext) => {
  const vorher = { ...bild };
  kontext.after(() => Object.assign(bild, vorher));
  const { t, k, selbst, zeichne } = bau(true);
  // Ein Bild: three zeichnet jede Kachel selbst, erst im Schatten, dann im Bild. Die Mitte der vordersten liegt hinter der Kamera.
  zeichne(-5);
  const kacheln = t.list.map((x) => x.mesh), vonThree = k.striche.map((s, i) => ({ ...s, netz: selbst[i]!.netz }));
  assert.equal(vonThree.length, 2 * kacheln.length);
  // Noch ein Bild vom selben Ort: Der Zug ist neu und legt sich die Ecken an, dafür zeichnet three jede Kachel noch einmal.
  // Dass die Kamera inzwischen woanders steht, darf man der Lage nicht ansehen.
  zeichne(-7);
  const zug = t.group.children[0] as Streckenzug;
  assert.deepEqual(t.group.children, [zug]);
  assert.deepEqual(selbst.filter((s) => !s.stimmt), []);
  assert.equal(selbst.filter((s) => s.netz !== zug).length, 2 * kacheln.length);
  // Ab jetzt nur noch der Zug: three kennt ein Netz, die Kacheln folgen in derselben Reihenfolge und mit denselben Ecken.
  zeichne(-5);
  assert.deepEqual(selbst.map((s) => s.netz), [zug, zug]);
  const gezeichnet = k.striche.filter((s) => s.zahlen.join() !== '3');
  assert.deepEqual(gezeichnet.map((s) => [s.ecken, s.zahlen, s.ab]), vonThree.map((s) => [s.ecken, s.zahlen, s.ab]));
  // Darauf verlässt er sich: Nach dem Zeichnen lässt three Shader und Ecken stehen.
  assert.ok(gezeichnet.every((s) => s.programm && s.ecken));
  assert.deepEqual(new Set(gezeichnet.map((s) => s.programm)), new Set(vonThree.map((s) => s.programm)));
  assert.equal(k.stand()[1], k.striche.findLast((s) => s.zahlen.join() === '3')!.ecken);
});
test('ohne `WEBGL_multi_draw` zeichnet three weiter jede Kachel selbst', (kontext) => {
  const vorher = { ...bild };
  kontext.after(() => Object.assign(bild, vorher));
  const { t, zeichne } = bau(false);
  zeichne(-5);
  zeichne(-5);
  assert.equal(t.group.children.length, t.list.length);
});

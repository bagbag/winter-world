import * as THREE from 'three';
import type { XZ } from '../src/core/path.ts';
import type { Draw, Scene, Site, View } from '../src/regions/contract.ts';
import type { Folk } from '../src/view/folk/folk.ts';
import type { Geo as GeoType } from '../src/view/geo.ts';

/**
 * Freiraum: Wo Leute gehen und Züge und Autos fahren, steht nichts Festes. Geprüft wird an den gebauten Körpern selbst,
 * nicht an Grundflächen (die prüft abstand.test.ts). So findet sich auch, was in keinem Plan steht: Pfosten, Masten, Schilder, Bäume.
 */
const ink: unknown = new Proxy(() => undefined, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : ink),
  apply: () => ink,
  set: () => true,
});
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ink }) } });
const { makeRng } = await import('../src/core/math.ts');
const { seedOf } = await import('../src/core/per-world.ts');
const { plots } = await import('../src/regions/all-plots.ts');
const { World } = await import('../src/sim/world.ts');
const { Geo } = await import('../src/view/geo.ts');
const { QUARTERS, houses } = await import('../src/world/layout.ts');

export const world = new World();

/** Ein Körper, der durch die Welt geschoben wird: Kasten in Fahrtrichtung `dx`, `dz`, halb `l` lang und halb `w` breit. */
export type Probe = { readonly was: string; readonly x: number; readonly z: number; readonly y0: number; readonly y1: number; readonly dx: number; readonly dz: number; readonly l: number; readonly w: number };
export type Teil = { readonly wo: string; readonly shape: THREE.BufferGeometry; readonly at: THREE.Matrix4 };

/** Die Ansicht eines Areals und die Teile, die sie bewegt */
export type Bewegt = { view: View | null; readonly teile: THREE.Object3D[] };

/** Alles Feste eines Areals, auch die Nahdetails. Eigene Netze (`view.group`) bewegen sich und zählen nicht; nur der Markt baut auch seine Kleinigkeiten so, in einem Netz über den ganzen Platz. `figuren` sammelt, wen das Areal selbst hinstellt, `bewegt` bekommt Ansicht und bewegte Teile. */
export function areal(id: string, scene: Scene, figuren?: Folk[], bewegt?: Bewegt): Teil[] {
  const region = id.split('/')[0]!, q = id === region ? 0 : QUARTERS.indexOf(plots.find((p) => p.id === id)!.power), g = new Geo(), later: Draw[] = [];
  g.q = q;
  const site: Site = {
    g, q, world, rng: makeRng(seedOf(id)),
    near: (_x, _z, draw) => void later.push(draw), schrift: () => undefined,
    interior: () => (draw) => draw,
    part: (draw) => {
      const o = new THREE.Object3D();
      if (!bewegt) return o;
      const teil = new Geo();
      (typeof draw === 'function' ? draw : draw[0]!.draw)(teil);
      for (const t of teile(id, teil)) o.add(alsNetz(t));
      bewegt.teile.push(o);
      return o;
    },
    house: (key) => houses.find((h) => h.key === (region === 'stadt' ? key : `${region}/${key}`))!,
    lamp: (l) => ({ ...l, q: l.q ?? q, color: new THREE.Color(l.color) }),
    window: () => undefined, chimney: () => undefined, puff: () => undefined, sign: () => ({ write: () => undefined }),
  };
  const view = scene.build(site), netze: Teil[] = [];
  for (const draw of later) draw(g);
  if (bewegt) bewegt.view = view;
  if (view?.figures) figuren?.push(...view.figures);
  if (id === 'stadt/weihnachtsmarkt') view!.group!.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    const shape = o.geometry as THREE.BufferGeometry;
    shape.computeBoundingBox();
    if (shape.boundingBox!.max.x - shape.boundingBox!.min.x > 20) netze.push({ wo: id, shape, at: o.matrixWorld });
  });
  return [...teile(id, g), ...netze];
}
export const teile = (wo: string, g: GeoType): Teil[] => g.parts.map((p) => ({ wo, shape: p.shape, at: p.at }));
const BEIDSEITIG = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** Zum Anpeilen mit einem Strahl */
export function alsNetz({ wo, shape, at }: Teil): THREE.Mesh {
  const m = new THREE.Mesh(shape, BEIDSEITIG);
  m.name = wo;
  m.matrixAutoUpdate = false;
  m.matrix.copy(at);
  m.matrixWorld.copy(at);
  return m;
}

const FELD = 4, key = (a: number, b: number): number => (a + 1000) * 4096 + b + 1000;
const box = new THREE.Box3(), kasten = new THREE.Box3(), M = new THREE.Matrix4(), V = new THREE.Vector3(), tri = new THREE.Triangle();

/** Jeder Körper, der eine Probe schneidet, je Probe einmal */
export function* treffer(proben: readonly Probe[], liste: readonly Teil[]): Generator<{ readonly probe: Probe; readonly teil: Teil }> {
  const felder = new Map<number, Probe[]>();
  for (const p of proben) {
    const r = Math.hypot(p.l, p.w);
    for (let a = Math.floor((p.x - r) / FELD); a <= Math.floor((p.x + r) / FELD); a++) for (let b = Math.floor((p.z - r) / FELD); b <= Math.floor((p.z + r) / FELD); b++) {
      const k = key(a, b), f = felder.get(k);
      if (f) f.push(p); else felder.set(k, [p]);
    }
  }
  for (const teil of liste) {
    if (!teil.shape.boundingBox) teil.shape.computeBoundingBox();
    box.copy(teil.shape.boundingBox!).applyMatrix4(teil.at);
    const nah = new Set<Probe>();
    for (let a = Math.floor(box.min.x / FELD); a <= Math.floor(box.max.x / FELD); a++) for (let b = Math.floor(box.min.z / FELD); b <= Math.floor(box.max.z / FELD); b++) for (const p of felder.get(key(a, b)) ?? []) {
      const r = Math.hypot(p.l, p.w);
      if (p.y1 > box.min.y && p.y0 < box.max.y && p.x + r > box.min.x && p.x - r < box.max.x && p.z + r > box.min.z && p.z - r < box.max.z) nah.add(p);
    }
    if (!nah.size) continue;
    const pos = teil.shape.getAttribute('position'), index = teil.shape.index, n = index ? index.count : pos.count, welt = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) V.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(teil.at).toArray(welt, i * 3);
    for (const p of nah) {
      const r = Math.hypot(p.l, p.w), lo = [p.x - r, p.y0, p.z - r], hi = [p.x + r, p.y1, p.z + r];
      // In den Rahmen der Probe drehen: dort ist sie ein gerader Kasten um den Ursprung.
      M.set(p.dx, 0, p.dz, -p.x * p.dx - p.z * p.dz, 0, 1, 0, 0, -p.dz, 0, p.dx, p.x * p.dz - p.z * p.dx, 0, 0, 0, 1);
      kasten.min.set(-p.l, p.y0, -p.w);
      kasten.max.set(p.l, p.y1, p.w);
      for (let o = 0; o < welt.length; o += 9) {
        let fern = false;
        for (let k = 0; k < 3 && !fern; k++) { const a = welt[o + k]!, b = welt[o + 3 + k]!, c = welt[o + 6 + k]!; fern = (a < lo[k]! && b < lo[k]! && c < lo[k]!) || (a > hi[k]! && b > hi[k]! && c > hi[k]!); }
        if (fern) continue;
        tri.a.fromArray(welt, o).applyMatrix4(M);
        tri.b.fromArray(welt, o + 3).applyMatrix4(M);
        tri.c.fromArray(welt, o + 6).applyMatrix4(M);
        if (!kasten.intersectsTriangle(tri)) continue;
        yield { probe: p, teil };
        break;
      }
    }
  }
}
/** Punkte entlang einer Linie samt Richtung, alle `step` */
export function* entlang(l: readonly XZ[], step: number): Generator<{ x: number; z: number; dx: number; dz: number }> {
  for (let i = 1; i < l.length; i++) {
    const [ax, az] = l[i - 1]!, [bx, bz] = l[i]!, d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / step));
    if (d > 1e-4) for (let k = 0; k <= n; k++) yield { x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, dx: (bx - ax) / d, dz: (bz - az) / d };
  }
}

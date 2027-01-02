import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { umstellen } from '../src/view/fassung.ts';
import { bild } from '../src/view/fein.ts';
import { SunShadow, type FarShadow } from '../src/view/shadows.ts';
import { Terrain } from '../src/view/terrain.ts';
import { View } from '../src/view/view.ts';
import { GRID, GX, GZ, HALF_X, HALF_Z, allHeights } from '../src/world/layout.ts';

const gelaende = new Terrain({ cut: '', wo: [], gegenden: [] }, '', '', {}), heights = allHeights(), fein = bild.fein;
type Ecke = readonly [a: number, b: number];
/** Alle Dreiecke eines Durchgangs in Rasterschritten, gerechnet wie im Shader (`cellOf` in terrain.ts) */
function dreiecke(schatten: boolean, von = gelaende): Ecke[][] {
  const out: Ecke[][] = [], nx = (GX - 1) / 16;
  von.group.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || !m.visible || m.castShadow !== schatten) return;
    const g = m.geometry as THREE.InstancedBufferGeometry, p = g.getAttribute('position'), t = g.getAttribute('aTile'), idx = g.index!;
    for (let i = 0; i < g.instanceCount; i++) {
      const ecke = (k: number): Ecke => {
        const seite = p.getY(k), c = [p.getX(k) * t.getY(i), p.getZ(k) * t.getY(i)] as [number, number], l = seite < 3 ? 1 : 0;
        if (seite) {
          const fern = seite === 2 || seite === 4, stufe = ((seite < 3 ? t.getZ(i) : t.getW(i)) >> (Math.floor(c[l]! / 16) * 3 + (fern ? 12 : 0))) & 7;
          c[l] = ((c[l]! + (fern ? (1 << stufe) - 1 : 0)) >> stufe) << stufe;
        }
        return [Math.min(GX - 1, (t.getX(i) % nx) * 16 + c[0]), Math.min(GZ - 1, Math.floor(t.getX(i) / nx) * 16 + c[1])];
      };
      for (let k = 0; k < idx.count; k += 3) {
        const d = [0, 1, 2].map((q) => ecke(idx.getX(k + q)));
        if (flaeche(d)) out.push(d);
      }
    }
  });
  return out;
}
const flaeche = ([p, q, r]: Ecke[]): number => (q![1] - p![1]) * (r![0] - p![0]) - (q![0] - p![0]) * (r![1] - p![1]);
const at = (a: number, b: number): number => heights[b * GX + a]!;
/** Wahre Höhe auf dem feinsten Netz */
function wahr(a: number, b: number): number {
  const i = Math.min(GX - 2, Math.floor(a)), j = Math.min(GZ - 2, Math.floor(b)), u = a - i, v = b - j;
  return u + v <= 1 ? at(i, j) + (at(i + 1, j) - at(i, j)) * u + (at(i, j + 1) - at(i, j)) * v : at(i + 1, j + 1) + (at(i, j + 1) - at(i + 1, j + 1)) * (1 - u) + (at(i + 1, j) - at(i + 1, j + 1)) * (1 - v);
}
const sonne = new THREE.Vector3(0.46, 0.44, 0.77).normalize();
function waehle(x: number, z: number, dist: number, yaw: number, mit = gelaende): View {
  const cam = new THREE.PerspectiveCamera(32, 1.8, 0.5, 2500), look = new THREE.Vector3(x, 6, z), light = new THREE.DirectionalLight();
  cam.position.set(x + Math.sin(yaw) * dist * 0.85, 6 + dist * 0.52, z + Math.cos(yaw) * dist * 0.85);
  cam.lookAt(look);
  light.shadow.mapSize.set(1024, 1024);
  const v = new View().set(cam, look, 793, true), s = new SunShadow(light, { update: () => undefined } as unknown as FarShadow);
  s.update({} as THREE.WebGLRenderer, v, sonne);
  mit.select(v, s);
  return v;
}
const block = (a: number, b: number): number => (a < 0 || b < 0 || a >= GX - 1 || b >= GZ - 1 ? -1 : Math.floor(b / 16) * 1000 + Math.floor(a / 16));
/** Gezeichnete Blöcke mit ihrer Fläche. Ein großes Dreieck einer ganzen Kachel zählt in den Block, in dem seine Mitte liegt. */
function gedeckt(d: Ecke[][]): Map<number, number> {
  const da = new Map<number, number>();
  for (const e of d) {
    const k = block((e[0]![0] + e[1]![0] + e[2]![0]) / 3, (e[0]![1] + e[1]![1] + e[2]![1]) / 3);
    da.set(k, (da.get(k) ?? 0) + flaeche(e) / 2);
  }
  return da;
}
/** Kanten ohne Gegenstück, die nicht am Rand des Gezeichneten liegen. Jede wäre eine Spalte. */
function offen(d: Ecke[][]): string[] {
  const da = gedeckt(d), kanten = new Map<number, number>(), nr = ([a, b]: Ecke): number => b * GX + a, n = GX * GZ;
  for (const e of d) for (let i = 0; i < 3; i++) {
    const p = nr(e[i]!), q = nr(e[(i + 1) % 3]!), her = kanten.get(q * n + p);
    if (her) kanten.set(q * n + p, her - 1);
    else kanten.set(p * n + q, (kanten.get(p * n + q) ?? 0) + 1);
  }
  return [...kanten].filter(([, m]) => m).map(([k]) => [Math.floor(k / n), k % n].map((p) => [p % GX, Math.floor(p / GX)] as const) as [Ecke, Ecke]).filter(([p, q]) => {
    const a = (p[0] + q[0]) / 2, b = (p[1] + q[1]) / 2, [x, z] = p[0] === q[0] ? [0.5, 0] : [0, 0.5];
    return (p[0] !== q[0] && p[1] !== q[1]) || (da.has(block(a - x!, b - z!)) && da.has(block(a + x!, b + z!)));
  }).map(String);
}
const BLICKE = [[0, 0, 190, 0], [0, 0, 110, 0.5], [-89, 66, 40, 0], [0, 0, 800, 0], [-250, -150, 140, -0.4], [330, 200, 90, 2]] as const;

test('Das Gelände ist lückenlos und nirgends doppelt, im Bild und im Schatten', () => {
  for (const f of [fein, { ...fein, boden: 1.2, masche: 4 }]) for (const [x, z, dist, yaw] of BLICKE) {
    bild.fein = f;
    const v = waehle(x, z, dist, yaw), d = dreiecke(false);
    assert.ok(d.every((e) => flaeche(e) > 0), 'Ein Dreieck liegt verkehrt herum');
    assert.deepEqual(offen(d).slice(0, 3), [], `Bild aus ${dist} bei ${x}/${z}`);
    assert.deepEqual(offen(dreiecke(true)).slice(0, 3), [], `Schatten aus ${dist} bei ${x}/${z}`);
    // Jeder Block genau einmal: 256 Maschen, in allem was die Kamera sieht.
    const da = gedeckt(d);
    for (const [k, n] of da) assert.equal(n, 256, `Block ${k} falsch gedeckt`);
    for (let b = 8; b < GZ; b += 16) for (let a = 8; a < GX; a += 16) if (v.sieht(a * GRID - HALF_X, at(a, b), b * GRID - HALF_Z, 0)) assert.ok(da.has(block(a, b)), `Loch bei Masche ${a}/${b}`);
  }
  bild.fein = fein;
});

test('Nirgends weicht das Gelände weiter ab als erlaubt, auch nicht am Rand zu gröberen Nachbarn', () => {
  // Ohne `masche`: Sie geht der Fehlergrenze ausdrücklich vor.
  for (const boden of [0.6, 1.2]) for (const [x, z, dist, yaw] of BLICKE.filter((b) => b[2] < 400)) {
    bild.fein = { ...fein, boden, masche: 0 };
    const v = waehle(x, z, dist, yaw), p = new THREE.Vector3();
    let schlimmst = 0, wo = '';
    for (const [e, f, g] of dreiecke(false)) for (const [i, j] of [[0.5, 0], [0, 0.5], [0.5, 0.5], [1 / 3, 1 / 3], [0.15, 0.7], [0.7, 0.15]] as const) {
      const k = 1 - i - j, a = e![0] * k + f![0] * i + g![0] * j, b = e![1] * k + f![1] * i + g![1] * j, h = wahr(a, b);
      // Den Abstand misst die Auswahl zum Kasten des Blocks, ein Nachbar darf bis zu einer Kachel weiter weg sein.
      const fern = p.set(a * GRID - HALF_X, h, b * GRID - HALF_Z).distanceTo(v.pos) + 32;
      if (fern * v.px * 0.6 > GRID / 2) continue;
      const q = Math.abs(at(...e!) * k + at(...f!) * i + at(...g!) * j - h) / Math.min(0.3, fern * v.px * boden);
      if (q > schlimmst) schlimmst = q, wo = `${a.toFixed(1)}/${b.toFixed(1)}`;
    }
    assert.ok(schlimmst <= 1.001, `aus ${dist} bei ${x}/${z}: ${schlimmst.toFixed(2)}-fach bei Masche ${wo}`);
  }
  bild.fein = fein;
});

test('Über der Stadt zeichnet „niedrig“ höchstens 180.000 Dreiecke Gelände', () => {
  bild.fein = { ...fein, boden: 1.2, masche: 4 };
  waehle(0, 0, 190, 0);
  const n = dreiecke(false).length + dreiecke(true).length;
  bild.fein = fein;
  assert.ok(n > 20_000 && n < 180_000, `${n} Dreiecke`);
});

test('In Fahrt gleicht die gemerkte Wahl einer frischen, auch nach einem Wechsel der Stufe', () => {
  const reihe = (d: Ecke[][]): string[] => d.map(String).sort();
  let fahrt = 0;
  for (let i = 0; i < 40; i++) {
    bild.fein = i % 16 < 8 ? { ...fein, boden: 1.2, masche: 4 } : fein;
    // Zoomt durch mehrere Größen des Schattenkastens und springt beim Wechsel zur Seite.
    const wo = [i * 3 - 60 + (i % 16 < 8 ? 0 : 90), i, 60 + i * 9, i * 0.05] as const;
    waehle(...wo);
    if (i % 4 && i % 8) continue;
    const frisch = new Terrain({ cut: '', wo: [], gegenden: [] }, '', '', {});
    waehle(...wo, frisch);
    for (const schatten of [false, true]) assert.deepEqual(reihe(dreiecke(schatten)), reihe(dreiecke(schatten, frisch)), `${schatten ? 'Schatten' : 'Bild'} in Schritt ${i}`);
    fahrt++;
  }
  assert.ok(fahrt > 5);
  bild.fein = fein;
});

test('Auf „niedrig“ zeichnet der Shader ohne eigene Böden nur, wo keine solche Gegend hineinreicht, und die Decke bleibt dieselbe', () => {
  const r = { x0: 20, x1: 61, z0: -240, z1: 10 }, mit = new Terrain({ cut: '', wo: [], gegenden: [r] }, '', '', {});
  umstellen(new Set(['leicht']));
  try {
    for (const [x, z, dist, yaw] of BLICKE) {
      waehle(x, z, dist, yaw, mit);
      assert.deepEqual(offen(dreiecke(false, mit)).slice(0, 3), []);
      let ohne = 0;
      mit.group.traverse((m) => {
        if (!(m instanceof THREE.Mesh) || m.castShadow || !('STADT' in m.material.defines)) return;
        for (const e of dreiecke(false, { group: m } as unknown as Terrain)) {
          ohne++;
          assert.ok(['x', 'z'].some((k) => { const l = e.map((p) => (k === 'x' ? p[0] * GRID - HALF_X : p[1] * GRID - HALF_Z)); return Math.max(...l) <= r[`${k as 'x' | 'z'}0`] || Math.min(...l) >= r[`${k as 'x' | 'z'}1`]; }), `Dreieck ${String(e)} ragt hinein`);
        }
      });
      if (x !== -250 || z !== -150) assert.ok(ohne > 0);
    }
  } finally {
    umstellen(new Set());
  }
});

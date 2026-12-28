import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { C, WARE, knit, rnd, skin, strand, type P2, type V3 } from './kit.ts';

/** Ein Netz für den ganzen Schal. `show` deckt Reihen auf, 0 bis 1, `ab` lässt vorn welche weg. `end` ist die Mitte der letzten Reihe. Die Lage am Tisch ist schon gesetzt. */
export type Scarf = { readonly mesh: THREE.Mesh; readonly show: (laenge: number, ab?: number) => void; readonly end: (laenge: number) => V3 };

export const WIDE = 0.55, COLS = 6;
const ROWS = 96, STRIPES = 12, ROLL = 0.05;
/** Strickfläche und tiefster Punkt der Randwulst über dem Boden */
const TOP = 0.13, FOOT = 0.05;
/** Zwölf Schafe lang: zwölf helle Streifen, daran misst man ihn. */
const color = (row: number): number => { const k = ((row + 0.5) / ROWS) * STRIPES, f = k - Math.floor(k); return f > 0.84 ? C.creme : f > 0.76 || f < 0.06 ? 0x9c2320 : WARE.band; };

/**
 * Fertig gestrickter Schal entlang `path` (Tischkoordinaten), der erste Punkt liegt unter dem Schoß in Höhe `lap`.
 * Jede Reihe liegt für sich auf `height` und steht als gleich großer Block im Puffer: Wachsen heißt nur mehr Blöcke zeigen.
 */
export function layScarf(path: readonly P2[], lap: number, height: (x: number, z: number) => number): Scarf {
  const [ox, oz] = path[0]!, oy = height(ox, oz);
  const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x - ox, 0, z - oz)), false, 'centripetal');
  curve.arcLengthDivisions = 600;
  const length = curve.getLength(), clamp = (t: number): number => Math.min(1, Math.max(0, t));
  /** Punkt quer zum Weg (w) und über dem Boden (h), am Anfang hinauf bis zum Schoß */
  const at = (t: number, w: number, h: number): V3 => {
    const p = curve.getPointAt(clamp(t)), a = curve.getPointAt(clamp(t - 0.004)), b = curve.getPointAt(clamp(t + 0.004)), l = Math.hypot(b.x - a.x, b.z - a.z);
    const x = p.x - ((b.z - a.z) / l) * w, z = p.z + ((b.x - a.x) / l) * w, k = Math.max(0, 1 - (t * length) / 1.3);
    return [x, height(x + ox, z + oz) - oy + lap * k * k * (3 - 2 * k) + h, z];
  };
  const g = new Geo();
  for (let r = 0; r < ROWS; r++) {
    const top = (u: number, v: number): V3 => at((r + v) / ROWS, (u - 0.5) * WIDE * 2, TOP);
    knit(g, COLS, 1, top, () => color(r), 'grund', { snow: 0.05 });
    knit(g, COLS, 1, top, () => color(r), 'maschen', { snow: 0.05, lift: 0.045 });
    // Randwulst: von der Strickfläche nach außen und unten
    for (const s of [-1, 1]) skin(g, 1, 3, (u, v) => {
      const a = v * Math.PI * 0.8;
      return at((r + (s < 0 ? u : 1 - u)) / ROWS, s * (WIDE + Math.sin(a) * ROLL), FOOT + (TOP - FOOT) * (0.5 + 0.5 * Math.cos(a / 0.8)));
    }, 0x9c2320, { snow: 0.05 });
  }
  const mesh = g.mesh(matStatic), block = mesh.geometry.getAttribute('position').count / ROWS;
  mesh.position.set(ox, oy, oz);

  const f = new Geo();
  for (let i = 0; i < 11; i++) {
    const x = -WIDE + 0.06 + i * ((WIDE * 2 - 0.12) / 10);
    strand(f, [[x, -0.02, -0.05], [x + (rnd(i) - 0.5) * 0.06, -0.02, 0.14], [x + (rnd(i, 2) - 0.5) * 0.14, -0.04, 0.34 + rnd(i, 1) * 0.1]], 0.035, i % 2 ? C.creme : WARE.band, { n: 5, seg: 4, snow: 0.1 });
  }
  const fringe = f.mesh(matStatic), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  fringe.matrixAutoUpdate = false;
  mesh.add(fringe);
  const show = (laenge: number, ab = 0): void => {
    const rows = Math.round(clamp(laenge) * ROWS), first = Math.round(clamp(ab) * rows), t = rows / ROWS;
    mesh.visible = rows > first;
    mesh.geometry.setDrawRange(first * block, (rows - first) * block);
    if (rows <= first) return;
    // Rahmen der letzten Reihe: quer, senkrecht zur Fläche, vorwärts
    X.set(...at(t, WIDE, 0)).sub(Y.set(...at(t, -WIDE, 0))).normalize();
    // Vorwärts heißt: dorthin, wo die Fransenspitzen liegen. Hinter dem Wegende gilt die letzte Reihe.
    const ahead = Math.min(1, t + 0.4 / length), from = Math.min(t, ahead - 1 / ROWS);
    Z.set(...at(ahead, 0, 0)).sub(Y.set(...at(from, 0, 0))).normalize();
    Y.crossVectors(Z, X).normalize();
    Z.crossVectors(X, Y);
    fringe.matrix.makeBasis(X, Y, Z).setPosition(...at(t, 0, TOP));
    fringe.matrixWorldNeedsUpdate = true;
  };
  show(1);
  const end = (laenge: number): V3 => {
    const [x, y, z] = at(clamp(laenge), 0, TOP);
    return [x + ox, y + oy, z + oz];
  };
  return { mesh, show, end };
}

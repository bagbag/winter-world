import * as THREE from 'three';
import { pose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt, liftPath } from '../../../world/layout.ts';
import type { Site } from '../../contract.ts';
import { C, DRY, gable, lantern, shingles } from '../bergdorf/kit.ts';
import { B, rolle, seilscheibe } from './kit.ts';

/** Schlepplift: hinauf über der Spur, 1,1 daneben zurück. Ein Bügel je Wartendem, der Rest fährt leer. */
const BACK = 1.1, HOCH = 2.75, L = liftPath.len, R = BACK / 2, LOOP = L * 2 + Math.PI * R * 2, BARS = 14, RIDERS = 6;
const o = pose();
const dir = (() => { liftPath.at(1, o); return { x: o.dx, z: o.dz, ry: Math.atan2(o.dx, o.dz) }; })();
/** Quer zur Spur nach rechts, dort läuft das leere Seil zurück. */
const side = { x: -dir.z, z: dir.x };
const start = (() => { liftPath.at(0, o); return { x: o.x, z: o.z }; })();
const ground = (s: number) => { liftPath.at(Math.min(L, Math.max(0, s)), o); return heightAt(o.x, o.z); };
/** Seilhöhe: gleitendes Mittel, damit das Seil nicht jede Bodenwelle nachfährt */
const height = (s: number) => [-3, -1.5, 0, 1.5, 3].reduce((a, k) => a + ground(s + k), 0) / 5 + HOCH;
/** Lage am umlaufenden Seil, Rückgabe ist die Fahrtrichtung */
function ropeAt(d: number, p: THREE.Vector3): number {
  d = ((d % LOOP) + LOOP) % LOOP;
  const arc = Math.PI * R;
  let s = d, off = 0, ry = dir.ry;
  if (d > L && d <= L + arc) { const a = (d - L) / R; s = L + Math.sin(a) * R; off = R - Math.cos(a) * R; ry -= a; }
  else if (d > L + arc && d <= L * 2 + arc) { s = L * 2 + arc - d; off = BACK; ry += Math.PI; }
  else if (d > L * 2 + arc) { const a = (d - L * 2 - arc) / R; s = -Math.sin(a) * R; off = R + Math.cos(a) * R; ry += Math.PI - a; }
  p.set(start.x + dir.x * s + side.x * off, height(s), start.z + dir.z * s + side.z * off);
  return ry;
}
const MASTS = [4.5, 12, 19.5, 27, 34] as const;
const mid = (s: number) => ({ x: start.x + dir.x * s + side.x * R, z: start.z + dir.z * s + side.z * R });
const TALSCHEIBE = mid(0), BERGSCHEIBE = mid(L);

export function liftBase(g: Geo): void {
  for (const s of MASTS) {
    const m = mid(s), y0 = heightAt(m.x, m.z), y = height(s);
    g.at(m.x, 0, m.z, dir.ry, () => {
      g.cyl(0.075, 0.13, y - y0 + 0.75, 0, y0 - 0.4, 0, B.gruen, {}, 8).box(BACK + 0.36, 0.1, 0.14, 0, y + 0.24, 0, B.gruen);
      // Prallmatte
      g.cyl(0.2, 0.22, 0.85, 0, y0 - 0.05, 0, 0xc8302a, { snow: 0.6 }, 9);
    });
  }
  const p = new THREE.Vector3(), q = new THREE.Vector3(), n = 64;
  for (let i = 0; i < n; i++) { ropeAt((i / n) * LOOP, p); ropeAt(((i + 1) / n) * LOOP, q); g.beam(p.toArray(), q.toArray(), 0.024, B.seil, DRY); }
  // Antrieb unten: Bock mit Motorhäuschen hinter der Scheibe, die Spur bleibt frei
  const y = height(0);
  g.at(TALSCHEIBE.x, 0, TALSCHEIBE.z, dir.ry, () => {
    g.at(0, 0, -1.75, 0, () => {
      g.box(1.3, 0.3, 1.2, 0, -0.15, 0, C.stein).box(1.15, 1.3, 1.05, 0, 0.12, 0, B.rot, DRY);
      for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.1, 1.34, 0.1, a * 0.56, 0.12, b * 0.51, B.creme, DRY);
      gable(g, 1.7, 1.5, 0.5, 1.4, 0, C.schindel, { t: 0.08, snow2: 0.18, snow: 0.2 });
    });
    for (const s of [-1, 1]) g.beam([s * 0.3, 0, -1.05], [s * 0.1, y + 0.32, -0.75], 0.07, B.gruen);
    g.beam([0, y + 0.3, -1.6], [0, y + 0.3, 0.05], 0.08, B.gruen).cyl(0.07, 0.07, 0.36, 0, y, 0, B.stahl, DRY, 7);
  });
  const e = BERGSCHEIBE, ye = height(L), y0 = heightAt(e.x + dir.x * 1.0, e.z + dir.z * 1.0);
  g.at(e.x, 0, e.z, dir.ry, () => {
    g.cyl(0.11, 0.17, ye - y0 + 0.9, 0, y0 - 0.5, 1.0, B.gruen, {}, 8).beam([0, ye + 0.28, 1.0], [0, ye + 0.28, 0], 0.07, B.gruen).cyl(0.07, 0.07, 0.34, 0, ye, 0, B.stahl, DRY, 7).beam([0, y0 + 0.2, 1.9], [0, ye + 0.3, 1.05], 0.03, B.stahl, DRY);
  });
}
export function liftDetail(g: Geo): void {
  for (const s of MASTS) {
    const m = mid(s), y = height(s), y0 = heightAt(m.x, m.z), tilt = -Math.atan2(height(s + 0.6) - height(s - 0.6), 1.2);
    g.at(m.x, 0, m.z, dir.ry, () => {
      for (const k of [-1, 1]) {
        for (const z of [-0.22, 0.22]) rolle(g, 0.09, k * R, y - 0.115 + z * Math.tan(-tilt), z);
        g.box(0.03, 0.05, 0.62, k * (R - 0.08), y - 0.14, 0, B.stahl, { rx: tilt, snow: 0 }).box(0.03, 0.4, 0.05, k * (R - 0.09), y - 0.14, 0, B.stahl, DRY);
      }
      for (let k = 0; k < 3; k++) g.cyl(0.225, 0.225, 0.05, 0, y0 + 0.12 + k * 0.26, 0, 0xf1e6cd, DRY, 9);
    });
  }
  g.at(TALSCHEIBE.x, 0, TALSCHEIBE.z, dir.ry, () => g.at(0, 0, -1.75, 0, () => {
    shingles(g, 1.7, 1.5, 0.5, 1.4, 0, [C.schindel, 0x7d6755, 0x5e4c3e]);
    for (const s of [0, 1, 2, 3]) g.at(0, 0, 0, (s * Math.PI) / 2, () => { for (let k = 1; k < 6; k++) g.box(1.06, 0.02, 0.02, 0, 0.12 + k * 0.21, s % 2 ? 0.575 : 0.525, 0x8a2822, DRY); });
    g.box(0.56, 0.5, 0.03, 0.59, 0.6, 0, C.warm, { ry: Math.PI / 2, glow: 1.6, snow: 0 }).box(0.5, 1.02, 0.04, 0, 0.13, -0.54, B.gruen, DRY);
    lantern(g, 0.45, 1.5, -0.62, 0.9);
  }));
}

/** Einheitslänge 1 am Seil, der Bügel hängt am unteren Ende */
function buegel(g: Geo): void {
  g.snow = 0;
  g.cyl(0.014, 0.014, 1, 0, -1, 0, B.seil, {}, 4).box(0.6, 0.03, 0.06, 0, -1.015, 0, 0xc8302a);
}
const scheibe = (g: Geo): void => seilscheibe(g, R - 0.04, B.rot);

/** Bewegte Bügel und die beiden Scheiben */
export class Schlepplift {
  private readonly bars: readonly THREE.Object3D[];
  private readonly wheels: readonly THREE.Object3D[];
  constructor(part: Site['part']) {
    this.bars = Array.from({ length: BARS + RIDERS }, () => part(buegel));
    this.wheels = [TALSCHEIBE, BERGSCHEIBE].map((c, i) => {
      const o = part(scheibe);
      o.position.set(c.x, height(i ? L : 0), c.z);
      return o;
    });
  }
  update(w: World): void {
    const riders: number[] = [];
    // Wer sich hinaufziehen lässt, steht mit Ski genau auf der Spur.
    for (const q of w.people.list) {
      if (q.pose !== 'ski' || !q.visible) continue;
      const dx = q.x - start.x, dz = q.z - start.z, s = dx * dir.x + dz * dir.z;
      if (Math.abs(dx * side.x + dz * side.z) < 0.06 && s >= 0 && s <= L && riders.length < RIDERS) riders.push(s);
    }
    const hang = (o: THREE.Object3D, d: number, length: number): void => {
      o.rotation.y = ropeAt(d, o.position);
      o.scale.y = length;
    };
    this.bars.forEach((o, i) => {
      const k = i - BARS, d = (w.cable + (i * LOOP) / BARS) % LOOP;
      // Der leere Bügel weicht dem besetzten.
      o.visible = k < 0 ? !riders.some((s) => Math.abs(s - d) < 0.9) : k < riders.length;
      if (!o.visible) return;
      if (k < 0) hang(o, d, 1.75);
      else hang(o, riders[k]! - 0.16, height(riders[k]! - 0.16) - ground(riders[k]! - 0.16) - 0.5);
    });
    for (const o of this.wheels) o.rotation.y = -w.cable / R;
  }
}

import * as THREE from 'three';
import { pose } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { TOWN_X, heightAt, tunnels, railMain } from '../../../world/layout.ts';
import type { Draw, Sight, Site } from '../../contract.ts';
import { cabinAt, COLORS } from '../seilbahn-piste/seil.ts';
import { C, DRY } from './kit.ts';
import { K, STROM, TISCH } from './masse.ts';
import { aufAnlage, stadthaeuser } from './welt.ts';

const WARM = 0xffc46a;
/** In einem Tunnelstück der Hauptstrecke? Der Zug fährt dort auch im Modell unter dem Berg. */
const verdeckt = (x: number, z: number): boolean => {
  const n = railMain.nearest(x, z);
  return n.d < 2 && tunnels.some(([a, b]) => n.s > a && n.s < b);
};
const klein = (g: Geo, fn: () => void): void => g.at(0, 0, 0, 0, fn, K);

/** Fenster eines Hauses als ein Teil: Es leuchtet, wenn das große Haus leuchtet. */
const fenster = (w: number, d: number, floors: number, q: number) => (g: Geo): void => klein(g, () => {
  for (let f = 0; f < floors; f++) {
    for (const x of [-0.28, 0.28]) for (const s of [-1, 1]) g.box(1.15, 1.15, 0.12, x * w, 0.75 + f * 2, (s * d) / 2, WARM, { snow: 0, glow: 2.6, q });
    for (const s of [-1, 1]) g.box(0.12, 1.15, 1.15, (s * w) / 2, 0.75 + f * 2, 0, WARM, { snow: 0, glow: 2.6, q });
  }
});
const wagen = (kind: string, len: number, erster: boolean) => (g: Geo): void => klein(g, () => {
  const c = kind === 'güter' ? 0x2f6b4a : kind === 'personen' ? 0x9a3030 : 0xe0702e;
  g.box(2.4, 2.4, len * 0.94, 0, 0.7, 0, c, DRY).box(2.1, 0.4, len * 0.88, 0, 3.1, 0, 0xe6edf6, DRY);
  if (erster) g.box(1.5, 0.7, 0.3, 0, 1, len * 0.48, WARM, { snow: 0, glow: 3, q: STROM }).cyl(0.5, 0.4, 1.2, 0, 3.1, len * 0.28, C.eisen, DRY, 8);
  else if (kind !== 'güter') for (const s of [-1, 1]) g.box(0.12, 0.9, len * 0.75, s * 1.22, 1.7, 0, WARM, { snow: 0, glow: 2.4, q: STROM });
});
const auto = (hue: number) => (g: Geo): void => klein(g, () => {
  g.box(1.9, 1.2, 3.8, 0, 0.5, 0, new THREE.Color().setHSL(hue, 0.6, 0.45).getHex(), DRY).box(1.7, 0.9, 1.9, 0, 1.7, -0.3, 0xdfe8f0, DRY).box(1.6, 0.4, 0.2, 0, 0.8, 1.9, WARM, { snow: 0, glow: 3, q: STROM });
});
const gondel = (c: number) => (g: Geo): void => klein(g, () => {
  g.box(2.4, 2.2, 2.4, 0, -3.4, 0, c, DRY).box(2.5, 0.8, 1.8, 0, -2.6, 0, WARM, { snow: 0, glow: 1.6, q: STROM }).box(0.25, 1.4, 0.25, 0, -1.3, 0, C.eisen, DRY);
});

/** Alles, was sich auf der Anlage bewegt oder schaltet, abgeschrieben von der großen Stadt. `lage` ist der Klub in der Welt, `stube` sein Raumlicht. */
export function anlage(site: Site, stube: (draw: Draw) => Draw, lage: THREE.Matrix4, sight: Sight): (w: World) => void {
  const g = new THREE.Group(), w0 = site.world, o = pose(), v = new THREE.Vector3();
  g.applyMatrix4(lage);
  const neu = (draw: (g: Geo) => void): THREE.Object3D => {
    const p = site.part(stube(draw), sight);
    g.add(p);
    return p;
  };
  const setz = (p: THREE.Object3D, x: number, y: number, z: number, ry: number): void => {
    p.position.set(x * K, TISCH.y + y * K, TISCH.z + z * K);
    p.rotation.y = ry;
  };
  const lichter = stadthaeuser.filter((h) => h.role !== 'club').map((h) => {
    const p = neu(fenster(h.role === 'chalet' ? h.w * 0.84 : h.w, h.d, h.floors, h.quarter));
    setz(p, h.x, h.y, h.z, h.ry);
    return { h, p };
  });
  const zuege = w0.rail.trains.map((t) => t.cars.map((c, i) => neu(wagen(t.kind, c.len, i === 0))));
  const autos = w0.traffic.cars.map((c) => neu(auto(c.hue)));
  const gondeln = COLORS.map((c) => neu(gondel(c)));
  return (w) => {
    for (const { h, p } of lichter) p.visible = w.people.lit(h) > 0;
    w.rail.trains.forEach((t, i) => t.cars.forEach((_, k) => {
      const p = zuege[i]![k]!;
      w.rail.carPose(t, k, o);
      p.visible = aufAnlage(o.x, o.z) && !verdeckt(o.x, o.z);
      setz(p, o.x, heightAt(o.x, o.z) + 0.5, o.z, Math.atan2(o.dx, o.dz));
    }));
    w.traffic.cars.forEach((c, i) => {
      w.traffic.pose(c, o);
      autos[i]!.visible = aufAnlage(o.x, o.z);
      // Übers Land fahren sie im Modell nicht mit, dort endet die Platte.
      autos[i]!.visible = Math.abs(o.x) < TOWN_X;
      setz(autos[i]!, o.x, heightAt(o.x, o.z) + 0.4, o.z, Math.atan2(o.dx, o.dz));
    });
    gondeln.forEach((p, i) => {
      const ry = cabinAt(w, i, v);
      setz(p, v.x, v.y, v.z, ry);
    });
  };
}

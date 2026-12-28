import * as THREE from 'three';
import type { Line, LineVehicle } from '../../../sim/line.ts';
import type { Draw, Site } from '../../contract.ts';
import { WARE } from '../../model.ts';
import type { V3 } from './kit.ts';

/** Stücke des Fadens zwischen den Schienen */
const STÜCKE = 36, DICKE = 0.07;
/** … und auf dem Weg, den vorher der Schal nahm */
export const VOM_DEICH = 8;
const stück: Draw = (g) => void g.beam([0, 0, -0.5], [0, 0, 0.5], DICKE, WARE.band, { snow: 0 });

/** Roter Faden vom Ende des Schals bis zum letzten Wagen, wenn der Zug ihn aufribbelt. Er liegt auf dem Weg, den der Zug gefahren ist. */
export function faden(site: Site): { readonly zeig: (s: { readonly line: Line; readonly v: LineVehicle; readonly los: number; readonly from: readonly V3[] } | null) => void } {
  const teile = Array.from({ length: STÜCKE + VOM_DEICH }, () => site.part(stück));
  const o = { x: 0, y: 0, z: 0, dx: 1, dz: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3();
  let sichtbar = true;
  const aus = (): void => {
    if (sichtbar) for (const t of teile) t.visible = false;
    sichtbar = false;
  };
  aus();
  return {
    zeig: (s) => {
      if (!s) return aus();
      const { path } = s.line, L = path.len, mod = (u: number): number => ((u % L) + L) % L;
      const heck = mod(s.v.s - s.v.len / 2), gleis = s.from.at(-1)!, ab = path.nearest(gleis[0], gleis[2]).s, weit = mod(heck - ab), weg = weit < L / 2 ? weit : 0;
      const at = (u: number, y: number): void => {
        path.at(mod(heck - u), o);
        b.set(o.x, o.y + y, o.z);
      };
      a.set(...s.from[0]!);
      teile.forEach((t, i) => {
        // Vorn hängt er am Puffer, dahinter liegt er zwischen den Schienen.
        const u = weg * (1 - (i - VOM_DEICH) / (STÜCKE - 1));
        if (i < VOM_DEICH) b.set(...s.from[i + 1]!);
        else at(u, 0.3 + 0.5 * Math.max(0, 1 - u / 6));
        // Gerissen verschwindet er vom Schal her.
        const ab = s.los * teile.length - i;
        t.visible = ab < 1;
        if (ab > 0) a.lerp(b, Math.min(1, ab));
        t.position.addVectors(a, b).multiplyScalar(0.5);
        t.lookAt(b);
        t.scale.set(1, 1, Math.max(0.001, a.distanceTo(b)));
        a.copy(b);
      });
      sichtbar = true;
    },
  };
}

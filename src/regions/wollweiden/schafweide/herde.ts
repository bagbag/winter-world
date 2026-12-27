import * as THREE from 'three';
import type { Site, Step } from '../../contract.ts';
import { setPose } from '../../model.ts';
import { HERDE, schaf, schafPose, type SchafState } from './schaf.ts';

/** Bis zu diesem Abstand zur Kamera gilt eine Feinheit: nah, mittel, fern. */
export const SICHT = { nah: 26, mittel: 75 } as const;

/** Alle vierzehn Schafe, gleich in welcher Haltung. */
export class Herde {
  readonly group = new THREE.Group();
  private sheep: { readonly root: THREE.Group; readonly parts: readonly { readonly part: ReturnType<typeof schaf>['parts'][number]; readonly o: THREE.Object3D }[] }[];

  constructor(site: Site) {
    this.sheep = HERDE.map((_, i) => {
      const far = schaf(i, 0).parts, mid = schaf(i, 1).parts, root = new THREE.Group();
      const parts = schaf(i, 2).parts.map((part) => {
        const steps: Step[] = [{ draw: part.draw, until: SICHT.nah }];
        for (const [list, until] of [[mid, SICHT.mittel], [far, Infinity]] as const) {
          const p = list.find((q) => q.name === part.name);
          if (p) steps.push({ draw: p.draw, until });
        }
        const o = site.part(steps);
        root.add(o);
        return { part, o };
      });
      this.group.add(root);
      return { root, parts };
    });
  }
  /** Lage am Tisch: Fußpunkt und Blickrichtung (0 schaut nach +z) */
  set(i: number, x: number, y: number, z: number, ry: number, state: SchafState): void {
    const { root, parts } = this.sheep[i]!, poses = schafPose(i, state);
    root.position.set(x, y, z);
    root.rotation.y = ry;
    for (const { part, o } of parts) setPose(o, part, poses[part.name]);
  }
}

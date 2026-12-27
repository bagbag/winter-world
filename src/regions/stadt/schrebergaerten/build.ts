import * as THREE from 'three';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { lage } from './index.ts';

/** Bis hierher erkennt man Zug, Vögel und Pforten. */
const NAH = 130;

export const scene: Scene = {
  build: (site) => {
    const orte = lage.map((l) => place(site, l.model, l.at, l.ry)), nah = new THREE.Group();
    // Der Kohl ist der Blickfang und bleibt auch von weitem stehen.
    const [kohl, ...rest] = orte;
    nah.add(...rest.map((o) => o.group));
    return {
      group: kohl!.group,
      detail: { group: nah, until: NAH },
      update: (w) => orte.forEach((o) => o.pose(w)),
    };
  },
};

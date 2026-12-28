import * as THREE from 'three';
import type { Draw, Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { lage } from './index.ts';
import type { V3 } from './kit.ts';

/** Bis hierher erkennt man Zug, Vögel und Pforten. */
const NAH = 130;

export const scene: Scene = {
  build: (site) => {
    const orte = lage.map((l) => place(site, l.model, l.at, l.ry)), nah = new THREE.Group();
    for (const { raum, at: [x, y, z], ry } of lage) if (raum) {
      // Die Laube steht im Garten, der Garten auf dem Tisch.
      const [rx, hoch, rz] = raum.at, s = Math.sin(ry), c = Math.cos(ry), dreh = ry + (raum.ry ?? 0), at: V3 = [x + c * rx + s * rz, y + hoch, z - s * rx + c * rz];
      const stube = site.interior({ ...raum.plan, at, ry: dreh }), hier = (d: Draw): Draw => stube((g) => g.at(...at, dreh, () => d(g)));
      hier(raum.fest)(site.g);
      site.near(at[0], at[2], hier(raum.nah));
    }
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

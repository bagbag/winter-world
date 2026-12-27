import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import type { Scene } from '../../contract.ts';
import { setPose } from '../../model.ts';
import { setzen } from '../setzen.ts';
import { bandMaterial, lage } from './index.ts';

/** Papiermühle, Lesebändchen-Fall, Lager, Hochstapel und Buchtunnel am Tisch. Die Rampe obenauf baut die Bibliothek. */
export const scene: Scene = {
  build: (site) => {
    const { papiermuehle, fall, papierlager, hochstapel, buchtunnel } = lage;
    const muehle = setzen(site, papiermuehle.model, papiermuehle.at), lager = setzen(site, papierlager.model, papierlager.at), tunnel = setzen(site, buchtunnel.model, buchtunnel.at);
    setzen(site, hochstapel.model, hochstapel.at, { nah: hochstapel.model.nah });
    // Das Lesebändchen fließt: Es trägt sein eigenes Material und bleibt deshalb außerhalb des gemeinsamen Bündels.
    setzen(site, { ...fall.model, parts: [] }, fall.at, { nah: fall.model.nah });
    const tuch = new THREE.Group(), stoff = bandMaterial(), ruhe = fall.model.pose();
    tuch.position.set(fall.at.x, fall.at.y, fall.at.z);
    tuch.rotation.y = fall.at.ry;
    for (const p of fall.model.parts) {
      const g = new Geo();
      g.q = site.q;
      p.draw(g);
      const o = g.mesh(stoff);
      setPose(o, p, ruhe[p.name]);
      tuch.add(o);
    }
    // Einen Papiervorrat führt die Welt noch nicht: Die Fächer bleiben voll, der Haken leer.
    lager.pose({ vorrat: 1 });
    return {
      group: tuch,
      update: (w) => {
        // `w.time` ist auch die Zeit des Bandes (`U.uTime`), so läuft das Rad mit ihm. Sieb und Presse ruhen, solange niemand schöpft.
        muehle.pose({ t: w.time, bogen: 0, wind: w.weather.wind });
        tunnel.pose({ t: w.time });
      },
    };
  },
};

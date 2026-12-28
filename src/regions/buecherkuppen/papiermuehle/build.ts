import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import type { Scene } from '../../contract.ts';
import { setPose } from '../../model.ts';
import { setzen } from '../setzen.ts';
import { bandMaterial, lage, raumplan, werkNah } from './index.ts';
import { muehle as zustand } from './zustand.ts';

/** Papiermühle, Lesebändchen-Fall, Lager, Hochstapel und Buchtunnel am Tisch. Die Rampe obenauf baut die Bibliothek. */
export const scene: Scene = {
  build: (site) => {
    const { papiermuehle, werk, fall, papierlager, hochstapel, buchtunnel } = lage;
    const muehle = setzen(site, papiermuehle.model, papiermuehle.at), lager = setzen(site, papierlager.model, papierlager.at), tunnel = setzen(site, buchtunnel.model, buchtunnel.at);
    const raum = site.interior(raumplan(werk.at)), { model } = werk;
    const drin = setzen(site, { ...model, base: raum(model.base), schrift: raum(model.schrift!), parts: model.parts.map((p) => ({ ...p, draw: raum(p.draw) })) }, werk.at, { nah: werkNah.map(raum) });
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
    return {
      group: tuch,
      update: (w) => {
        // `w.time` ist auch die Zeit des Bandes (`U.uTime`), so läuft das Rad mit ihm.
        const { bogen, druck, last } = zustand(w);
        muehle.pose({ t: w.time, wind: w.weather.wind });
        drin.pose({ t: w.time, bogen, druck });
        // Einen Papiervorrat führt die Welt noch nicht: Die Fächer bleiben voll.
        lager.pose({ vorrat: 1, ...(last !== null && { last }) });
        tunnel.pose({ t: w.time });
      },
    };
  },
};

import * as THREE from 'three';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { dort } from '../dort.ts';
import { placeRaum } from '../raum.ts';
import type { Masche } from './index.ts';
import { portions, scarf, sites, spinnerei, stube } from './index.ts';
import { TEMPO, dreht, ruehrt } from './takt.ts';

/** Länge des Schals, bis die Simulation ihn wachsen lässt: sieben von zwölf Schafen */
const SCHAL = 7 / 12;

/** Spinnerei, Dorfkern und Bank am Tisch */
export const scene: Scene = {
  build: (site) => {
    const placed = sites.map((p) => {
      const at = [p.x, heightAt(p.x, p.z), p.z] as const;
      if (p.model !== spinnerei) return place(site, p.model, at, p.ry, p.lit);
      for (const draw of portions) site.near(p.x, p.z, (g) => g.at(...at, p.ry, () => draw(g)));
      return placeRaum(site, p.model, stube, at, p.ry);
    });
    const group = new THREE.Group(), schal = scarf(heightAt);
    schal.show(SCHAL);
    group.add(schal.mesh);
    let rad = 0, rühr = 0;
    return {
      group,
      update: (w, dt) => {
        if (dreht(w)) rad += TEMPO * dt;
        if (ruehrt(w)) rühr += dt;
        const { menge, max } = w.workshop.lager.band;
        // Sitzt Mutter Masche nicht auf der Bank, liegt dort ihr Strickzeug.
        const s: Masche = { t: w.time, wind: w.weather.wind, rad, rühr, band: menge / max, da: dort(w, 'wollweiden/spinnerei:strickbank'), bommelLos: false };
        for (const p of placed) p.pose(s);
      },
    };
  },
};

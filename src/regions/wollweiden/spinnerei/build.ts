import * as THREE from 'three';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { dort } from '../dort.ts';
import type { Masche } from './index.ts';
import { portions, scarf, sites, spinnerei } from './index.ts';

/** Länge des Schals, bis die Simulation ihn wachsen lässt: sieben von zwölf Schafen */
const SCHAL = 7 / 12;
/** Drehung des großen Rads je Sekunde. Der Webstuhl hängt an derselben Welle. */
const TEMPO = 0.6;

/** Spinnerei, Dorfkern und Bank am Tisch */
export const scene: Scene = {
  build: (site) => {
    const placed = sites.map((p) => {
      const at = [p.x, heightAt(p.x, p.z), p.z] as const;
      if (p.model !== spinnerei) return place(site, p.model, at, p.ry, p.lit);
      for (const { draw, inside } of portions) site.near(p.x, p.z, (g) => g.at(...at, p.ry, () => draw(g)), inside && { seen: before(at, p.ry) });
      return place(site, { ...p.model, detail: () => {} }, at, p.ry);
    });
    const group = new THREE.Group(), schal = scarf(heightAt);
    schal.show(SCHAL);
    group.add(schal.mesh);
    let rad = 0, rühr = 0;
    return {
      group,
      update: (w, dt) => {
        if (dort(w, 'wollweiden/spinnerei:rad') || dort(w, 'wollweiden/spinnerei:webstuhl')) rad += TEMPO * dt;
        if (dort(w, 'wollweiden/spinnerei:kessel')) rühr += dt;
        const { menge, max } = w.workshop.lager.band;
        // Sitzt Mutter Masche nicht auf der Bank, liegt dort ihr Strickzeug.
        const s: Masche = { t: w.time, wind: w.weather.wind, rad, rühr, band: menge / max, da: dort(w, 'wollweiden/spinnerei:strickbank'), bommelLos: false };
        for (const p of placed) p.pose(s);
      },
    };
  },
};

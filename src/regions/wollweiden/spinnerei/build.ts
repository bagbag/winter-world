import * as THREE from 'three';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import type { Masche } from './index.ts';
import { portions, scarf, sites, spinnerei } from './index.ts';

/** Länge des Schals, bis die Simulation ihn wachsen lässt: sieben von zwölf Schafen */
const SCHAL = 7 / 12;
/** Drehung des großen Rads je Sekunde; vormittags wird gesponnen. */
const TEMPO = 0.6;
const spinnt = (hour: number): boolean => hour >= 8 && hour < 12;

/** Spinnerei, Dorfkern und Bank am Tisch */
export const scene: Scene = {
  build: (site) => {
    const placed = sites.map((p) => {
      const at = [p.x, heightAt(p.x, p.z), p.z] as const;
      if (p.model !== spinnerei) return place(site, p.model, at, p.ry);
      for (const { draw, inside } of portions) site.near(p.x, p.z, (g) => g.at(...at, p.ry, () => draw(g)), inside && { seen: before(at, p.ry) });
      return place(site, { ...p.model, detail: () => {} }, at, p.ry);
    });
    const group = new THREE.Group(), schal = scarf(heightAt);
    schal.show(SCHAL);
    group.add(schal.mesh);
    let rad = 0;
    return {
      group,
      update: (w, dt) => {
        if (spinnt(w.hour)) rad += TEMPO * dt;
        const { menge, max } = w.workshop.lager.band;
        // Mutter Masche gibt es noch nicht als Figur, also liegt ihr Strickzeug auf der Bank.
        const s: Masche = { t: w.time, wind: w.weather.wind, rad, band: menge / max, da: false, bommelLos: false };
        for (const p of placed) p.pose(s);
      },
    };
  },
};

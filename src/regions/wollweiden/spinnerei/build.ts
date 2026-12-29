import * as THREE from 'three';
import { schalbild } from '../../../sim/stories/schal.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { dort } from '../dort.ts';
import { placeRaum } from '../raum.ts';
import type { Masche } from './index.ts';
import { portions, scarf, sites, spinnerei, stube } from './index.ts';
import { katen } from './dorfkern.ts';
import { HÄUSER } from './lupfen.ts';
import { mützenkopf } from './muetzen.ts';
import { VOM_DEICH, faden } from './faden.ts';
import { TEMPO, dreht, ruehrt } from './takt.ts';

/** Spinnerei, Dorfkern und Bank am Tisch */
export const scene: Scene = {
  build: (site) => {
    const placed = sites.map((p) => {
      const at = [p.x, heightAt(p.x, p.z), p.z] as const;
      if (p.model !== spinnerei) return place(site, p.model, at, p.ry, p.lit);
      for (const draw of portions) site.near(p.x, p.z, (g) => g.at(...at, p.ry, () => draw(g)));
      return placeRaum(site, p.model, stube, at, p.ry);
    });
    const group = new THREE.Group(), schal = scarf(heightAt), garn = faden(site);
    const mützen = HÄUSER.map((h) => { const { x, z, ry } = sites.find((p) => p.lit === h)!; return mützenkopf(site, h, katen[h], [x, heightAt(x, z), z], ry); });
    group.add(schal.mesh, ...mützen.map((m) => m.group));
    let rad = 0, rühr = 0;
    return {
      group,
      update: (w, dt, eye) => {
        if (dreht(w)) rad += TEMPO * dt;
        if (ruehrt(w)) rühr += dt;
        const { länge, eingeholt, faden: zug } = schalbild(w);
        schal.show(länge, eingeholt);
        garn.zeig(zug && { line: w.ring.line, ...zug, from: Array.from({ length: VOM_DEICH + 1 }, (_, i) => schal.end(länge + ((1 - länge) * i) / VOM_DEICH)) });
        const { menge, max } = w.workshop.lager.band;
        // Sitzt Mutter Masche nicht auf der Bank, liegt dort ihr Strickzeug.
        const s: Masche = { t: w.time, wind: w.weather.wind, rad, rühr, band: menge / max, da: dort(w, 'wollweiden/spinnerei:strickbank'), bommelLos: false };
        for (const p of placed) p.pose(s);
        for (const m of mützen) m.update(w, eye, s.bommelLos);
      },
    };
  },
};

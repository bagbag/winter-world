import type { Geo } from '../../../view/geo.ts';
import { plantTrees } from '../../../view/nature.ts';
import type { Scene, Sight } from '../../contract.ts';
import { facing, place } from '../../place.ts';
import { anlage } from './anlage.ts';
import { leute, offen } from './leute.ts';
import { K, KRONE, ORT, TISCH, hinaus } from './masse.ts';
import { LAMPEN, einrichtung, krone, werkstatt } from './raum.ts';
import { gelaende, haeuser, klubhaus, wahrzeichen, wald, wege } from './welt.ts';

/** Der Raum ist nur von oben offen. Wer tiefer steht, sieht bloß Mauer. */
const innen: Sight = { seen: (e) => e.y > ORT.y + KRONE };
/** Jenseits davon sind die Züge auf der Anlage kleiner als ein Bildpunkt. */
const NAH = 90;

export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = ORT, at = [x, y, z] as const, gaeste = leute(), baeume = plantTrees();
    const haus = [place(site, krone, at, ry), place(site, werkstatt, at, ry, undefined, innen), place(site, einrichtung, at, ry, undefined, innen)];
    // Gelände, Wege und Häuser stehen vom ersten Bild an, der Rest kommt nach.
    const platte = (g: Geo, draw: () => void) => g.at(x, y, z, ry, () => g.at(0, TISCH.y, TISCH.z, 0, draw, K));
    platte(site.g, () => { gelaende(site.g); wege(site.g); haeuser(site.g); });
    site.near(x, z, (g) => platte(g, () => { wahrzeichen(g); klubhaus(g); wald(g, baeume); }), innen);
    const fahr = anlage(site, facing(x, y, z, ry), innen);

    let licht = false;
    const an = () => (licht ? 1 : 0);
    for (const l of LAMPEN) site.lamp({ ...hinaus(l.x, l.z + 0.5), r: 3.3, color: 0xffc27a, power: 0.62, on: an });
    site.lamp({ ...hinaus(1.7, -1.9), r: 1.7, color: 0xffd9a0, power: 0.5, on: an });
    // Ist der Klub zu, scheint nur noch der Mond auf dem Bogen.
    site.lamp({ ...hinaus(0, 0), r: 3.2, color: 0x9fb6e8, power: 0.4 });
    return {
      figures: gaeste.figures,
      update: (w, dt, eye) => {
        licht = offen(w) && w.daylight < 0.6;
        const stand = { stunde: w.hour, licht: offen(w), katze: w.events.t.katze! };
        for (const h of haus) h.pose(stand);
        if (eye.distance < NAH) fahr(w);
        gaeste.update(w, dt);
      },
    };
  },
};

import type { Geo } from '../../../view/geo.ts';
import { plantTrees } from '../../../view/nature.ts';
import type { Draw, Scene, Sight } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { facing, place } from '../../place.ts';
import { anlage } from './anlage.ts';
import { leute, offen } from './leute.ts';
import { standbild } from './blende.ts';
import { INNEN, K, KRONE, ORT, TISCH, hinaus } from './masse.ts';
import { einrichtung, krone, raumplan, spuren, werkstatt } from './raum.ts';
import { gelaende, haeuser, klubhaus, wahrzeichen, wald, wege } from './welt.ts';
import { BESUCH } from '../../klemmenau/katzenwarte/haltungen.ts';
import { besuchsart } from '../../../sim/stories/katze.ts';

/** Der Raum ist nur von oben offen. Wer tiefer steht, sieht bloß Mauer, außer er schwebt drinnen dicht über der Anlage. */
const innen: Sight = { seen: (e) => e.y > ORT.y + KRONE || (e.y > ORT.y + TISCH.y && Math.hypot(e.x - ORT.x, e.z - ORT.z) < INNEN.z) };
/** Jenseits davon sind die Züge auf der Anlage kleiner als ein Bildpunkt. */
const NAH = 90;

export const scene: Scene = {
  build: (site) => {
    const { x, y, z, ry } = ORT, at = [x, y, z] as const, gaeste = leute(), baeume = plantTrees();
    const stube = site.interior(raumplan);
    const drin = <S>(m: Model<S>): Model<S> => ({ ...m, base: stube(m.base), detail: stube(m.detail), parts: m.parts.map((p) => ({ ...p, draw: stube(p.draw) })) });
    const haus = [place(site, krone, at, ry), place(site, drin(werkstatt), at, ry, undefined, innen), place(site, drin(einrichtung), at, ry, undefined, innen)];
    site.near(x, z, stube((g) => g.at(x, y, z, ry, () => spuren(g))), innen);
    // Gelände, Wege und Häuser stehen vom ersten Bild an, der Rest kommt nach.
    const platte = (draw: Draw): Draw => stube((g: Geo) => g.at(x, y, z, ry, () => g.at(0, TISCH.y, TISCH.z, 0, () => draw(g), K)));
    for (const draw of [gelaende, wege, haeuser]) platte(draw)(site.g);
    for (const draw of [wahrzeichen, klubhaus, (g: Geo) => wald(g, baeume)]) site.near(x, z, platte(draw), innen);
    const fahr = anlage(site, stube, facing(x, y, z, ry), innen);

    // Die Schrift steht über der Mauer und damit außerhalb des Raums. Sie nimmt ihr Licht aus der Lichtkarte.
    const alt = standbild();
    let licht = false;
    site.lamp({ ...hinaus(-0.43, -1.12), r: 1.1, color: 0xffc27a, power: 0.8, on: () => (licht ? 1 : 0) });
    return {
      group: alt.mesh,
      figures: gaeste.figures,
      update: (w, dt, eye) => {
        alt.update();
        licht = offen(w) && w.daylight < 0.6;
        // Die Modellkatze bleibt so lange wie die echte. Ihr eigener Ablauf dauert 34 s.
        const t = w.events.t.katze!, länger = BESUCH[besuchsart(w)].dauer - 34, stand = { stunde: w.hour, katze: t < 28 ? t : Math.max(28, t - länger) };
        for (const h of haus) h.pose(stand);
        if (eye.distance < NAH) fahr(w);
        gaeste.update(w, dt);
      },
    };
  },
};

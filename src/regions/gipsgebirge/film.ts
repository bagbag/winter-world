import { an, dolly, nurMit, type Shot, type V } from '../shots.ts';
import { stand } from './reissverschlussbahn/fahrplan.ts';
import { LAGE as BAHN } from './reissverschlussbahn/masse.ts';
import { imWagen } from './reissverschlussbahn/mitfahren.ts';
import { HOF, LAGE as SALZ } from './salzstollen/masse.ts';
import { LAGE as AMT } from './wetteramt/masse.ts';

const von = ([x, y, z, ry = 0]: readonly [number, number, number, number?]) => an({ x, y, z, ry });
const hof = von(HOF), huette = von(BAHN.huette), amt = von(AMT), kaue = von(SALZ.kaue), AUF: V = [0, 0, 0];

export const shots: readonly Shot[] = [
  dolly('gips-fern', 18, [84, 44, -84], [70, 40, -80], [40, 24, -172], [34, 25, -174], () => 1, { auftakt: true, about: 'region:gipsgebirge', ap: 0.3 }),
  dolly('gips-salzkammer', 19, hof(2.5, 3.4, 13), hof(0.6, 2.6, 8), hof(0, 1.9, -4), hof(0, 1.7, -5), nurMit('gipsgebirge/salzstollen:kammer', 2.2), { free: true, about: 'ort:salzstollen' }),
  dolly('gips-pause', 16, kaue(5, 4.6, 13), kaue(2, 3.4, 11), kaue(0, 1.1, 0), kaue(0, 1, 0), nurMit('gipsgebirge/salzstollen:pause', 3), { free: true, about: 'ort:salzstollen' }),
  // Der Wagen zieht den Reißverschluss zu, durch den er bergauf fährt.
  {
    id: 'gips-bahn', dur: 22, ap: 0.6, about: 'person:bergbahner-haken', want: (w) => (stand(w.hour).faehrt ? 2.6 : 0), alive: (w) => stand(w.hour).faehrt,
    frame: (u, w, p, l) => {
      const at = imWagen(w.hour, { abteil: 1, at: AUF, ry: 0 });
      l.set(at.x, at.y + 1.6, at.z);
      p.set(at.x + 22 - u * 5, at.y + 9, at.z + 20 + u * 3);
    },
  },
  dolly('gips-huette', 18, huette(3, 3.8, 15), huette(1, 2.8, 11.5), huette(0, 1.7, 0.5), huette(0, 1.6, 0), nurMit('gipsgebirge/reissverschlussbahn:theke', 1.8), { free: true, about: 'person:hüttenwirtin-lage' }),
  dolly('gips-wetteramt', 18, amt(16, 11, 21), amt(10, 9, 21), amt(0, 6.6, 0), amt(0, 6.8, 1), nurMit('gipsgebirge/wetteramt:kurbel', 4), { about: 'person:wetterwartin-siebeck' }),
  dolly('gips-rutsche', 17, [30, 13, -113], [27.5, 12, -114.5], [20, 9.4, -126], [20.5, 9.2, -125], nurMit('gipsgebirge/reissverschlussbahn:rutsche', 2), { free: true, about: 'ort:oberputz' }),
  // Ein Rasthaus in einer Thermoskanne.
  dolly('gips-kanne', 17, [0, 7, -88], [-5, 5.5, -93], [-11.2, 6, -117.7], [-11.2, 7, -117.7], () => 0.9, { about: 'ort:raeumhof' }),
  dolly('gips-lampe', 17, [112, 46, -150], [106, 47, -158], [86, 52, -205], [86, 53, -205], () => 0.9, { about: 'ort:salzlampe' }),
];

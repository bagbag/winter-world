import type { World } from '../../sim/world.ts';
import { an, between, dolly, fahrt, nurMit, type Shot, type V } from '../shots.ts';
import { stand } from './reissverschlussbahn/fahrplan.ts';
import { LAGE as BAHN } from './reissverschlussbahn/masse.ts';
import { strom } from './land/griffe.ts';
import { imWagen } from './reissverschlussbahn/mitfahren.ts';
import { HOF, LAGE as SALZ } from './salzstollen/masse.ts';
import { LAGE as AMT } from './wetteramt/masse.ts';

const von = ([x, y, z, ry = 0]: readonly [number, number, number, number?]) => an({ x, y, z, ry });
const hof = von(HOF), huette = von(BAHN.huette), amt = von(AMT), kaue = von(SALZ.kaue), AUF: V = [0, 0, 0];

/** Ohne Gäste stehen vorn nur leere Liegestühle. */
const gäste = (w: World): boolean => { const [x, , z] = huette(0, 0, 3); return w.people.list.filter((p) => p.visible && Math.hypot(p.x - x, p.z - z) < 7).length > 1; };

export const shots: readonly Shot[] = [
  dolly('gips-fern', 18, [84, 44, -84], [70, 40, -80], [40, 24, -172], [34, 25, -174], () => 1, { auftakt: true, about: 'region:gipsgebirge', ap: 0.3 }),
  dolly('gips-salzkammer', 19, hof(2.5, 3.4, 13), hof(0.6, 2.6, 8), hof(0, 1.9, -4), hof(0, 1.7, -5), nurMit('gipsgebirge/salzstollen:kammer', 2.2), { free: true, about: 'ort:salzstollen', hochkant: fahrt(hof(3.4, 3.4, 13), hof(1.6, 2.6, 8), hof(2, 1.9, -4), hof(2, 1.7, -5)) }),
  dolly('gips-pause', 16, kaue(5, 4.6, 13), kaue(2, 3.4, 11), kaue(0, 1.1, 0), kaue(0, 1, 0), nurMit('gipsgebirge/salzstollen:pause', 3), { free: true, about: 'ort:salzstollen' }),
  // Der Wagen zieht den Reißverschluss zu, durch den er bergauf fährt.
  {
    id: 'gips-bahn', dur: 22, ap: 0.6, about: 'person:bergbahner-haken', want: (w) => ([0, 0.4, 0.8].every((h) => stand(w.hour + h).faehrt) ? 2.6 : 0), alive: (w) => stand(w.hour).faehrt,
    frame: (u, w, p, l) => {
      const at = imWagen(w.hour, { abteil: 1, at: AUF, ry: 0 });
      l.set(at.x, at.y + 1.6, at.z);
      p.set(at.x + 22 - u * 5, at.y + 9, at.z + 20 + u * 3);
    },
  },
  dolly('gips-huette', 18, huette(3, 3.8, 15), huette(1, 2.8, 11.5), huette(0, 1.7, 0.5), huette(0, 1.6, 0), nurMit('gipsgebirge/reissverschlussbahn:theke', 1.8, undefined, gäste), { free: true, about: 'person:hüttenwirtin-lage', hochkant: fahrt(huette(4.4, 3, 11.5), huette(3.4, 2.5, 8), huette(3, 1.6, -1.5), huette(3, 1.5, -2)) }),
  dolly('gips-wetteramt', 18, amt(16, 11, 21), amt(10, 9, 21), amt(0, 6.6, 0), amt(0, 6.8, 1), nurMit('gipsgebirge/wetteramt:kurbel', 4), { about: 'person:wetterwartin-siebeck' }),
  dolly('gips-rutsche', 17, [28, 12.2, -114], [26, 11.4, -116.6], [20.4, 9.4, -125.4], [20.6, 9.2, -125], nurMit('gipsgebirge/reissverschlussbahn:rutsche', 2), { free: true, about: 'ort:oberputz', hochkant: fahrt([31, 14.5, -109], [30, 14, -110.5], [20, 9.6, -125.4], [20, 9.5, -125.4]) }),
  // Der Platz von Oberputz ist auch nachts hell.
  dolly('gips-brunnen', 17, [37, 16, -109], [33, 14.5, -112], [30, 11, -130], [30, 11, -130], () => 1, { about: 'ort:oberputz', zeigt: ['ding:quirlbrunnen'] }),
  // Ein Rasthaus in einer Thermoskanne.
  dolly('gips-kanne', 17, [-1.5, 6, -91], [-5.5, 4.8, -96], [-11.2, 7.8, -117.7], [-11.2, 8.6, -117.7], (w) => (between(w, 5, 21.5) ? 0.9 : 0), { about: 'ort:raeumhof', zeigt: ['ding:thermosdeckel'] }),
  // Der Berg leuchtet im Dunkeln. Klack, aus. Klack, wieder an.
  dolly('gips-lampe', 17, [112, 46, -150], [106, 47, -158], [86, 52, -205], [86, 53, -205], { want: (w) => (between(w, 16, 6) && strom(w) ? 1 : 0), alive: strom }, { about: 'ort:salzlampe', zeigt: ['ding:bergschalter', 2] }),
  dolly('gips-wetterhaus', 17, [21, 56, -184.5], [19.4, 54.6, -188], [15.5, 52, -200], [15.5, 52, -200], () => 1, { about: 'ort:wetteramt', zeigt: ['ding:wetterhäuschen'] }),
];

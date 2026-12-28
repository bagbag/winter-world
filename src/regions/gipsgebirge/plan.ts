import type { HousePlan, RegionPlan } from '../contract.ts';
import { plan as land } from './land/plan.ts';
import { land as budget, plots } from './plots.ts';
import { plan as raeumhof } from './raeumhof/plan.ts';
import { plan as reissverschlussbahn } from './reissverschlussbahn/plan.ts';
import { plan as salzstollen } from './salzstollen/plan.ts';
import { plan as wetteramt } from './wetteramt/plan.ts';

/** Verputzte Häuser beiderseits des Stuckbogens, die Haustüren zum Platz */
const haus = (key: string, name: string, x: number, hue: number, roof: number): HousePlan => ({ key, name, x, z: -142.2, ry: 0, w: 4.4, d: 4, floors: 2, style: 'putz', hue, roof, gable: true, role: 'wohn' });

export const plan: RegionPlan = {
  key: 'gipsgebirge', plots, budget, places: land.places, things: land.things, blocks: land.blocks, decks: land.decks,
  // Gestreut wird mit dem, was der Stollen hergibt.
  trail: { color: 0xe9a3ae, width: 1.5 },
  houses: [haus('gesims', 'Haus Gesims', 22.2, 0.1, 0.3), haus('stuckrose', 'Haus Stuckrose', 28, 0.72, 0.8), haus('hohlkehle', 'Haus Hohlkehle', 43.2, 0.9, 0.5), haus('rauputz', 'Haus Rauputz', 48.7, 0.35, 0.15)],
  /**
   * Punkte zwischen den Arealen. Über den Ring geht es am Übergang bei x = 37, diesen Weg nennt `regions/network.ts`.
   * Bergwege, Halt und Salzlampe stehen in `land`.
   */
  walk: {
    nodes: { dorfplatz: [35.6, -126.8], weggabel: [52, -127.6], torgasse: [35.6, -137.6], 'gasse-west': [28, -137.4], 'gasse-ost': [43.2, -137.6], 'ring-süd': [37, -146.4], 'ring-nord': [38.5, -153], 'treppenfuß': [21.9, -195.9], bergweg: [9.4, -197.6], ...land.walk.nodes },
    links: [
      ...land.walk.links,
      { a: 'dorfplatz', b: 'weggabel' }, { a: 'dorfplatz', b: 'torgasse', mid: [[35.2, -134]] },
      { a: 'torgasse', b: 'gasse-west', mid: [[32, -136.8]] }, { a: 'torgasse', b: 'gasse-ost' }, { a: 'gasse-ost', b: 'weggabel', mid: [[48, -135]] },
      { a: 'gasse-west', b: 'tür:stuckrose' }, { a: 'gasse-west', b: 'tür:gesims', mid: [[22.2, -137.8]] },
      { a: 'gasse-ost', b: 'tür:hohlkehle' }, { a: 'gasse-ost', b: 'tür:rauputz', mid: [[48.7, -137.6]] },
    ],
  },
  districts: {
    'gipsgebirge/raeumhof': raeumhof,
    'gipsgebirge/salzstollen': salzstollen,
    'gipsgebirge/wetteramt': wetteramt,
    'gipsgebirge/reissverschlussbahn': reissverschlussbahn,
  },
};

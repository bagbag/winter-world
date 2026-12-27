import type { RegionPlan } from '../contract.ts';
import { plots } from './plots.ts';
import { plan as reissverschlussbahn } from './reissverschlussbahn/plan.ts';
import { plan as salzstollen } from './salzstollen/plan.ts';
import { plan as wetteramt } from './wetteramt/plan.ts';

export const plan: RegionPlan = {
  key: 'gipsgebirge', plots, places: [],
  /** Punkte zwischen den Arealen. Über den Ring führt noch kein Weg: Dafür braucht es erst einen Übergang bei x = 37. */
  walk: {
    nodes: { dorfplatz: [35.6, -126.8], weggabel: [52, -127.6], 'ring-süd': [37, -146.4], 'ring-nord': [38.5, -153], 'treppenfuß': [21.9, -195.9] },
    links: [{ a: 'dorfplatz', b: 'weggabel' }],
  },
  districts: {
    'gipsgebirge/salzstollen': salzstollen,
    'gipsgebirge/wetteramt': wetteramt,
    'gipsgebirge/reissverschlussbahn': reissverschlussbahn,
  },
};

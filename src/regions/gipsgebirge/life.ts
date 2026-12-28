import type { RegionLife } from '../contract.ts';
import { life as raeumhof } from './raeumhof/life.ts';
import { life as reissverschlussbahn } from './reissverschlussbahn/life.ts';
import { KASTEN, life as salzstollen } from './salzstollen/life.ts';
import { life as wetteramt } from './wetteramt/life.ts';

export const life: RegionLife = {
  key: 'gipsgebirge',
  // Der Kranführer wartet den ganzen Tag auf einen Zug. Er hat also Zeit.
  repair: { who: 'Kranführer Löffler', node: 'bahnsteig', stand: KASTEN, note: 'klopft auf den Sicherungskasten. Meistens hilft das', done: 'Im Gipsgebirge ging das Licht wieder an. Kranführer Löffler hatte gerade nichts zu heben.' },
  districts: { 'gipsgebirge/raeumhof': raeumhof, 'gipsgebirge/salzstollen': salzstollen, 'gipsgebirge/wetteramt': wetteramt, 'gipsgebirge/reissverschlussbahn': reissverschlussbahn },
};

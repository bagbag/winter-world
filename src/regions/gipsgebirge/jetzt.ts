import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { stand } from './reissverschlussbahn/fahrplan.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'zahnbahn-hinauf', text: 'Die Reißverschlussbahn fährt hinauf', at: 'ort:reissverschlussbahn', weight: 3, when: (w) => { const s = stand(w.hour); return s.faehrt && s.seite < 0; } },
  { id: 'zahnbahn-hinunter', text: 'Die Reißverschlussbahn fährt hinunter', at: 'ort:reissverschlussbahn', weight: 3, when: (w) => { const s = stand(w.hour); return s.faehrt && s.seite > 0; } },
  { id: 'klecks', text: 'Vom großen Klecks wird gerutscht', at: 'ort:oberputz', weight: 2, when: tut('gipsgebirge/reissverschlussbahn:rutsche') },
  // Dieselbe Schwelle wie `dusk` in place.ts, das three lädt
  { id: 'salzlampe', text: 'Die Salzlampe leuchtet', at: 'ort:salzlampe', weight: 2, when: (w) => w.daylight < 0.45 },
];

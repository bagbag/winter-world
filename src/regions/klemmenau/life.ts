import type { RegionLife } from '../contract.ts';
import { platzAn } from './dienst.ts';
import { life as katzenwarte } from './katzenwarte/life.ts';
import { life as ladestation } from './ladestation/life.ts';
import { life as umspannwerk, OHMKE } from './umspannwerk/life.ts';
import { SICHERUNGSKASTEN } from './umspannwerk/lage.ts';

export const life: RegionLife = {
  key: 'klemmenau',
  repair: {
    who: OHMKE, node: 'kasten', stand: platzAn(SICHERUNGSKASTEN, [0.35, 1.62], [0.35, 0]),
    note: 'schaltet das Viertel wieder ein. In derselben Reihenfolge wie immer',
    done: 'Klemmenau leuchtet wieder. Ingenieurin Ohmke legt Wert darauf, dass sie nichts verändert, sondern nur eingeschaltet hat.',
  },
  districts: { 'klemmenau/umspannwerk': umspannwerk, 'klemmenau/katzenwarte': katzenwarte, 'klemmenau/ladestation': ladestation },
};

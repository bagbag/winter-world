import type { Jetzt } from '../contract.ts';
import { tut } from '../dabei.ts';
import { AUFTRITTE } from './katzenwarte/auftritte.ts';
import { spulenDrehung } from './umspannwerk/lage.ts';

export const jetzt: readonly Jetzt[] = [
  { id: 'stromkreis', text: 'Kinder fassen sich an den Händen und spielen Strom', at: 'ort:ringelsiedlung', weight: 3, when: tut('klemmenau/umspannwerk:stromkreis', 2) },
  { id: 'spulenhaus', text: 'Das Spulenhaus dreht sich', at: 'ort:spulenhaus', weight: 3, when: (w) => spulenDrehung(w.hour) > 0 },
  // Die Katze wohnt nirgends. Ihre kurzen Auftritte stehen hier bei der Katzenwarte, wo immer sie gerade läuft.
  ...Object.entries(AUFTRITTE).map(([was, { text, at }]): Jetzt => ({ id: `auftritt-${was}`, text, at, weight: 6, when: (w) => w.events.auftritt?.was === was })),
];

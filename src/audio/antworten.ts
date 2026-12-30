import type { TakeName } from './takes.ts';

/**
 * Aufnahmen, die auf einen Tipp antworten. `Bank` holt sie nach dem Einschalten in dieser Reihenfolge im Voraus.
 * Vorn steht, was klein ist und an vielen Stellen klingt: Nach 0,6 MB sind die meisten Antworten da, alle zusammen sind knapp 4 MB.
 * Ob jemand fehlt, prüft test/ton-erster.test.ts.
 */
export const ANTWORTEN: readonly TakeName[] = [
  'schneeball', 'wumms', 'holz', 'relais', 'papier', 'schelle', 'knarren', 'zahn', 'zisch', 'becher', 'horn', 'schütz',
  'dampfpfeife', 'mäh', 'knistern', 'klopfen', 'gong', 'türglocke', 'wuff', 'miau', 'meise', 'flöte', 'knirsch', 'eisriss',
  'klangstab', 'bach', 'weiche', 'möwe', 'schnurren', 'nebelhorn', 'kirchenglocke', 'rollen', 'auspuff', 'mühle', 'trafo', 'tuba',
  'handsäge', 'eule', 'lokzisch', 'piccolo', 'fagott', 'schmieden', 'harfe', 'wind', 'trompete', 'orgel',
  // Das Feuerwerk hebt keine Sekunde nach dem Knopfdruck ab.
  'feuerwerk', 'rakete', 'prasseln', 'funkenregen', 'fontäne', 'verpufft', 'staunen', 'gelächter', 'jubel',
];

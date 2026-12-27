import type { Plot } from '../contract.ts';
import { klein, mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('streichholzwald/saegewerk', 'Sägewerk Span', 'Streichholzwald', mittel, [[-257, -233, -1, 14], [-224, -205, -34, -13]]),
  plot('streichholzwald/feuerwache', 'Feuerwache Schwefelhöhe', 'Streichholzwald', klein, [[-280, -260, -19, -9]]),
  plot('streichholzwald/kalter-ofen', 'Gasthof Zum Kalten Ofen', 'Streichholzwald', klein, [[-222, -207, 22, 34]]),
  withRing(plot('streichholzwald/kragenknopf', 'Umladehalle Kragenknopf', 'Streichholzwald', mittel, [[-133, -120, 5, 25]])),
];

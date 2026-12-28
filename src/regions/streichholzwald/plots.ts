import type { Plot } from '../contract.ts';
import { klein, mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('streichholzwald/saegewerk', 'Sägewerk Span', 'Streichholzwald', mittel, [[-257, -235.9, -1, 14], [-235.9, -221.8, -18.7, 4.3]], { 'sägehof': [-241, 10] }, ['zusehen']),
  plot('streichholzwald/feuerwache', 'Feuerwache Schwefelhöhe', 'Streichholzwald', klein, [[-280, -260, -19, -9]], { wache: [-260.8, -14.5] }),
  plot('streichholzwald/kalter-ofen', 'Gasthof Zum Kalten Ofen', 'Streichholzwald', klein, [[-222, -207, 22, 34]], { ofen: [-222, 33.55] }, ['terrasse', 'stube']),
  withRing(plot('streichholzwald/kragenknopf', 'Umladehalle Kragenknopf', 'Streichholzwald', mittel, [[-121.6, -108.4, 6, 24]], {}, ['bank'])),
  plot('streichholzwald/baumschule', 'Baumschule', 'Streichholzwald', klein, [[-159.6, -150.8, -17.6, -6.6]]),
];

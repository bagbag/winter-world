import type { Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('harzmeer/hafen', 'Hafen Unterkante', 'Harzmeer', mittel, [[-22, 22, 75, 88], [15, 34, 84, 97]]),
  plot('harzmeer/leuchtturm', 'Leuchtturm Docht', 'Harzmeer', klein, [[106, 138, 181, 211]]),
];

import type { Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. Vor dem Kai gehört das Wasser dazu, so weit der Kran reicht. */
export const plots: readonly Plot[] = [
  plot('harzmeer/hafen', 'Hafen Unterkante', 'Harzmeer', mittel, [[-22, 20, 75, 91], [20, 34, 84, 97]]),
  plot('harzmeer/leuchtturm', 'Leuchtturm Docht', 'Harzmeer', klein, [[106, 138, 181, 211]]),
];

import type { Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. Vor dem Kai gehört das Wasser dazu, so weit der Kran reicht. */
export const plots: readonly Plot[] = [
  plot('harzmeer/hafen', 'Hafen Unterkante', 'Harzmeer', mittel, [[-22, 20, 75, 91], [20, 34, 84, 97]]),
  // Schnitt durch den Tisch am ganzen Nordufer. Links und rechts der Fabrik beginnt er an deren Rahmen, am Kai steht er hinter dem Hafen.
  plot('harzmeer/kante', 'Die Alte Kante', 'Harzmeer', { ...klein, lamps: 12 }, [[-63.6, -22, 75, 80], [20, 191, 75, 80]]),
  plot('harzmeer/leuchtturm', 'Leuchtturm Docht', 'Harzmeer', klein, [[106, 138, 181, 211]]),
  // Offenes Wasser im Süden: der Eisberg im leeren Westen, davor am Tischrand die Schollen. Sandbank und Leuchtturm liegen dahinter.
  plot('harzmeer/eiskante', 'Eiskante', 'Harzmeer', klein, [[-78, -44, 190, 212], [-124, 186, 212, 239], [-32, 14, 205, 212]]),
];

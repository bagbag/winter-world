import type { Plot } from '../contract.ts';
import { mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('wollweiden/muehlen', 'Mühlen', 'Wollweiden', mittel, [[-140, -135, 135, 147], [-340, -310, 169, 199], [-317, -293, 180, 204], [-300, -281, 177.5, 197], [-211, -189, 166, 174], [-196, -151, 117, 133]]),
  plot('wollweiden/spinnerei', 'Spinnerei', 'Wollweiden', mittel, [[-257, -217, 119, 147], [-250, -238, 147, 153.8], [-209, -201, 128, 133]]),
  plot('wollweiden/schafweide', 'Schafweide', 'Wollweiden', mittel, [[-290.5, -281, 158.7, 177.5], [-281, -233, 158.7, 190]]),
];

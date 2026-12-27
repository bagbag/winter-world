import type { Plot } from '../contract.ts';
import { mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  withRing(plot('buecherkuppen/papiermuehle', 'Papiermühle', 'Bücherkuppen', mittel, [[-292, -256, -183, -149], [-256, -236, -164, -149], [-263, -235.5, -198, -168], [-176, -154, -162, -148]])),
  plot('buecherkuppen/druckerei', 'Druckerei des Tischrand-Boten', 'Bücherkuppen', mittel, [[-235, -212, -171, -157]]),
  plot('buecherkuppen/bibliothek', 'Bibliothek Stille Auflage', 'Bücherkuppen', mittel, [[-291, -271, -148.5, -132], [-308, -297, -143, -122], [-297, -287, -143, -123.4]]),
];

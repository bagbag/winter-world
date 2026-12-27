import type { Plot } from '../contract.ts';
import { mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  withRing(plot('buecherkuppen/papiermuehle', 'Papiermühle', 'Bücherkuppen', { ...mittel, triangles: 88_000, near: 66_000 }, [[-292, -256, -183, -149], [-256, -236, -164, -149], [-263, -235.5, -198, -168], [-176.5, -153.5, -163, -146.5]])),
  plot('buecherkuppen/druckerei', 'Druckerei des Tischrand-Boten', 'Bücherkuppen', mittel, [[-235, -212, -171, -157]]),
  plot('buecherkuppen/bibliothek', 'Bibliothek Stille Auflage', 'Bücherkuppen', { ...mittel, near: 62_000 }, [[-291, -271, -148.5, -132], [-312, -291, -148.5, -127.5]]),
];

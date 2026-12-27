import type { Plot } from '../contract.ts';
import { mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('vorlaeufig/rathaus', 'Rathaus', 'Vorläufig', mittel, [[334, 353, 195, 207], [195, 210, 156, 167], [255, 286, 123, 131], [254, 286, 131, 148], [266, 306, 195, 216]]),
  plot('vorlaeufig/bauplaetze', 'Bauplätze', 'Vorläufig', mittel, [[244, 340, 154, 191], [339, 353, 166, 179], [359, 376, 156, 184], [221, 245, 165, 201]]),
];

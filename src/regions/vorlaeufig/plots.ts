import type { Budget, Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Drei Viertel jedes Hauses sind Zubehör für die Nähe. Die acht Häuser wachsen Teil für Teil und zählen deshalb als bewegt, dazu je ein Schneemann und der Mond auf dem Kran. */
const baustelle: Budget = { ...mittel, triangles: 91_000, near: 62_000, moving: 114_000 };
/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('vorlaeufig/rathaus', 'Rathaus', 'Vorläufig', { ...mittel, near: 52_000 }, [[334, 353, 195, 207], [195, 210, 156, 167], [255, 286, 123, 131], [254, 286, 131, 148], [266, 306, 195, 216]],
    { festplatz: [254.4, 144.5], ufer: [209.8, 160], see: [287, 195.1], zwinge: [334.2, 204.6] }),
  plot('vorlaeufig/bauplaetze', 'Bauplätze', 'Vorläufig', baustelle, [[244, 304, 155.2, 191], [304, 340, 153.8, 191], [339, 353, 166, 179], [359, 376, 156, 184], [221, 245, 165, 201]],
    { nordtor: [248.4, 154.2], westtor: [244.3, 171], suedtor: [245.8, 190.8], osttor: [337.4, 190.8] }),
];
/** Alles zwischen den Grundstücken zusammen. Fern, also ohne `near`, sind höchstens 15.000 Dreiecke vereinbart.
 * Bewegt sind Klebebandrad und Zeichenstift: Beide sieht man von überall, und jeder Strich mit seiner Birne kommt und geht einzeln. */
export const land: Budget = { ...klein, moving: 18_000, lamps: 16 };

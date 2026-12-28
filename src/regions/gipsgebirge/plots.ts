import type { Budget, Plot } from '../contract.ts';
import { klein, mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  withRing(plot('gipsgebirge/salzstollen', 'Salzstollen', 'Gipsgebirge', mittel, [[140, 160, -182, -164], [51, 111, -159, -127]])),
  plot('gipsgebirge/wetteramt', 'Wetteramt', 'Gipsgebirge', { ...klein, triangles: 46_000 }, [[3, 31, -214, -199], [9, 31, -199, -195]]),
  plot('gipsgebirge/reissverschlussbahn', 'Reißverschlussbahn', 'Gipsgebirge', mittel, [[-7, 9, -199, -186], [-49, -29, -188, -168], [31, 41, -144, -140], [15, 46, -138, -126], [15, 26, -126, -115], [25.5, 51, -169, -151.95]]),
  plot('gipsgebirge/raeumhof', 'Räumhof', 'Gipsgebirge', klein, [[-18, 2, -122.5, -111.8]]),
];
/** Alles zwischen den Grundstücken zusammen. Fern, also ohne `near`, sind höchstens 15.000 Dreiecke vereinbart. */
export const land: Budget = { ...klein, moving: 2_000, lamps: 12 };

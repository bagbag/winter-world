import type { Budget, Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  plot('klemmenau/umspannwerk', 'Umspannwerk', 'Klemmenau', mittel, [[220, 262, -42, -3.5], [207, 243, 7, 31], [254, 290, 14, 47], [125, 152, -34, -22], [167, 215, -36, -26]], { werktor: [239, -3.5], spulenweg: [222.6, 7.2], siedlung: [254.4, 21.3], siedlungsende: [289.6, 21.3] }),
  plot('klemmenau/katzenwarte', 'Katzenwarte', 'Klemmenau', { ...klein, near: 33_000 }, [[345, 380, 5, 40], [373, 380, -1, 5]], { warte: [345.4, 23] }),
  plot('klemmenau/ladestation', 'Ladestation', 'Klemmenau', klein, [[157, 172, -9.6, 2.3]]),
];
/** Alles zwischen den Grundstücken und in den Vorgärten zusammen. Fern bleiben davon höchstens 13 000 Dreiecke: Der Ring führt mitten hindurch, man sieht alles auf einmal. Nah etwas mehr als üblich, weil dort 22 Tannen mit einzelnen Zweigen stehen. */
export const land: Budget = { ...klein, near: 27_000, lamps: 12 };

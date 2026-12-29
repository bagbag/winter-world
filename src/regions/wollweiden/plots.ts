import type { Budget, Plot } from '../contract.ts';
import { klein, mittel, plot } from '../plot.ts';

/** Was die Region selbst baut: Knäuelberge, Nadelbrücke und roter Faden (39 000 jederzeit sichtbar, 17 600 nah), dazu das Land zwischen den Arealen mit 40 000, davon höchstens 15 000 fern. Bewegt sind vor allem der hohe Hügel und sein Gesicht. */
export const land: Budget = { ...klein, triangles: 39_000 + 17_600 + klein.triangles, near: 17_600 + klein.near, lamps: 12, moving: 20_000 };
/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  // Die drei Knäuel und die Nadelbrücke stehen auf Grund der Mühlen, gebaut und gezählt werden sie bei der Region.
  plot('wollweiden/muehlen', 'Mühlen', 'Wollweiden', mittel, [[-140, -135, 135, 147], [-340, -310, 169, 199], [-317, -293, 180, 204], [-300, -281, 177.5, 197], [-203.5, -196.5, 168, 188.5], [-196, -151, 117, 133]], { mühlweg: [-196, 134.5] }),
  // Die Mützen lassen sich lüpfen: Ihre Maschen zählen deshalb als bewegt statt als fest und nah.
  plot('wollweiden/spinnerei', 'Spinnerei', 'Wollweiden', { ...mittel, triangles: 71_000, near: 43_000, moving: 35_000 }, [[-257, -217, 119, 147], [-250, -238, 147, 153.8], [-209, -201, 128, 133]], { halt: [-218.5, 119], 'dorf-ost': [-216.5, 133.5], 'dorf-süd': [-232, 148.5] }),
  // Die Herde: 14 Schafe aus beweglichen Teilen.
  plot('wollweiden/schafweide', 'Schafweide', 'Wollweiden', { ...mittel, moving: 40_000 }, [[-290.5, -281, 158.7, 177.5], [-281, -233, 158.7, 190]], { weidetor: [-232, 184.5] }),
];
